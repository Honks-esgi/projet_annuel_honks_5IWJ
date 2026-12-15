import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useAuthStore } from '../store/auth';
import { useNotifStore } from '../store/notifs';
import { colors, spacing } from '../design/tokens';
import { TopAppBar } from '../components/molecules/TopAppBar';
import { HonkBanner } from '../components/molecules/HonkBanner';
import { HonkCard } from '../components/molecules/HonkCard';
import { SessionCard, SessionData } from '../components/molecules/SessionCard';
import { FriendAvatar, type FriendItem } from '../components/molecules/FriendAvatar';
import { HSectionHeader } from '../components/atoms/HSectionHeader';
import { HText } from '../components/atoms/HText';
import { api } from '../lib/api';
import { toReceivedHonks, type ReceivedHonk } from '../lib/honks';
import { toUiStatus, type ApiUserStatus } from '../lib/user-status';
import type { ApiGameDto, ApiFriendDto, ApiHonkDto, ApiSessionDto } from '../lib/api-types';

export function DashboardScreen() {
  const { width: windowWidth } = useWindowDimensions();
  const sessionCardWidth = (count: number) =>
    count <= 1
      ? Math.max(280, windowWidth - spacing.xl * 2)
      : Math.max(300, Math.round(windowWidth * 0.84));
  const user = useAuthStore((s) => s.user);
  const unreadHonks = useNotifStore((s) => s.unreadHonks);
  const unreadSessionMessages = useNotifStore((s) => s.unreadSessionMessages);
  const pendingFriendRequests = useNotifStore((s) => s.pendingFriendRequests);
  const honksVersion = useNotifStore((s) => s.honksVersion);
  const friendsVersion = useNotifStore((s) => s.friendsVersion);
  const sessionsVersion = useNotifStore((s) => s.sessionsVersion);
  const notifCount = unreadHonks + pendingFriendRequests;

  const [loading, setLoading] = useState(true);
  const [receivedHonks, setReceivedHonks] = useState<ReceivedHonk[]>([]);
  const [activeSessions, setActiveSessions] = useState<SessionData[]>([]);
  const [onlineFriends, setOnlineFriends] = useState<FriendItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [respondingId, setRespondingId] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const [friends, honks, sessions, games] = await Promise.all([
          api.get<ApiFriendDto[]>('/friends'),
          api.get<ApiHonkDto[]>('/honks/received'),
          api.get<ApiSessionDto[]>('/sessions'),
          api.get<ApiGameDto[]>('/games'),
        ]);

        if (cancelled) return;

        const gameMap = new Map(games.map((g) => [g.igdbId, g]));
        const mapped = toReceivedHonks(honks, user?.id ?? '', { friends });

        const mappedSessions: SessionData[] = sessions.map((s) => ({
          id: s.id,
          game: s.gameName || (gameMap.get(s.gameId)?.name ?? '?'),
          coverUrl: s.gameCoverUrl ?? gameMap.get(s.gameId)?.coverUrl ?? null,
          startedAt: s.startedAt,
          players: s.participants.map((p) => ({
            id: p.userId,
            role: p.role,
            avatarUrl: p.avatarUrl ?? null,
            username: p.username,
          })),
        }));

        const mappedFriends: FriendItem[] = friends
          .filter((f) => f.status === 'ONLINE' || f.status === 'AWAY')
          .map((f) => ({
            id: f.userId,
            name: f.username,
            status: toUiStatus(f.status as ApiUserStatus),
            avatarUrl: f.avatarUrl,
          }));

        setReceivedHonks(mapped);
        setActiveSessions(mappedSessions);
        setOnlineFriends(mappedFriends);
        setError(null);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Chargement impossible');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => { cancelled = true; };
    // socket events trigger a reload
  }, [user?.id, reloadKey, honksVersion, friendsVersion, sessionsVersion]);

  const respondHonk = async (honkId: string, action: 'accept' | 'decline') => {
    setRespondingId(honkId);
    setError(null);
    try {
      await api.patch(`/honks/${honkId}/respond`, { action });
      setReceivedHonks((prev) =>
        prev.map((h) =>
          h.id === honkId
            ? { ...h, response: action === 'accept' ? 'ACCEPTED' : 'DECLINED' }
            : h,
        ),
      );
      // accept may create a session
      setReloadKey((k) => k + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Réponse non envoyée, réessaie');
    } finally {
      setRespondingId(null);
    }
  };

  const leaveSession = (session: SessionData) => {
    const isHost = session.players.some((p) => p.id === user?.id && p.role === 'HOST');
    const title = isHost ? 'Terminer la session ?' : 'Quitter la session ?';
    const message = isHost
      ? 'Tu es l\'hôte. Quitter mettra fin à la session pour tous les joueurs.'
      : 'Es-tu sûr de vouloir quitter cette session ?';
    Alert.alert(title, message, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Quitter',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.delete(isHost ? `/sessions/${session.id}/disband` : `/sessions/${session.id}/leave`);
            setActiveSessions((prev) => prev.filter((s) => s.id !== session.id));
          } catch (e) {
            setError(e instanceof Error ? e.message : 'Impossible de quitter la session');
          }
        },
      },
    ]);
  };

  const pendingHonks = receivedHonks.filter((h) => h.response === 'PENDING');

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <TopAppBar
        userName={user?.username ?? ''}
        avatarUri={user?.avatarUrl}
        notificationCount={notifCount}
        onBellPress={() => router.push('/(app)/notifications' as any)}
        onAvatarPress={() => router.push('/(app)/edit-profile' as any)}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <HonkBanner onPress={() => router.push('/(app)/honk-wizard')} />

        <View style={styles.section}>
          <HSectionHeader
            title="HONKS REÇUS"
            badge={`${pendingHonks.length} EN ATTENTE`}
            action="TOUT VOIR"
            onAction={() => router.replace('/(app)/honks')}
          />
          {error && (
            <HText variant="label" color={colors.danger} accessibilityRole="alert">
              {error}
            </HText>
          )}
          {pendingHonks.map((honk) => (
            <HonkCard
              key={honk.id}
              honk={honk}
              disabled={respondingId === honk.id}
              onAccept={() => void respondHonk(honk.id, 'accept')}
              onDecline={() => void respondHonk(honk.id, 'decline')}
            />
          ))}
        </View>

        {loading && (
          <ActivityIndicator color={colors.accent} style={{ marginTop: spacing.lg }} />
        )}

        <View style={styles.section}>
          <HSectionHeader title="SESSIONS ACTIVES" />
          {!loading && activeSessions.length === 0 ? (
            <HText variant="label" color={colors.textMuted} style={styles.empty}>Aucune session active</HText>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.breakout} contentContainerStyle={styles.sessionsRow}>
              {activeSessions.map((s) => (
                <SessionCard
                  key={s.id}
                  session={{ ...s, unread: unreadSessionMessages[s.id] ?? 0 }}
                  width={sessionCardWidth(activeSessions.length)}
                  onLeave={() => leaveSession(s)}
                  onPress={() => router.push({
                    pathname: '/(app)/session/[sessionId]' as any,
                    params: { sessionId: s.id, gameName: s.game, gameCoverUrl: s.coverUrl ?? '', startedAt: s.startedAt ? String(s.startedAt) : '' },
                  })}
                />
              ))}
            </ScrollView>
          )}
        </View>

        <View style={styles.section}>
          <HSectionHeader title="AMIS EN LIGNE" badge={`${onlineFriends.filter((f) => f.status === 'online').length} EN LIGNE`} />
          {!loading && onlineFriends.length === 0 ? (
            <HText variant="label" color={colors.textMuted} style={styles.empty}>Aucun ami en ligne</HText>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.friendsRow}
            >
              {onlineFriends.map((f) => (
                <FriendAvatar key={f.id} friend={f} />
              ))}
              <FriendAvatar addButton onPress={() => router.push('/(app)/friends' as any)} />
            </ScrollView>
          )}
        </View>
      </ScrollView>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root:        { flex: 1, width: '100%', backgroundColor: colors.bg },
  scroll:      { flex: 1 },
  content:     { padding: spacing.xl, gap: spacing.xl },
  section:     { gap: spacing.md },
  breakout:    { marginHorizontal: -spacing.xl },
  sessionsRow: { gap: spacing.md, paddingHorizontal: spacing.xl },
  friendsRow:  { gap: spacing.xl, paddingVertical: spacing.sm },
  empty:       { textAlign: 'center', paddingVertical: spacing.md },
});
