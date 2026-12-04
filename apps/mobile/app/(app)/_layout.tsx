import { useEffect } from 'react';
import { Redirect, Stack } from 'expo-router';
import { useAuthStore } from '@/src/store/auth';
import { api } from '@/src/lib/api';
import { colors } from '@/src/design/tokens';
import { AuthUser } from '@/src/store/auth';

export default function AppLayout() {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);

  useEffect(() => {
    if (!user) return;
    api.get<AuthUser>('/users/me').then(setUser).catch(() => {});
  }, []);

  if (!user) return <Redirect href={'/(auth)' as any} />;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
  );
}
