import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useAuthStore } from '../store/auth';
import { useNotifStore } from '../store/notifs';
import { colors, spacing } from '../design/tokens';
import { TopAppBar } from '../components/molecules/TopAppBar';
import { HonkBanner } from '../components/molecules/HonkBanner';
import { HonkCard } from '../components/molecules/HonkCard';
import { SessionCard, SessionData } from '../components/molecules/SessionCard';
import { FriendAvatar } from '../components/molecules/FriendAvatar';
import { BottomNavBar } from '../components/molecules/BottomNavBar';
import { HSectionHeader } from '../components/atoms/HSectionHeader';
import { api } from '../lib/api';
import type { AllReceivedHonk, OnlineFriendAvatar } from '../data/helpers';
import type { ApiGameDto, ApiFriendDto, ApiHonkDto, ApiSessionDto } from '../lib/api-types';

function friendName(f: ApiFriendDto) {
  return `${f.firstName} ${f.lastName}`;
}

function apiStatusToLocal(s: string): 'online' | 'away' | 'offline' {
  if (s === 'ONLINE') return 'online';
  if (s === 'AWAY') return 'away';
  return 'offline';
}

function mapHonks(
  honks: ApiHonkDto[],
  friendMap: Map<string, ApiFriendDto>,
  gameMap: Map<number, ApiGameDto>,
  userId: string | undefined,
): AllReceivedHonk[] {
  return honks.flatMap((honk) => {
    const myRecipient = honk.recipients.find((r) => r.userId === userId);
    if (!myRecipient) return [];
    const creator = friendMap.get(honk.creatorId);
    const game = gameMap.get(honk.gameId);
    const createdMs = new Date(honk.createdAt).getTime();
    const expiresMs = new Date(honk.expiresAt).getTime();
    const agoMin = Math.round((Date.now() - createdMs) / 60000);
    const sentAt = agoMin < 60 ? `${agoMin} min` : `${Math.round(agoMin / 60)}h`;
    const expiresInMin = Math.max(0, Math.round((expiresMs - Date.now()) / 60000));
    return [{
      id: honk.id,
      from: {
        id: honk.creatorId,
        name: creator ? friendName(creator) : honk.creatorId.slice(0, 8),
        avatarUrl: creator?.avatarUrl ?? null,
      },
      game: game?.name ?? '?',
      sentAt,
      expiresInMin,
      response: myRecipient.response as 'PENDING' | 'ACCEPTED' | 'DECLINED',
    }];
  });
}

export function DashboardScreen() {
  const user = useAuthStore((s) => s.user);
  const unreadHonks = useNotifStore((s) => s.unreadHonks);
  const pendingFriendRequests = useNotifStore((s) => s.pendingFriendRequests);
  const unreadMessages = useNotifStore((s) => s.unreadMessages);
  const unreadMsgTotal = Object.values(unreadMessages).reduce((a, b) => a + b, 0);
  const notifCount = unreadHonks + pendingFriendRequests + unreadMsgTotal;

  const [receivedHonks, setReceivedHonks] = useState<AllReceivedHonk[]>([]);
  const [activeSessions, setActiveSessions] = useState<SessionData[]>([]);
  const [onlineFriends, setOnlineFriends] = useState<OnlineFriendAvatar[]>([]);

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
        const friendMap = new Map(friends.map((f) => [f.userId, f]));

        const mapped = mapHonks(honks, friendMap, gameMap, user?.id);

        const mappedSessions: SessionData[] = sessions.map((s) => {
          const game = gameMap.get(s.gameId);
          return {
            id: s.id,
            game: game?.name ?? '?',
            coverUrl: game?.coverUrl ?? null,
            players: s.participants.map((p) => ({ id: p.userId, role: p.role })),
          };
        });

        const mappedFriends: OnlineFriendAvatar[] = friends
          .filter((f) => f.status === 'ONLINE' || f.status === 'AWAY')
          .map((f) => ({
            id: f.userId,
            name: friendName(f),
            status: apiStatusToLocal(f.status),
            avatarUrl: f.avatarUrl,
          }));

        setReceivedHonks(mapped);
        setActiveSessions(mappedSessions);
        setOnlineFriends(mappedFriends);
      } catch {
        // keep empty arrays on error
      }
    }

    void load();
    return () => { cancelled = true; };
  }, [user?.id]);

  useEffect(() => {
    if (!unreadHonks) return;
    void (async () => {
      try {
        const [honks, friends, games] = await Promise.all([
          api.get<ApiHonkDto[]>('/honks/received'),
          api.get<ApiFriendDto[]>('/friends'),
          api.get<ApiGameDto[]>('/games'),
        ]);
        const friendMap = new Map(friends.map((f) => [f.userId, f]));
        const gameMap = new Map(games.map((g) => [g.igdbId, g]));
        setReceivedHonks(mapHonks(honks, friendMap, gameMap, user?.id));
      } catch { /* silent */ }
    })();
  }, [unreadHonks, user?.id]);

  const friendStatuses = useNotifStore((s) => s.friendStatuses);
  useEffect(() => {
    if (!Object.keys(friendStatuses).length) return;
    setOnlineFriends((prev) =>
      prev.map((f) =>
        friendStatuses[f.id]
          ? { ...f, status: apiStatusToLocal(friendStatuses[f.id]) }
          : f,
      ),
    );
  }, [friendStatuses]);

  const lastSessionEvent = useNotifStore((s) => s.lastSessionEvent);
  useEffect(() => {
    if (!lastSessionEvent) return;
    void (async () => {
      try {
        const sessions = await api.get<ApiSessionDto[]>('/sessions');
        const games = await api.get<ApiGameDto[]>('/games');
        const gameMap = new Map(games.map((g: ApiGameDto) => [g.igdbId, g]));
        const mappedSessions: SessionData[] = sessions.map((s: ApiSessionDto) => {
          const game = gameMap.get(s.gameId);
          return {
            id: s.id,
            game: game?.name ?? '?',
            coverUrl: game?.coverUrl ?? null,
            players: s.participants.map((p) => ({ id: p.userId, role: p.role })),
          };
        });
        setActiveSessions(mappedSessions);
      } catch { /* silent */ }
    })();
  }, [lastSessionEvent]);

  const respondHonk = async (honkId: string, action: 'accept' | 'decline') => {
    setReceivedHonks((prev) =>
      prev.map((h) =>
        h.id === honkId
          ? { ...h, response: action === 'accept' ? 'ACCEPTED' : 'DECLINED' }
          : h,
      ),
    );
    try {
      await api.patch(`/honks/${honkId}/respond`, { action });
    } catch {
      setReceivedHonks((prev) =>
        prev.map((h) => (h.id === honkId ? { ...h, response: 'PENDING' as const } : h)),
      );
    }
  };

  const leaveSession = async (sessionId: string) => {
    const session = activeSessions.find((s) => s.id === sessionId);
    const isHost = session?.players.some((p) => p.id === user?.id && p.role === 'HOST');
    const endpoint = isHost
      ? `/sessions/${sessionId}/disband`
      : `/sessions/${sessionId}/leave`;
    try {
      await api.delete(endpoint);
      setActiveSessions((prev) => prev.filter((s) => s.id !== sessionId));
    } catch { /* silent */ }
  };

  const pendingHonks = receivedHonks.filter((h) => h.response === 'PENDING');

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <TopAppBar
        userName={user ? `${user.firstName} ${user.lastName}` : ''}
        avatarUri={user?.avatarUrl}
        notificationCount={notifCount}
        onBellPress={() => router.push('/(app)/notifications' as any)}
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
            onAction={() => router.push('/(app)/honks' as any)}
          />
          {pendingHonks.map((honk) => (
            <HonkCard
              key={honk.id}
              honk={honk}
              onAccept={() => void respondHonk(honk.id, 'accept')}
              onDecline={() => void respondHonk(honk.id, 'decline')}
            />
          ))}
        </View>

        <View style={styles.section}>
          <HSectionHeader title="SESSIONS ACTIVES" action="Voir tout" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.breakout} contentContainerStyle={styles.sessionsRow}>
            {activeSessions.map((s) => (
              <SessionCard key={s.id} session={s} onLeave={() => void leaveSession(s.id)} />
            ))}
          </ScrollView>
        </View>

        <View style={styles.section}>
          <HSectionHeader title="AMIS EN LIGNE" badge={`${onlineFriends.filter((f) => f.status === 'online').length} EN LIGNE`} />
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
        </View>
      </ScrollView>

      <BottomNavBar activeTab="home" honkBadge={pendingHonks.length} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root:        { flex: 1, backgroundColor: colors.bg },
  scroll:      { flex: 1 },
  content:     { padding: spacing.xl, gap: spacing.xl },
  section:     { gap: spacing.md },
  breakout:    { marginHorizontal: -spacing.xl },
  sessionsRow: { gap: spacing.md, paddingHorizontal: spacing.xl },
  friendsRow:  { gap: spacing.xl, paddingVertical: spacing.sm },
});
