import { useFinance } from '@/context/FinanceContext';
import {
    cancelAllScheduledNotifications,
    getScheduledNotificationsCount,
    registerForPushNotificationsAsync,
    scheduleDailyReminder,
    scheduleDelayedNotification,
    sendInstantLocalNotification,
} from '@/services/notificationService';
import { Ionicons } from '@expo/vector-icons';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
    Alert,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Switch,
    Text,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

interface LastNotificationLog {
  title: string;
  body: string;
  data: string;
}

export default function NotificationsScreen() {
  const router = useRouter();
  const { isDarkMode, notificationsEnabled, toggleNotifications } = useFinance();

  const [permissionStatus, setPermissionStatus] = useState<string>('memeriksa...');
  const [pushToken, setPushToken] = useState<string | null>(null);
  const [tokenError, setTokenError] = useState<string | null>(null);
  const [scheduledCount, setScheduledCount] = useState<number>(0);
  const [lastNotification, setLastNotification] = useState<LastNotificationLog | null>(null);

  const loadNotificationStatus = async () => {
    const result = await registerForPushNotificationsAsync();
    setPermissionStatus(result.status);
    setPushToken(result.token);
    setTokenError(result.error ?? null);

    const count = await getScheduledNotificationsCount();
    setScheduledCount(count);
  };

  useEffect(() => {
    loadNotificationStatus();

    if (Platform.OS === 'web') return;

    const subscription = Notifications.addNotificationReceivedListener((notification) => {
      setLastNotification({
        title: notification.request.content.title ?? '-',
        body: notification.request.content.body ?? '-',
        data: JSON.stringify(notification.request.content.data ?? {}, null, 2),
      });
    });

    return () => {
      subscription.remove();
    };
  }, []);

  const ensureCanNotify = (): boolean => {
    if (Platform.OS === 'web') {
      Alert.alert(
        'Mode Web',
        'Pengujian notifikasi native hanya berjalan di perangkat Android/iOS (Expo Go atau Development Build).'
      );
      return false;
    }
    if (!notificationsEnabled) {
      Alert.alert('Nonaktif', 'Aktifkan sakelar notifikasi terlebih dahulu.');
      return false;
    }
    return true;
  };

  const handleInstantTest = async () => {
    if (!ensureCanNotify()) return;
    await sendInstantLocalNotification(
      'Pengingat JagaKas',
      'Ketuk notifikasi ini untuk langsung membuka form Catat Transaksi.',
      { route: '/add-transaction' }
    );
  };

  const handleScheduledTest = async () => {
    if (!ensureCanNotify()) return;
    await scheduleDelayedNotification(
      'Pengingat Terjadwal (5 Detik)',
      'Ketuk untuk membuka halaman Pengaturan Limit Harian.',
      5,
      { route: '/settings' }
    );
    setScheduledCount(await getScheduledNotificationsCount());
    Alert.alert('Terjadwal', 'Notifikasi akan muncul dalam 5 detik.');
  };

  const handleDailyReminder = async () => {
    if (!ensureCanNotify()) return;
    await scheduleDailyReminder(20, 0);
    setScheduledCount(await getScheduledNotificationsCount());
    Alert.alert('Pengingat Harian Aktif', 'Notifikasi akan dikirim setiap pukul 20:00.');
  };

  const handleCancelAll = async () => {
    if (Platform.OS === 'web') return;
    await cancelAllScheduledNotifications();
    setScheduledCount(0);
    Alert.alert('Dibersihkan', 'Semua notifikasi terjadwal telah dibatalkan.');
  };

  const cardStyle = [
    styles.card,
    isDarkMode && { backgroundColor: '#1e293b', borderColor: '#334155' },
  ];
  const titleStyle = [styles.cardTitle, isDarkMode && { color: '#ffffff' }];
  const bodyStyle = [styles.bodyText, isDarkMode && { color: '#cbd5e1' }];

  return (
    <SafeAreaView style={[styles.container, isDarkMode && { backgroundColor: '#0f172a' }]}>
      <View style={[styles.header, { borderBottomColor: isDarkMode ? '#334155' : '#f1f5f9' }]}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/' as any))}
          style={[styles.backButton, isDarkMode && { backgroundColor: '#1e293b' }]}
        >
          <Ionicons name="arrow-back" size={22} color={isDarkMode ? '#ffffff' : '#0f172a'} />
        </Pressable>
        <Text style={[styles.headerTitle, isDarkMode && { color: '#ffffff' }]}>
          Pusat Notifikasi
        </Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {Platform.OS === 'web' && (
          <View style={styles.webNotice}>
            <Ionicons name="information-circle-outline" size={18} color="#92400e" />
            <Text style={styles.webNoticeText}>
              Sedang berjalan di Web. Buka lewat Expo Go / Development Build di HP untuk menguji notifikasi &amp; Push Token.
            </Text>
          </View>
        )}

        {/* Toggle Notifikasi Aplikasi */}
        <View style={cardStyle}>
          <View style={styles.rowBetween}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={titleStyle}>Notifikasi Aplikasi</Text>
              <Text style={bodyStyle}>Peringatan saat melewati batas pengeluaran harian.</Text>
            </View>
            <Switch value={notificationsEnabled} onValueChange={toggleNotifications} />
          </View>
        </View>

        {/* Pendaftaran Token Push */}
        <View style={cardStyle}>
          <View style={styles.rowBetween}>
            <Text style={titleStyle}>Status &amp; Expo Push Token</Text>
            <View
              style={[
                styles.badge,
                permissionStatus === 'granted' ? styles.badgeOk : styles.badgeWarn,
              ]}
            >
              <Text style={styles.badgeText}>{permissionStatus}</Text>
            </View>
          </View>

          {pushToken ? (
            <View style={[styles.tokenBox, isDarkMode && { backgroundColor: '#0f172a' }]}>
              <Text selectable style={[styles.tokenText, isDarkMode && { color: '#38bdf8' }]}>
                {pushToken}
              </Text>
            </View>
          ) : (
            <Text style={styles.errorText}>{tokenError ?? 'Token belum tersedia.'}</Text>
          )}

          <Pressable style={styles.secondaryBtn} onPress={loadNotificationStatus}>
            <Ionicons name="refresh-outline" size={18} color="#0f172a" />
            <Text style={styles.btnTextDark}>Muat Ulang Izin &amp; Token</Text>
          </Pressable>
        </View>

        {/* Pengujian Lokal & Terjadwal */}
        <View style={cardStyle}>
          <View style={styles.rowBetween}>
            <Text style={titleStyle}>Uji Lokal &amp; Terjadwal</Text>
            <Text style={bodyStyle}>Antrean: {scheduledCount}</Text>
          </View>

          <Pressable style={styles.primaryBtn} onPress={handleInstantTest}>
            <Ionicons name="notifications-outline" size={18} color="#ffffff" />
            <Text style={styles.btnText}>Tes Instan (Route: Add Transaction)</Text>
          </Pressable>

          <Pressable
            style={[styles.primaryBtn, { backgroundColor: '#0369a1' }]}
            onPress={handleScheduledTest}
          >
            <Ionicons name="time-outline" size={18} color="#ffffff" />
            <Text style={styles.btnText}>Jadwalkan 5 Detik (Route: Settings)</Text>
          </Pressable>

          <Pressable
            style={[styles.primaryBtn, { backgroundColor: '#16a34a' }]}
            onPress={handleDailyReminder}
          >
            <Ionicons name="calendar-outline" size={18} color="#ffffff" />
            <Text style={styles.btnText}>Aktifkan Pengingat Harian (20:00)</Text>
          </Pressable>

          <Pressable style={styles.dangerBtn} onPress={handleCancelAll}>
            <Ionicons name="trash-outline" size={18} color="#dc2626" />
            <Text style={[styles.btnTextDark, { color: '#dc2626' }]}>Batalkan Semua Jadwal</Text>
          </Pressable>
        </View>

        {/* Log Notifikasi Masuk (Foreground Listener) */}
        <View style={cardStyle}>
          <Text style={titleStyle}>Log Notifikasi Terakhir (Foreground)</Text>
          {lastNotification ? (
            <View style={[styles.logBox, isDarkMode && { backgroundColor: '#0f172a' }]}>
              <Text style={[styles.logTitle, isDarkMode && { color: '#ffffff' }]}>
                {lastNotification.title}
              </Text>
              <Text style={bodyStyle}>{lastNotification.body}</Text>
              <Text style={[styles.logMono, isDarkMode && { color: '#94a3b8' }]}>
                {lastNotification.data}
              </Text>
            </View>
          ) : (
            <Text style={bodyStyle}>Belum ada notifikasi yang diterima pada sesi ini.</Text>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: { fontSize: 16, fontWeight: 'bold', color: '#0f172a' },
  content: { padding: 20, gap: 14 },

  webNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#fef3c7',
    borderColor: '#fde68a',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  webNoticeText: { flex: 1, fontSize: 12, color: '#92400e' },

  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 10,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: 14, fontWeight: 'bold', color: '#0f172a' },
  bodyText: { fontSize: 12, color: '#64748b', marginTop: 2 },

  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  badgeOk: { backgroundColor: '#dcfce7' },
  badgeWarn: { backgroundColor: '#fef3c7' },
  badgeText: { fontSize: 11, fontWeight: 'bold', color: '#0f172a' },

  tokenBox: { backgroundColor: '#f1f5f9', padding: 12, borderRadius: 10 },
  tokenText: { fontSize: 12, fontWeight: '600', color: '#0369a1' },
  errorText: { fontSize: 12, color: '#d97706' },

  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#0f172a',
    paddingVertical: 12,
    borderRadius: 10,
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#f1f5f9',
    paddingVertical: 11,
    borderRadius: 10,
  },
  dangerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#fee2e2',
    paddingVertical: 11,
    borderRadius: 10,
  },
  btnText: { fontSize: 13, fontWeight: 'bold', color: '#ffffff' },
  btnTextDark: { fontSize: 13, fontWeight: 'bold', color: '#0f172a' },

  logBox: { backgroundColor: '#f1f5f9', padding: 12, borderRadius: 10, gap: 4 },
  logTitle: { fontSize: 13, fontWeight: 'bold', color: '#0f172a' },
  logMono: { fontSize: 11, fontFamily: 'monospace', color: '#475569', marginTop: 4 },
});