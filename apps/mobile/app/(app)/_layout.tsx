import { useEffect } from 'react';
import { Redirect, Stack } from 'expo-router';
import { useAuthStore, AuthUser } from '@/src/store/auth';
import { api } from '@/src/lib/api';
import { colors } from '@/src/design/tokens';

export default function AppLayout() {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);

  useEffect(() => {
    if (!user) return;
    api.get<AuthUser>('/users/me').then(setUser).catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!user) return <Redirect href={'/(auth)' as any} />;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
  );
}
