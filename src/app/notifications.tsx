import { useFinance } from '@/context/FinanceContext';
import {
    NotificationCategory,
    PushRegistrationResult,
    RemoteNotificationItem,
    clearAllNotifications,
    getSavedPushToken,
    getStoredNotifications,
    markAllNotificationsRead,
    markNotificationRead,
    registerForRemotePushAsync,
    subscribeNotificationInbox,
} from '@/utils/remoteNotifications';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    FlatList,
    Platform,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type FilterKey = 'all' | 'event' | 'pengumuman' | 'peringatan';
type IconName = React.ComponentProps<typeof Ionicons>['name'];

const FILTER_OPTIONS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'Semua' },
  { key: 'event', label: 'Event' },
  { key: 'pengumuman', label: 'Pengumuman' },
  { key: 'peringatan', label: 'Peringatan' },
];

const CATEGORY_STYLE: Record<
  NotificationCategory,
  { label: string; icon: IconName; color: string; tint: string }
> = {
  event: {
    label: 'Event',
    icon: 'calendar-outline',
    color: '#3B82F6',
    tint: 'rgba(59, 130, 246, 0.14)',
  },
  pengumuman: {
    label: 'Pengumuman',
    icon: 'megaphone-outline',
    color: '#10B981',
    tint: 'rgba(16, 185, 129, 0.14)',
  },
  peringatan: {
    label: 'Peringatan',
    icon: 'alert-circle-outline',
    color: '#F59E0B',
    tint: 'rgba(245, 158, 11, 0.14)',
  },
  info: {
    label: 'Info',
    icon: 'information-circle-outline',
    color: '#64748B',
    tint: 'rgba(100, 116, 139, 0.14)',
  },
};

const MONTHS_ID = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
];

const formatNotifTime = (iso: string): string => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const day = date.getDate();
  const month = MONTHS_ID[date.getMonth()];
  const hh = date.getHours().toString().padStart(2, '0');
  const mm = date.getMinutes().toString().padStart(2, '0');
  return `${day} ${month} · ${hh}:${mm}`;
};

export default function NotificationsScreen() {
  const router = useRouter();
  const { isDarkMode } = useFinance();

  const [items, setItems] = useState<RemoteNotificationItem[]>([]);
  const [filter, setFilter] = useState<FilterKey>('all');
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [pushToken, setPushToken] = useState<string | null>(null);
  const [pushStatusText, setPushStatusText] = useState<string>('');
  const [pushStatusCode, setPushStatusCode] =
    useState<PushRegistrationResult['status'] | null>(null);
  const [isRegistering, setIsRegistering] = useState(false);
  const [showConnectionInfo, setShowConnectionInfo] = useState(false);

  const colors = {
    bg: isDarkMode ? '#000000' : '#F8FAFC',
    surface: isDarkMode ? '#0F172A' : '#FFFFFF',
    surfaceMuted: isDarkMode ? '#1E293B' : '#F1F5F9',
    border: isDarkMode ? '#1E293B' : '#E2E8F0',
    textPrimary: isDarkMode ? '#F8FAFC' : '#0F172A',
    textSecondary: isDarkMode ? '#94A3B8' : '#64748B',
    textMuted: isDarkMode ? '#64748B' : '#94A3B8',
    accent: '#10B981',
    accentSoft: isDarkMode ? 'rgba(16, 185, 129, 0.16)' : '#ECFDF5',
    danger: '#EF4444',
  };

  const loadInbox = useCallback(async () => {
    const [stored, savedToken] = await Promise.all([
      getStoredNotifications(),
      getSavedPushToken(),
    ]);
    setItems(stored);
    if (savedToken) {
      setPushToken(savedToken);
      setPushStatusCode('ready');
    }
  }, []);

  useEffect(() => {
    loadInbox();
    const unsub = subscribeNotificationInbox(() => {
      loadInbox();
    });
    return unsub;
  }, [loadInbox]);

  useFocusEffect(
    useCallback(() => {
      loadInbox();
    }, [loadInbox])
  );

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await loadInbox();
    setIsRefreshing(false);
  };

  const handleRegisterToken = async () => {
    setIsRegistering(true);
    const result = await registerForRemotePushAsync();
    setPushToken(result.token);
    setPushStatusCode(result.status);
    setPushStatusText(result.message);
    setIsRegistering(false);
  };

  const handlePressItem = async (item: RemoteNotificationItem) => {
    await markNotificationRead(item.id);
    if (item.route && item.route !== '/notifications') {
      router.push(item.route as any);
    }
  };

  const handleClearAll = () => {
    if (items.length === 0) return;

    if (Platform.OS === 'web') {
      clearAllNotifications();
      return;
    }

    Alert.alert(
      'Hapus Semua Pemberitahuan?',
      'Daftar event dan notifikasi remote di perangkat ini akan dikosongkan.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: () => clearAllNotifications(),
        },
      ]
    );
  };

  const unreadCount = useMemo(
    () => items.filter((item) => !item.read).length,
    [items]
  );

  const filteredItems = useMemo(() => {
    if (filter === 'all') return items;
    return items.filter((item) => item.category === filter);
  }, [items, filter]);

  const renderConnectionCard = () => {
    const isConnected = pushStatusCode === 'ready' && !!pushToken;

    return (
      <View
        style={[
          styles.connectionCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => setShowConnectionInfo((prev) => !prev)}
          style={styles.connectionHeader}
        >
          <View style={styles.connectionLeft}>
            <View
              style={[
                styles.statusDot,
                { backgroundColor: isConnected ? colors.accent : '#F59E0B' },
              ]}
            />
            <Text style={[styles.connectionTitle, { color: colors.textPrimary }]}>
              {isConnected
                ? 'Remote Push Terhubung'
                : 'Koneksi Remote Push Pihak Ketiga'}
            </Text>
          </View>
          <Ionicons
            name={showConnectionInfo ? 'chevron-up' : 'chevron-down'}
            size={18}
            color={colors.textSecondary}
          />
        </TouchableOpacity>

        {showConnectionInfo ? (
          <View
            style={[styles.connectionBody, { borderTopColor: colors.border }]}
          >
            <Text style={[styles.connectionDesc, { color: colors.textSecondary }]}>
              {pushStatusText ||
                'Daftarkan Expo Push Token agar server pihak ketiga dapat mengirim event dan pemberitahuan langsung ke HP ini.'}
            </Text>

            {pushToken ? (
              <View
                style={[
                  styles.tokenBox,
                  { backgroundColor: colors.surfaceMuted },
                ]}
              >
                <Text style={[styles.tokenLabel, { color: colors.textMuted }]}>
                  Expo Push Token (tekan lama untuk salin):
                </Text>
                <Text
                  selectable
                  style={[styles.tokenValue, { color: colors.textPrimary }]}
                >
                  {pushToken}
                </Text>
              </View>
            ) : null}

            <TouchableOpacity
              activeOpacity={0.85}
              disabled={isRegistering}
              onPress={handleRegisterToken}
              style={[styles.registerBtn, { backgroundColor: colors.accent }]}
            >
              {isRegistering ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="sync-outline" size={16} color="#FFFFFF" />
                  <Text style={styles.registerBtnText}>
                    {pushToken ? 'Perbarui Push Token' : 'Aktifkan Remote Push'}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        ) : null}
      </View>
    );
  };

  const listHeader = (
    <View>
      {renderConnectionCard()}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterScroll}
      >
        {FILTER_OPTIONS.map((opt) => {
          const isActive = filter === opt.key;
          return (
            <TouchableOpacity
              key={opt.key}
              activeOpacity={0.8}
              onPress={() => setFilter(opt.key)}
              style={[
                styles.filterPill,
                {
                  backgroundColor: isActive ? colors.textPrimary : colors.surface,
                  borderColor: isActive ? colors.textPrimary : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.filterText,
                  { color: isActive ? colors.bg : colors.textSecondary },
                ]}
              >
                {opt.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );

  const renderItem = ({ item }: { item: RemoteNotificationItem }) => {
    const meta = CATEGORY_STYLE[item.category] ?? CATEGORY_STYLE.info;

    return (
      <TouchableOpacity
        activeOpacity={0.78}
        onPress={() => handlePressItem(item)}
        style={[
          styles.itemCard,
          {
            backgroundColor: colors.surface,
            borderColor: item.read ? colors.border : colors.accent,
          },
        ]}
      >
        <View style={[styles.itemIconBox, { backgroundColor: meta.tint }]}>
          <Ionicons name={meta.icon} size={20} color={meta.color} />
        </View>

        <View style={styles.itemContent}>
          <View style={styles.itemTopRow}>
            <View style={styles.itemMetaLeft}>
              <Text style={[styles.categoryTag, { color: meta.color }]}>
                {meta.label}
              </Text>
              <Text style={[styles.dotSep, { color: colors.textMuted }]}>•</Text>
              <Text
                numberOfLines={1}
                style={[styles.senderText, { color: colors.textSecondary }]}
              >
                {item.sender}
              </Text>
            </View>

            <View style={styles.itemMetaRight}>
              <Text style={[styles.timeText, { color: colors.textMuted }]}>
                {formatNotifTime(item.receivedAt)}
              </Text>
              {!item.read ? (
                <View
                  style={[styles.unreadDot, { backgroundColor: colors.accent }]}
                />
              ) : null}
            </View>
          </View>

          <Text style={[styles.itemTitle, { color: colors.textPrimary }]}>
            {item.title}
          </Text>
          <Text style={[styles.itemBody, { color: colors.textSecondary }]}>
            {item.body}
          </Text>
        </View>

        {item.route && item.route !== '/notifications' ? (
          <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
        ) : null}
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[styles.container, { backgroundColor: colors.bg }]}
    >
      {/* HEADER */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={handleBack}
          hitSlop={8}
          style={[
            styles.headerIconBtn,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Ionicons name="chevron-back" size={20} color={colors.textPrimary} />
        </TouchableOpacity>

        <View style={styles.headerTitleWrap}>
          <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>
            Notifikasi
          </Text>
          {unreadCount > 0 ? (
            <View
              style={[styles.unreadPill, { backgroundColor: colors.accentSoft }]}
            >
              <Text style={[styles.unreadPillText, { color: colors.accent }]}>
                {unreadCount} baru
              </Text>
            </View>
          ) : null}
        </View>

        <View style={styles.headerActions}>
          {unreadCount > 0 ? (
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => markAllNotificationsRead()}
              accessibilityLabel="Tandai semua dibaca"
              style={[
                styles.headerIconBtn,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Ionicons
                name="checkmark-done-outline"
                size={18}
                color={colors.accent}
              />
            </TouchableOpacity>
          ) : null}

          {items.length > 0 ? (
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={handleClearAll}
              accessibilityLabel="Hapus semua notifikasi"
              style={[
                styles.headerIconBtn,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Ionicons name="trash-outline" size={18} color={colors.danger} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      <FlatList
        data={filteredItems}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        ListHeaderComponent={listHeader}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={colors.accent}
          />
        }
        ListEmptyComponent={
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View
              style={[
                styles.emptyIconBox,
                { backgroundColor: colors.surfaceMuted },
              ]}
            >
              <Ionicons
                name="notifications-off-outline"
                size={28}
                color={colors.textMuted}
              />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
              Belum Ada Event atau Pemberitahuan
            </Text>
            <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
              Notifikasi remote push dari layanan pihak ketiga yang masuk akan
              muncul otomatis di halaman ini.
            </Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  headerIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: { fontSize: 18, fontWeight: '700', letterSpacing: -0.3 },
  unreadPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  unreadPillText: { fontSize: 11, fontWeight: '700' },
  headerActions: { flexDirection: 'row', gap: 8 },

  listContent: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 28 },

  connectionCard: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 14,
    overflow: 'hidden',
  },
  connectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  connectionLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  connectionTitle: { fontSize: 13, fontWeight: '600' },
  connectionBody: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  connectionDesc: { fontSize: 12, lineHeight: 17 },
  tokenBox: { borderRadius: 10, padding: 10 },
  tokenLabel: { fontSize: 10, fontWeight: '600', marginBottom: 4 },
  tokenValue: { fontSize: 11, fontWeight: '600' },
  registerBtn: {
    height: 40,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  registerBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },

  filterScroll: { gap: 8, paddingBottom: 14 },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  filterText: { fontSize: 12, fontWeight: '600' },

  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 10,
    gap: 12,
  },
  itemIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemContent: { flex: 1, minWidth: 0 },
  itemTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 4,
  },
  itemMetaLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flex: 1,
    minWidth: 0,
  },
  categoryTag: { fontSize: 11, fontWeight: '700' },
  dotSep: { fontSize: 10 },
  senderText: { fontSize: 11, flexShrink: 1 },
  itemMetaRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  timeText: { fontSize: 10, fontWeight: '500' },
  unreadDot: { width: 7, height: 7, borderRadius: 3.5 },
  itemTitle: { fontSize: 14, fontWeight: '700', marginBottom: 3 },
  itemBody: { fontSize: 12, lineHeight: 17 },

  emptyCard: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 36,
    paddingHorizontal: 20,
    alignItems: 'center',
    marginTop: 8,
  },
  emptyIconBox: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 6,
    textAlign: 'center',
  },
  emptySub: { fontSize: 12, lineHeight: 18, textAlign: 'center' },
});