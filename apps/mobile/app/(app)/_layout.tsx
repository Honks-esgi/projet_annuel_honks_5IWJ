import { useEffect } from 'react';
import { Redirect, Stack } from 'expo-router';
import { api } from '@/src/lib/api';
import { colors } from '@/src/design/tokens';
import { useAuthStore, type AuthUser } from '@/src/store/auth';

export default function AppLayout() {
  const userId = useAuthStore((s) => s.user?.id);
  const setUser = useAuthStore((s) => s.setUser);

  useEffect(() => {
    if (!userId) return;
    api.get<AuthUser>('/users/me').then(setUser).catch(() => {
      // handled by api client
    });
  }, [userId, setUser]);

  if (!userId) return <Redirect href="/(auth)" />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />;
}
