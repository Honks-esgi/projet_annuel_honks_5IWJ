import { useEffect } from 'react';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';
import { api } from '../lib/api';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export function usePushToken(userId: string | undefined): void {
  useEffect(() => {
    if (!userId) return;
    if (!Device.isDevice) return; // simulator — no push token

    async function register(): Promise<void> {
      const { status: existing } = await Notifications.getPermissionsAsync();
      let status = existing;
      if (status !== 'granted') {
        const { status: asked } = await Notifications.requestPermissionsAsync();
        status = asked;
      }
      if (status !== 'granted') return;

      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('default', {
          name: 'Honks',
          importance: AndroidImportance.MAX,
        });
      }

      const { data: token } = await Notifications.getExpoPushTokenAsync({
        projectId: '74a1d6f3-c92c-49a6-a841-4c3b4b01a344',
      });

      await api.patch('/users/me/push-token', { token });
    }

    void register();
  }, [userId]);
}
