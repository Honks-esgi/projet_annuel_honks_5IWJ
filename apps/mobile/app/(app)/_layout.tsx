import { useEffect } from 'react';
import { Redirect, Stack } from 'expo-router';
import { api } from '@/src/lib/api';
import { colors } from '@/src/design/tokens';
import { usePushToken } from '@/src/hooks/usePushToken';
import { useAuthStore, type AuthUser } from '@/src/store/auth';
import { connectSocket, disconnectSocket } from '@/src/store/socket';

export default function AppLayout() {
  const userId = useAuthStore((s) => s.user?.id);
  const setUser = useAuthStore((s) => s.setUser);
  usePushToken(userId);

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
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />;
}
