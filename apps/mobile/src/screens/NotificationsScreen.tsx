import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing } from '../design/tokens';
import { HText } from '../components/atoms/HText';
import { HAvatar } from '../components/atoms/HAvatar';
import { BottomNavBar } from '../components/molecules/BottomNavBar';
import { api } from '../lib/api';
import { useAuthStore } from '../store/auth';
import { useNotifStore } from '../store/notifs';
import { toReceivedHonks, type ReceivedHonk } from '../lib/honks';
import type { ApiFriendDto, ApiFriendRequestDto, ApiHonkDto } from '../lib/api-types';
import { fullName } from '../lib/format';

type UnreadConvo = { friendId: string; name: string; avatarUrl: string | null; count: number };

export function NotificationsScreen() {
  const userId = useAuthStore((s) => s.user?.id);
  const [requests, setRequests] = useState<ApiFriendRequestDto[]>([]);
  const [pendingHonks, setPendingHonks] = useState<ReceivedHonk[]>([]);
  const [unreadConvos, setUnreadConvos] = useState<UnreadConvo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const honksVersion    = useNotifStore((s) => s.honksVersion);
  const friendsVersion  = useNotifStore((s) => s.friendsVersion);
  const unreadMessages  = useNotifStore((s) => s.unreadMessages);
  const clearHonks          = useNotifStore((s) => s.clearHonks);
  const clearFriendRequests = useNotifStore((s) => s.clearFriendRequests);

  const load = useCallback(async () => {
    if (!userId) return;
    try {
      const [reqs, honks, friends] = await Promise.all([
        api.get<ApiFriendRequestDto[]>('/friends/requests/received'),
        api.get<ApiHonkDto[]>('/honks/received'),
        api.get<ApiFriendDto[]>('/friends'),
      ]);
      setRequests(reqs);
      setPendingHonks(
        toReceivedHonks(honks, userId, { friends }).filter((h) => h.response === 'PENDING'),
      );
      const friendMap = new Map(friends.map((f) => [f.userId, f]));
      setUnreadConvos(
        Object.entries(unreadMessages)
          .filter(([, c]) => c > 0)
          .map(([id, count]) => {
            const f = friendMap.get(id);
            return { friendId: id, name: f ? fullName(f) : 'Joueur', avatarUrl: f?.avatarUrl ?? null, count };
          }),
      );
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Chargement impossible');
    } finally {
      setLoading(false);
    }
  }, [userId, unreadMessages]);

  useEffect(() => {
     
    clearHonks();
     
    clearFriendRequests();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [clearHonks, clearFriendRequests, load, honksVersion, friendsVersion]);

  async function respond(id: string, action: 'accept' | 'decline') {
    try {
      await api.patch(`/friends/requests/${id}`, { action });
      setRequests((prev) => prev.filter((r) => r.id !== id));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Réponse non envoyée, réessaie');
    }
  }

  const empty = !error && requests.length === 0 && pendingHonks.length === 0 && unreadConvos.length === 0;

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} accessibilityRole="button" accessibilityLabel="Retour">
          <Ionicons name="arrow-back" size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <HText variant="sectionTitle" color={colors.textPrimary}>Notifications</HText>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {loading && <ActivityIndicator color={colors.accent} style={{ marginTop: spacing.lg }} />}
        {error && (
          <HText variant="label" color={colors.danger} accessibilityRole="alert">{error}</HText>
        )}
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
                  {h.from.name} te propose {h.game}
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
            {unreadConvos.map((c) => (
              <TouchableOpacity
                key={c.friendId}
                style={styles.row}
                onPress={() => router.push({ pathname: '/(app)/conversation/[userId]', params: { userId: c.friendId, name: c.name, avatarUrl: c.avatarUrl ?? '' } } as any)}
              >
                <HAvatar uri={c.avatarUrl} size={40} />
                <View style={styles.rowText}>
                  <HText variant="body" color={colors.textPrimary}>{c.name}</HText>
                  <HText variant="caption" color={colors.textMuted}>{c.count} message{c.count > 1 ? 's' : ''} non lu{c.count > 1 ? 's' : ''}</HText>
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

      <BottomNavBar activeTab="home" />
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
