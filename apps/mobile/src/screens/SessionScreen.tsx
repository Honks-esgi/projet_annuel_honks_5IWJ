import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, typography } from '../design/tokens';
import { HText } from '../components/atoms/HText';
import { HAvatar } from '../components/atoms/HAvatar';
import { api } from '../lib/api';
import { useAuthStore } from '../store/auth';
import { useNotifStore } from '../store/notifs';
import type { ApiSessionDto, SessionMessageDto } from '../lib/api-types';

type Props = {
  sessionId: string;
  gameName: string;
  gameCoverUrl: string | null;
  startedAt: string | null;
};

type Participant = ApiSessionDto['participants'][number];

export function SessionScreen({ sessionId, gameName }: Props) {
  const myId = useAuthStore((s) => s.user?.id);
  const latestSessionMessage = useNotifStore((s) => s.latestSessionMessage);
  const clearSessionMessages = useNotifStore((s) => s.clearSessionMessages);

  const [messages, setMessages] = useState<SessionMessageDto[]>([]);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  const listRef = useRef<FlatList>(null);

  const isHost = participants.some((p) => p.userId === myId && p.role === 'HOST');

  // Clear unread badge for this session when screen opens
  useEffect(() => {
    clearSessionMessages(sessionId);
  }, [sessionId, clearSessionMessages]);

  // Load session details (participants) and messages in parallel
  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [sessions, msgs] = await Promise.all([
          api.get<ApiSessionDto[]>('/sessions'),
          api.get<SessionMessageDto[]>(`/sessions/${sessionId}/messages`),
        ]);
        if (cancelled) return;
        const session = sessions.find((s) => s.id === sessionId);
        if (session) setParticipants(session.participants);
        setMessages(msgs);
      } catch {
        // silent — screen still usable without data
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [sessionId]);

  // Real-time: append incoming session messages
  useEffect(() => {
    if (!latestSessionMessage || latestSessionMessage.sessionId !== sessionId) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMessages((prev) =>
      prev.some((m) => m.id === latestSessionMessage.id) ? prev : [...prev, latestSessionMessage],
    );
  }, [latestSessionMessage, sessionId]);

  const send = async () => {
    const content = text.trim();
    if (!content || sending) return;
    setSending(true);
    setText('');
    try {
      await api.post<SessionMessageDto>(`/sessions/${sessionId}/messages`, { content });
      // socket broadcasts session:message back to all participants including sender
    } catch {
      setText(content);
    } finally {
      setSending(false);
    }
  };

  const confirmLeave = () => {
    const title = isHost ? 'Terminer la session ?' : 'Quitter la session ?';
    const message = isHost
      ? "Tu es l'hôte. Quitter mettra fin à la session pour tous les joueurs."
      : 'Es-tu sûr de vouloir quitter cette session ?';
    Alert.alert(title, message, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: isHost ? 'Terminer' : 'Quitter',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.delete(isHost ? `/sessions/${sessionId}/disband` : `/sessions/${sessionId}/leave`);
            router.back();
          } catch {
            Alert.alert('Erreur', 'Impossible de quitter la session.');
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={12} style={styles.headerBtn}>
          <Ionicons name="arrow-back" size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <HText variant="body" color={colors.textPrimary} style={styles.headerTitle} numberOfLines={1}>
          {gameName}
        </HText>
        <TouchableOpacity onPress={confirmLeave} hitSlop={12} style={styles.headerBtn}>
          <Ionicons name="exit-outline" size={22} color={colors.danger} />
        </TouchableOpacity>
      </View>

      {/* Participants strip */}
      {participants.length > 0 && (
        <View style={styles.participantsWrap}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.participantsRow}
          >
            {participants.map((p) => (
              <View key={p.userId} style={styles.participant}>
                <HAvatar uri={p.avatarUrl} size={28} />
                <HText variant="caption" color={colors.textMuted} numberOfLines={1} style={styles.participantName}>
                  {p.username.length > 8 ? `${p.username.slice(0, 7)}…` : p.username}
                </HText>
              </View>
            ))}
          </ScrollView>
        </View>
      )}

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={0}
      >
        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator color={colors.accent} />
          </View>
        ) : messages.length === 0 ? (
          <View style={styles.center}>
            <HText variant="label" color={colors.textMuted} style={styles.emptyText}>
              Pas encore de messages — soyez les premiers !
            </HText>
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(m) => m.id}
            contentContainerStyle={styles.list}
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
            renderItem={({ item, index }) => {
              const prev = index > 0 ? messages[index - 1] : null;
              const isFirst = !prev || prev.senderId !== item.senderId;
              const isMine = item.senderId === myId;
              return (
                <SessionBubble
                  msg={item}
                  isMine={isMine}
                  showSender={isFirst}
                />
              );
            }}
          />
        )}

        {/* Input bar */}
        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            value={text}
            onChangeText={setText}
            placeholder="Message..."
            placeholderTextColor={colors.textMuted}
            multiline
            maxLength={2000}
          />
          <TouchableOpacity
            onPress={send}
            disabled={!text.trim() || sending}
            style={[styles.sendBtn, (!text.trim() || sending) && styles.sendBtnDisabled]}
          >
            <Ionicons name="send" size={18} color={colors.textOnAccent} />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

type BubbleProps = {
  msg: SessionMessageDto;
  isMine: boolean;
  showSender: boolean;
};

function SessionBubble({ msg, isMine, showSender }: BubbleProps) {
  const time = new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  return (
    <View style={[styles.bubbleRow, isMine ? styles.bubbleRowMine : styles.bubbleRowTheirs]}>
      {/* Avatar spacer / avatar for others */}
      {!isMine && (
        showSender
          ? <HAvatar uri={msg.senderAvatarUrl} size={20} />
          : <View style={styles.avatarSpacer} />
      )}

      <View style={[styles.bubbleGroup, isMine ? styles.bubbleGroupMine : styles.bubbleGroupTheirs]}>
        {showSender && !isMine && (
          <HText variant="caption" color={colors.textMuted} style={styles.senderLabel}>
            {msg.senderUsername}
          </HText>
        )}
        <View style={[styles.bubble, isMine ? styles.bubbleMine : styles.bubbleTheirs]}>
          <HText variant="bodySmall" color={isMine ? colors.textOnAccent : colors.textPrimary}>
            {msg.content}
          </HText>
          <HText variant="caption" color={isMine ? 'rgba(18,19,26,0.6)' : colors.textMuted} style={styles.time}>
            {time}
          </HText>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe:   { flex: 1, backgroundColor: colors.bg },
  flex:   { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },

  // Header
  header: {
    flexDirection:     'row',
    alignItems:        'center',
    paddingHorizontal: spacing.lg,
    paddingVertical:   spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap:               spacing.sm,
  },
  headerBtn:   { width: 32, alignItems: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', fontFamily: 'Syne_700Bold', fontSize: 15 },

  // Participants
  participantsWrap: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingVertical:   spacing.sm,
  },
  participantsRow: { paddingHorizontal: spacing.lg, gap: spacing.md },
  participant:     { alignItems: 'center', gap: 3 },
  participantName: { fontSize: 9, maxWidth: 40, textAlign: 'center' },

  // Messages
  list: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: 4 },
  emptyText: { textAlign: 'center' },

  bubbleRow:       { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.xs },
  bubbleRowMine:   { justifyContent: 'flex-end' },
  bubbleRowTheirs: { justifyContent: 'flex-start' },

  avatarSpacer: { width: 20 },

  bubbleGroup:      { maxWidth: '75%', gap: 2 },
  bubbleGroupMine:  { alignItems: 'flex-end' },
  bubbleGroupTheirs:{ alignItems: 'flex-start' },

  senderLabel: { paddingLeft: spacing.xs },

  bubble: {
    paddingHorizontal: spacing.md,
    paddingVertical:   spacing.sm,
    borderRadius:      16,
    gap:               2,
  },
  bubbleMine:   { backgroundColor: colors.accent, borderBottomRightRadius: 4 },
  bubbleTheirs: { backgroundColor: colors.surface, borderBottomLeftRadius: 4 },
  time:         { textAlign: 'right' },

  // Input
  inputRow: {
    flexDirection:     'row',
    alignItems:        'flex-end',
    gap:               spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical:   spacing.sm,
    borderTopWidth:    1,
    borderTopColor:    colors.border,
    backgroundColor:   colors.bg,
  },
  input: {
    flex:              1,
    backgroundColor:   colors.surface,
    borderRadius:      20,
    paddingHorizontal: spacing.md,
    paddingVertical:   spacing.sm,
    color:             colors.textPrimary,
    ...typography.bodySmall,
    maxHeight:         120,
  },
  sendBtn:         {
    width:           40,
    height:          40,
    borderRadius:    20,
    backgroundColor: colors.accent,
    alignItems:      'center',
    justifyContent:  'center',
  },
  sendBtnDisabled: { opacity: 0.4 },
});
