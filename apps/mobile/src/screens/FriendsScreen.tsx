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
import type { ApiFriendDto, ApiFriendRequestDto, ApiFlockDto } from '../lib/api-types';
import { toUiStatus, type ApiUserStatus } from '../lib/user-status';
import { fullName } from '../lib/format';

const TABS = ['AMIS', 'FLOCKS'];

export function FriendsScreen() {
  const [tabIdx, setTabIdx]                 = useState(0);
  const [selectedFriend, setSelectedFriend] = useState<FriendListItem | null>(null);
  const [query, setQuery]                   = useState('');
  const [error, setError]                   = useState<string | null>(null);
  const friendsVersion  = useNotifStore((s) => s.friendsVersion);
  const unreadMessages  = useNotifStore((s) => s.unreadMessages);

  const [friendRequests, setFriendRequests] = useState<FriendRequest[]>([]);
  const [friendsOnline, setFriendsOnline]   = useState<FriendListItem[]>([]);
  const [friendsOffline, setFriendsOffline] = useState<FriendListItem[]>([]);
  const [flocks, setFlocks]                 = useState<ApiFlockDto[]>([]);
  const [allFriends, setAllFriends]         = useState<FriendListItem[]>([]);

  const [loading, setLoading]             = useState(true);
  const [addSheetOpen, setAddSheetOpen]   = useState(false);
  const [showAllOffline, setShowAllOffline] = useState(false);
  const [flockSheet, setFlockSheet]        = useState<{ flock: ApiFlockDto | null } | null>(null);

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
          name:         fullName(f),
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
            name:      fullName(r.requester),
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

  // update unread badges live without full reload
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFriendsOnline((prev) => prev.map((f) => ({ ...f, unread: unreadMessages[f.id] ?? 0 })));
     
    setFriendsOffline((prev) => prev.map((f) => ({ ...f, unread: unreadMessages[f.id] ?? 0 })));
  }, [unreadMessages]);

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
        title="Amis"
        right={
          tabIdx === 0 ? (
            <HButton variant="primary" size="auto" icon="add" label="AJOUTER" onPress={() => setAddSheetOpen(true)} />
          ) : (
            <HButton variant="primary" size="auto" icon="add" label="FLOCK" onPress={() => setFlockSheet({ flock: null })} />
          )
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
                  friend={f}
                  onPress={() => setSelectedFriend(f)}
                />
              ))}
            </View>

            <View style={styles.section}>
              <HSectionHeader title="HORS LIGNE" badge={`${offlineFiltered.length}`} />
              {visibleOffline.map((f) => (
                <FriendRow key={f.id} friend={f} onPress={() => setSelectedFriend(f)} />
              ))}
              {!showAllOffline && hiddenCount > 0 && (
                <TouchableOpacity style={styles.moreRow} onPress={() => setShowAllOffline(true)}>
                  <HText variant="label" color={colors.textMuted}>+ {hiddenCount} autres</HText>
                </TouchableOpacity>
              )}
            </View>
          </>
        ) : (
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
        )}
      </ScrollView>

      <BottomNavBar activeTab="friends" />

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
});
