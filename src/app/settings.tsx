import { useAuth } from '@/context/AuthContext';
import { useFinance } from '@/context/FinanceContext';
import { formatRupiah } from '@/utils/formatters';
import {
  getUnreadCount,
  subscribeNotificationInbox,
} from '@/utils/remoteNotifications';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const showAlert = (title: string, message: string) => {
  if (Platform.OS === 'web') {
    window.alert(`${title}\n\n${message}`);
    return;
  }
  Alert.alert(title, message);
};

const showConfirm = (
  title: string,
  message: string,
  confirmLabel: string,
  onConfirm: () => void | Promise<void>
) => {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${message}`)) {
      void onConfirm();
    }
    return;
  }
  Alert.alert(title, message, [
    { text: 'Batal', style: 'cancel' },
    {
      text: confirmLabel,
      style: 'destructive',
      onPress: () => {
        void onConfirm();
      },
    },
  ]);
};

export default function SettingsScreen() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const {
    cashBalance,
    dailyLimit,
    isDarkMode,
    notificationsEnabled,
    toggleDarkMode,
    toggleNotifications,
    updateSettings,
    resetData,
  } = useFinance();

  const [unreadCount, setUnreadCount] = useState(0);

  // Modal edit saldo & batas harian
  const [financeModalVisible, setFinanceModalVisible] = useState(false);
  const [balanceInput, setBalanceInput] = useState('');
  const [limitInput, setLimitInput] = useState('');
  const [focusedField, setFocusedField] = useState<'balance' | 'limit' | null>(
    null
  );
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const syncUnread = async () => {
      setUnreadCount(await getUnreadCount());
    };
    void syncUnread();
    return subscribeNotificationInbox(() => {
      void syncUnread();
    });
  }, []);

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
    dangerSoft: isDarkMode ? 'rgba(239, 68, 68, 0.16)' : '#FEF2F2',
    switchOff: isDarkMode ? '#334155' : '#CBD5E1',
  };

  const userEmail = user?.email ?? '';
  const displayName = userEmail ? userEmail.split('@')[0] : 'Pengguna JagaKas';
  const avatarInitial = displayName.charAt(0).toUpperCase() || 'J';

  const parsedBalance = Number(balanceInput.replace(/[^\d]/g, '')) || 0;
  const parsedLimit = Number(limitInput.replace(/[^\d]/g, '')) || 0;

  const handleGoBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  const openFinanceModal = (focus: 'balance' | 'limit') => {
    setBalanceInput(String(Math.max(0, Math.round(cashBalance))));
    setLimitInput(String(Math.max(0, Math.round(dailyLimit))));
    setFocusedField(focus);
    setFinanceModalVisible(true);
  };

  const handleSaveFinance = async () => {
    if (isSaving) return;

    if (parsedLimit <= 0) {
      showAlert(
        'Batas Harian Tidak Valid',
        'Masukkan batas belanja harian lebih dari Rp 0.'
      );
      return;
    }

    try {
      setIsSaving(true);
      await updateSettings(parsedBalance, parsedLimit);
      setFinanceModalVisible(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      showAlert('Gagal Menyimpan Pengaturan', msg);
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetData = () => {
    showConfirm(
      'Reset Data',
      'Seluruh catatan transaksi lokal akan dihapus serta saldo dan batas harian akan diatur ulang. Lanjutkan?',
      'Reset',
      async () => {
        try {
          await Promise.resolve(resetData());
          showAlert('Berhasil', 'Data berhasil direset.');
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          showAlert('Gagal Mereset Data', msg);
        }
      }
    );
  };

  const handleSignOut = () => {
    showConfirm(
      'Keluar Akun',
      'Kamu perlu masuk kembali untuk menyinkronkan data transaksi.',
      'Keluar',
      async () => {
        try {
          await signOut();
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          showAlert('Gagal Keluar', msg);
        }
      }
    );
  };

  const renderIconBox = (icon: IconName, bg: string, fg: string) => (
    <View style={[styles.iconBox, { backgroundColor: bg }]}>
      <Ionicons name={icon} size={17} color={fg} />
    </View>
  );

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[styles.container, { backgroundColor: colors.bg }]}
    >
      {/* HEADER */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={handleGoBack}
          hitSlop={8}
          accessibilityLabel="Kembali"
          style={[
            styles.backBtn,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Ionicons name="chevron-back" size={20} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>
          Pengaturan
        </Text>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* PROFIL RINGKAS */}
        <View
          style={[
            styles.profileCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={[styles.avatar, { backgroundColor: colors.accentSoft }]}>
            <Text style={[styles.avatarText, { color: colors.accent }]}>
              {avatarInitial}
            </Text>
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text
              numberOfLines={1}
              style={[styles.profileName, { color: colors.textPrimary }]}
            >
              {displayName}
            </Text>
            <Text
              numberOfLines={1}
              style={[styles.profileEmail, { color: colors.textSecondary }]}
            >
              {userEmail || 'Belum masuk akun'}
            </Text>
          </View>
        </View>

        {/* SECTION: KEUANGAN */}
        <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>
          KEUANGAN
        </Text>
        <View
          style={[
            styles.groupCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => openFinanceModal('balance')}
            style={styles.row}
          >
            {renderIconBox(
              'wallet-outline',
              colors.accentSoft,
              colors.accent
            )}
            <Text style={[styles.rowLabel, { color: colors.textPrimary }]}>
              Saldo Kas Utama
            </Text>
            <View style={styles.rowRight}>
              <Text style={[styles.rowValue, { color: colors.textSecondary }]}>
                {formatRupiah(cashBalance)}
              </Text>
              <Ionicons
                name="chevron-forward"
                size={16}
                color={colors.textMuted}
              />
            </View>
          </TouchableOpacity>

          <View
            style={[styles.divider, { backgroundColor: colors.border }]}
          />

          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => openFinanceModal('limit')}
            style={styles.row}
          >
            {renderIconBox(
              'speedometer-outline',
              colors.surfaceMuted,
              colors.textPrimary
            )}
            <Text style={[styles.rowLabel, { color: colors.textPrimary }]}>
              Batas Harian
            </Text>
            <View style={styles.rowRight}>
              <Text style={[styles.rowValue, { color: colors.textSecondary }]}>
                {formatRupiah(dailyLimit)}
              </Text>
              <Ionicons
                name="chevron-forward"
                size={16}
                color={colors.textMuted}
              />
            </View>
          </TouchableOpacity>
        </View>

        {/* SECTION: PREFERENSI */}
        <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>
          PREFERENSI
        </Text>
        <View
          style={[
            styles.groupCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.row}>
            {renderIconBox(
              isDarkMode ? 'moon-outline' : 'sunny-outline',
              colors.surfaceMuted,
              colors.textPrimary
            )}
            <Text style={[styles.rowLabel, { color: colors.textPrimary }]}>
              Mode Gelap
            </Text>
            <Switch
              value={isDarkMode}
              onValueChange={toggleDarkMode}
              trackColor={{ false: colors.switchOff, true: colors.accent }}
              thumbColor="#FFFFFF"
              ios_backgroundColor={colors.switchOff}
            />
          </View>

          <View
            style={[styles.divider, { backgroundColor: colors.border }]}
          />

          <View style={styles.row}>
            {renderIconBox(
              notificationsEnabled
                ? 'notifications-outline'
                : 'notifications-off-outline',
              colors.surfaceMuted,
              colors.textPrimary
            )}
            <Text style={[styles.rowLabel, { color: colors.textPrimary }]}>
              Notifikasi Pengingat
            </Text>
            <Switch
              value={notificationsEnabled}
              onValueChange={toggleNotifications}
              trackColor={{ false: colors.switchOff, true: colors.accent }}
              thumbColor="#FFFFFF"
              ios_backgroundColor={colors.switchOff}
            />
          </View>

          <View
            style={[styles.divider, { backgroundColor: colors.border }]}
          />

          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => router.push('/notifications' as any)}
            style={styles.row}
          >
            {renderIconBox(
              'mail-unread-outline',
              colors.surfaceMuted,
              colors.textPrimary
            )}
            <Text style={[styles.rowLabel, { color: colors.textPrimary }]}>
              Pusat Notifikasi
            </Text>
            <View style={styles.rowRight}>
              {unreadCount > 0 ? (
                <View
                  style={[
                    styles.unreadBadge,
                    { backgroundColor: colors.danger },
                  ]}
                >
                  <Text style={styles.unreadBadgeText}>
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </Text>
                </View>
              ) : null}
              <Ionicons
                name="chevron-forward"
                size={16}
                color={colors.textMuted}
              />
            </View>
          </TouchableOpacity>
        </View>

        {/* SECTION: DATA & AKUN */}
        <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>
          DATA & AKUN
        </Text>
        <View
          style={[
            styles.groupCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={handleResetData}
            style={styles.row}
          >
            {renderIconBox(
              'refresh-outline',
              colors.surfaceMuted,
              colors.textSecondary
            )}
            <Text style={[styles.rowLabel, { color: colors.textPrimary }]}>
              Reset Data
            </Text>
            <Ionicons
              name="chevron-forward"
              size={16}
              color={colors.textMuted}
            />
          </TouchableOpacity>

          <View
            style={[styles.divider, { backgroundColor: colors.border }]}
          />

          <TouchableOpacity
            activeOpacity={0.7}
            onPress={handleSignOut}
            style={styles.row}
          >
            {renderIconBox(
              'log-out-outline',
              colors.dangerSoft,
              colors.danger
            )}
            <Text style={[styles.rowLabel, { color: colors.danger }]}>
              Keluar
            </Text>
            <Ionicons
              name="chevron-forward"
              size={16}
              color={colors.textMuted}
            />
          </TouchableOpacity>
        </View>

        {/* FOOTER VERSI */}
        <Text style={[styles.versionText, { color: colors.textMuted }]}>
          JagaKas · Versi 1.0.0
        </Text>
      </ScrollView>

      {/* MODAL EDIT KEUANGAN */}
      <Modal
        visible={financeModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => {
          if (!isSaving) setFinanceModalVisible(false);
        }}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => {
              if (!isSaving) setFinanceModalVisible(false);
            }}
          />

          <View
            style={[
              styles.modalSheet,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View
              style={[styles.sheetHandle, { backgroundColor: colors.border }]}
            />

            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>
                Atur Keuangan
              </Text>
              <TouchableOpacity
                disabled={isSaving}
                onPress={() => setFinanceModalVisible(false)}
                hitSlop={10}
              >
                <Ionicons name="close" size={22} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            {/* SALDO KAS UTAMA */}
            <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>
              Saldo Kas Utama
            </Text>
            <View
              style={[
                styles.amountRow,
                {
                  backgroundColor: colors.surfaceMuted,
                  borderColor:
                    focusedField === 'balance' ? colors.accent : colors.border,
                },
              ]}
            >
              <Text style={[styles.currencyPrefix, { color: colors.accent }]}>
                Rp
              </Text>
              <TextInput
                style={[styles.amountInput, { color: colors.textPrimary }]}
                value={balanceInput}
                onChangeText={(val) =>
                  setBalanceInput(val.replace(/[^\d]/g, ''))
                }
                onFocus={() => setFocusedField('balance')}
                placeholder="0"
                placeholderTextColor={colors.textMuted}
                keyboardType="number-pad"
                autoFocus={focusedField === 'balance'}
              />
            </View>
            <Text style={[styles.helperText, { color: colors.textMuted }]}>
              Terbaca: {formatRupiah(parsedBalance)}
            </Text>

            {/* BATAS HARIAN */}
            <Text
              style={[
                styles.inputLabel,
                { color: colors.textSecondary, marginTop: 14 },
              ]}
            >
              Batas Belanja Harian
            </Text>
            <View
              style={[
                styles.amountRow,
                {
                  backgroundColor: colors.surfaceMuted,
                  borderColor:
                    focusedField === 'limit' ? colors.accent : colors.border,
                },
              ]}
            >
              <Text style={[styles.currencyPrefix, { color: colors.accent }]}>
                Rp
              </Text>
              <TextInput
                style={[styles.amountInput, { color: colors.textPrimary }]}
                value={limitInput}
                onChangeText={(val) => setLimitInput(val.replace(/[^\d]/g, ''))}
                onFocus={() => setFocusedField('limit')}
                placeholder="0"
                placeholderTextColor={colors.textMuted}
                keyboardType="number-pad"
                autoFocus={focusedField === 'limit'}
              />
            </View>
            <Text style={[styles.helperText, { color: colors.textMuted }]}>
              Terbaca: {formatRupiah(parsedLimit)}
            </Text>

            <TouchableOpacity
              activeOpacity={0.85}
              disabled={isSaving}
              onPress={handleSaveFinance}
              style={[
                styles.saveBtn,
                {
                  backgroundColor: colors.accent,
                  opacity: isSaving ? 0.65 : 1,
                },
              ]}
            >
              {isSaving ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.saveBtnText}>Simpan Perubahan</Text>
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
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
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.3,
  },

  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 32,
  },

  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    marginBottom: 20,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 17,
    fontWeight: '700',
  },
  profileName: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 2,
  },
  profileEmail: {
    fontSize: 12,
  },

  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
    marginBottom: 8,
    marginLeft: 4,
  },
  groupCard: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    marginBottom: 20,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    minHeight: 54,
    gap: 12,
  },
  iconBox: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rowValue: {
    fontSize: 13,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 58,
  },

  unreadBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },

  versionText: {
    textAlign: 'center',
    fontSize: 11,
    marginTop: 4,
  },

  // Modal bottom sheet
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 26,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 14,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    gap: 8,
  },
  currencyPrefix: {
    fontSize: 16,
    fontWeight: '700',
  },
  amountInput: {
    flex: 1,
    fontSize: 18,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  helperText: {
    fontSize: 11,
    marginTop: 5,
  },
  saveBtn: {
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});