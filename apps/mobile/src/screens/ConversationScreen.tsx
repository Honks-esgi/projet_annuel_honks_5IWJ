import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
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
import type { ApiMessageDto, ApiReactionDto } from '../lib/api-types';

type Props = {
  friendId: string;
  friendName: string;
  friendAvatarUrl: string | null;
};

const EMOJIS = ['👍', '👎', '❤️', '😢', '😊'] as const;

export function ConversationScreen({ friendId, friendName, friendAvatarUrl }: Props) {
  const myId              = useAuthStore((s) => s.user?.id);
  const clearMsgs         = useNotifStore((s) => s.clearMessages);
  const messagesVersion   = useNotifStore((s) => s.messagesVersion);
  const reactionUpdatedMsg = useNotifStore((s) => s.reactionUpdatedMsg);

  const [messages, setMessages]     = useState<ApiMessageDto[]>([]);
  const [loadError, setLoadError]   = useState<string | null>(null);
  const [msgLoading, setMsgLoading] = useState(true);
  const [text, setText]             = useState('');
  const [sending, setSending]       = useState(false);
  const [pickerMsgId, setPickerMsgId] = useState<string | null>(null);
  const listRef = useRef<FlatList>(null);

  const load = useCallback(async () => {
    try {
      const msgs = await api.get<ApiMessageDto[]>(`/messages/conversation/${friendId}`);
      setMessages(msgs);
      setLoadError(null);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Impossible de charger la conversation');
    } finally {
      setMsgLoading(false);
    }
  }, [friendId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();

    clearMsgs(friendId);
    void api.patch(`/messages/conversation/${friendId}/read`, {}).catch(() => {});
  }, [load, friendId, clearMsgs]);

  // reload when a new message arrives via socket
  useEffect(() => {
    if (messagesVersion === 0) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();

    clearMsgs(friendId);
    void api.patch(`/messages/conversation/${friendId}/read`, {}).catch(() => {});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messagesVersion]);

  // apply reaction updates from socket
  useEffect(() => {
    if (!reactionUpdatedMsg) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMessages((prev) => prev.map((m) => m.id === reactionUpdatedMsg.id ? reactionUpdatedMsg : m));
  }, [reactionUpdatedMsg]);

  const send = async () => {
    const content = text.trim();
    if (!content || sending) return;
    setSending(true);
    setText('');
    try {
      const msg = await api.post<ApiMessageDto>('/messages', { recipientId: friendId, content });
      setMessages((prev) => [...prev, msg]);
    } catch {
      setText(content);
    } finally {
      setSending(false);
    }
  };

  const toggleReaction = async (messageId: string, emoji: string) => {
    setPickerMsgId(null);
    try {
      const updated = await api.post<ApiMessageDto>(`/messages/${messageId}/react`, { emoji });
      setMessages((prev) => prev.map((m) => m.id === updated.id ? updated : m));
    } catch { /* silent */ }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={12}>
          <Ionicons name="arrow-back" size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <HAvatar uri={friendAvatarUrl} size={32} />
        <HText variant="body" color={colors.textPrimary} style={styles.headerName}>{friendName}</HText>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={0}
      >
        {msgLoading ? (
          <View style={styles.center}>
            <ActivityIndicator color={colors.accent} />
          </View>
        ) : loadError ? (
          <View style={styles.center}>
            <HText variant="label" color={colors.danger} accessibilityRole="alert" style={{ textAlign: 'center' }}>{loadError}</HText>
          </View>
        ) : messages.length === 0 ? (
          <TouchableOpacity style={styles.flex} activeOpacity={1} onPress={() => setPickerMsgId(null)}>
            <View style={styles.center}>
              <HText variant="label" color={colors.textMuted} style={{ textAlign: 'center' }}>Dites bonjour !</HText>
            </View>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={styles.flex} activeOpacity={1} onPress={() => setPickerMsgId(null)}>
            <FlatList
              ref={listRef}
              data={messages}
              keyExtractor={(m) => m.id}
              contentContainerStyle={styles.list}
              onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
              onScroll={() => setPickerMsgId(null)}
              scrollEventThrottle={16}
              renderItem={({ item }) => (
                <MessageBubble
                  msg={item}
                  isMine={item.senderId === myId}
                  onLongPress={() => setPickerMsgId(item.id)}
                />
              )}
            />
          </TouchableOpacity>
        )}

        {/* Emoji picker */}
        {pickerMsgId !== null && (
          <View style={styles.pickerRow}>
            {EMOJIS.map((e) => (
              <TouchableOpacity key={e} style={styles.emojiBtn} onPress={() => void toggleReaction(pickerMsgId, e)}>
                <HText variant="body" style={styles.emojiText}>{e}</HText>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Input */}
        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            value={text}
            onChangeText={setText}
            placeholder="Message..."
            placeholderTextColor={colors.textMuted}
            multiline
            maxLength={2000}
            returnKeyType="send"
            onSubmitEditing={send}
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
  msg: ApiMessageDto;
  isMine: boolean;
  onLongPress: () => void;
};

function MessageBubble({ msg, isMine, onLongPress }: BubbleProps) {
  const time = new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const reactions: ApiReactionDto[] = msg.reactions ?? [];
  const hasReactions = reactions.length > 0;

  return (
    <View style={[styles.bubbleWrapper, isMine ? styles.wrapperMine : styles.wrapperTheirs, hasReactions && styles.wrapperWithReactions]}>
      <TouchableOpacity
        onLongPress={onLongPress}
        activeOpacity={0.85}
        style={[styles.bubble, isMine ? styles.bubbleMine : styles.bubbleTheirs]}
      >
        <HText variant="bodySmall" color={isMine ? colors.textOnAccent : colors.textPrimary}>
          {msg.content}
        </HText>
        <HText variant="caption" color={isMine ? 'rgba(18,19,26,0.6)' : colors.textMuted} style={styles.time}>
          {time}
        </HText>
      </TouchableOpacity>
      {hasReactions && (
        <View style={[styles.reactionsChip, isMine ? styles.reactionsChipMine : styles.reactionsChipTheirs]}>
          <Text style={styles.reactionsChipText}>
            {reactions.map((r) => r.emoji).join('')}
            {reactions.reduce((s, r) => s + r.count, 0) > 1
              ? ` ${reactions.reduce((s, r) => s + r.count, 0)}`
              : ''}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  safe:    { flex: 1, backgroundColor: colors.bg },
  flex:    { flex: 1 },
  header:  {
    flexDirection:  'row',
    alignItems:     'center',
    gap:            spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical:   spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerName: { flex: 1 },
  list:        { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: spacing.sm },
  bubbleWrapper:  { maxWidth: '75%', overflow: 'visible' },
  wrapperMine:    { alignSelf: 'flex-end', alignItems: 'flex-end', overflow: 'visible' },
  wrapperTheirs:  { alignSelf: 'flex-start', alignItems: 'flex-start', overflow: 'visible' },
  bubble:      {
    paddingHorizontal: spacing.md,
    paddingVertical:   spacing.sm,
    borderRadius: 16,
    gap:          2,
  },
  bubbleMine:   { backgroundColor: colors.accent, borderBottomRightRadius: 4 },
  bubbleTheirs: { backgroundColor: colors.surface, borderBottomLeftRadius: 4 },
  time:         { textAlign: 'right' },
  wrapperWithReactions: { marginBottom: 10 },
  reactionsChip: {
    position: 'absolute',
    bottom: -10,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 10,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  reactionsChipMine:   { right: 8 },
  reactionsChipTheirs: { left: 8 },
  reactionsChipText: { fontSize: 13 },
  pickerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  emojiBtn: {
    padding: 8,
    borderRadius: 8,
  },
  emojiText: { fontSize: 24 },
  inputRow:     {
    flexDirection: 'row',
    alignItems:    'flex-end',
    gap:           spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical:   spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.bg,
  },
  input: {
    flex:            1,
    backgroundColor: colors.surface,
    borderRadius:    20,
    paddingHorizontal: spacing.md,
    paddingVertical:   spacing.sm,
    color:           colors.textPrimary,
    ...typography.bodySmall,
    maxHeight:       120,
  },
  sendBtn: {
    width:          40,
    height:         40,
    borderRadius:   20,
    backgroundColor: colors.accent,
    alignItems:     'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: { opacity: 0.4 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
