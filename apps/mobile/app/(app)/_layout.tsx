import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Redirect, Stack, router, usePathname, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '@/src/lib/api';
import { colors, spacing } from '@/src/design/tokens';
import { HText } from '@/src/components/atoms/HText';
import { usePushToken } from '@/src/hooks/usePushToken';
import { useAuthStore, type AuthUser } from '@/src/store/auth';
import { connectSocket, disconnectSocket } from '@/src/store/socket';
import { useAppVersion } from '@/src/hooks/useAppVersion';
import { UpdateBanner } from '@/src/components/molecules/UpdateBanner';
import { BottomNavBar } from '@/src/components/molecules/BottomNavBar';
import { useNotifStore } from '@/src/store/notifs';

type Tab = 'home' | 'friends' | 'games' | 'honks' | 'settings';

const TAB_PATHNAMES = ['/', '/honks', '/friends', '/games', '/settings', '/notifications'];

function pathnameToTab(pathname: string): Tab {
  if (pathname === '/honks') return 'honks';
  if (pathname === '/friends') return 'friends';
  if (pathname === '/games') return 'games';
  if (pathname === '/settings') return 'settings';
  return 'home';
}

export default function AppLayout() {
  const userId = useAuthStore((s) => s.user?.id);
  const emailVerified = useAuthStore((s) => s.user?.emailVerified);
  const passwordExpired = useAuthStore((s) => s.user?.passwordExpired);
  const setUser = useAuthStore((s) => s.setUser);
  usePushToken(userId);
  const { newVersionAvailable, forceUpdate, updateUrl, latestVersion } = useAppVersion();
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const honkBadge = useNotifStore((s) => s.unreadHonks);
  const messageBadge = useNotifStore((s) =>
    Object.values(s.unreadMessages).reduce((a, b) => a + b, 0)
  );
  const showTabBar = TAB_PATHNAMES.includes(pathname);
  const activeTab = pathnameToTab(pathname);

  useEffect(() => {
    if (!userId) return;
    api.get<AuthUser>('/users/me').then(setUser).catch(() => {
      // handled by api client
    });
  }, [userId, setUser]);

  // covers login, register, logout and expired sessions
  useEffect(() => {
    if (!userId) return;
    connectSocket();
    return disconnectSocket;
  }, [userId]);

  if (!userId) return <Redirect href="/(auth)" />;
  return (
    <View style={styles.root}>
      {newVersionAvailable && !bannerDismissed && (
        <UpdateBanner
          updateUrl={updateUrl}
          forceUpdate={forceUpdate}
          latestVersion={latestVersion}
          onDismiss={forceUpdate ? undefined : () => setBannerDismissed(true)}
        />
      )}
      {emailVerified === false && (
        <Pressable
          style={[styles.emailBanner, { paddingTop: insets.top + spacing.sm }]}
          onPress={() => router.push('/verify-email' as Href)}
        >
          <View style={styles.emailBannerContent}>
            <HText variant="label" color={colors.textOnAccent} style={styles.emailBannerText}>
              Vérifie ton adresse email
            </HText>
            <HText variant="label" color={colors.textOnAccent}>
              →
            </HText>
          </View>
        </Pressable>
      )}
      {emailVerified !== false && passwordExpired === true && (
        <Pressable
          style={[styles.emailBanner, { paddingTop: insets.top + spacing.sm }]}
          onPress={() => router.push('/(app)/change-password' as Href)}
        >
          <View style={styles.emailBannerContent}>
            <HText variant="label" color={colors.textOnAccent} style={styles.emailBannerText}>
              Mot de passe expiré (+60 jours) · Renouveler
            </HText>
            <HText variant="label" color={colors.textOnAccent}>
              →
            </HText>
          </View>
        </Pressable>
      )}
      <View style={styles.stackContainer}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
      </View>
      {showTabBar && (
        <BottomNavBar
          activeTab={activeTab}
          honkBadge={honkBadge}
          messageBadge={messageBadge}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, width: '100%', backgroundColor: colors.bg },
  stackContainer: { flex: 1, width: '100%' },
  emailBanner: {
    backgroundColor: colors.accent,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  emailBannerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  emailBannerText: { flex: 1 },
});
