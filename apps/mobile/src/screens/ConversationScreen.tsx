import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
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
import type { ApiMessageDto } from '../lib/api-types';

type Props = {
  friendId: string;
  friendName: string;
  friendAvatarUrl: string | null;
};

export function ConversationScreen({ friendId, friendName, friendAvatarUrl }: Props) {
  const myId          = useAuthStore((s) => s.user?.id);
  const clearMsgs     = useNotifStore((s) => s.clearMessages);
  const messagesVersion = useNotifStore((s) => s.messagesVersion);
  const [messages, setMessages]   = useState<ApiMessageDto[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [msgLoading, setMsgLoading] = useState(true);
  const [text, setText]           = useState('');
  const [sending, setSending]     = useState(false);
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
          <View style={styles.center}>
            <HText variant="label" color={colors.textMuted} style={{ textAlign: 'center' }}>Dites bonjour !</HText>
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(m) => m.id}
            contentContainerStyle={styles.list}
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
            renderItem={({ item }) => (
              <MessageBubble msg={item} isMine={item.senderId === myId} />
            )}
          />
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

function MessageBubble({ msg, isMine }: { msg: ApiMessageDto; isMine: boolean }) {
  const time = new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return (
    <View style={[styles.bubble, isMine ? styles.bubbleMine : styles.bubbleTheirs]}>
      <HText variant="bodySmall" color={isMine ? colors.textOnAccent : colors.textPrimary}>
        {msg.content}
      </HText>
      <HText variant="caption" color={isMine ? 'rgba(18,19,26,0.6)' : colors.textMuted} style={styles.time}>
        {time}
      </HText>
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
  list:        { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: spacing.xs },
  bubble:      {
    maxWidth:     '75%',
    paddingHorizontal: spacing.md,
    paddingVertical:   spacing.sm,
    borderRadius: 16,
    gap:          2,
  },
  bubbleMine:   { alignSelf: 'flex-end', backgroundColor: colors.accent, borderBottomRightRadius: 4 },
  bubbleTheirs: { alignSelf: 'flex-start', backgroundColor: colors.surface, borderBottomLeftRadius: 4 },
  time:         { textAlign: 'right' },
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
