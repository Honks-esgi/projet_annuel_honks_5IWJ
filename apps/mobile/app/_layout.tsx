import { useEffect } from 'react';
import { AppState } from 'react-native';
import { Stack, usePathname } from 'expo-router';
import { useFonts } from 'expo-font';
import { Syne_400Regular, Syne_700Bold, Syne_800ExtraBold } from '@expo-google-fonts/syne';
import { IBMPlexMono_400Regular, IBMPlexMono_600SemiBold } from '@expo-google-fonts/ibm-plex-mono';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { colors } from '../src/design/tokens';
import { useAuthStore } from '../src/store/auth';
import { connectSocket } from '../src/store/socket';
import { HToast } from '../src/components/atoms/HToast';
import { toastRef } from '../src/lib/toast';
import { trackMobilePageView } from '../src/lib/analytics';
import { initSentry } from '../src/lib/sentry';

void SplashScreen.preventAutoHideAsync();
initSentry();

export default function RootLayout() {
  const [fontsLoaded] = useFonts({ Syne_400Regular, Syne_700Bold, Syne_800ExtraBold, IBMPlexMono_400Regular, IBMPlexMono_600SemiBold });
  const hydrated = useAuthStore((s) => s.hasHydrated);
  const accessToken = useAuthStore((s) => s.accessToken);
  const ready = fontsLoaded && hydrated;
  const pathname = usePathname();

  useEffect(() => {
    if (ready && pathname) void trackMobilePageView(pathname);
  }, [ready, pathname]);

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  useEffect(() => {
    if (accessToken) connectSocket();
  }, [accessToken]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') connectSocket();
    });
    return () => sub.remove();
  }, []);

  if (!ready) return null;

  return (
    <SafeAreaProvider style={{ flex: 1, width: '100%', backgroundColor: colors.bg }}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
      <HToast ref={toastRef} />
    </SafeAreaProvider>
  );
}
