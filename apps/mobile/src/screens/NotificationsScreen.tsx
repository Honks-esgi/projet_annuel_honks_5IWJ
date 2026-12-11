import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing } from '../design/tokens';
import { HText } from '../components/atoms/HText';
import { HAvatar } from '../components/atoms/HAvatar';
import { api } from '../lib/api';
import { useAuthStore } from '../store/auth';
import { useNotifStore } from '../store/notifs';
import type { ApiFriendDto, ApiFriendRequestDto, ApiGameDto, ApiHonkDto } from '../lib/api-types';

export function NotificationsScreen() {
  const userId = useAuthStore((s) => s.user?.id);
  const [requests, setRequests] = useState<ApiFriendRequestDto[]>([]);
  const [pendingHonks, setPendingHonks] = useState<ApiHonkDto[]>([]);
  const [gameMap, setGameMap] = useState<Map<number, ApiGameDto>>(new Map());
  const [unreadConvos, setUnreadConvos] = useState<{ friend: ApiFriendDto; count: number }[]>([]);
  const clearHonks = useNotifStore((s) => s.clearHonks);
  const clearFriendRequests = useNotifStore((s) => s.clearFriendRequests);
  const incFriendsReload = useNotifStore((s) => s.incFriendsReload);
  const unreadMessages = useNotifStore((s) => s.unreadMessages);

  const load = useCallback(async () => {
    try {
      const [reqs, honks, games, friends] = await Promise.all([
        api.get<ApiFriendRequestDto[]>('/friends/requests/received'),
        api.get<ApiHonkDto[]>('/honks/received'),
        api.get<ApiGameDto[]>('/games'),
        api.get<ApiFriendDto[]>('/friends'),
      ]);
      const gMap = new Map(games.map((g) => [g.igdbId, g]));
      setGameMap(gMap);
      setRequests(reqs);
      setPendingHonks(
        honks.filter((h) => {
          const me = h.recipients?.find((r) => r.userId === userId);
          return me?.response === 'PENDING';
        }),
      );
      const convos = Object.entries(unreadMessages)
        .map(([senderId, count]) => ({ friend: friends.find((f) => f.userId === senderId), count }))
        .filter((c): c is { friend: ApiFriendDto; count: number } => c.friend !== undefined);
      setUnreadConvos(convos);
    } catch {
      /* silent */
    }
  }, [userId, unreadMessages]);

  useEffect(() => {
    clearHonks();
    clearFriendRequests();
    void load();
  }, [clearHonks, clearFriendRequests, load]);

  async function respond(id: string, action: 'accept' | 'decline') {
    try {
      await api.patch(`/friends/requests/${id}`, { action });
      setRequests((prev) => prev.filter((r) => r.id !== id));
      if (action === 'accept') incFriendsReload();
    } catch { /* silent */ }
  }

  const empty = requests.length === 0 && pendingHonks.length === 0 && unreadConvos.length === 0;

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <HText variant="sectionTitle" color={colors.textPrimary}>Notifications</HText>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {requests.length > 0 && (
          <View style={styles.section}>
            <HText variant="label" color={colors.textMuted} style={styles.sectionLabel}>
              DEMANDES D&apos;AMIS
            </HText>
            {requests.map((r) => (
              <View key={r.id} style={styles.row}>
                <HAvatar uri={r.requester?.avatarUrl} size={40} />
                <View style={styles.rowText}>
                  <HText variant="body" color={colors.textPrimary}>
                    {r.requester?.firstName} {r.requester?.lastName}
                  </HText>
                  <HText variant="caption" color={colors.textMuted}>@{r.requester?.username}</HText>
                </View>
                <View style={styles.actions}>
                  <TouchableOpacity
                    style={[styles.actionBtn, styles.acceptBtn]}
                    onPress={() => respond(r.id, 'accept')}
                  >
                    <Ionicons name="checkmark" size={18} color={colors.textOnAccent} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actionBtn, styles.declineBtn]}
                    onPress={() => respond(r.id, 'decline')}
                  >
                    <Ionicons name="close" size={18} color={colors.textMuted} />
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        )}

        {pendingHonks.length > 0 && (
          <View style={styles.section}>
            <HText variant="label" color={colors.textMuted} style={styles.sectionLabel}>
              HONKS EN ATTENTE
            </HText>
            {pendingHonks.map((h) => (
              <TouchableOpacity
                key={h.id}
                style={styles.honkRow}
                onPress={() => router.push('/(app)/honks' as any)}
              >
                <Ionicons name="game-controller-outline" size={20} color={colors.accent} />
                <HText variant="body" color={colors.textPrimary} style={styles.honkText}>
                  {gameMap.get(h.gameId)?.name ?? `Jeu #${h.gameId}`}
                </HText>
                <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
              </TouchableOpacity>
            ))}
          </View>
        )}

        {unreadConvos.length > 0 && (
          <View style={styles.section}>
            <HText variant="label" color={colors.textMuted} style={styles.sectionLabel}>
              MESSAGES
            </HText>
            {unreadConvos.map(({ friend, count }) => (
              <TouchableOpacity
                key={friend.userId}
                style={styles.row}
                onPress={() => router.push({
                  pathname: '/(app)/conversation/[userId]' as any,
                  params: { userId: friend.userId, name: `${friend.firstName} ${friend.lastName}`, avatarUrl: friend.avatarUrl ?? '' },
                })}
              >
                <HAvatar uri={friend.avatarUrl} size={40} />
                <View style={styles.rowText}>
                  <HText variant="body" color={colors.textPrimary}>
                    {friend.firstName} {friend.lastName}
                  </HText>
                  <HText variant="caption" color={colors.textMuted}>{count} message{count > 1 ? 's' : ''} non lu{count > 1 ? 's' : ''}</HText>
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
              </TouchableOpacity>
            ))}
          </View>
        )}

        {empty && (
          <View style={styles.emptyWrap}>
            <Ionicons name="notifications-off-outline" size={48} color={colors.textMuted} />
            <HText variant="body" color={colors.textMuted} style={styles.emptyText}>
              Rien de nouveau
            </HText>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root:          { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection:   'row',
    alignItems:      'center',
    justifyContent:  'space-between',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backBtn: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  scroll:        { flex: 1 },
  content:       { paddingHorizontal: spacing.xl, paddingTop: spacing.lg, paddingBottom: 100 },
  section:       { marginBottom: spacing.xl },
  sectionLabel:  { marginBottom: spacing.md },
  row: {
    flexDirection:  'row',
    alignItems:     'center',
    gap:            12,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rowText:  { flex: 1 },
  actions:  { flexDirection: 'row', gap: 8 },
  actionBtn: {
    width: 32, height: 32, borderRadius: 8,
    alignItems: 'center', justifyContent: 'center',
  },
  acceptBtn: { backgroundColor: colors.accent },
  declineBtn: { backgroundColor: colors.surfaceAlt },
  honkRow: {
    flexDirection:  'row',
    alignItems:     'center',
    gap:            12,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  honkText:  { flex: 1 },
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 80, gap: 12 },
  emptyText: { marginTop: spacing.sm },
});
