import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Redirect, Stack, router, type Href } from 'expo-router';
import { api } from '@/src/lib/api';
import { colors, spacing } from '@/src/design/tokens';
import { HText } from '@/src/components/atoms/HText';
import { usePushToken } from '@/src/hooks/usePushToken';
import { useAuthStore, type AuthUser } from '@/src/store/auth';
import { connectSocket, disconnectSocket } from '@/src/store/socket';
import { useAppVersion } from '@/src/hooks/useAppVersion';
import { UpdateBanner } from '@/src/components/molecules/UpdateBanner';

export default function AppLayout() {
  const userId = useAuthStore((s) => s.user?.id);
  const emailVerified = useAuthStore((s) => s.user?.emailVerified);
  const setUser = useAuthStore((s) => s.setUser);
  usePushToken(userId);
  const { newVersionAvailable, forceUpdate, updateUrl, latestVersion } = useAppVersion();
  const [bannerDismissed, setBannerDismissed] = useState(false);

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
    <>
      {newVersionAvailable && !bannerDismissed && (
        <UpdateBanner
          updateUrl={updateUrl}
          forceUpdate={forceUpdate}
          latestVersion={latestVersion}
          onDismiss={forceUpdate ? undefined : () => setBannerDismissed(true)}
        />
      )}
      {emailVerified === false && (
        <Pressable style={styles.emailBanner} onPress={() => router.push('/verify-email' as Href)}>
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
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
    </>
  );
}

const styles = StyleSheet.create({
  emailBanner: {
    backgroundColor: colors.accent,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  emailBannerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  emailBannerText: { flex: 1 },
});
