import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

export type NotificationCategory =
  | 'event'
  | 'pengumuman'
  | 'peringatan'
  | 'info';

export interface RemoteNotificationItem {
  id: string;
  title: string;
  body: string;
  category: NotificationCategory;
  sender: string;
  route: string | null;
  data: Record<string, unknown>;
  receivedAt: string;
  read: boolean;
}

export interface PushRegistrationResult {
  token: string | null;
  status:
    | 'ready'
    | 'web'
    | 'expo_go'
    | 'simulator'
    | 'denied'
    | 'missing_project_id'
    | 'error';
  message: string;
}

export const DEFAULT_CHANNEL_ID = 'default';

const INBOX_STORAGE_KEY = 'jagakas_remote_notifications_v1';
const TOKEN_STORAGE_KEY = 'jagakas_expo_push_token_v1';
const MAX_STORED_ITEMS = 100;

const VALID_CATEGORIES: NotificationCategory[] = [
  'event',
  'pengumuman',
  'peringatan',
  'info',
];

const listeners = new Set<() => void>();
let channelReady = false;
let channelWarned = false;
let inFlightRegistration: Promise<PushRegistrationResult> | null = null;

const isExpoGo = () =>
  Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

const emitChange = () => {
  listeners.forEach((cb) => cb());
};

export const subscribeNotificationInbox = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const setupRemoteNotificationHandler = () => {
  if (Platform.OS === 'web') return;

  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      // Jika Expo SDK lama meminta properti alert, ganti 2 baris di bawah dengan `shouldShowAlert: true`
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
    }),
  });
};

const ensureAndroidChannel = async () => {
  if (Platform.OS !== 'android' || isExpoGo() || channelReady) return;

  try {
    await Notifications.setNotificationChannelAsync(DEFAULT_CHANNEL_ID, {
      name: 'Event & Pemberitahuan',
      importance: Notifications.AndroidImportance.MAX,
    });
    channelReady = true;
  } catch (err) {
    if (!channelWarned) {
      channelWarned = true;
      console.warn('Gagal menyiapkan channel notifikasi Android:', err);
    }
  }
};

export const getStoredNotifications = async (): Promise<
  RemoteNotificationItem[]
> => {
  try {
    const raw = await AsyncStorage.getItem(INBOX_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const getUnreadCount = async (): Promise<number> => {
  const items = await getStoredNotifications();
  return items.filter((item) => !item.read).length;
};

export const saveIncomingRemoteNotification = async (
  notification: Notifications.Notification
): Promise<RemoteNotificationItem | null> => {
  const id =
    notification.request.identifier ||
    `remote_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  const existing = await getStoredNotifications();
  if (existing.some((item) => item.id === id)) {
    return null;
  }

  const content = notification.request.content;
  const rawData =
    content.data && typeof content.data === 'object'
      ? (content.data as Record<string, unknown>)
      : {};

  const rawCategory =
    typeof rawData.category === 'string'
      ? rawData.category.toLowerCase()
      : 'pengumuman';
  const category: NotificationCategory = VALID_CATEGORIES.includes(
    rawCategory as NotificationCategory
  )
    ? (rawCategory as NotificationCategory)
    : 'pengumuman';

  const sender =
    typeof rawData.sender === 'string' && rawData.sender.trim().length > 0
      ? rawData.sender.trim()
      : 'Pihak Ketiga';

  const route =
    typeof rawData.route === 'string' && rawData.route.startsWith('/')
      ? rawData.route
      : null;

  const newItem: RemoteNotificationItem = {
    id,
    title: content.title?.trim() || 'Pemberitahuan Baru',
    body: content.body?.trim() || 'Ada pembaruan event atau informasi baru.',
    category,
    sender,
    route,
    data: rawData,
    receivedAt: new Date().toISOString(),
    read: false,
  };

  const next = [newItem, ...existing].slice(0, MAX_STORED_ITEMS);
  await AsyncStorage.setItem(INBOX_STORAGE_KEY, JSON.stringify(next));
  emitChange();
  return newItem;
};

export const markNotificationRead = async (id: string) => {
  const items = await getStoredNotifications();
  let changed = false;

  const next = items.map((item) => {
    if (item.id === id && !item.read) {
      changed = true;
      return { ...item, read: true };
    }
    return item;
  });

  if (!changed) return;
  await AsyncStorage.setItem(INBOX_STORAGE_KEY, JSON.stringify(next));
  emitChange();
};

export const markAllNotificationsRead = async () => {
  const items = await getStoredNotifications();
  if (items.every((item) => item.read)) return;

  const next = items.map((item) => ({ ...item, read: true }));
  await AsyncStorage.setItem(INBOX_STORAGE_KEY, JSON.stringify(next));
  emitChange();
};

export const clearAllNotifications = async () => {
  await AsyncStorage.removeItem(INBOX_STORAGE_KEY);
  emitChange();
};

export const getSavedPushToken = async (): Promise<string | null> => {
  try {
    return await AsyncStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
};

export const registerForRemotePushAsync =
  async (): Promise<PushRegistrationResult> => {
    if (Platform.OS === 'web') {
      return {
        token: null,
        status: 'web',
        message: 'Remote push token hanya aktif di perangkat Android/iOS.',
      };
    }

    if (isExpoGo()) {
      return {
        token: null,
        status: 'expo_go',
        message:
          'Expo Go SDK 53+ tidak mendukung remote push Android. Gunakan Development Build (EAS Build) untuk mengambil token dan menerima push.',
      };
    }

    if (inFlightRegistration) {
      return inFlightRegistration;
    }

    inFlightRegistration = (async (): Promise<PushRegistrationResult> => {
      await ensureAndroidChannel();

      if (!Device.isDevice) {
        return {
          token: null,
          status: 'simulator',
          message:
            'Gunakan perangkat fisik untuk menerima remote push notification.',
        };
      }

      try {
        const { status: existingStatus } =
          await Notifications.getPermissionsAsync();
        let finalStatus = existingStatus;

        if (existingStatus !== 'granted') {
          const { status } = await Notifications.requestPermissionsAsync();
          finalStatus = status;
        }

        if (finalStatus !== 'granted') {
          return {
            token: null,
            status: 'denied',
            message: 'Izin notifikasi ditolak di pengaturan perangkat.',
          };
        }

        const projectId =
          Constants?.expoConfig?.extra?.eas?.projectId ??
          Constants?.easConfig?.projectId;

        if (!projectId) {
          return {
            token: null,
            status: 'missing_project_id',
            message:
              'EAS projectId belum ditemukan di app.json (extra.eas.projectId).',
          };
        }

        const tokenResponse = await Notifications.getExpoPushTokenAsync({
          projectId,
        });
        const token = tokenResponse.data;

        await AsyncStorage.setItem(TOKEN_STORAGE_KEY, token);

        return {
          token,
          status: 'ready',
          message:
            'Perangkat siap menerima push notification dari pihak ketiga.',
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        return {
          token: null,
          status: 'error',
          message: `Gagal mendaftarkan remote push: ${msg}`,
        };
      } finally {
        inFlightRegistration = null;
      }
    })();

    return inFlightRegistration;
  };