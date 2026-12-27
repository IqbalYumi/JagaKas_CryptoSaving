import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  CATEGORY_META,
  PoolCategory,
  WorkPool,
  formatDueDate,
  formatRupiah,
} from '../types/capital';
import { JagaKasLogo } from './JagakasLogo';

interface PortfolioViewProps {
  isDarkMode?: boolean;
  availableCash: number;
  pools: WorkPool[];
  isRefreshing?: boolean;
  statusNote?: string | null;
  hasUnreadNotifications?: boolean;
  onRefresh?: () => void;
  onTopUp?: () => void;
  onAllocate?: () => void;
  onSelectPool?: (pool: WorkPool) => void;
  onOpenNotifications?: () => void;
}

const FILTER_OPTIONS: { key: 'semua' | PoolCategory; label: string }[] = [
  { key: 'semua', label: 'Semua' },
  { key: 'kas_kerja', label: 'Kas Kerja' },
  { key: 'proyek_tetap', label: 'Proyek Tetap' },
  { key: 'modal_usaha', label: 'Modal Usaha' },
];

const getPalette = (isDark: boolean) => ({
  bg: isDark ? '#000000' : '#F8FAFC',
  surface: isDark ? '#0F172A' : '#FFFFFF',
  surfaceMuted: isDark ? '#1E293B' : '#F1F5F9',
  border: isDark ? '#1E293B' : '#E2E8F0',
  textPrimary: isDark ? '#F8FAFC' : '#0F172A',
  textSecondary: isDark ? '#94A3B8' : '#64748B',
  textMuted: isDark ? '#64748B' : '#94A3B8',
  accent: '#10B981',
  gainText: isDark ? '#34D399' : '#059669',
  warnBg: isDark ? 'rgba(245, 158, 11, 0.14)' : '#FFFBEB',
  warnText: isDark ? '#FBBF24' : '#B45309',
  statusOpenBg: isDark ? 'rgba(59, 130, 246, 0.16)' : '#EFF6FF',
  statusOpenText: isDark ? '#60A5FA' : '#2563EB',
  statusRunBg: isDark ? 'rgba(16, 185, 129, 0.16)' : '#ECFDF5',
  statusRunText: isDark ? '#34D399' : '#059669',
  statusDoneBg: isDark ? 'rgba(148, 163, 184, 0.16)' : '#F1F5F9',
  statusDoneText: isDark ? '#CBD5E1' : '#475569',
});

export const PortfolioView: React.FC<PortfolioViewProps> = ({
  isDarkMode = true,
  availableCash,
  pools,
  isRefreshing = false,
  statusNote = null,
  hasUnreadNotifications = false,
  onRefresh,
  onTopUp,
  onAllocate,
  onSelectPool,
  onOpenNotifications,
}) => {
  const [hideBalance, setHideBalance] = useState(false);
  const [activeFilter, setActiveFilter] = useState<'semua' | PoolCategory>('semua');
  const colors = getPalette(isDarkMode);

  const summary = useMemo(() => {
    const byCategory: Record<PoolCategory, number> = {
      kas_kerja: 0,
      proyek_tetap: 0,
      modal_usaha: 0,
    };

    let totalAllocated = 0;
    let totalEstGain = 0;
    let activeWorkers = 0;

    for (const pool of pools) {
      if (pool.userAllocated > 0) {
        byCategory[pool.category] += pool.userAllocated;
        totalAllocated += pool.userAllocated;
        totalEstGain += pool.estimatedGain;
        activeWorkers += pool.workersCount;
      }
    }

    const totalPortfolio = totalAllocated + availableCash;
    const gainPct = totalAllocated > 0 ? (totalEstGain / totalAllocated) * 100 : 0;

    return {
      byCategory,
      totalAllocated,
      totalPortfolio,
      totalEstGain,
      gainPct,
      activeWorkers,
    };
  }, [pools, availableCash]);

  const filteredPools = useMemo(() => {
    const base =
      activeFilter === 'semua'
        ? pools
        : pools.filter((item) => item.category === activeFilter);

    return [...base].sort((a, b) => b.userAllocated - a.userAllocated);
  }, [pools, activeFilter]);

  const maskValue = (value: string) => (hideBalance ? '••••••••' : value);

  const renderStatus = (status: WorkPool['status']) => {
    if (status === 'berjalan') {
      return { text: 'Berjalan', bg: colors.statusRunBg, fg: colors.statusRunText };
    }
    if (status === 'selesai') {
      return { text: 'Selesai', bg: colors.statusDoneBg, fg: colors.statusDoneText };
    }
    return { text: 'Terbuka', bg: colors.statusOpenBg, fg: colors.statusOpenText };
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.bg }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={onRefresh}
            tintColor={colors.accent}
          />
        ) : undefined
      }
    >
      {/* 1. HEADER: LOGO KIRI, LONCENG NOTIFIKASI KANAN */}
      <View style={styles.headerRow}>
        <JagaKasLogo isDarkMode={isDarkMode} />

        <TouchableOpacity
          activeOpacity={0.75}
          onPress={onOpenNotifications}
          hitSlop={8}
          accessibilityLabel="Buka notifikasi"
          style={[
            styles.iconButton,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Ionicons
            name="notifications-outline"
            size={20}
            color={colors.textPrimary}
          />
          {hasUnreadNotifications ? (
            <View style={[styles.notifDot, { borderColor: colors.surface }]} />
          ) : null}
        </TouchableOpacity>
      </View>

      {/* Banner kecil hanya muncul jika tidak tersambung ke Supabase */}
      {statusNote ? (
        <View style={[styles.modeBanner, { backgroundColor: colors.warnBg }]}>
          <Ionicons
            name="information-circle-outline"
            size={15}
            color={colors.warnText}
          />
          <Text style={[styles.modeBannerText, { color: colors.warnText }]}>
            {statusNote}
          </Text>
        </View>
      ) : null}

      {/* 2. HERO TOTAL MODAL */}
      <View style={styles.heroSection}>
        <View style={styles.heroLabelRow}>
          <View style={styles.heroLabelLeft}>
            <Text style={[styles.heroLabel, { color: colors.textSecondary }]}>
              Total Modal Dikelola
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
                size={17}
                color={colors.textSecondary}
              />
            </TouchableOpacity>
          </View>

          <View
            style={[
              styles.impactPill,
              { backgroundColor: colors.surfaceMuted },
            ]}
          >
            <Ionicons name="people-outline" size={12} color={colors.gainText} />
            <Text style={[styles.impactText, { color: colors.textPrimary }]}>
              {summary.activeWorkers} pekerja aktif
            </Text>
          </View>
        </View>

        <Text style={[styles.heroValue, { color: colors.textPrimary }]}>
          {maskValue(formatRupiah(summary.totalPortfolio))}
        </Text>

        <View style={styles.heroMetaRow}>
          <Text style={[styles.heroGain, { color: colors.gainText }]}>
            {hideBalance
              ? '••••'
              : `+${formatRupiah(summary.totalEstGain)} (+${summary.gainPct.toFixed(1)}%)`}
          </Text>
          <Text style={[styles.heroMetaDivider, { color: colors.textMuted }]}>•</Text>
          <Text style={[styles.heroMetaSub, { color: colors.textSecondary }]}>
            Estimasi hasil slot aktif
          </Text>
        </View>
      </View>

      {/* 3. DUA TOMBOL AKSI UTAMA */}
      <View style={styles.actionRow}>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={onTopUp}
          style={[styles.primaryButton, { backgroundColor: colors.accent }]}
        >
          <Ionicons name="add" size={18} color="#FFFFFF" />
          <Text style={styles.primaryButtonText}>Isi Kas</Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={onAllocate}
          style={[
            styles.secondaryButton,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Ionicons name="briefcase-outline" size={16} color={colors.textPrimary} />
          <Text style={[styles.secondaryButtonText, { color: colors.textPrimary }]}>
            Danai Slot
          </Text>
        </TouchableOpacity>
      </View>

      {/* 4. BAR ALOKASI ALA BIBIT */}
      <View
        style={[
          styles.allocationCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={styles.allocationHeader}>
          <Text style={[styles.sectionSmallTitle, { color: colors.textPrimary }]}>
            Alokasi Modal Kerja
          </Text>
          <Text style={[styles.allocationTotal, { color: colors.textSecondary }]}>
            {maskValue(formatRupiah(summary.totalAllocated))}
          </Text>
        </View>

        <View
          style={[
            styles.allocationBarTrack,
            { backgroundColor: colors.surfaceMuted },
          ]}
        >
          {(['kas_kerja', 'proyek_tetap', 'modal_usaha'] as PoolCategory[]).map(
            (cat) => {
              const amount = summary.byCategory[cat];
              if (amount <= 0 || summary.totalAllocated <= 0) return null;
              return (
                <View
                  key={cat}
                  style={{
                    flex: amount,
                    backgroundColor: CATEGORY_META[cat].color,
                    height: '100%',
                  }}
                />
              );
            }
          )}
        </View>

        <View style={styles.legendRow}>
          {(['kas_kerja', 'proyek_tetap', 'modal_usaha'] as PoolCategory[]).map(
            (cat) => {
              const amount = summary.byCategory[cat];
              const pct =
                summary.totalAllocated > 0
                  ? Math.round((amount / summary.totalAllocated) * 100)
                  : 0;
              return (
                <View key={cat} style={styles.legendItem}>
                  <View
                    style={[
                      styles.legendDot,
                      { backgroundColor: CATEGORY_META[cat].color },
                    ]}
                  />
                  <View>
                    <Text style={[styles.legendLabel, { color: colors.textSecondary }]}>
                      {CATEGORY_META[cat].shortLabel}
                    </Text>
                    <Text style={[styles.legendValue, { color: colors.textPrimary }]}>
                      {pct}%
                    </Text>
                  </View>
                </View>
              );
            }
          )}
        </View>
      </View>

      {/* 5. SALDO KAS UTAMA (PENGGANTI RDN) */}
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={onTopUp}
        style={[
          styles.cashRow,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={styles.cashLeft}>
          <View
            style={[styles.cashIconBox, { backgroundColor: colors.surfaceMuted }]}
          >
            <Ionicons name="wallet-outline" size={18} color={colors.textPrimary} />
          </View>
          <View>
            <Text style={[styles.cashLabel, { color: colors.textSecondary }]}>
              Saldo Kas Utama
            </Text>
            <Text style={[styles.cashSub, { color: colors.textMuted }]}>
              Siap dialokasikan ke slot kerja
            </Text>
          </View>
        </View>

        <View style={styles.cashRight}>
          <Text style={[styles.cashValue, { color: colors.textPrimary }]}>
            {maskValue(formatRupiah(availableCash))}
          </Text>
          <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
        </View>
      </TouchableOpacity>

      {/* 6. FILTER & DAFTAR SLOT */}
      <View style={styles.listHeader}>
        <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
          Slot Modal & Pekerjaan
        </Text>
        <Text style={[styles.listCount, { color: colors.textSecondary }]}>
          {filteredPools.length} slot
        </Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterScroll}
      >
        {FILTER_OPTIONS.map((opt) => {
          const isActive = activeFilter === opt.key;
          return (
            <TouchableOpacity
              key={opt.key}
              activeOpacity={0.8}
              onPress={() => setActiveFilter(opt.key)}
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

      <View
        style={[
          styles.listCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        {filteredPools.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
              Belum ada slot di kategori ini
            </Text>
            <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
              Pilih kategori lain atau tarik layar untuk memuat ulang.
            </Text>
          </View>
        ) : (
          filteredPools.map((pool, index) => {
            const catMeta = CATEGORY_META[pool.category];
            const statusStyle = renderStatus(pool.status);
            const progressPct =
              pool.targetAmount > 0
                ? Math.min(Math.round((pool.fundedAmount / pool.targetAmount) * 100), 100)
                : 0;
            const isLast = index === filteredPools.length - 1;

            return (
              <TouchableOpacity
                key={pool.id}
                activeOpacity={0.75}
                onPress={() => onSelectPool?.(pool)}
                style={[
                  styles.poolRow,
                  !isLast && {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: colors.border,
                  },
                ]}
              >
                <View
                  style={[styles.categoryStripe, { backgroundColor: catMeta.color }]}
                />

                <View style={styles.poolMiddle}>
                  <Text
                    numberOfLines={1}
                    style={[styles.poolTitle, { color: colors.textPrimary }]}
                  >
                    {pool.title}
                  </Text>
                  <Text style={[styles.poolMeta, { color: colors.textSecondary }]}>
                    {pool.workersCount} pekerja · {formatDueDate(pool.dueDate)}
                  </Text>
                  <View style={styles.progressRow}>
                    <View
                      style={[
                        styles.progressTrack,
                        { backgroundColor: colors.surfaceMuted },
                      ]}
                    >
                      <View
                        style={[
                          styles.progressFill,
                          { width: `${progressPct}%`, backgroundColor: catMeta.color },
                        ]}
                      />
                    </View>
                    <Text style={[styles.progressText, { color: colors.textMuted }]}>
                      {progressPct}%
                    </Text>
                  </View>
                </View>

                <View style={styles.poolRight}>
                  <Text style={[styles.poolAmount, { color: colors.textPrimary }]}>
                    {maskValue(formatRupiah(pool.userAllocated))}
                  </Text>
                  <Text
                    style={[
                      styles.poolGain,
                      {
                        color:
                          pool.userAllocated > 0 && pool.estimatedGain > 0
                            ? colors.gainText
                            : colors.textMuted,
                      },
                    ]}
                  >
                    {pool.userAllocated === 0
                      ? 'Belum didanai'
                      : pool.estimatedGain > 0
                      ? maskValue(`+${formatRupiah(pool.estimatedGain)}`)
                      : 'Kas cair'}
                  </Text>
                  <View
                    style={[styles.statusBadge, { backgroundColor: statusStyle.bg }]}
                  >
                    <Text
                      style={[styles.statusBadgeText, { color: statusStyle.fg }]}
                    >
                      {statusStyle.text}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 28 },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  iconButton: {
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
  modeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    marginBottom: 14,
  },
  modeBannerText: { fontSize: 12, fontWeight: '600', flex: 1 },
  heroSection: { marginBottom: 18 },
  heroLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  heroLabelLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  heroLabel: { fontSize: 13, fontWeight: '500' },
  impactPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  impactText: { fontSize: 11, fontWeight: '600' },
  heroValue: {
    fontSize: 32,
    fontWeight: '700',
    letterSpacing: -0.6,
    fontVariant: ['tabular-nums'],
  },
  heroMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  heroGain: { fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'] },
  heroMetaDivider: { fontSize: 13 },
  heroMetaSub: { fontSize: 13 },
  actionRow: { flexDirection: 'row', gap: 10, marginBottom: 18 },
  primaryButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 44,
    borderRadius: 12,
  },
  primaryButtonText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
  secondaryButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
  },
  secondaryButtonText: { fontSize: 14, fontWeight: '600' },
  allocationCard: {
    borderRadius: 16,
    padding: 14,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 12,
  },
  allocationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionSmallTitle: { fontSize: 14, fontWeight: '600' },
  allocationTotal: { fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'] },
  allocationBarTrack: {
    flexDirection: 'row',
    height: 10,
    borderRadius: 999,
    overflow: 'hidden',
    gap: 2,
    marginBottom: 14,
  },
  legendRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  legendItem: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendLabel: { fontSize: 11 },
  legendValue: { fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] },
  cashRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 22,
  },
  cashLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  cashIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cashLabel: { fontSize: 13, fontWeight: '600' },
  cashSub: { fontSize: 11, marginTop: 1 },
  cashRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cashValue: { fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
  listHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: 10,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700' },
  listCount: { fontSize: 12, fontWeight: '500' },
  filterScroll: { gap: 8, paddingBottom: 12 },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  filterText: { fontSize: 12, fontWeight: '600' },
  listCard: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  poolRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 14,
    gap: 12,
  },
  categoryStripe: { width: 4, height: 46, borderRadius: 2 },
  poolMiddle: { flex: 1, minWidth: 0 },
  poolTitle: { fontSize: 14, fontWeight: '600', marginBottom: 3 },
  poolMeta: { fontSize: 12, marginBottom: 8 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  progressTrack: { flex: 1, height: 5, borderRadius: 999, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 999 },
  progressText: {
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    width: 30,
    textAlign: 'right',
  },
  poolRight: { alignItems: 'flex-end', gap: 3 },
  poolAmount: { fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
  poolGain: { fontSize: 11, fontWeight: '600', fontVariant: ['tabular-nums'] },
  statusBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    marginTop: 2,
  },
  statusBadgeText: { fontSize: 10, fontWeight: '700' },
  emptyState: { paddingVertical: 28, paddingHorizontal: 16, alignItems: 'center' },
  emptyTitle: { fontSize: 14, fontWeight: '600', marginBottom: 4 },
  emptySub: { fontSize: 12, textAlign: 'center' },
});