import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, typography } from '../../design/tokens';
import { HText } from '../atoms/HText';
import { HAvatar } from '../atoms/HAvatar';
import { StatusDot } from '../atoms/StatusDot';

type Props = {
  userName: string;
  avatarUri?: string | null;
  notificationCount?: number;
  onBellPress?: () => void;
  onAvatarPress?: () => void;
};

function greeting(): string {
  const h = new Date().getHours();
  return h < 12 ? 'BONJOUR,' : 'BONSOIR,';
}

const AVATAR_SIZE = 44;

export function TopAppBar({ userName, avatarUri, notificationCount = 0, onBellPress, onAvatarPress }: Props) {
  return (
    <View style={styles.container}>
      <TouchableOpacity style={styles.left} onPress={onAvatarPress} activeOpacity={0.7} disabled={!onAvatarPress}>
        <View style={styles.avatarWrap}>
          <HAvatar uri={avatarUri} size={AVATAR_SIZE} />
          <View style={styles.statusDot}>
            <StatusDot status="online" size={10} />
          </View>
        </View>
        <View>
          <HText variant="label" color={colors.textMuted}>{greeting()}</HText>
          <HText variant="body" color={colors.textPrimary} style={styles.name}>{userName}</HText>
        </View>
      </TouchableOpacity>

      <TouchableOpacity style={styles.bellBtn} onPress={onBellPress}>
        <Ionicons name="notifications-outline" size={22} color={colors.textPrimary} />
        {notificationCount > 0 && (
          <View style={styles.badge}>
            <HText variant="caption" color={colors.textOnAccent} style={styles.badgeText}>
              {notificationCount > 9 ? '9+' : notificationCount}
            </HText>
          </View>
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height:          65,
    flexDirection:   'row',
    alignItems:      'center',
    justifyContent:  'space-between',
    paddingHorizontal: spacing.xl,
    backgroundColor: colors.bg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  left:       { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatarWrap: { position: 'relative', width: AVATAR_SIZE, height: AVATAR_SIZE },
  statusDot:  { position: 'absolute', bottom: 0, right: 0 },
  name:       { ...typography.body, fontFamily: 'Syne_800ExtraBold', fontSize: 17 },
  bellBtn: {
    width:           38,
    height:          38,
    borderRadius:    10,
    backgroundColor: colors.surfaceAlt,
    alignItems:      'center',
    justifyContent:  'center',
  },
  badge: {
    position:        'absolute',
    top:             -4,
    right:           -4,
    width:           16,
    height:          16,
    borderRadius:    8,
    backgroundColor: colors.accent,
    alignItems:      'center',
    justifyContent:  'center',
  },
  badgeText: { fontSize: 10, lineHeight: 10 },
});
