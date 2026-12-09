import { Redirect, Stack } from 'expo-router';
import { colors } from '../../src/design/tokens';
import { useAuthStore } from '../../src/store/auth';

export default function AuthLayout() {
  const user = useAuthStore((s) => s.user);
  if (user) return <Redirect href="/(app)" />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />;
}
