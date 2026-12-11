import { useState } from 'react';
import Constants from 'expo-constants';
import { Alert, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing } from '../design/tokens';
import { api } from '../lib/api';
import { toApiStatus, toUiStatus, UI_STATUSES, type UiUserStatus } from '../lib/user-status';
import { HText } from '../components/atoms/HText';
import { HToggle } from '../components/atoms/HToggle';
import { HStatusChip } from '../components/atoms/HStatusChip';
import { HScreenHeader } from '../components/molecules/HScreenHeader';
import { HSettingsCard } from '../components/molecules/HSettingsCard';
import { HSettingsRow } from '../components/molecules/HSettingsRow';
import { BottomNavBar } from '../components/molecules/BottomNavBar';
import { StatusDot } from '../components/atoms/StatusDot';
import { HAvatar } from '../components/atoms/HAvatar';
import { useAuthStore } from '../store/auth';
import { disconnectSocket } from '../store/socket';
import { useNotifStore } from '../store/notifs';

type NotifKey = 'notifHonks' | 'notifSessions' | 'notifFriendRequests' | 'notifInvitations';

export function SettingsScreen() {
  const user     = useAuthStore((s) => s.user);
  const storeLogout = useAuthStore((s) => s.logout);

  const resetNotifs = useNotifStore((s) => s.reset);

  const logout = async () => {
    await api.post('/auth/logout').catch(() => undefined);
    disconnectSocket();
    resetNotifs();
    storeLogout();
  };

  const confirmDeleteAccount = () => {
    Alert.alert(
      'Supprimer le compte',
      'Cette action est irréversible. Toutes vos données seront supprimées.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.delete('/users/me');
              disconnectSocket();
              resetNotifs();
              storeLogout();
            } catch {
              Alert.alert('Erreur', 'Impossible de supprimer le compte.');
            }
          },
        },
      ],
    );
  };
  const setUser = useAuthStore((s) => s.setUser);
  const [status, setStatus] = useState<UiUserStatus>(toUiStatus(user?.status));
  const [statusError, setStatusError] = useState<string | null>(null);

  const updateStatus = async (next: UiUserStatus) => {
    const previous = status;
    setStatus(next); // optimistic
    setStatusError(null);
    try {
      setUser(await api.patch<NonNullable<typeof user>>('/users/me', { status: toApiStatus(next) }));
    } catch (e) {
      setStatus(previous);
      setStatusError(e instanceof Error ? e.message : 'Statut non mis à jour');
    }
  };
  const toggle = async (key: NotifKey) => {
    const next = !user?.[key];
    setUser({ ...user!, [key]: next });
    try {
      setUser(await api.patch<NonNullable<typeof user>>('/users/me', { [key]: next }));
    } catch {
      setUser({ ...user!, [key]: !next });
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <HScreenHeader title="Paramètres" />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* User card */}
        <TouchableOpacity style={styles.userCard} onPress={() => router.push('/(app)/edit-profile' as any)}>
          <View style={styles.avatarWrap}>
            <HAvatar uri={user?.avatarUrl} size={AVATAR_SIZE} />
            <View style={styles.statusDot}>
              <StatusDot status={status === 'online' ? 'online' : status === 'away' ? 'away' : 'offline'} size={10} />
            </View>
          </View>
          <View style={styles.userInfo}>
            <HText variant="body" color={colors.textPrimary} style={styles.userName}>
              {user ? `${user.firstName} ${user.lastName}` : ''}
            </HText>
            <HText variant="label" color={colors.textMuted}>{user?.email ?? ''}</HText>
          </View>
          <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
        </TouchableOpacity>

        {/* Mon statut */}
        <View style={styles.section}>
          <HText variant="label" color={colors.textMuted} style={styles.sectionLabel}>MON STATUT</HText>
          <View style={styles.statusGrid}>
            {UI_STATUSES.map((s) => (
              <HStatusChip
                key={s}
                status={s}
                active={status === s}
                onPress={() => updateStatus(s)}
              />
            ))}
          </View>
          {statusError && (
            <HText variant="label" color={colors.error} accessibilityRole="alert">
              {statusError}
            </HText>
          )}
        </View>

        {/* Notifications */}
        <View style={styles.section}>
          <HText variant="label" color={colors.textMuted} style={styles.sectionLabel}>NOTIFICATIONS</HText>
          <HSettingsCard>
            <HSettingsRow
              label="Honks reçus"
              icon={<Ionicons name="megaphone-outline" size={18} color={colors.textPrimary} />}
              right={<HToggle value={user?.notifHonks ?? true} onValueChange={() => toggle('notifHonks')} />}
            />
            <HSettingsRow
              label="Sessions créées"
              icon={<Ionicons name="game-controller-outline" size={18} color={colors.textPrimary} />}
              right={<HToggle value={user?.notifSessions ?? true} onValueChange={() => toggle('notifSessions')} />}
            />
            <HSettingsRow
              label="Demandes d'amis"
              icon={<Ionicons name="person-add-outline" size={18} color={colors.textPrimary} />}
              right={<HToggle value={user?.notifFriendRequests ?? true} onValueChange={() => toggle('notifFriendRequests')} />}
            />
            <HSettingsRow
              label="Invitations de session"
              icon={<Ionicons name="mail-outline" size={18} color={colors.textPrimary} />}
              right={<HToggle value={user?.notifInvitations ?? true} onValueChange={() => toggle('notifInvitations')} />}
            />
          </HSettingsCard>
        </View>

        {/* Compte */}
        <View style={styles.section}>
          <HText variant="label" color={colors.textMuted} style={styles.sectionLabel}>COMPTE</HText>
          <HSettingsCard>
            <HSettingsRow label="Modifier le profil" chevron onPress={() => router.push('/(app)/edit-profile' as any)} />
            <HSettingsRow label="Changer le mot de passe" chevron onPress={() => router.push('/(app)/change-password' as any)} />
            <HSettingsRow
              label="Comptes liés"
              right={<HText variant="label" color={colors.textMuted}>Aucun</HText>}
            />
          </HSettingsCard>
        </View>

        {/* Application */}
        <View style={styles.section}>
          <HText variant="label" color={colors.textMuted} style={styles.sectionLabel}>APPLICATION</HText>
          <HSettingsCard>
            <HSettingsRow
              label="Langue"
              right={<HText variant="label" color={colors.textMuted}>Bientôt</HText>}
            />
            <HSettingsRow
              label="Version"
              right={<HText variant="label" color={colors.textMuted}>{Constants.expoConfig?.version ?? '—'}</HText>}
            />
          </HSettingsCard>
        </View>

        {/* Danger zone */}
        <HSettingsCard variant="danger">
          <HSettingsRow
            label="Se déconnecter"
            labelColor={colors.danger}
            icon={
              <View style={styles.dangerIcon}>
                <Ionicons name="log-out-outline" size={16} color={colors.danger} />
              </View>
            }
            onPress={logout}
          />
          <HSettingsRow
            label="Supprimer le compte"
            labelColor={colors.danger}
            icon={
              <View style={styles.dangerIcon}>
                <Ionicons name="trash-outline" size={16} color={colors.danger} />
              </View>
            }
            onPress={confirmDeleteAccount}
          />
        </HSettingsCard>
      </ScrollView>

      <BottomNavBar activeTab="settings" />
    </SafeAreaView>
  );
}

const AVATAR_SIZE = 44;

const styles = StyleSheet.create({
  root:    { flex: 1, backgroundColor: colors.bg },
  scroll:  { flex: 1 },
  content: { padding: spacing.xl, gap: spacing.xxl, paddingBottom: 100 },

  userCard: {
    flexDirection:   'row',
    alignItems:      'center',
    gap:             spacing.md,
    backgroundColor: colors.surface,
    borderRadius:    12,
    padding:         spacing.lg,
    borderWidth:     1,
    borderColor:     colors.border,
  },
  avatarWrap: { position: 'relative', width: AVATAR_SIZE, height: AVATAR_SIZE },
  statusDot: { position: 'absolute', bottom: 0, right: 0 },
  userInfo:  { flex: 1, gap: 2 },
  userName:  { fontFamily: 'Syne_800ExtraBold', fontSize: 17 },

  section:      { gap: spacing.md },
  sectionLabel: { letterSpacing: 1.2, paddingLeft: spacing.xs },

  statusGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },

  dangerIcon: {
    width:           32,
    height:          32,
    borderRadius:    8,
    backgroundColor: colors.dangerSubtle,
    alignItems:      'center',
    justifyContent:  'center',
  },
});
