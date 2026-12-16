import { useEffect, useState } from 'react';
import { Animated, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { colors, radii } from '../../design/tokens';
import { HText } from '../atoms/HText';
import { HAvatar } from '../atoms/HAvatar';

export type SessionData = {
  id:        string;
  game:      string;
  coverUrl:  string | null;
  startedAt: string | Date | null;
  players:   { id: string; role: string; avatarUrl?: string | null; username?: string }[];
  unread?:   number;
};

function useElapsed(startedAt: string | Date | null): string {
  const [elapsed, setElapsed] = useState('');

  useEffect(() => {
    if (!startedAt) return;
    const start = new Date(startedAt).getTime();

    const tick = () => {
      const diff = Math.max(0, Math.floor((Date.now() - start) / 1000));
      const h = Math.floor(diff / 3600);
      const m = Math.floor((diff % 3600) / 60);
      if (h > 0) setElapsed(`${h}h ${m}m`);
      else if (m > 0) setElapsed(`${m}m`);
      else setElapsed('<1m');
    };

    tick();
    const id = setInterval(tick, 60000);
    return () => clearInterval(id);
  }, [startedAt]);

  return elapsed;
}

type Props = { session: SessionData; onLeave?: () => void; onPress?: () => void; width?: number };

function buildPlayerSummary(players: SessionData['players']): string {
  const names = players.map((p) => p.username).filter((n): n is string => Boolean(n));
  if (names.length === 0) return '';
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]}, ${names[1]}`;
  const extra = names.length - 2;
  return `${names[0]}, ${names[1]} & ${extra} autre${extra > 1 ? 's' : ''}`;
}

export function SessionCard({ session, onLeave, onPress, width }: Props) {
  const elapsed = useElapsed(session.startedAt);
  const playerSummary = buildPlayerSummary(session.players);
  const [pulse] = useState(() => new Animated.Value(1));
  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.3, duration: 800, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 800, useNativeDriver: true }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [pulse]);

  return (
    <TouchableOpacity style={[styles.card, width !== undefined && { width }]} onPress={onPress} activeOpacity={onPress ? 0.75 : 1} disabled={!onPress}>
      {(session.unread ?? 0) > 0 && (
        <View style={styles.unreadBadge}>
          <HText variant="caption" color="#fff" style={styles.unreadText} allowFontScaling={false}>
            {(session.unread ?? 0) > 9 ? '..' : String(session.unread)}
          </HText>
        </View>
      )}
      {/* Game cover + info */}
      <View style={styles.left}>
        <View style={styles.coverWrap}>
          {session.coverUrl ? (
            <Image source={{ uri: session.coverUrl }} style={styles.cover} contentFit="cover" />
          ) : (
            <View style={styles.cover} />
          )}
        </View>
        <View style={styles.info}>
          <HText variant="body" color={colors.textPrimary} style={styles.gameName} numberOfLines={1}>
            {session.game}
          </HText>
          <View style={styles.liveRow}>
            <Animated.View style={[styles.liveDot, { opacity: pulse }]} />
            <HText variant="caption" color={colors.online} style={styles.liveText} numberOfLines={1}>
              {'LIVE'}
              {elapsed ? ` · ${elapsed}` : ''}
            </HText>
          </View>
        </View>
      </View>
      {/* Overlapping avatars + summary */}
      <View style={styles.right}>
        <View style={styles.playersStack}>
          <View style={styles.avatarRow}>
            {session.players.slice(0, 3).map((p, i) => (
              <View key={p.id} style={[styles.avatarWrap, i > 0 && styles.avatarOverlap, { zIndex: 3 - i }]}>
                <HAvatar uri={p.avatarUrl ?? null} size={28} />
              </View>
            ))}
          </View>
          {playerSummary ? (
            <HText variant="caption" color={colors.textMuted} numberOfLines={1} style={styles.playersSummary}>
              {playerSummary}
            </HText>
          ) : null}
        </View>
        {onLeave && (
          <TouchableOpacity style={styles.leaveBtn} onPress={onLeave} activeOpacity={0.75}>
            <HText variant="label" color={colors.danger} style={styles.leaveBtnText} numberOfLines={1}>QUITTER</HText>
          </TouchableOpacity>
        )}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection:   'row',
    alignItems:      'center',
    justifyContent:  'space-between',
    gap:             10,
    backgroundColor: colors.bg,
    borderWidth:     1,
    borderColor:     colors.border,
    borderRadius:    radii.button,
    padding:         13,
    width:           320,
  },
  left:     { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0, overflow: 'hidden' },
  coverWrap: {
    width:           40,
    height:          40,
    borderRadius:    8,
    backgroundColor: colors.surfaceAlt,
    borderWidth:     1,
    borderColor:     colors.border,
    overflow:        'hidden',
    alignItems:      'center',
    justifyContent:  'center',
    flexShrink:      0,
  },
  cover:  { width: 40, height: 40, backgroundColor: colors.surface },
  right:  { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 0 },
  info: { gap: 4, flex: 1, minWidth: 0, overflow: 'hidden' },
  gameName: { fontSize: 14, fontFamily: 'Syne_700Bold', lineHeight: 16 },
  liveRow: { flexDirection: 'row', alignItems: 'center', gap: 4, minWidth: 0 },
  liveDot: {
    width:           6,
    height:          6,
    borderRadius:    3,
    backgroundColor: colors.online,
    shadowColor:     colors.online,
    shadowOffset:    { width: 0, height: 0 },
    shadowOpacity:   0.6,
    shadowRadius:    4,
    elevation:       2,
    flexShrink:      0,
  },
  liveText: { letterSpacing: 0.6, flexShrink: 1 },
  playersStack: { alignItems: 'flex-end', gap: 3, maxWidth: 88, overflow: 'hidden' },
  avatarRow:    { flexDirection: 'row', alignItems: 'center' },
  avatarWrap:   {},
  avatarOverlap: { marginLeft: -10 },
  playersSummary: { fontSize: 9, maxWidth: 90, textAlign: 'right' },
  leaveBtn: {
    paddingHorizontal: 10,
    paddingVertical:   5,
    borderRadius:      6,
    borderWidth:       1,
    borderColor:       colors.danger,
  },
  leaveBtnText: { fontSize: 10, letterSpacing: 0.5 },
  unreadBadge: {
    position:        'absolute',
    top:             0,
    right:           0,
    minWidth:        18,
    height:          18,
    borderRadius:    9,
    backgroundColor: colors.danger,
    alignItems:      'center',
    justifyContent:  'center',
    paddingHorizontal: 4,
    zIndex:          10,
  },
  unreadText: { fontSize: 10, fontFamily: 'Syne_700Bold', lineHeight: 12 },
});
