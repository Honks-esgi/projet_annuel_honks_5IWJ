import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing } from '../design/tokens';
import { HText } from '../components/atoms/HText';
import { HSegmentedControl } from '../components/atoms/HSegmentedControl';
import { HonkCard } from '../components/molecules/HonkCard';
import { BottomNavBar } from '../components/molecules/BottomNavBar';
import { useAuthStore } from '../store/auth';
import { useNotifStore } from '../store/notifs';
import { api } from '../lib/api';
import type { AllReceivedHonk } from '../data/helpers';
import type { ApiGameDto, ApiFriendDto, ApiHonkDto } from '../lib/api-types';

const TABS = ['EN ATTENTE', 'ACCEPTÉS', 'REFUSÉS', 'ENVOYÉS'];

export function HonksScreen() {
  const user = useAuthStore((s) => s.user);
  const honkResponseAt = useNotifStore((s) => s.honkResponseAt);
  const [tabIdx, setTabIdx] = useState(0);
  const [allHonks, setAllHonks] = useState<AllReceivedHonk[]>([]);
  const [sentHonks, setSentHonks] = useState<ApiHonkDto[]>([]);
  const [gameMap, setGameMap] = useState<Map<number, ApiGameDto>>(new Map());

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const [friends, honks, games, sent] = await Promise.all([
          api.get<ApiFriendDto[]>('/friends'),
          api.get<ApiHonkDto[]>('/honks/received'),
          api.get<ApiGameDto[]>('/games'),
          api.get<ApiHonkDto[]>('/honks/sent'),
        ]);
        if (cancelled) return;

        const gMap = new Map(games.map((g) => [g.igdbId, g]));
        const friendMap = new Map(friends.map((f) => [f.userId, f]));

        const mapped: AllReceivedHonk[] = honks.flatMap((honk) => {
          const myRecipient = honk.recipients.find((r) => r.userId === user?.id);
          if (!myRecipient) return [];
          const creator = friendMap.get(honk.creatorId);
          const game = gMap.get(honk.gameId);
          const createdMs = new Date(honk.createdAt).getTime();
          const expiresMs = new Date(honk.expiresAt).getTime();
          const agoMin = Math.max(0, Math.round((Date.now() - createdMs) / 60000));
          const sentAt = agoMin < 60 ? `${agoMin} min` : `${Math.round(agoMin / 60)}h`;
          const expiresInMin = Math.max(0, Math.round((expiresMs - Date.now()) / 60000));
          return [{
            id: honk.id,
            from: {
              id: honk.creatorId,
              name: creator
                ? `${creator.firstName} ${creator.lastName}`
                : 'Utilisateur inconnu',
              avatarUrl: creator?.avatarUrl ?? null,
            },
            game: game?.name ?? '?',
            sentAt,
            expiresInMin,
            response: myRecipient.response as AllReceivedHonk['response'],
          }];
        });

        setAllHonks(mapped);
        setSentHonks(sent);
        setGameMap(gMap);
      } catch {
        // keep empty
      }
    }

    void load();
    return () => { cancelled = true; };
  }, [user?.id, honkResponseAt]);

  const respond = async (honkId: string, action: 'accept' | 'decline') => {
    setAllHonks((prev) =>
      prev.map((h) =>
        h.id === honkId
          ? { ...h, response: action === 'accept' ? 'ACCEPTED' : 'DECLINED' }
          : h,
      ),
    );
    try {
      await api.patch(`/honks/${honkId}/respond`, { action });
    } catch {
      setAllHonks((prev) =>
        prev.map((h) => (h.id === honkId ? { ...h, response: 'PENDING' as const } : h)),
      );
    }
  };

  const cancelHonk = async (honkId: string) => {
    setSentHonks((prev) => prev.filter((h) => h.id !== honkId));
    try {
      await api.delete(`/honks/${honkId}`);
    } catch {
      void api.get<ApiHonkDto[]>('/honks/sent').then(setSentHonks).catch(() => {});
    }
  };

  const pending  = allHonks.filter((h) => h.response === 'PENDING');
  const accepted = allHonks.filter((h) => h.response === 'ACCEPTED');
  const declined = allHonks.filter((h) => h.response === 'DECLINED');
  const lists    = [pending, accepted, declined];

  const EMPTY_LABELS = ['en attente', 'accepté', 'refusé', 'envoyé'];

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.menuBtn} activeOpacity={0.7}>
          <Ionicons name="menu" size={22} color={colors.textLabel} />
        </TouchableOpacity>

        <HText variant="displayLg" color={colors.accent} style={styles.title}>HONKS</HText>

        <TouchableOpacity
          style={styles.honkBtn}
          onPress={() => router.push('/(app)/honk-wizard')}
          activeOpacity={0.85}
        >
          <Ionicons name="megaphone" size={15} color={colors.textOnAccent} />
          <HText variant="label" color={colors.textOnAccent} style={styles.honkBtnText}>HONK</HText>
        </TouchableOpacity>
      </View>

      <View style={styles.headerDivider} />

      <View style={styles.tabsWrap}>
        <HSegmentedControl tabs={TABS} activeIndex={tabIdx} onSelect={setTabIdx} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {tabIdx === 3 ? (
          sentHonks.length === 0 ? (
            <View style={styles.emptyWrap}>
              <Ionicons name="megaphone-outline" size={36} color={colors.textMuted} />
              <HText variant="label" color={colors.textMuted} style={styles.emptyText}>
                Aucun honk envoyé
              </HText>
            </View>
          ) : (
            sentHonks.map((h) => {
              const game = gameMap.get(h.gameId);
              const accepted = h.recipients.filter((r) => r.response === 'ACCEPTED').length;
              const total = h.recipients.length;
              return (
                <View key={h.id} style={styles.sentRow}>
                  <View style={styles.sentInfo}>
                    <HText variant="body" color={colors.textPrimary} style={styles.sentGame}>
                      {game?.name ?? '?'}
                    </HText>
                    <HText variant="caption" color={colors.textMuted}>
                      {accepted}/{total} accepté{accepted !== 1 ? 's' : ''}
                    </HText>
                  </View>
                  <TouchableOpacity onPress={() => void cancelHonk(h.id)} style={styles.cancelBtn}>
                    <Ionicons name="close" size={16} color={colors.danger} />
                  </TouchableOpacity>
                </View>
              );
            })
          )
        ) : lists[tabIdx].length === 0 ? (
          <View style={styles.emptyWrap}>
            <Ionicons name="megaphone-outline" size={36} color={colors.textMuted} />
            <HText variant="label" color={colors.textMuted} style={styles.emptyText}>
              Aucun honk {EMPTY_LABELS[tabIdx]}
            </HText>
          </View>
        ) : (
          lists[tabIdx].map((honk) => (
            <HonkCard
              key={honk.id}
              honk={honk}
              onAccept={() => void respond(honk.id, 'accept')}
              onDecline={() => void respond(honk.id, 'decline')}
            />
          ))
        )}
      </ScrollView>

      <BottomNavBar activeTab="honks" honkBadge={pending.length} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root:   { flex: 1, backgroundColor: colors.bg },
  header: {
    height:            64,
    flexDirection:     'row',
    alignItems:        'center',
    justifyContent:    'space-between',
    paddingHorizontal: spacing.xl,
  },
  menuBtn: {
    width:  40,
    height: 40,
    alignItems:     'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily:    'Syne_800ExtraBold',
    fontSize:      24,
    letterSpacing: -1.2,
    textTransform: 'uppercase',
  },
  honkBtn: {
    flexDirection:     'row',
    alignItems:        'center',
    gap:               4,
    backgroundColor:   colors.accent,
    borderRadius:      4,
    paddingHorizontal: spacing.sm,
    paddingVertical:   4,
  },
  honkBtnText: {
    fontFamily: 'IBMPlexMono_400Regular',
    fontSize:   16,
    lineHeight: 24,
    color:      colors.textOnAccent,
  },
  headerDivider: {
    height:          1,
    backgroundColor: colors.border,
  },
  tabsWrap: {
    paddingHorizontal: spacing.xl,
    paddingTop:        spacing.lg,
    paddingBottom:     spacing.sm,
  },
  scroll:  { flex: 1 },
  content: {
    paddingHorizontal: spacing.xl,
    paddingTop:        spacing.lg,
    paddingBottom:     spacing.xxl,
    gap:               spacing.xl,
  },
  emptyWrap: {
    alignItems: 'center',
    paddingTop: 60,
    gap:        spacing.md,
  },
  emptyText: { textAlign: 'center', letterSpacing: 0.24, textTransform: 'uppercase' },
  sentRow: {
    flexDirection:   'row',
    alignItems:      'center',
    justifyContent:  'space-between',
    backgroundColor: colors.surface,
    borderWidth:     1,
    borderColor:     colors.border,
    borderRadius:    10,
    padding:         spacing.md,
  },
  sentInfo:  { gap: 2 },
  sentGame:  { fontFamily: 'Syne_700Bold', fontSize: 14 },
  cancelBtn: {
    width:           32,
    height:          32,
    borderRadius:    8,
    borderWidth:     1,
    borderColor:     colors.border,
    alignItems:      'center',
    justifyContent:  'center',
  },
});
