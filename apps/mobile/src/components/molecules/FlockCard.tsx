import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing } from '../../design/tokens';
import { HText } from '../atoms/HText';
import { HAvatar } from '../atoms/HAvatar';
import type { ApiFlockDto } from '../../lib/api-types';

type Props = {
  flock:      ApiFlockDto;
  onPress:    () => void;
  selectable?: boolean;
  selected?:   boolean;
};

export function FlockCard({ flock, onPress, selectable = false, selected = false }: Props) {
  const preview = flock.members.slice(0, 3);
  const extra   = flock.members.length - preview.length;

  return (
    <TouchableOpacity
      style={[styles.card, selected && styles.cardSelected]}
      onPress={onPress}
      activeOpacity={0.75}
    >
      {/* Avatar stack */}
      <View style={styles.avatarStack}>
        {preview.map((m, i) => (
          <View key={m.userId} style={[styles.avatarWrap, { marginLeft: i > 0 ? -10 : 0, zIndex: preview.length - i }]}>
            <HAvatar uri={m.avatarUrl} size={32} />
          </View>
        ))}
        {extra > 0 && (
          <View style={[styles.avatarWrap, styles.extraBadge, { marginLeft: -10 }]}>
            <HText variant="caption" color={colors.textMuted}>+{extra}</HText>
          </View>
        )}
      </View>

      {/* Info */}
      <View style={styles.info}>
        <HText variant="body" color={colors.textPrimary} style={styles.name} numberOfLines={1}>{flock.name}</HText>
        <HText variant="caption" color={colors.textMuted}>
          {flock.members.length} membre{flock.members.length !== 1 ? 's' : ''}
        </HText>
      </View>

      {/* Right */}
      {selectable ? (
        <View style={[styles.radio, selected && styles.radioSelected]}>
          {selected && <Ionicons name="checkmark" size={13} color={colors.textOnAccent} />}
        </View>
      ) : (
        <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection:   'row',
    alignItems:      'center',
    gap:             spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius:    12,
    borderWidth:     1,
    borderColor:     colors.border,
  },
  cardSelected: { borderColor: colors.accent },
  avatarStack:  { flexDirection: 'row', alignItems: 'center' },
  avatarWrap:   { borderRadius: 16, overflow: 'hidden' },
  extraBadge:   {
    width:           32,
    height:          32,
    borderRadius:    16,
    backgroundColor: colors.surfaceAlt,
    alignItems:      'center',
    justifyContent:  'center',
  },
  info:  { flex: 1, minWidth: 0 },
  name:  { fontFamily: 'Syne_700Bold', fontSize: 14 },
  radio: {
    width:           22,
    height:          22,
    borderRadius:    11,
    borderWidth:     1.5,
    borderColor:     colors.border,
    alignItems:      'center',
    justifyContent:  'center',
  },
  radioSelected: { backgroundColor: colors.accent, borderColor: colors.accent },
});
