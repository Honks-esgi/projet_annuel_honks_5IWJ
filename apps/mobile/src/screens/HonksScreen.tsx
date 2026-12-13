import { useEffect, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing } from '../design/tokens';
import { HText } from '../components/atoms/HText';
import { HSegmentedControl } from '../components/atoms/HSegmentedControl';
import { HonkCard } from '../components/molecules/HonkCard';
import { BottomNavBar } from '../components/molecules/BottomNavBar';
import { useReceivedHonks } from '../hooks/useReceivedHonks';
import { api } from '../lib/api';
import { useNotifStore } from '../store/notifs';
import type { ApiHonkDto } from '../lib/api-types';

const TABS = ['EN ATTENTE', 'ACCEPTÉS', 'REFUSÉS', 'ENVOYÉS'];
const EMPTY_LABELS = ['en attente', 'accepté', 'refusé', 'envoyé'];

export function HonksScreen() {
  const [tabIdx, setTabIdx] = useState(0);
  const { honks, loading, refreshing, error, pendingId, refresh, respond } = useReceivedHonks();
  const honksVersion = useNotifStore((s) => s.honksVersion);
  const messageBadge = useNotifStore((s) => Object.values(s.unreadMessages).reduce((a, b) => a + b, 0));

  const [sentHonks, setSentHonks]       = useState<ApiHonkDto[]>([]);
  const [sentLoading, setSentLoading]   = useState(false);
  const [sentError, setSentError]       = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  useEffect(() => {
    if (tabIdx !== 3) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSentLoading(true);
     
    setSentError(null);
    api.get<ApiHonkDto[]>('/honks/sent')
      .then((honksData) => setSentHonks(honksData))
      .catch((e) => setSentError(e instanceof Error ? e.message : 'Chargement impossible'))
      .finally(() => setSentLoading(false));
  }, [tabIdx, honksVersion]);

  const cancelHonk = async (id: string) => {
    setCancellingId(id);
    try {
      await api.delete(`/honks/${id}`);
      setSentHonks((prev) => prev.map((h) => h.id === id ? { ...h, status: 'CANCELLED' } : h));
    } catch (e) {
      setSentError(e instanceof Error ? e.message : 'Annulation impossible');
    } finally {
      setCancellingId(null);
    }
  };

  const pending  = honks.filter((h) => h.response === 'PENDING');
  const accepted = honks.filter((h) => h.response === 'ACCEPTED');
  const declined = honks.filter((h) => h.response === 'DECLINED');

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.menuBtn} />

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

      {/* Filter tabs */}
      <View style={styles.tabsWrap}>
        <HSegmentedControl tabs={TABS} activeIndex={tabIdx} onSelect={setTabIdx} />
      </View>

      {/* List */}
      {tabIdx === 3 ? (
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {sentLoading ? (
            <ActivityIndicator color={colors.accent} style={styles.loader} />
          ) : sentError ? (
            <HText variant="label" color={colors.danger} accessibilityRole="alert" style={styles.errorText}>{sentError}</HText>
          ) : sentHonks.length === 0 ? (
            <View style={styles.emptyWrap}>
              <Ionicons name="megaphone-outline" size={36} color={colors.textMuted} />
              <HText variant="label" color={colors.textMuted} style={styles.emptyText}>Aucun honk envoyé</HText>
            </View>
          ) : (
            sentHonks.map((h) => (
              <View key={h.id} style={styles.sentRow}>
                <View style={styles.sentInfo}>
                  <HText variant="body" color={colors.textPrimary} style={styles.sentGame}>{h.gameName ?? `#${h.gameId}`}</HText>
                  <HText variant="caption" color={colors.textMuted}>{h.recipients.length} destinataire{h.recipients.length > 1 ? 's' : ''}</HText>
                </View>
                {h.status === 'ACTIVE' && h.recipients.some((r) => r.response === 'PENDING') ? (
                  <TouchableOpacity
                    style={[styles.cancelBtn, cancellingId === h.id && { opacity: 0.5 }]}
                    disabled={cancellingId === h.id}
                    onPress={() => void cancelHonk(h.id)}
                  >
                    <HText variant="label" color={colors.danger} style={styles.cancelText}>ANNULER</HText>
                  </TouchableOpacity>
                ) : (
                  (() => {
                    const label = h.status === 'CANCELLED' ? 'ANNULÉ'
                      : h.status === 'ACTIVE' && h.recipients.every((r) => r.response === 'DECLINED') ? 'REFUSÉ'
                      : h.status === 'ACTIVE' && h.recipients.every((r) => r.response === 'ACCEPTED') ? 'ACCEPTÉ'
                      : 'EXPIRÉ';
                    const labelColor = (label === 'REFUSÉ' || label === 'ANNULÉ') ? colors.danger
                      : label === 'EXPIRÉ' ? colors.textMuted
                      : colors.accent;
                    return (
                      <HText variant="caption" color={labelColor} style={styles.cancelText}>{label}</HText>
                    );
                  })()
                )}
              </View>
            ))
          )}
        </ScrollView>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.accent} />
          }
        >
          {error && (
            <HText variant="label" color={colors.danger} accessibilityRole="alert" style={styles.errorText}>
              {error}
            </HText>
          )}
          {loading ? (
            <ActivityIndicator color={colors.accent} style={styles.loader} accessibilityLabel="Chargement des Honks" />
          ) : [pending, accepted, declined][tabIdx].length === 0 ? (
            <View style={styles.emptyWrap}>
              <Ionicons name="megaphone-outline" size={36} color={colors.textMuted} />
              <HText variant="label" color={colors.textMuted} style={styles.emptyText}>
                Aucun honk {EMPTY_LABELS[tabIdx]}
              </HText>
            </View>
          ) : (
            [pending, accepted, declined][tabIdx].map((honk) => (
              <HonkCard
                key={honk.id}
                honk={honk}
                disabled={pendingId === honk.id}
                onAccept={()  => void respond(honk.id, 'accept')}
                onDecline={() => void respond(honk.id, 'decline')}
              />
            ))
          )}
        </ScrollView>
      )}

      <BottomNavBar activeTab="honks" honkBadge={pending.length} messageBadge={messageBadge} />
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
    fontFamily:    'IBMPlexMono_400Regular',
    fontSize:      16,
    lineHeight:    24,
    color:         colors.textOnAccent,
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
    alignItems:  'center',
    paddingTop:  60,
    gap:         spacing.md,
  },
  emptyText: { textAlign: 'center', letterSpacing: 0.24, textTransform: 'uppercase' },
  errorText:  { textAlign: 'center' },
  loader:     { paddingTop: 60 },
  sentRow: {
    flexDirection:   'row',
    alignItems:      'center',
    justifyContent:  'space-between',
    backgroundColor: colors.surface,
    borderRadius:    10,
    padding:         spacing.md,
    borderWidth:     1,
    borderColor:     colors.border,
  },
  sentInfo:    { gap: 2 },
  sentGame:    { fontFamily: 'Syne_700Bold', fontSize: 14 },
  cancelBtn: {
    paddingHorizontal: 10,
    paddingVertical:   5,
    borderRadius:      6,
    borderWidth:       1,
    borderColor:       colors.danger,
  },
  cancelText: { fontSize: 11, letterSpacing: 0.5 },
});
