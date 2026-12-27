import {
  DatePickerModal,
  formatDateDisplay,
} from '@/components/DatePickerModal';
import { JagaKasLogo } from '@/components/JagakasLogo';
import { PortfolioView } from '@/components/PortfolioView';
import { HistoryFilterType, useFinance } from '@/context/FinanceContext';
import { Transaction } from '@/types';
import {
  CATEGORY_META,
  PoolCategory,
  WorkPool,
  formatDueDate,
} from '@/types/capital';
import { formatRupiah } from '@/utils/formatters';
import {
  getUnreadCount,
  subscribeNotificationInbox,
} from '@/utils/remoteNotifications';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type ActiveTab = 'home' | 'portofolio' | 'jelajah' | 'history';
type IconName = React.ComponentProps<typeof Ionicons>['name'];

const INITIAL_WORK_POOLS: WorkPool[] = [
  {
    id: 'pool-kas-01',
    title: 'Operasional Kurir & Pengantaran Harian',
    description:
      'Talangan bahan bakar dan kebutuhan operasional armada kurir lokal untuk pengiriman paket harian.',
    category: 'kas_kerja',
    targetAmount: 3000000,
    fundedAmount: 2100000,
    userAllocated: 0,
    workersCount: 6,
    dueDate: '2027-01-12',
    estReturnPct: 0,
    realizedGain: 0,
    estimatedGain: 0,
    status: 'open',
  },
  {
    id: 'pool-proyek-01',
    title: 'Konveksi Seragam Komunitas & Kampus',
    description:
      'Pengadaan bahan katun dan ongkos jahit untuk pesanan 120 kaos dan jaket organisasi.',
    category: 'proyek_tetap',
    targetAmount: 8000000,
    fundedAmount: 5200000,
    userAllocated: 0,
    workersCount: 5,
    dueDate: '2027-01-30',
    estReturnPct: 6,
    realizedGain: 0,
    estimatedGain: 0,
    status: 'open',
  },
  {
    id: 'pool-usaha-01',
    title: 'Stok Bahan Kopi Susu & Kemasan',
    description:
      'Penambahan stok biji kopi, susu, dan gelas kemasan untuk operasional kedai skala kecil.',
    category: 'modal_usaha',
    targetAmount: 6000000,
    fundedAmount: 3600000,
    userAllocated: 0,
    workersCount: 3,
    dueDate: '2027-02-20',
    estReturnPct: 8,
    realizedGain: 0,
    estimatedGain: 0,
    status: 'open',
  },
  {
    id: 'pool-kas-02',
    title: 'Belanja Bahan Baku Katering Harian',
    description:
      'Modal belanja beras, lauk, dan sayur segar untuk memenuhi pesanan makan siang karyawan.',
    category: 'kas_kerja',
    targetAmount: 2500000,
    fundedAmount: 1500000,
    userAllocated: 0,
    workersCount: 4,
    dueDate: '2027-01-08',
    estReturnPct: 2.5,
    realizedGain: 0,
    estimatedGain: 0,
    status: 'open',
  },
  {
    id: 'pool-proyek-02',
    title: 'Produksi Desain & Cetak Kemasan UMKM',
    description:
      'Cetak box kraft dan stiker label untuk kontrak pasokan tetap tiga usaha kuliner lokal.',
    category: 'proyek_tetap',
    targetAmount: 5000000,
    fundedAmount: 2750000,
    userAllocated: 0,
    workersCount: 3,
    dueDate: '2027-02-10',
    estReturnPct: 5,
    realizedGain: 0,
    estimatedGain: 0,
    status: 'open',
  },
  {
    id: 'pool-usaha-02',
    title: 'Pengadaan Gerobak & Stok Kuliner Sore',
    description:
      'Pembelian unit etalase, kompor, dan bahan baku awal untuk pembukaan titik jual baru.',
    category: 'modal_usaha',
    targetAmount: 10000000,
    fundedAmount: 4000000,
    userAllocated: 0,
    workersCount: 2,
    dueDate: '2027-03-05',
    estReturnPct: 10,
    realizedGain: 0,
    estimatedGain: 0,
    status: 'open',
  },
];

const QUICK_FUND_AMOUNTS = [50000, 100000, 250000, 500000];

const POOL_CATEGORY_ORDER: PoolCategory[] = [
  'kas_kerja',
  'proyek_tetap',
  'modal_usaha',
];

const BOTTOM_TABS: {
  key: ActiveTab | 'pengaturan';
  label: string;
  activeIcon: IconName;
  inactiveIcon: IconName;
}[] = [
  {
    key: 'home',
    label: 'Home',
    activeIcon: 'home',
    inactiveIcon: 'home-outline',
  },
  {
    key: 'portofolio',
    label: 'Portofolio',
    activeIcon: 'pie-chart',
    inactiveIcon: 'pie-chart-outline',
  },
  {
    key: 'jelajah',
    label: 'Jelajah',
    activeIcon: 'compass',
    inactiveIcon: 'compass-outline',
  },
  {
    key: 'history',
    label: 'Riwayat',
    activeIcon: 'receipt',
    inactiveIcon: 'receipt-outline',
  },
  {
    key: 'pengaturan',
    label: 'Pengaturan',
    activeIcon: 'settings',
    inactiveIcon: 'settings-outline',
  },
];

const showAlert = (title: string, message: string) => {
  if (Platform.OS === 'web') {
    window.alert(`${title}\n\n${message}`);
    return;
  }
  Alert.alert(title, message);
};

const showConfirmNavigate = (
  title: string,
  message: string,
  onConfirm: () => void
) => {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${message}`)) {
      onConfirm();
    }
    return;
  }
  Alert.alert(title, message, [
    { text: 'Tetap di Sini', style: 'cancel' },
    { text: 'Lihat Portofolio', onPress: onConfirm },
  ]);
};

export default function DashboardScreen() {
  const router = useRouter();
  const {
    cashBalance,
    dailyLimit,
    todayOutflow,
    totalTransactionCount,
    transactions,
    isDarkMode,
    isSyncingData,
    isLoadingMore,
    hasMoreTransactions,
    addTransaction,
    searchTransactionsServer,
    loadMoreTransactions,
  } = useFinance();

  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [hideBalance, setHideBalance] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [pools, setPools] = useState<WorkPool[]>(INITIAL_WORK_POOLS);
  const [selectedPoolId, setSelectedPoolId] = useState<string | null>(null);
  const [fundTargetPoolId, setFundTargetPoolId] = useState<string | null>(null);
  const [fundAmountInput, setFundAmountInput] = useState('');
  const [isFunding, setIsFunding] = useState(false);
  const [exploreCategory, setExploreCategory] = useState<'all' | PoolCategory>(
    'all'
  );

  const [historyFilter, setHistoryFilter] = useState<HistoryFilterType>('all');
  const [searchDate, setSearchDate] = useState<string>('');
  const [datePickerVisible, setDatePickerVisible] = useState(false);
  const [searchKeyword, setSearchKeyword] = useState<string>('');

  const selectedPool = useMemo(
    () => pools.find((p) => p.id === selectedPoolId) ?? null,
    [pools, selectedPoolId]
  );
  const fundTargetPool = useMemo(
    () => pools.find((p) => p.id === fundTargetPoolId) ?? null,
    [pools, fundTargetPoolId]
  );

  // Sinkronisasi jumlah notifikasi remote yang belum dibaca
  useEffect(() => {
    const syncUnread = async () => {
      setUnreadCount(await getUnreadCount());
    };
    void syncUnread();
    return subscribeNotificationInbox(() => {
      void syncUnread();
    });
  }, []);

  // Debounce pencarian server hanya saat tab Riwayat aktif
  useEffect(() => {
    if (activeTab !== 'history') return;

    const timer = setTimeout(() => {
      searchTransactionsServer({
        filter: historyFilter,
        keyword: searchKeyword,
        customDate: searchDate,
      });
    }, 400);

    return () => clearTimeout(timer);
  }, [activeTab, historyFilter, searchKeyword, searchDate]);

  const remainingDailyBudget = Math.max(0, dailyLimit - todayOutflow);
  const budgetProgress = Math.min(100, (todayOutflow / (dailyLimit || 1)) * 100);

  const totalAllocated = useMemo(
    () => pools.reduce((sum, pool) => sum + pool.userAllocated, 0),
    [pools]
  );
  const totalBalance = cashBalance + totalAllocated;
  const featuredPools = useMemo(() => pools.slice(0, 3), [pools]);
  const recentTransactions = useMemo(
    () => transactions.slice(0, 3),
    [transactions]
  );

  const maskValue = (value: string) => (hideBalance ? '••••••••' : value);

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
    gainText: isDarkMode ? '#34D399' : '#059669',
    danger: '#EF4444',
  };

  const groupedPools = useMemo(() => {
    return POOL_CATEGORY_ORDER.map((cat) => ({
      category: cat,
      meta: CATEGORY_META[cat],
      items: pools.filter((p) => p.category === cat),
    }));
  }, [pools]);

  const visibleGroupedPools = useMemo(() => {
    if (exploreCategory === 'all') {
      return groupedPools.filter((group) => group.items.length > 0);
    }
    return groupedPools.filter((group) => group.category === exploreCategory);
  }, [groupedPools, exploreCategory]);

  const openNotifications = () => router.push('/notifications' as any);
  const openAddTransaction = () => {
    setSelectedPoolId(null);
    setFundTargetPoolId(null);
    router.push('/add-transaction' as any);
  };

  const openFundModal = (pool: WorkPool) => {
    setSelectedPoolId(null);
    setFundAmountInput('');
    setFundTargetPoolId(pool.id);
  };

  const parsedFundAmount = Number(fundAmountInput.replace(/[^\d]/g, '')) || 0;
  const fundRemainingTarget = fundTargetPool
    ? Math.max(fundTargetPool.targetAmount - fundTargetPool.fundedAmount, 0)
    : 0;
  const maxFundable = Math.max(0, Math.min(cashBalance, fundRemainingTarget));

  const fundValidationError = !fundTargetPool
    ? ''
    : fundRemainingTarget <= 0 || fundTargetPool.status !== 'open'
      ? 'Slot kerja ini sudah penuh.'
      : cashBalance <= 0
        ? 'Saldo Kas Utama Rp 0. Catat / Isi Kas terlebih dahulu.'
        : parsedFundAmount > cashBalance
          ? `Nominal melebihi Saldo Kas Utama (${formatRupiah(cashBalance)}).`
          : parsedFundAmount > fundRemainingTarget
            ? `Nominal melebihi sisa target (${formatRupiah(fundRemainingTarget)}).`
            : '';

  const canSubmitFund =
    !!fundTargetPool &&
    !isFunding &&
    !fundValidationError &&
    parsedFundAmount > 0;

  const handleConfirmFund = async () => {
    if (!fundTargetPool || !canSubmitFund) return;

    const target = fundTargetPool;
    const amount = parsedFundAmount;

    try {
      setIsFunding(true);
      await Promise.resolve(
        addTransaction({
          title: `Alokasi Slot: ${target.title}`,
          amount,
          type: 'outflow',
          category: 'Alokasi Slot',
        })
      );

      setPools((prev) =>
        prev.map((p) => {
          if (p.id !== target.id) return p;
          const nextUserAllocated = p.userAllocated + amount;
          return {
            ...p,
            fundedAmount: Math.min(p.targetAmount, p.fundedAmount + amount),
            userAllocated: nextUserAllocated,
            estimatedGain: Math.round(nextUserAllocated * (p.estReturnPct / 100)),
          };
        })
      );

      setFundTargetPoolId(null);
      setFundAmountInput('');

      showConfirmNavigate(
        'Alokasi Berhasil',
        `${formatRupiah(amount)} dialokasikan ke "${target.title}". Lihat di tab Portofolio sekarang?`,
        () => setActiveTab('portofolio')
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      showAlert('Gagal Mengalokasikan Dana', msg);
    } finally {
      setIsFunding(false);
    }
  };

  // Header konsisten: Logo JagaKas di kiri, ikon lonceng notifikasi di kanan
  const renderTopBar = () => (
    <View style={styles.topBar}>
      <JagaKasLogo isDarkMode={isDarkMode} />

      <View style={styles.topBarRight}>
        {isSyncingData ? (
          <ActivityIndicator size="small" color={colors.accent} />
        ) : null}
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={openNotifications}
          hitSlop={8}
          accessibilityLabel="Buka notifikasi"
          style={[
            styles.bellButton,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Ionicons
            name={unreadCount > 0 ? 'notifications' : 'notifications-outline'}
            size={20}
            color={colors.textPrimary}
          />
          {unreadCount > 0 ? (
            <View style={[styles.notifDot, { borderColor: colors.surface }]} />
          ) : null}
        </TouchableOpacity>
      </View>
    </View>
  );

  // =========================================================
  // TAB HOME
  // =========================================================
  const renderHomeTab = () => {
    const quickActions: {
      key: string;
      label: string;
      icon: IconName;
      bg: string;
      fg: string;
      onPress: () => void;
    }[] = [
      {
        key: 'catat',
        label: 'Isi Kas',
        icon: 'add-circle-outline',
        bg: colors.accentSoft,
        fg: colors.accent,
        onPress: openAddTransaction,
      },
      {
        key: 'portofolio',
        label: 'Portofolio',
        icon: 'pie-chart-outline',
        bg: colors.surfaceMuted,
        fg: colors.textPrimary,
        onPress: () => setActiveTab('portofolio'),
      },
      {
        key: 'jelajah',
        label: 'Jelajah',
        icon: 'compass-outline',
        bg: colors.surfaceMuted,
        fg: colors.textPrimary,
        onPress: () => setActiveTab('jelajah'),
      },
      {
        key: 'riwayat',
        label: 'Riwayat',
        icon: 'receipt-outline',
        bg: colors.surfaceMuted,
        fg: colors.textPrimary,
        onPress: () => setActiveTab('history'),
      },
    ];

    return (
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.bg }}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. KARTU RINGKASAN SALDO */}
        <View
          style={[
            styles.homeHeroCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.homeHeroTopRow}>
            <View style={styles.homeLabelWithEye}>
              <Text style={[styles.homeHeroLabel, { color: colors.textSecondary }]}>
                Total Nilai JagaKas
              </Text>
              <TouchableOpacity
                onPress={() => setHideBalance((prev) => !prev)}
                hitSlop={10}
                accessibilityLabel={
                  hideBalance ? 'Tampilkan saldo' : 'Sembunyikan saldo'
                }
              >
                <Ionicons
                  name={hideBalance ? 'eye-off-outline' : 'eye-outline'}
                  size={16}
                  color={colors.textSecondary}
                />
              </TouchableOpacity>
            </View>

            <View
              style={[styles.countBadge, { backgroundColor: colors.accentSoft }]}
            >
              <Text style={[styles.countBadgeText, { color: colors.gainText }]}>
                {totalTransactionCount.toLocaleString('id-ID')} Transaksi
              </Text>
            </View>
          </View>

          <Text style={[styles.homeHeroValue, { color: colors.textPrimary }]}>
            {maskValue(formatRupiah(totalBalance))}
          </Text>

          <View
            style={[
              styles.homeSplitRow,
              { backgroundColor: colors.surfaceMuted },
            ]}
          >
            <View style={styles.homeSplitCol}>
              <Text style={[styles.homeSplitLabel, { color: colors.textSecondary }]}>
                Saldo Kas Utama
              </Text>
              <Text style={[styles.homeSplitAmount, { color: colors.textPrimary }]}>
                {maskValue(formatRupiah(cashBalance))}
              </Text>
            </View>

            <View
              style={[styles.homeSplitDivider, { backgroundColor: colors.border }]}
            />

            <View style={styles.homeSplitCol}>
              <Text style={[styles.homeSplitLabel, { color: colors.textSecondary }]}>
                Modal di Slot
              </Text>
              <Text style={[styles.homeSplitAmount, { color: colors.gainText }]}>
                {maskValue(formatRupiah(totalAllocated))}
              </Text>
            </View>
          </View>

          <View style={styles.homeHeroActions}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={openAddTransaction}
              style={[styles.homePrimaryBtn, { backgroundColor: colors.accent }]}
            >
              <Ionicons name="add" size={18} color="#FFFFFF" />
              <Text style={styles.homePrimaryBtnText}>Catat / Isi Kas</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => setActiveTab('portofolio')}
              style={[
                styles.homeSecondaryBtn,
                { borderColor: colors.border, backgroundColor: colors.bg },
              ]}
            >
              <Text
                style={[styles.homeSecondaryBtnText, { color: colors.textPrimary }]}
              >
                Lihat Portofolio
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 2. MENU CEPAT (4 IKON) */}
        <View
          style={[
            styles.quickGrid,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          {quickActions.map((act) => (
            <TouchableOpacity
              key={act.key}
              activeOpacity={0.75}
              onPress={act.onPress}
              style={styles.quickItem}
            >
              <View style={[styles.quickIconBox, { backgroundColor: act.bg }]}>
                <Ionicons name={act.icon} size={22} color={act.fg} />
              </View>
              <Text
                numberOfLines={1}
                style={[styles.quickLabel, { color: colors.textPrimary }]}
              >
                {act.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* 3. BATAS BELANJA HARIAN */}
        <View
          style={[
            styles.budgetCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.budgetTitle, { color: colors.textPrimary }]}>
              Sisa Batas Belanja Hari Ini
            </Text>
            <Text
              style={[
                styles.budgetRemaining,
                { color: budgetProgress >= 90 ? colors.danger : colors.gainText },
              ]}
            >
              {maskValue(formatRupiah(remainingDailyBudget))}
            </Text>
          </View>

          <View
            style={[
              styles.progressTrack,
              { backgroundColor: colors.surfaceMuted },
            ]}
          >
            <View
              style={[
                styles.progressFill,
                {
                  width: `${budgetProgress}%`,
                  backgroundColor:
                    budgetProgress >= 90 ? colors.danger : colors.accent,
                },
              ]}
            />
          </View>

          <Text style={[styles.budgetMeta, { color: colors.textSecondary }]}>
            Terpakai {maskValue(formatRupiah(todayOutflow))} dari{' '}
            {maskValue(formatRupiah(dailyLimit))} ({Math.round(budgetProgress)}%)
          </Text>
        </View>

        {/* 4. AKTIVITAS TERBARU */}
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              Aktivitas Terbaru
            </Text>
            <TouchableOpacity
              onPress={() => setActiveTab('history')}
              hitSlop={8}
            >
              <Text style={[styles.sectionLink, { color: colors.accent }]}>
                Semua riwayat
              </Text>
            </TouchableOpacity>
          </View>

          {recentTransactions.length === 0 ? (
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Ionicons
                name="document-text-outline"
                size={26}
                color={colors.textMuted}
              />
              <Text
                style={[styles.emptySubtext, { color: colors.textSecondary }]}
              >
                Belum ada transaksi yang dimuat. Buka tab Riwayat atau tekan Catat
                / Isi Kas untuk menambah data baru.
              </Text>
            </View>
          ) : (
            <View
              style={[
                styles.cardGroup,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              {recentTransactions.map((tx, idx) => {
                const isInflow = tx.type === 'inflow';
                const isLast = idx === recentTransactions.length - 1;
                return (
                  <View
                    key={tx.id}
                    style={[
                      styles.homeTxRow,
                      !isLast && {
                        borderBottomWidth: StyleSheet.hairlineWidth,
                        borderBottomColor: colors.border,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.txIconBox,
                        { backgroundColor: isInflow ? '#DCFCE7' : '#FEE2E2' },
                      ]}
                    >
                      <Ionicons
                        name={isInflow ? 'arrow-down' : 'arrow-up'}
                        size={16}
                        color={isInflow ? '#16A34A' : '#DC2626'}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text
                        numberOfLines={1}
                        style={[styles.txTitle, { color: colors.textPrimary }]}
                      >
                        {tx.title}
                      </Text>
                      <Text
                        style={[styles.txMeta, { color: colors.textSecondary }]}
                      >
                        {tx.category} • {tx.date}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.txAmount,
                        { color: isInflow ? '#16A34A' : '#DC2626' },
                      ]}
                    >
                      {isInflow ? '+' : '-'}
                      {maskValue(formatRupiah(tx.amount))}
                    </Text>
                  </View>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>
    );
  };

  // =========================================================
  // TAB RIWAYAT & JELAJAH
  // =========================================================
  const historyHeader = (
    <View>
      <View style={styles.tabHeader}>
        <View style={styles.historyTitleRow}>
          <Text style={[styles.tabHeaderTitle, { color: colors.textPrimary }]}>
            Riwayat Transaksi
          </Text>
          <View
            style={[
              styles.countBadge,
              { backgroundColor: colors.surfaceMuted },
            ]}
          >
            <Text style={[styles.countBadgeText, { color: colors.accent }]}>
              {totalTransactionCount.toLocaleString('id-ID')} Data
            </Text>
          </View>
        </View>
        <Text style={[styles.tabHeaderSub, { color: colors.textSecondary }]}>
          Sisa batas harian: {formatRupiah(remainingDailyBudget)}
        </Text>
        <View
          style={[styles.progressTrack, { backgroundColor: colors.surfaceMuted }]}
        >
          <View
            style={[
              styles.progressFill,
              {
                width: `${budgetProgress}%`,
                backgroundColor:
                  budgetProgress >= 90 ? colors.danger : colors.accent,
              },
            ]}
          />
        </View>
      </View>

      {historyFilter === 'custom' ? (
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => setDatePickerVisible(true)}
          style={[
            styles.searchBar,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Ionicons
            name="calendar-outline"
            size={18}
            color={colors.accent}
            style={{ marginRight: 8 }}
          />
          <Text
            style={[
              styles.searchInput,
              {
                color: searchDate ? colors.textPrimary : colors.textMuted,
                fontWeight: searchDate ? '600' : '400',
                paddingVertical: 2,
              },
            ]}
          >
            {searchDate
              ? formatDateDisplay(searchDate)
              : 'Ketuk untuk memilih tanggal'}
          </Text>
          {searchDate !== '' ? (
            <Pressable
              hitSlop={8}
              onPress={(e) => {
                e.stopPropagation();
                setSearchDate('');
                setHistoryFilter('all');
              }}
            >
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </Pressable>
          ) : (
            <Ionicons name="chevron-down" size={18} color={colors.textMuted} />
          )}
        </TouchableOpacity>
      ) : (
        <View
          style={[
            styles.searchBar,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Ionicons
            name="search-outline"
            size={18}
            color={colors.textMuted}
            style={{ marginRight: 8 }}
          />
          <TextInput
            style={[styles.searchInput, { color: colors.textPrimary }]}
            placeholder="Cari riwayat transaksi..."
            placeholderTextColor={colors.textMuted}
            value={searchKeyword}
            onChangeText={setSearchKeyword}
          />
          {searchKeyword !== '' && (
            <Pressable onPress={() => setSearchKeyword('')}>
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </Pressable>
          )}
        </View>
      )}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterScroll}
      >
        {[
          { id: 'all', label: 'Semua' },
          { id: 'today', label: 'Hari Ini' },
          { id: '7days', label: '7 Hari' },
          { id: 'month', label: 'Bulan Ini' },
          {
            id: 'custom',
            label: searchDate ? formatDateDisplay(searchDate) : 'Pilih Tanggal',
          },
        ].map((item) => {
          const active = historyFilter === item.id;
          return (
            <Pressable
              key={item.id}
              onPress={() => {
                if (item.id === 'custom') {
                  setDatePickerVisible(true);
                } else {
                  setHistoryFilter(item.id as HistoryFilterType);
                  setSearchDate('');
                }
              }}
              style={[
                styles.filterChip,
                {
                  backgroundColor: active ? colors.textPrimary : colors.surface,
                  borderColor: active ? colors.textPrimary : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.filterChipText,
                  { color: active ? colors.bg : colors.textSecondary },
                ]}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );

  const renderTransactionItem = ({ item: tx }: { item: Transaction }) => {
    const isInflow = tx.type === 'inflow';
    return (
      <View
        style={[
          styles.txCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View
          style={[
            styles.txIconBox,
            { backgroundColor: isInflow ? '#DCFCE7' : '#FEE2E2' },
          ]}
        >
          <Ionicons
            name={isInflow ? 'arrow-down' : 'arrow-up'}
            size={18}
            color={isInflow ? '#16A34A' : '#DC2626'}
          />
        </View>

        <View style={{ flex: 1 }}>
          <Text style={[styles.txTitle, { color: colors.textPrimary }]}>
            {tx.title}
          </Text>
          <Text style={[styles.txMeta, { color: colors.textSecondary }]}>
            {tx.category} • {tx.date}
          </Text>
        </View>

        <Text
          style={[
            styles.txAmount,
            { color: isInflow ? '#16A34A' : '#DC2626' },
          ]}
        >
          {isInflow ? '+' : '-'}
          {formatRupiah(tx.amount)}
        </Text>
      </View>
    );
  };

  const renderExploreTab = () => {
    const categoryFilters: { id: 'all' | PoolCategory; label: string }[] = [
      { id: 'all', label: 'Semua' },
      ...POOL_CATEGORY_ORDER.map((cat) => ({
        id: cat,
        label: CATEGORY_META[cat].shortLabel,
      })),
    ];

    return (
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.bg }}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.tabHeader}>
          <Text style={[styles.tabHeaderTitle, { color: colors.textPrimary }]}>
            Jelajah Slot Kerja
          </Text>
          <Text style={[styles.tabHeaderSub, { color: colors.textSecondary }]}>
            Saldo tersedia untuk alokasi: {formatRupiah(cashBalance)}
          </Text>
        </View>

        {/* SLOT KERJA PILIHAN */}
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              Slot Kerja Pilihan
            </Text>
            <View
              style={[
                styles.countBadge,
                { backgroundColor: colors.surfaceMuted },
              ]}
            >
              <Text
                style={[styles.countBadgeText, { color: colors.textSecondary }]}
              >
                {pools.length} Slot
              </Text>
            </View>
          </View>

          {featuredPools.length === 0 ? (
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Ionicons
                name="briefcase-outline"
                size={26}
                color={colors.textMuted}
              />
              <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
                Belum Ada Slot Kerja
              </Text>
              <Text
                style={[styles.emptySubtext, { color: colors.textSecondary }]}
              >
                Slot kerja pilihan akan tampil di sini setelah ditambahkan.
              </Text>
            </View>
          ) : (
            <View
              style={[
                styles.cardGroup,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              {featuredPools.map((pool, idx) => {
                const meta = CATEGORY_META[pool.category];
                const pct =
                  pool.targetAmount > 0
                    ? Math.min(
                        Math.round((pool.fundedAmount / pool.targetAmount) * 100),
                        100
                      )
                    : 0;
                const isLast = idx === featuredPools.length - 1;

                return (
                  <TouchableOpacity
                    key={pool.id}
                    activeOpacity={0.75}
                    onPress={() => setSelectedPoolId(pool.id)}
                    style={[
                      styles.poolRow,
                      !isLast && {
                        borderBottomWidth: StyleSheet.hairlineWidth,
                        borderBottomColor: colors.border,
                      },
                    ]}
                  >
                    <View
                      style={[styles.poolDot, { backgroundColor: meta.color }]}
                    />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.poolTitle,
                          { color: colors.textPrimary },
                        ]}
                      >
                        {pool.title}
                      </Text>
                      <Text
                        style={[
                          styles.poolMeta,
                          { color: colors.textSecondary },
                        ]}
                      >
                        {meta.shortLabel} · Terkumpul {pct}% ·{' '}
                        {formatDueDate(pool.dueDate)}
                        {pool.userAllocated > 0
                          ? ` · Danamu ${formatRupiah(pool.userAllocated)}`
                          : ''}
                      </Text>
                    </View>
                    <Ionicons
                      name="chevron-forward"
                      size={16}
                      color={colors.textMuted}
                    />
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>

        {/* FILTER & DAFTAR SLOT PER KATEGORI */}
        {pools.length > 0 ? (
          <>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterScroll}
            >
              {categoryFilters.map((item) => {
                const active = exploreCategory === item.id;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => setExploreCategory(item.id)}
                    style={[
                      styles.filterChip,
                      {
                        backgroundColor: active
                          ? colors.textPrimary
                          : colors.surface,
                        borderColor: active
                          ? colors.textPrimary
                          : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        { color: active ? colors.bg : colors.textSecondary },
                      ]}
                    >
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {visibleGroupedPools.map((group) => (
              <View key={group.category} style={styles.groupSection}>
                <View style={styles.groupHeader}>
                  <View
                    style={[
                      styles.groupDot,
                      { backgroundColor: group.meta.color },
                    ]}
                  />
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[styles.groupTitle, { color: colors.textPrimary }]}
                    >
                      {group.meta.label}
                    </Text>
                    <Text
                      style={[
                        styles.groupDesc,
                        { color: colors.textSecondary },
                      ]}
                    >
                      {group.meta.desc}
                    </Text>
                  </View>
                </View>

                {group.items.length === 0 ? (
                  <View
                    style={[
                      styles.categoryEmptyBox,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.categoryEmptyText,
                        { color: colors.textSecondary },
                      ]}
                    >
                      Belum ada slot di kategori ini.
                    </Text>
                  </View>
                ) : (
                  <View
                    style={[
                      styles.cardGroup,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    {group.items.map((pool, idx) => {
                      const remaining = Math.max(
                        pool.targetAmount - pool.fundedAmount,
                        0
                      );
                      const isSlotOpen =
                        remaining > 0 && pool.status === 'open';
                      const pct =
                        pool.targetAmount > 0
                          ? Math.min(
                              Math.round(
                                (pool.fundedAmount / pool.targetAmount) * 100
                              ),
                              100
                            )
                          : 0;
                      const isLast = idx === group.items.length - 1;

                      return (
                        <TouchableOpacity
                          key={pool.id}
                          activeOpacity={0.8}
                          onPress={() => setSelectedPoolId(pool.id)}
                          style={[
                            styles.exploreRow,
                            !isLast && {
                              borderBottomWidth: StyleSheet.hairlineWidth,
                              borderBottomColor: colors.border,
                            },
                          ]}
                        >
                          <View style={{ flex: 1 }}>
                            <Text
                              style={[
                                styles.exploreTitle,
                                { color: colors.textPrimary },
                              ]}
                            >
                              {pool.title}
                            </Text>
                            <Text
                              numberOfLines={2}
                              style={[
                                styles.exploreDesc,
                                { color: colors.textSecondary },
                              ]}
                            >
                              {pool.description}
                            </Text>

                            <View style={styles.exploreMetaRow}>
                              <Text
                                style={[
                                  styles.exploreMeta,
                                  { color: colors.textMuted },
                                ]}
                              >
                                {pool.workersCount} pekerja · Sisa{' '}
                                {formatRupiah(remaining)} ({100 - pct}%)
                              </Text>
                              <Text
                                style={[
                                  styles.exploreReturn,
                                  {
                                    color:
                                      pool.estReturnPct > 0
                                        ? colors.gainText
                                        : colors.textSecondary,
                                  },
                                ]}
                              >
                                {pool.estReturnPct > 0
                                  ? `Est. +${pool.estReturnPct}%`
                                  : 'Cair cepat'}
                              </Text>
                            </View>

                            {pool.userAllocated > 0 ? (
                              <Text
                                style={[
                                  styles.allocatedTag,
                                  { color: colors.gainText },
                                ]}
                              >
                                Danamu di slot: {formatRupiah(pool.userAllocated)}
                              </Text>
                            ) : null}
                          </View>

                          <TouchableOpacity
                            activeOpacity={0.85}
                            disabled={!isSlotOpen}
                            onPress={(e) => {
                              e.stopPropagation();
                              openFundModal(pool);
                            }}
                            style={[
                              styles.fundChip,
                              {
                                backgroundColor: isSlotOpen
                                  ? colors.accent
                                  : colors.surfaceMuted,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.fundChipText,
                                {
                                  color: isSlotOpen
                                    ? '#FFFFFF'
                                    : colors.textMuted,
                                },
                              ]}
                            >
                              {isSlotOpen ? 'Danai' : 'Penuh'}
                            </Text>
                          </TouchableOpacity>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}
              </View>
            ))}
          </>
        ) : null}
      </ScrollView>
    );
  };

  const selectedRemaining = selectedPool
    ? Math.max(selectedPool.targetAmount - selectedPool.fundedAmount, 0)
    : 0;

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[styles.container, { backgroundColor: colors.bg }]}
    >
      {activeTab !== 'portofolio' ? renderTopBar() : null}

      <View style={{ flex: 1 }}>
        {activeTab === 'home' ? (
          renderHomeTab()
        ) : activeTab === 'portofolio' ? (
          <PortfolioView
            isDarkMode={isDarkMode}
            availableCash={cashBalance}
            pools={pools}
            isRefreshing={isSyncingData}
            hasUnreadNotifications={unreadCount > 0}
            onRefresh={() =>
              searchTransactionsServer({
                filter: historyFilter,
                keyword: searchKeyword,
                customDate: searchDate,
              })
            }
            onTopUp={openAddTransaction}
            onAllocate={() => setActiveTab('jelajah')}
            onSelectPool={(pool) => setSelectedPoolId(pool.id)}
            onOpenNotifications={openNotifications}
          />
        ) : activeTab === 'jelajah' ? (
          renderExploreTab()
        ) : (
          <FlatList
            data={transactions}
            keyExtractor={(item) => item.id}
            renderItem={renderTransactionItem}
            ListHeaderComponent={historyHeader}
            contentContainerStyle={[styles.scrollContent, { paddingBottom: 96 }]}
            showsVerticalScrollIndicator={false}
            initialNumToRender={12}
            maxToRenderPerBatch={10}
            windowSize={7}
            onEndReached={loadMoreTransactions}
            onEndReachedThreshold={0.4}
            ListEmptyComponent={
              !isSyncingData ? (
                <View
                  style={[
                    styles.emptyCard,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <Ionicons
                    name="document-text-outline"
                    size={32}
                    color={colors.textMuted}
                  />
                  <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
                    Tidak Ada Transaksi
                  </Text>
                  <Text
                    style={[styles.emptySubtext, { color: colors.textSecondary }]}
                  >
                    Belum ada catatan transaksi yang cocok dengan filter ini.
                  </Text>
                </View>
              ) : undefined
            }
            ListFooterComponent={
              isLoadingMore ? (
                <View style={{ paddingVertical: 16, alignItems: 'center' }}>
                  <ActivityIndicator size="small" color={colors.accent} />
                  <Text
                    style={{
                      fontSize: 11,
                      color: colors.textSecondary,
                      marginTop: 4,
                    }}
                  >
                    Memuat halaman berikutnya...
                  </Text>
                </View>
              ) : !hasMoreTransactions && transactions.length > 0 ? (
                <Text
                  style={{
                    textAlign: 'center',
                    fontSize: 11,
                    color: colors.textSecondary,
                    marginTop: 8,
                  }}
                >
                  Semua data yang cocok telah ditampilkan
                </Text>
              ) : undefined
            }
          />
        )}
      </View>

      {/* TOMBOL TAMBAH (+) HANYA DI TAB RIWAYAT */}
      {activeTab === 'history' ? (
        <Pressable style={styles.fab} onPress={openAddTransaction}>
          <Ionicons name="add" size={26} color="#FFFFFF" />
        </Pressable>
      ) : null}

      {/* BOTTOM NAVIGATION BAR: HOME | PORTOFOLIO | JELAJAH | RIWAYAT | PENGATURAN */}
      <View
        style={[
          styles.bottomBar,
          { backgroundColor: colors.surface, borderTopColor: colors.border },
        ]}
      >
        {BOTTOM_TABS.map((item) => {
          const isActive = item.key === activeTab;
          return (
            <TouchableOpacity
              key={item.key}
              activeOpacity={0.75}
              onPress={() => {
                if (item.key === 'pengaturan') {
                  router.push('/settings' as any);
                } else {
                  setActiveTab(item.key);
                }
              }}
              style={styles.bottomTabBtn}
            >
              <Ionicons
                name={isActive ? item.activeIcon : item.inactiveIcon}
                size={21}
                color={isActive ? colors.accent : colors.textMuted}
              />
              <Text
                numberOfLines={1}
                style={[
                  styles.bottomTabLabel,
                  { color: isActive ? colors.accent : colors.textMuted },
                ]}
              >
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* MODAL DETAIL SLOT */}
      <Modal
        visible={!!selectedPool}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedPoolId(null)}
      >
        <View style={styles.modalBackdrop}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setSelectedPoolId(null)}
          />
          <View
            style={[
              styles.modalSheet,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            {selectedPool ? (
              <>
                <View style={styles.modalTopRow}>
                  <View
                    style={[
                      styles.catBadge,
                      {
                        backgroundColor:
                          CATEGORY_META[selectedPool.category].color + '22',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.catBadgeText,
                        { color: CATEGORY_META[selectedPool.category].color },
                      ]}
                    >
                      {CATEGORY_META[selectedPool.category].label}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => setSelectedPoolId(null)}
                    hitSlop={10}
                  >
                    <Ionicons
                      name="close"
                      size={22}
                      color={colors.textSecondary}
                    />
                  </TouchableOpacity>
                </View>

                <Text
                  style={[styles.modalTitle, { color: colors.textPrimary }]}
                >
                  {selectedPool.title}
                </Text>
                <Text
                  style={[styles.modalDesc, { color: colors.textSecondary }]}
                >
                  {selectedPool.description}
                </Text>

                <View
                  style={[
                    styles.detailGrid,
                    { backgroundColor: colors.surfaceMuted },
                  ]}
                >
                  <View style={styles.detailCell}>
                    <Text style={[styles.detailLabel, { color: colors.textMuted }]}>
                      Danamu di slot
                    </Text>
                    <Text style={[styles.detailValue, { color: colors.textPrimary }]}>
                      {formatRupiah(selectedPool.userAllocated)}
                    </Text>
                  </View>
                  <View style={styles.detailCell}>
                    <Text style={[styles.detailLabel, { color: colors.textMuted }]}>
                      Sisa target
                    </Text>
                    <Text style={[styles.detailValue, { color: colors.textPrimary }]}>
                      {formatRupiah(selectedRemaining)}
                    </Text>
                  </View>
                  <View style={styles.detailCell}>
                    <Text style={[styles.detailLabel, { color: colors.textMuted }]}>
                      Pekerja
                    </Text>
                    <Text style={[styles.detailValue, { color: colors.textPrimary }]}>
                      {selectedPool.workersCount} orang
                    </Text>
                  </View>
                  <View style={styles.detailCell}>
                    <Text style={[styles.detailLabel, { color: colors.textMuted }]}>
                      Tenggat / Est.
                    </Text>
                    <Text style={[styles.detailValue, { color: colors.gainText }]}>
                      {formatDueDate(selectedPool.dueDate)}
                      {selectedPool.estReturnPct > 0
                        ? ` (+${selectedPool.estReturnPct}%)`
                        : ''}
                    </Text>
                  </View>
                </View>

                <TouchableOpacity
                  activeOpacity={0.85}
                  disabled={
                    selectedRemaining <= 0 || selectedPool.status !== 'open'
                  }
                  onPress={() => openFundModal(selectedPool)}
                  style={[
                    styles.modalPrimaryBtn,
                    {
                      backgroundColor: colors.accent,
                      opacity:
                        selectedRemaining <= 0 || selectedPool.status !== 'open'
                          ? 0.45
                          : 1,
                    },
                  ]}
                >
                  <Text style={styles.modalPrimaryText}>
                    {selectedRemaining <= 0 ? 'Slot Terpenuhi' : 'Danai Slot'}
                  </Text>
                </TouchableOpacity>
              </>
            ) : null}
          </View>
        </View>
      </Modal>

      {/* MODAL PENDANAAN SLOT */}
      <Modal
        visible={!!fundTargetPool}
        transparent
        animationType="slide"
        onRequestClose={() => {
          if (!isFunding) setFundTargetPoolId(null);
        }}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => {
              if (!isFunding) setFundTargetPoolId(null);
            }}
          />
          <View
            style={[
              styles.modalSheet,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            {fundTargetPool ? (
              <>
                <View
                  style={[
                    styles.sheetHandle,
                    { backgroundColor: colors.border },
                  ]}
                />
                <View style={styles.modalTopRow}>
                  <Text
                    style={[
                      styles.fundModalHeading,
                      { color: colors.textPrimary },
                    ]}
                  >
                    Alokasikan Dana
                  </Text>
                  <TouchableOpacity
                    disabled={isFunding}
                    onPress={() => setFundTargetPoolId(null)}
                    hitSlop={10}
                  >
                    <Ionicons
                      name="close"
                      size={22}
                      color={colors.textSecondary}
                    />
                  </TouchableOpacity>
                </View>

                <Text
                  numberOfLines={2}
                  style={[styles.fundPoolName, { color: colors.textSecondary }]}
                >
                  {fundTargetPool.title}
                </Text>

                <View
                  style={[
                    styles.fundInfoRow,
                    {
                      backgroundColor: colors.surfaceMuted,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <View style={styles.homeSplitCol}>
                    <Text
                      style={[
                        styles.detailLabel,
                        { color: colors.textMuted },
                      ]}
                    >
                      Saldo Kas Utama
                    </Text>
                    <Text
                      style={[
                        styles.detailValue,
                        { color: colors.textPrimary },
                      ]}
                    >
                      {formatRupiah(cashBalance)}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.homeSplitDivider,
                      { backgroundColor: colors.border },
                    ]}
                  />
                  <View style={styles.homeSplitCol}>
                    <Text
                      style={[
                        styles.detailLabel,
                        { color: colors.textMuted },
                      ]}
                    >
                      Sisa Target Slot
                    </Text>
                    <Text
                      style={[
                        styles.detailValue,
                        { color: colors.gainText },
                      ]}
                    >
                      {formatRupiah(fundRemainingTarget)}
                    </Text>
                  </View>
                </View>

                <Text
                  style={[
                    styles.fundInputLabel,
                    { color: colors.textSecondary },
                  ]}
                >
                  Nominal Pendanaan
                </Text>
                <View
                  style={[
                    styles.amountRow,
                    {
                      backgroundColor: colors.surfaceMuted,
                      borderColor: fundValidationError
                        ? colors.danger
                        : colors.accent,
                    },
                  ]}
                >
                  <Text
                    style={[styles.currencyPrefix, { color: colors.accent }]}
                  >
                    Rp
                  </Text>
                  <TextInput
                    style={[styles.amountInput, { color: colors.textPrimary }]}
                    value={fundAmountInput}
                    onChangeText={(val) =>
                      setFundAmountInput(val.replace(/[^\d]/g, ''))
                    }
                    placeholder="0"
                    placeholderTextColor={colors.textMuted}
                    keyboardType="number-pad"
                    editable={!isFunding}
                    autoFocus
                  />
                </View>

                {fundValidationError ? (
                  <Text
                    style={[styles.helperText, { color: colors.danger }]}
                  >
                    {fundValidationError}
                  </Text>
                ) : (
                  <Text
                    style={[styles.helperText, { color: colors.textMuted }]}
                  >
                    {parsedFundAmount > 0
                      ? `Sisa Kas Utama setelah alokasi: ${formatRupiah(
                          cashBalance - parsedFundAmount
                        )}`
                      : `Terbaca: ${formatRupiah(parsedFundAmount)}`}
                  </Text>
                )}

                <View style={styles.quickFundRow}>
                  {QUICK_FUND_AMOUNTS.map((preset) => {
                    const disabled = preset > maxFundable || isFunding;
                    const label = `${preset / 1000}rb`;
                    return (
                      <TouchableOpacity
                        key={preset}
                        disabled={disabled}
                        onPress={() => setFundAmountInput(String(preset))}
                        style={[
                          styles.quickFundChip,
                          {
                            backgroundColor: colors.surfaceMuted,
                            borderColor:
                              parsedFundAmount === preset
                                ? colors.accent
                                : colors.border,
                            opacity: disabled ? 0.4 : 1,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.quickFundText,
                            { color: colors.textPrimary },
                          ]}
                        >
                          {label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                  <TouchableOpacity
                    disabled={maxFundable <= 0 || isFunding}
                    onPress={() =>
                      setFundAmountInput(String(Math.floor(maxFundable)))
                    }
                    style={[
                      styles.quickFundChip,
                      {
                        backgroundColor: colors.accentSoft,
                        borderColor: colors.accent,
                        opacity: maxFundable <= 0 || isFunding ? 0.4 : 1,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.quickFundText,
                        { color: colors.gainText },
                      ]}
                    >
                      Maks
                    </Text>
                  </TouchableOpacity>
                </View>

                {cashBalance <= 0 ? (
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={openAddTransaction}
                    style={[
                      styles.modalPrimaryBtn,
                      { backgroundColor: colors.accent, marginTop: 16 },
                    ]}
                  >
                    <Text style={styles.modalPrimaryText}>Catat / Isi Kas</Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    activeOpacity={0.85}
                    disabled={!canSubmitFund}
                    onPress={handleConfirmFund}
                    style={[
                      styles.modalPrimaryBtn,
                      {
                        backgroundColor: colors.accent,
                        marginTop: 16,
                        opacity: canSubmitFund ? 1 : 0.45,
                      },
                    ]}
                  >
                    {isFunding ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={styles.modalPrimaryText}>
                        Konfirmasi Alokasi
                      </Text>
                    )}
                  </TouchableOpacity>
                )}
              </>
            ) : null}
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* MODAL FILTER TANGGAL RIWAYAT */}
      <DatePickerModal
        visible={datePickerVisible}
        value={searchDate}
        isDarkMode={isDarkMode}
        title="Filter Tanggal Riwayat"
        allowClear
        onSelect={(dateKey) => {
          setHistoryFilter('custom');
          setSearchDate(dateKey);
        }}
        onClear={() => {
          setSearchDate('');
          setHistoryFilter('all');
        }}
        onClose={() => setDatePickerVisible(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
  },
  topBarRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bellButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    position: 'relative',
  },
  notifDot: {
    position: 'absolute',
    top: 8,
    right: 9,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#EF4444',
    borderWidth: 1.5,
  },
  scrollContent: { paddingHorizontal: 16, paddingTop: 6, paddingBottom: 28 },

  // === STYLES HOME ===
  homeHeroCard: {
    borderRadius: 18,
    padding: 16,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 12,
  },
  homeHeroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  homeLabelWithEye: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  homeHeroLabel: { fontSize: 13, fontWeight: '500' },
  homeHeroValue: {
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
    marginBottom: 14,
  },
  homeSplitRow: {
    flexDirection: 'row',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 14,
  },
  homeSplitCol: { flex: 1 },
  homeSplitDivider: { width: StyleSheet.hairlineWidth, marginHorizontal: 12 },
  homeSplitLabel: { fontSize: 11, marginBottom: 2 },
  homeSplitAmount: {
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  homeHeroActions: { flexDirection: 'row', gap: 10 },
  homePrimaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    height: 42,
    borderRadius: 12,
  },
  homePrimaryBtnText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
  homeSecondaryBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
  },
  homeSecondaryBtnText: { fontSize: 13, fontWeight: '600' },

  quickGrid: {
    flexDirection: 'row',
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 14,
    paddingHorizontal: 6,
    marginBottom: 12,
  },
  quickItem: { flex: 1, alignItems: 'center', gap: 6 },
  quickIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickLabel: { fontSize: 11, fontWeight: '600' },

  budgetCard: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    marginBottom: 18,
  },
  budgetTitle: { fontSize: 13, fontWeight: '600' },
  budgetRemaining: {
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  budgetMeta: { fontSize: 11, marginTop: 7 },

  sectionBlock: { marginBottom: 18 },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: { fontSize: 15, fontWeight: '700' },
  sectionLink: { fontSize: 12, fontWeight: '600' },

  homeTxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 13,
    paddingVertical: 12,
  },

  // === STYLES RIWAYAT & JELAJAH ===
  tabHeader: { marginBottom: 14 },
  historyTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tabHeaderTitle: { fontSize: 20, fontWeight: '700', letterSpacing: -0.3 },
  tabHeaderSub: { fontSize: 12, marginTop: 4 },
  countBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  countBadgeText: { fontSize: 11, fontWeight: '700' },
  progressTrack: {
    height: 6,
    borderRadius: 4,
    overflow: 'hidden',
    marginTop: 8,
  },
  progressFill: { height: '100%', borderRadius: 4 },

  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 10,
  },
  searchInput: { flex: 1, fontSize: 13 },
  filterScroll: { gap: 8, paddingBottom: 12 },
  filterChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  filterChipText: { fontSize: 12, fontWeight: '600' },

  txCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 13,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 10,
  },
  txIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  txTitle: { fontSize: 14, fontWeight: '600' },
  txMeta: { fontSize: 11, marginTop: 3 },
  txAmount: { fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },

  poolRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  poolDot: { width: 9, height: 9, borderRadius: 4.5 },
  poolTitle: { fontSize: 13, fontWeight: '600', marginBottom: 2 },
  poolMeta: { fontSize: 11 },

  groupSection: { marginBottom: 20 },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  groupDot: { width: 10, height: 10, borderRadius: 5 },
  groupTitle: { fontSize: 15, fontWeight: '700' },
  groupDesc: { fontSize: 12 },
  cardGroup: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  exploreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
  },
  exploreTitle: { fontSize: 14, fontWeight: '700', marginBottom: 3 },
  exploreDesc: { fontSize: 12, lineHeight: 17, marginBottom: 8 },
  exploreMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  exploreMeta: { fontSize: 11, flex: 1 },
  exploreReturn: { fontSize: 11, fontWeight: '700' },
  allocatedTag: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 5,
    fontVariant: ['tabular-nums'],
  },
  fundChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  fundChipText: { fontSize: 12, fontWeight: '700' },
  categoryEmptyBox: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 16,
    alignItems: 'center',
  },
  categoryEmptyText: { fontSize: 12 },

  emptyCard: {
    alignItems: 'center',
    padding: 24,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    marginTop: 4,
  },
  emptyTitle: { fontSize: 15, fontWeight: '700', marginTop: 10 },
  emptySubtext: {
    fontSize: 12,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
  },

  fab: {
    position: 'absolute',
    right: 18,
    bottom: 74,
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#10B981',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 5,
  },

  bottomBar: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingVertical: 8,
  },
  bottomTabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  bottomTabLabel: { fontSize: 10, fontWeight: '600' },

  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 24,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 12,
  },
  modalTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  catBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  catBadgeText: { fontSize: 11, fontWeight: '700' },
  modalTitle: { fontSize: 18, fontWeight: '700', marginBottom: 6 },
  modalDesc: { fontSize: 13, lineHeight: 19, marginBottom: 16 },
  detailGrid: {
    borderRadius: 14,
    padding: 14,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    marginBottom: 18,
  },
  detailCell: { width: '46%' },
  detailLabel: { fontSize: 11, marginBottom: 2 },
  detailValue: {
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  modalPrimaryBtn: {
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalPrimaryText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },

  fundModalHeading: { fontSize: 17, fontWeight: '700', letterSpacing: -0.2 },
  fundPoolName: { fontSize: 13, marginBottom: 12 },
  fundInfoRow: {
    flexDirection: 'row',
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 14,
  },
  fundInputLabel: { fontSize: 12, fontWeight: '600', marginBottom: 6 },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    gap: 8,
  },
  currencyPrefix: { fontSize: 16, fontWeight: '700' },
  amountInput: {
    flex: 1,
    fontSize: 18,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  helperText: { fontSize: 11, marginTop: 6 },
  quickFundRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  quickFundChip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 9,
    borderWidth: 1,
  },
  quickFundText: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});