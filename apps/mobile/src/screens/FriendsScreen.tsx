import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { colors, spacing } from '../design/tokens';
import { HText } from '../components/atoms/HText';
import { HButton } from '../components/atoms/HButton';
import { HSearchInput } from '../components/atoms/HSearchInput';
import { HSectionHeader } from '../components/atoms/HSectionHeader';
import { HSegmentedControl } from '../components/atoms/HSegmentedControl';
import { HScreenHeader } from '../components/molecules/HScreenHeader';
import { FriendRow, type FriendListItem } from '../components/molecules/FriendRow';
import { FriendRequestCard, type FriendRequest } from '../components/molecules/FriendRequestCard';
import { FriendProfileSheet } from '../components/molecules/FriendProfileSheet';
import { AddFriendSheet } from '../components/molecules/AddFriendSheet';
import { FlockCard } from '../components/molecules/FlockCard';
import { FlockSheet } from '../components/molecules/FlockSheet';
import { BottomNavBar } from '../components/molecules/BottomNavBar';
import { api } from '../lib/api';
import { useNotifStore } from '../store/notifs';
import type { ApiFriendDto, ApiFriendRequestDto, ApiFlockDto, ApiConversationDto } from '../lib/api-types';
import { toUiStatus, type ApiUserStatus } from '../lib/user-status';
import { HAvatar } from '../components/atoms/HAvatar';

function formatConvTime(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfYesterday = new Date(startOfToday.getTime() - 86400000);
  const dow = startOfToday.getDay();
  const isoOffset = dow === 0 ? 6 : dow - 1;
  const startOfWeek = new Date(startOfToday.getTime() - isoOffset * 86400000);
  if (d >= startOfToday) return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (d >= startOfYesterday) return 'hier';
  if (d >= startOfWeek) {
    const days = ['dim', 'lun', 'mar', 'mer', 'jeu', 'ven', 'sam'];
    return days[d.getDay()];
  }
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}

const TABS = ['AMIS', 'FLOCKS', 'MESSAGES'];

export function FriendsScreen() {
  const [tabIdx, setTabIdx]                 = useState(0);
  const [selectedFriend, setSelectedFriend] = useState<FriendListItem | null>(null);
  const [query, setQuery]                   = useState('');
  const [error, setError]                   = useState<string | null>(null);
  const friendsVersion  = useNotifStore((s) => s.friendsVersion);
  const unreadMessages  = useNotifStore((s) => s.unreadMessages);
  const messagesVersion = useNotifStore((s) => s.messagesVersion);
  const messageBadge    = useNotifStore((s) => Object.values(s.unreadMessages).reduce((a, b) => a + b, 0));

  const [friendRequests, setFriendRequests] = useState<FriendRequest[]>([]);
  const [friendsOnline, setFriendsOnline]   = useState<FriendListItem[]>([]);
  const [friendsOffline, setFriendsOffline] = useState<FriendListItem[]>([]);
  const [flocks, setFlocks]                 = useState<ApiFlockDto[]>([]);
  const [allFriends, setAllFriends]         = useState<FriendListItem[]>([]);

  const [loading, setLoading]             = useState(true);
  const [addSheetOpen, setAddSheetOpen]   = useState(false);
  const [showAllOffline, setShowAllOffline] = useState(false);
  const [flockSheet, setFlockSheet]        = useState<{ flock: ApiFlockDto | null } | null>(null);

  const [conversations, setConversations]   = useState<ApiConversationDto[]>([]);
  const [convsLoading, setConvsLoading]     = useState(false);
  const [convsError, setConvsError]         = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [friends, requests, flocksData] = await Promise.all([
          api.get<ApiFriendDto[]>('/friends'),
          api.get<ApiFriendRequestDto[]>('/friends/requests/received'),
          api.get<ApiFlockDto[]>('/flocks'),
        ]);
        if (cancelled) return;

        const toListItem = (f: ApiFriendDto): FriendListItem => ({
          id:           f.userId,
          friendshipId: f.friendshipId,
          name:         f.username,
          status:       toUiStatus(f.status as ApiUserStatus),
          avatarUrl:    f.avatarUrl,
          currentGame:  null,
          unread:       unreadMessages[f.userId] ?? 0,
        });

        const list = friends.map(toListItem);
        setAllFriends(list);
        setFriendsOnline(list.filter((f) => f.status !== 'offline'));
        setFriendsOffline(list.filter((f) => f.status === 'offline'));
        setFriendRequests(
          requests.map((r): FriendRequest => ({
            id:        r.id,
            name:      r.requester.username,
            avatarUrl: r.requester.avatarUrl,
            status:    'pending',
          })),
        );
        setFlocks(flocksData);
        setError(null);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Chargement impossible');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [friendsVersion]);

  useEffect(() => {
    if (tabIdx !== 2) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setConvsLoading(true);
    setConvsError(null);
    api.get<ApiConversationDto[]>('/messages/conversations')
      .then(setConversations)
      .catch((e: unknown) => setConvsError(e instanceof Error ? e.message : 'Chargement impossible'))
      .finally(() => setConvsLoading(false));
  }, [tabIdx, messagesVersion]);

  const respondRequest = async (id: string, action: 'accept' | 'decline') => {
    try {
      await api.patch(`/friends/requests/${id}`, { action });
      setFriendRequests((prev) =>
        prev.map((r) => (r.id === id ? { ...r, status: action === 'accept' ? 'accepted' : 'declined' } : r)),
      );
      if (action === 'accept') useNotifStore.getState().friendsChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Réponse non envoyée, réessaie');
    }
  };

  const removeFriend = async (friend: FriendListItem) => {
    try {
      await api.delete(`/friends/${friend.friendshipId}`);
      setSelectedFriend(null);
      useNotifStore.getState().friendsChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Impossible de retirer cet ami');
    }
  };

  const matchesQuery    = (f: FriendListItem) => !query || f.name.toLowerCase().includes(query.toLowerCase());
  const onlineFiltered  = friendsOnline.filter(matchesQuery);
  const offlineFiltered = friendsOffline.filter(matchesQuery);
  const visibleOffline  = showAllOffline ? offlineFiltered : offlineFiltered.slice(0, 3);
  const hiddenCount     = offlineFiltered.length - 3;

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <HScreenHeader
        title="Social"
        right={
          tabIdx === 0 ? (
            <HButton variant="primary" size="auto" icon="add" label="AJOUTER" onPress={() => setAddSheetOpen(true)} />
          ) : tabIdx === 1 ? (
            <HButton variant="primary" size="auto" icon="add" label="FLOCK" onPress={() => setFlockSheet({ flock: null })} />
          ) : null
        }
      />

      <View style={styles.tabs}>
        <HSegmentedControl tabs={TABS} activeIndex={tabIdx} onSelect={setTabIdx} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {error && (
          <HText variant="label" color={colors.danger} accessibilityRole="alert">{error}</HText>
        )}

        {loading && (
          <ActivityIndicator size="large" color={colors.textMuted} style={{ marginTop: spacing.xxl }} />
        )}

        {tabIdx === 0 ? (
          <>
            <HSearchInput placeholder="Rechercher un ami .." value={query} onChangeText={setQuery} />

            <View style={styles.section}>
              <HSectionHeader
                title="DEMANDES"
                badge={friendRequests.length > 0 ? String(friendRequests.length) : undefined}
              />
              {friendRequests.map((r) => (
                <FriendRequestCard
                  key={r.id}
                  request={r}
                  onAccept={() => void respondRequest(r.id, 'accept')}
                  onDecline={() => void respondRequest(r.id, 'decline')}

                />
              ))}
            </View>

            <View style={styles.section}>
              <HSectionHeader title="EN LIGNE" badge={`${friendsOnline.length}`} />
              {onlineFiltered.map((f) => (
                <FriendRow
                  key={f.id}
                  friend={{ ...f, unread: unreadMessages[f.id] ?? 0 }}
                  onPress={() => setSelectedFriend(f)}
                />
              ))}
            </View>

            <View style={styles.section}>
              <HSectionHeader title="HORS LIGNE" badge={`${offlineFiltered.length}`} />
              {visibleOffline.map((f) => (
                <FriendRow key={f.id} friend={{ ...f, unread: unreadMessages[f.id] ?? 0 }} onPress={() => setSelectedFriend(f)} />
              ))}
              {!showAllOffline && hiddenCount > 0 && (
                <TouchableOpacity style={styles.moreRow} onPress={() => setShowAllOffline(true)}>
                  <HText variant="label" color={colors.textMuted}>+ {hiddenCount} autres</HText>
                </TouchableOpacity>
              )}
            </View>
          </>
        ) : tabIdx === 1 ? (
          <View style={styles.section}>
            {flocks.length === 0 ? (
              <HText variant="label" color={colors.textMuted} style={styles.empty}>
                {'Aucun flock, appuie sur + pour en créer un'}
              </HText>
            ) : (
              flocks.map((fl) => (
                <FlockCard
                  key={fl.id}
                  flock={fl}
                  onPress={() => setFlockSheet({ flock: fl })}
                />
              ))
            )}
          </View>
        ) : (
          <View style={styles.section}>
            {convsLoading ? (
              <ActivityIndicator color={colors.accent} style={{ marginTop: spacing.xxl }} />
            ) : convsError ? (
              <HText variant="label" color={colors.danger} accessibilityRole="alert" style={styles.empty}>{convsError}</HText>
            ) : conversations.length === 0 ? (
              <HText variant="label" color={colors.textMuted} style={styles.empty}>Aucune conversation</HText>
            ) : (
              conversations.map((c) => (
                <TouchableOpacity
                  key={c.userId}
                  style={styles.convRow}
                  onPress={() => router.push({ pathname: '/(app)/conversation/[userId]', params: { userId: c.userId, name: c.username, avatarUrl: c.avatarUrl ?? '' } } as any)}
                  activeOpacity={0.8}
                >
                  <HAvatar uri={c.avatarUrl} size={40} />
                  <View style={styles.convInfo}>
                    <HText variant="body" color={colors.textPrimary} style={styles.convName}>{c.username}</HText>
                    <HText variant="caption" color={colors.textMuted} numberOfLines={1}>{c.lastMessage}</HText>
                  </View>
                  <View style={styles.convRight}>
                    <HText variant="caption" color={colors.textMuted}>
                      {formatConvTime(c.lastMessageAt)}
                    </HText>
                    {c.unreadCount > 0 && (
                      <View style={styles.unreadBadge}>
                        <HText variant="caption" color={colors.textOnAccent} style={styles.unreadText}>{c.unreadCount}</HText>
                      </View>
                    )}
                  </View>
                </TouchableOpacity>
              ))
            )}
          </View>
        )}
      </ScrollView>

      <BottomNavBar activeTab="friends" messageBadge={messageBadge} />

      <AddFriendSheet
        visible={addSheetOpen}
        onClose={() => setAddSheetOpen(false)}
        onAdded={() => setAddSheetOpen(false)}
      />

      <FriendProfileSheet
        friend={selectedFriend}
        visible={selectedFriend !== null}
        onClose={() => setSelectedFriend(null)}
        onMessage={() => {
          if (!selectedFriend) return;
          const { id, name, avatarUrl } = selectedFriend;
          setSelectedFriend(null);
          setTimeout(() => {
            router.push({ pathname: '/(app)/conversation/[userId]', params: { userId: id, name, avatarUrl: avatarUrl ?? '' } } as any);
          }, 300);
        }}
        onRemove={() => { if (selectedFriend) void removeFriend(selectedFriend); }}
      />

      {flockSheet !== null && (
        <FlockSheet
          visible={flockSheet !== null}
          flock={flockSheet?.flock ?? null}
          friends={allFriends}
          onClose={() => setFlockSheet(null)}
          onSaved={(fl) => {
            setFlocks((prev) => {
              const idx = prev.findIndex((f) => f.id === fl.id);
              return idx >= 0 ? prev.map((f) => (f.id === fl.id ? fl : f)) : [...prev, fl];
            });
            setFlockSheet(null);
          }}
          onDeleted={() => {
            if (flockSheet?.flock) {
              const id = flockSheet.flock.id;
              setFlocks((prev) => prev.filter((f) => f.id !== id));
            }
            setFlockSheet(null);
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root:    { flex: 1, backgroundColor: colors.bg },
  tabs:    { paddingHorizontal: spacing.xl, paddingTop: spacing.md },
  scroll:  { flex: 1 },
  content: { padding: spacing.xl, gap: spacing.xxl, paddingBottom: 100 },
  section: { gap: spacing.lg },
  moreRow: { paddingTop: spacing.md, alignItems: 'center' },
  empty:   { textAlign: 'center', paddingVertical: spacing.xl },
  convRow: {
    flexDirection:   'row',
    alignItems:      'center',
    gap:             spacing.md,
    backgroundColor: colors.surface,
    borderRadius:    10,
    padding:         spacing.md,
    borderWidth:     1,
    borderColor:     colors.border,
  },
  convInfo:  { flex: 1, gap: 2 },
  convName:  { fontFamily: 'Syne_700Bold', fontSize: 14 },
  convRight: { alignItems: 'flex-end', minWidth: 36, gap: 4 },
  unreadBadge: {
    backgroundColor: colors.accent,
    borderRadius:    10,
    minWidth:        20,
    height:          20,
    alignItems:      'center',
    justifyContent:  'center',
    paddingHorizontal: 4,
  },
  unreadText: { fontSize: 11, fontFamily: 'Syne_700Bold' },
});
