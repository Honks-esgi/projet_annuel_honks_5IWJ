import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { useFonts } from 'expo-font';
import { Syne_400Regular, Syne_700Bold, Syne_800ExtraBold } from '@expo-google-fonts/syne';
import { IBMPlexMono_400Regular, IBMPlexMono_600SemiBold } from '@expo-google-fonts/ibm-plex-mono';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { colors } from '../src/design/tokens';
import { useAuthStore } from '../src/store/auth';
import { connectSocket } from '../src/store/socket';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded] = useFonts({ Syne_400Regular, Syne_700Bold, Syne_800ExtraBold, IBMPlexMono_400Regular, IBMPlexMono_600SemiBold });
  // avoid login screen flash
  const hydrated = useAuthStore((s) => s.hasHydrated);
  const ready = fontsLoaded && hydrated;

  useEffect(() => {
    if (ready) {
      void SplashScreen.hideAsync();
      connectSocket();
    }
  }, [ready]);

  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
    </SafeAreaProvider>
  );
}
