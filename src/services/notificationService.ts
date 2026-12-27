import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

export interface NotificationPayloadData {
  route?: '/' | '/add-transaction' | '/settings' | '/notifications' | '/notes' | '/setup';
  presetType?: 'inflow' | 'outflow';
  presetAsset?: 'cash' | 'crypto';
  [key: string]: unknown;
}

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
    }),
  });
}

let androidChannelPromise: Promise<void> | null = null;

async function setupAndroidNotificationChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  if (androidChannelPromise) return androidChannelPromise;

  androidChannelPromise = (async () => {
    try {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Pengingat JagaKas',
        importance: Notifications.AndroidImportance.MAX,
      });
    } catch (channelError) {
      androidChannelPromise = null;
      console.warn('[Notification Channel Warning]:', channelError);
    }
  })();

  return androidChannelPromise;
}

export async function registerForPushNotificationsAsync(): Promise<{
  token: string | null;
  status: string;
  error?: string;
}> {
  if (Platform.OS === 'web') {
    return {
      token: null,
      status: 'unsupported',
      error: 'Push notification native tidak didukung di Web. Uji fitur ini di perangkat Android/iOS.',
    };
  }

  // Expo Go cannot issue remote push tokens on Android from SDK 53 onward.
  // Local notifications remain available there, so avoid an unsupported token request.
  if (Constants.executionEnvironment === 'storeClient' && Platform.OS === 'android') {
    const { status } = await Notifications.getPermissionsAsync();
    return {
      token: null,
      status,
      error: 'Push notification tidak tersedia di Expo Go Android. Gunakan development build; notifikasi lokal tetap bisa diuji.',
    };
  }

  await setupAndroidNotificationChannel();

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    return {
      token: null,
      status: finalStatus,
      error: 'Izin notifikasi ditolak oleh pengguna.',
    };
  }

  if (!Device.isDevice) {
    return {
      token: null,
      status: finalStatus,
      error: 'Push token membutuhkan perangkat fisik (bukan emulator). Notifikasi lokal tetap bisa diuji.',
    };
  }

  const projectId =
    Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;

  if (!projectId) {
    return {
      token: null,
      status: finalStatus,
      error: 'EAS projectId belum ada di app.json. Jalankan `eas init` untuk mengaktifkan remote push token.',
    };
  }

  try {
    const tokenResponse = await Notifications.getExpoPushTokenAsync({ projectId });
    console.log('[Push Token]:', tokenResponse.data);
    return {
      token: tokenResponse.data,
      status: finalStatus,
    };
  } catch (err: any) {
    return {
      token: null,
      status: finalStatus,
      error: err?.message ?? 'Gagal mengambil Expo Push Token.',
    };
  }
}

export async function sendInstantLocalNotification(
  title: string,
  body: string,
  data?: NotificationPayloadData
): Promise<string> {
  if (Platform.OS === 'web') return '';

  return Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: 'default',
      data: data ?? {},
    },
    trigger: null,
  });
}

export async function scheduleDelayedNotification(
  title: string,
  body: string,
  seconds: number,
  data?: NotificationPayloadData
): Promise<string> {
  if (Platform.OS === 'web') return '';

  return Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: 'default',
      data: data ?? {},
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds,
      repeats: false,
    },
  });
}

export async function scheduleDailyReminder(hour: number, minute: number): Promise<string> {
  if (Platform.OS === 'web') return '';

  return Notifications.scheduleNotificationAsync({
    content: {
      title: 'Pengingat Catatan JagaKas',
      body: 'Jangan lupa catat pemasukan atau pengeluaran hari ini.',
      sound: 'default',
      data: { route: '/add-transaction' },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
    },
  });
}

export async function cancelScheduledNotification(id: string): Promise<void> {
  if (Platform.OS === 'web') return;
  await Notifications.cancelScheduledNotificationAsync(id);
}

export async function cancelAllScheduledNotifications(): Promise<void> {
  if (Platform.OS === 'web') return;
  await Notifications.cancelAllScheduledNotificationsAsync();
}

export async function getScheduledNotificationsCount(): Promise<number> {
  if (Platform.OS === 'web') return 0;
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  return scheduled.length;
}
