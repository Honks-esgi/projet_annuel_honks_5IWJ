import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing } from '../design/tokens';
import { HText } from '../components/atoms/HText';
import { HButton } from '../components/atoms/HButton';
import { HSearchInput } from '../components/atoms/HSearchInput';
import { HSectionHeader } from '../components/atoms/HSectionHeader';
import { HScreenHeader } from '../components/molecules/HScreenHeader';
import { FriendRow, type FriendListItem } from '../components/molecules/FriendRow';
import { FriendRequestCard, type FriendRequest } from '../components/molecules/FriendRequestCard';
import { FriendProfileSheet } from '../components/molecules/FriendProfileSheet';
import { BottomNavBar } from '../components/molecules/BottomNavBar';
import { api } from '../lib/api';
import type { ApiFriendDto, ApiFriendRequestDto, ApiPublicUserDto } from '../lib/api-types';

function friendName(f: ApiFriendDto | ApiFriendRequestDto['requester']) {
  return `${f.firstName} ${f.lastName}`;
}

function apiStatusToLocal(s: string): 'online' | 'away' | 'offline' {
  if (s === 'ONLINE') return 'online';
  if (s === 'AWAY') return 'away';
  return 'offline';
}

export function FriendsScreen() {
  const [selectedFriend, setSelectedFriend] = useState<FriendListItem | null>(null);
  const [query, setQuery]                   = useState('');

  const [friendRequests, setFriendRequests] = useState<FriendRequest[]>([]);
  const [friendsOnline, setFriendsOnline]   = useState<FriendListItem[]>([]);
  const [friendsOffline, setFriendsOffline] = useState<FriendListItem[]>([]);

  const [addMode, setAddMode]       = useState(false);
  const [addQuery, setAddQuery]     = useState('');
  const [addResults, setAddResults] = useState<ApiPublicUserDto[]>([]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [friends, requests] = await Promise.all([
          api.get<ApiFriendDto[]>('/friends'),
          api.get<ApiFriendRequestDto[]>('/friends/requests/received'),
        ]);
        if (cancelled) return;

        const toListItem = (f: ApiFriendDto): FriendListItem => ({
          id: f.userId,
          name: friendName(f),
          status: apiStatusToLocal(f.status),
          avatarUrl: f.avatarUrl,
          currentGame: null,
        });

        setFriendsOnline(friends.filter((f) => f.status !== 'OFFLINE').map(toListItem));
        setFriendsOffline(friends.filter((f) => f.status === 'OFFLINE').map(toListItem));
        setFriendRequests(
          requests.map((r): FriendRequest => ({
            id: r.id,
            name: friendName(r.requester),
            avatarUrl: r.requester.avatarUrl,
            mutualFriends: 0,
            status: 'pending',
          })),
        );
      } catch {
        // keep empty
      }
    }
    void load();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!addMode || !addQuery.trim()) {
      setAddResults([]);
      return;
    }
    const q = addQuery.trim();
    const timer = setTimeout(async () => {
      try {
        const results = await api.get<ApiPublicUserDto[]>(`/users/search?q=${encodeURIComponent(q)}`);
        setAddResults(results);
      } catch {
        setAddResults([]);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [addQuery, addMode]);

  const respondRequest = async (id: string, action: 'accept' | 'decline') => {
    try {
      await api.patch(`/friends/requests/${id}`, { action });
      setFriendRequests((prev) =>
        prev.map((r) => (r.id === id ? { ...r, status: action === 'accept' ? 'accepted' : 'declined' } : r)),
      );
    } catch {
      // silent
    }
  };

  const sendFriendRequest = async (targetUserId: string) => {
    try {
      await api.post('/friends/requests', { targetUserId });
      setAddResults((prev) => prev.filter((u) => u.id !== targetUserId));
    } catch {
      // silent
    }
  };

  const matchesQuery  = (f: FriendListItem) => !query || f.name.toLowerCase().includes(query.toLowerCase());
  const onlineFiltered  = friendsOnline.filter(matchesQuery);
  const offlineFiltered = friendsOffline.filter(matchesQuery);
  const firstOffline    = offlineFiltered.slice(0, 1);
  const hiddenCount     = offlineFiltered.length - 1;

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <HScreenHeader
        title="Amis"
        right={
          <HButton
            variant="primary"
            size="auto"
            icon="add"
            label={addMode ? 'FERMER' : 'AJOUTER'}
            onPress={() => { setAddMode((v) => !v); setAddQuery(''); setAddResults([]); }}
          />
        }
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <HSearchInput placeholder="Rechercher un ami .." value={query} onChangeText={setQuery} />

        {addMode && (
          <View style={styles.section}>
            <HSectionHeader title="AJOUTER UN AMI" />
            <HSearchInput
              placeholder="Rechercher par nom d'utilisateur .."
              value={addQuery}
              onChangeText={setAddQuery}
            />
            {addResults.map((u) => (
              <View key={u.id} style={styles.addResultRow}>
                <HText variant="body" color={colors.textPrimary}>
                  {u.firstName} {u.lastName}
                </HText>
                <HButton
                  variant="primary"
                  size="auto"
                  icon="add"
                  label="AJOUTER"
                  onPress={() => void sendFriendRequest(u.id)}
                />
              </View>
            ))}
          </View>
        )}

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
            <FriendRow key={f.id} friend={f} onPress={() => setSelectedFriend(f)} />
          ))}
        </View>

        <View style={styles.section}>
          <HSectionHeader title="HORS LIGNE" badge={`${offlineFiltered.length}`} />
          {firstOffline.map((f) => (
            <FriendRow key={f.id} friend={f} onPress={() => setSelectedFriend(f)} />
          ))}
          {hiddenCount > 0 && (
            <TouchableOpacity style={styles.moreRow}>
              <HText variant="label" color={colors.textMuted}>+ {hiddenCount} autres</HText>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>

      <BottomNavBar activeTab="friends" />

      <FriendProfileSheet
        friend={selectedFriend}
        visible={selectedFriend !== null}
        onClose={() => setSelectedFriend(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root:         { flex: 1, backgroundColor: colors.bg },
  scroll:       { flex: 1 },
  content:      { padding: spacing.xl, gap: spacing.xxl, paddingBottom: 100 },
  section:      { gap: spacing.lg },
  moreRow:      { paddingTop: spacing.md, alignItems: 'center' },
  addResultRow: {
    flexDirection:  'row',
    alignItems:     'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
  },
});
