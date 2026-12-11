import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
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
import { FlockCard } from '../components/molecules/FlockCard';
import { FlockSheet } from '../components/molecules/FlockSheet';
import { useNotifStore } from '../store/notifs';
import { AddFriendSheet } from '../components/molecules/AddFriendSheet';
import { BottomNavBar } from '../components/molecules/BottomNavBar';
import { api } from '../lib/api';
import type { ApiFriendDto, ApiFriendRequestDto, ApiFlockDto } from '../lib/api-types';

function friendName(f: ApiFriendDto | ApiFriendRequestDto['requester']) {
  return `${f.firstName} ${f.lastName}`;
}

function apiStatusToLocal(s: string): 'online' | 'away' | 'offline' {
  if (s === 'ONLINE') return 'online';
  if (s === 'AWAY') return 'away';
  return 'offline';
}

const TAB_LABELS = ['AMIS', 'FLOCKS'];

export function FriendsScreen() {
  const unreadMessages = useNotifStore((s) => s.unreadMessages);
  const friendStatuses = useNotifStore((s) => s.friendStatuses);
  const friendsReloadKey = useNotifStore((s) => s.friendsReloadKey);
  const [tabIdx, setTabIdx] = useState(0);
  const [selectedFriend, setSelectedFriend] = useState<FriendListItem | null>(null);
  const [query, setQuery]                   = useState('');

  const [friendRequests, setFriendRequests] = useState<FriendRequest[]>([]);
  const [friendsOnline, setFriendsOnline]   = useState<FriendListItem[]>([]);
  const [friendsOffline, setFriendsOffline] = useState<FriendListItem[]>([]);
  const [allFriends, setAllFriends]         = useState<FriendListItem[]>([]);

  const [flocks, setFlocks]               = useState<ApiFlockDto[]>([]);
  const [flockSheetOpen, setFlockSheetOpen] = useState(false);
  const [editFlock, setEditFlock]           = useState<ApiFlockDto | null>(null);

  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [showAllOffline, setShowAllOffline] = useState(false);

  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [friends, requests, flockList] = await Promise.all([
          api.get<ApiFriendDto[]>('/friends'),
          api.get<ApiFriendRequestDto[]>('/friends/requests/received'),
          api.get<ApiFlockDto[]>('/flocks'),
        ]);
        if (cancelled) return;

        const toListItem = (f: ApiFriendDto): FriendListItem => ({
          id: f.userId,
          friendshipId: f.friendshipId,
          name: friendName(f),
          status: apiStatusToLocal(f.status),
          avatarUrl: f.avatarUrl,
          currentGame: null,
        });

        const items = friends.map(toListItem);
        setAllFriends(items);
        setFriendsOnline(friends.filter((f) => f.status !== 'OFFLINE').map(toListItem));
        setFriendsOffline(friends.filter((f) => f.status === 'OFFLINE').map(toListItem));
        setFlocks(flockList);
        setFriendRequests(
          requests.map((r): FriendRequest => ({
            id: r.id,
            name: friendName(r.requester),
            avatarUrl: r.requester.avatarUrl,
            status: 'pending',
          })),
        );
      } catch {
        // keep empty
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [reloadKey, friendsReloadKey]);

  useEffect(() => {
    if (!Object.keys(friendStatuses).length) return;
    const toStatus = (s: string): 'online' | 'away' | 'offline' =>
      s === 'ONLINE' ? 'online' : s === 'AWAY' ? 'away' : 'offline';
    setFriendsOnline((prev) =>
      prev.map((f) => (friendStatuses[f.id] ? { ...f, status: toStatus(friendStatuses[f.id]) } : f)),
    );
    setFriendsOffline((prev) =>
      prev.map((f) => (friendStatuses[f.id] ? { ...f, status: toStatus(friendStatuses[f.id]) } : f)),
    );
  }, [friendStatuses]);

  useEffect(() => {
    setShowAllOffline(false);
  }, [reloadKey, friendsReloadKey]);

  const respondRequest = async (id: string, action: 'accept' | 'decline') => {
    try {
      await api.patch(`/friends/requests/${id}`, { action });
      if (action === 'accept') {
        setFriendRequests((prev) => prev.filter((r) => r.id !== id));
        setReloadKey((k) => k + 1);
      } else {
        setFriendRequests((prev) => prev.filter((r) => r.id !== id));
      }
    } catch {
      // silent
    }
  };

  const matchesQuery    = (f: FriendListItem) => !query || f.name.toLowerCase().includes(query.toLowerCase());
  const onlineFiltered  = friendsOnline.filter(matchesQuery);
  const offlineFiltered = friendsOffline.filter(matchesQuery);
  const visibleOffline  = showAllOffline ? offlineFiltered : offlineFiltered.slice(0, 3);
  const hiddenCount     = offlineFiltered.length - 3;

  const openCreateFlock = () => { setEditFlock(null); setFlockSheetOpen(true); };
  const openEditFlock   = (f: ApiFlockDto) => { setEditFlock(f); setFlockSheetOpen(true); };

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <HScreenHeader
        title="Amis"
        right={
          tabIdx === 0 ? (
            <HButton variant="primary" size="auto" icon="add" label="AJOUTER" onPress={() => setAddSheetOpen(true)} />
          ) : (
            <HButton variant="primary" size="auto" icon="add" label="FLOCK" onPress={openCreateFlock} />
          )
        }
      />

      <View style={styles.tabs}>
        <HSegmentedControl tabs={TAB_LABELS} activeIndex={tabIdx} onSelect={setTabIdx} />
      </View>

      {tabIdx === 0 ? (
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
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
                onPress={() => {}}
              />
            ))}
          </View>

          <View style={styles.section}>
            <HSectionHeader title="EN LIGNE" badge={`${friendsOnline.length}`} />
            {onlineFiltered.map((f) => (
              <FriendRow key={f.id} friend={f} onPress={() => setSelectedFriend(f)} unread={unreadMessages[f.id] ?? 0} />
            ))}
          </View>

          <View style={styles.section}>
            <HSectionHeader title="HORS LIGNE" badge={`${offlineFiltered.length}`} />
            {visibleOffline.map((f) => (
              <FriendRow key={f.id} friend={f} onPress={() => setSelectedFriend(f)} unread={unreadMessages[f.id] ?? 0} />
            ))}
            {!showAllOffline && hiddenCount > 0 && (
              <TouchableOpacity style={styles.moreRow} onPress={() => setShowAllOffline(true)}>
                <HText variant="label" color={colors.textMuted}>+ {hiddenCount} autres</HText>
              </TouchableOpacity>
            )}
          </View>
        </ScrollView>
      ) : (
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {flocks.length === 0 ? (
            <View style={styles.emptyFlocks}>
              <HText variant="label" color={colors.textMuted}>{'Aucun flock pour l\'instant'}</HText>
              <HButton variant="ghost" size="auto" label="Creer un flock" onPress={openCreateFlock} />
            </View>
          ) : (
            <View style={styles.section}>
              {flocks.map((fl) => (
                <FlockCard key={fl.id} flock={fl} onPress={() => openEditFlock(fl)} />
              ))}
            </View>
          )}
        </ScrollView>
      )}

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
        onRemoved={() => { setSelectedFriend(null); setReloadKey((k) => k + 1); }}
      />

      <FlockSheet
        visible={flockSheetOpen}
        flock={editFlock}
        friends={allFriends}
        onClose={() => setFlockSheetOpen(false)}
        onSaved={(updated) => {
          setFlocks((prev) => {
            const idx = prev.findIndex((f) => f.id === updated.id);
            return idx >= 0 ? prev.map((f) => f.id === updated.id ? updated : f) : [...prev, updated];
          });
        }}
        onDeleted={() => {
          if (editFlock) setFlocks((prev) => prev.filter((f) => f.id !== editFlock.id));
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root:         { flex: 1, backgroundColor: colors.bg },
  tabs:         { paddingHorizontal: spacing.xl, paddingVertical: spacing.md },
  scroll:       { flex: 1 },
  content:      { padding: spacing.xl, gap: spacing.xxl, paddingBottom: 100 },
  section:      { gap: spacing.lg },
  emptyFlocks:  { alignItems: 'center', paddingTop: spacing.xxl, gap: spacing.lg },
  moreRow:      { paddingTop: spacing.md, alignItems: 'center' },
  addResultRow: {
    flexDirection:  'row',
    alignItems:     'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
  },
});
