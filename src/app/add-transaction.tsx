import {
  DatePickerModal,
  formatDateDisplay,
  getTodayDateKey,
} from '@/components/DatePickerModal';
import { useFinance } from '@/context/FinanceContext';
import { formatRupiah } from '@/utils/formatters';
import { Ionicons } from '@expo/vector-icons';
import { CameraType, CameraView, useCameraPermissions } from 'expo-camera';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type TxType = 'outflow' | 'inflow';

const OUTFLOW_CATEGORIES = [
  'Kuliner',
  'Transport',
  'Belanja',
  'Tagihan',
  'Lainnya',
];

const INFLOW_CATEGORIES = ['Gaji', 'Freelance', 'Bonus', 'Lainnya'];

const isValidDateKey = (value: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(year, month - 1, day);
  return (
    parsed.getFullYear() === year &&
    parsed.getMonth() === month - 1 &&
    parsed.getDate() === day
  );
};

const showAlert = (title: string, message: string) => {
  if (Platform.OS === 'web') {
    window.alert(`${title}\n\n${message}`);
    return;
  }
  Alert.alert(title, message);
};

export default function AddTransactionScreen() {
  const router = useRouter();
  const { addTransaction, isDarkMode } = useFinance();

  // Default langsung ke Pemasukan (kiri)
  const [type, setType] = useState<TxType>('inflow');
  const [title, setTitle] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [category, setCategory] = useState<string>(INFLOW_CATEGORIES[0]);
  const [transactionDate, setTransactionDate] = useState<string>(
    getTodayDateKey()
  );
  const [datePickerVisible, setDatePickerVisible] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Foto struk (expo-camera)
  const cameraRef = useRef<CameraView>(null);
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [cameraModalVisible, setCameraModalVisible] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<CameraType>('back');
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [receiptPhotoUri, setReceiptPhotoUri] = useState<string | null>(null);

  const categories =
    type === 'outflow' ? OUTFLOW_CATEGORIES : INFLOW_CATEGORIES;

  const numericAmount = Number(amountInput.replace(/[^\d]/g, '')) || 0;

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
    dangerSoft: isDarkMode ? 'rgba(239, 68, 68, 0.16)' : '#FEE2E2',
  };

  const handleGoBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  const handleChangeType = (nextType: TxType) => {
    if (nextType === type) return;
    setType(nextType);
    setCategory(
      nextType === 'outflow' ? OUTFLOW_CATEGORIES[0] : INFLOW_CATEGORIES[0]
    );
  };

  const handleOpenCamera = async () => {
    if (Platform.OS === 'web') {
      showAlert(
        'Kamera Tidak Tersedia',
        'Fitur foto struk hanya didukung pada perangkat Android atau iOS.'
      );
      return;
    }

    try {
      let granted = cameraPermission?.granted ?? false;
      if (!granted) {
        const response = await requestCameraPermission();
        granted = response.granted;
      }

      if (!granted) {
        showAlert(
          'Izin Kamera Ditolak',
          'Aktifkan izin kamera di pengaturan perangkat untuk memfoto struk.'
        );
        return;
      }

      setIsCameraReady(false);
      setCameraModalVisible(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      showAlert('Gagal Membuka Kamera', msg);
    }
  };

  const handleCaptureReceipt = async () => {
    if (!cameraRef.current || !isCameraReady || isCapturing) return;

    try {
      setIsCapturing(true);
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.7 });
      if (!photo?.uri) {
        throw new Error('Hasil foto tidak ditemukan. Coba ambil ulang.');
      }
      setReceiptPhotoUri(photo.uri);
      setCameraModalVisible(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      showAlert('Gagal Mengambil Foto', msg);
    } finally {
      setIsCapturing(false);
    }
  };

  const handleSave = async () => {
    if (isSaving) return;

    const trimmedTitle = title.trim();
    const trimmedDate = transactionDate.trim();

    if (!trimmedTitle) {
      showAlert(
        'Keterangan Kosong',
        'Masukkan keterangan transaksi terlebih dahulu.'
      );
      return;
    }

    if (numericAmount <= 0) {
      showAlert('Nominal Tidak Valid', 'Masukkan nominal Rupiah lebih dari 0.');
      return;
    }

    if (!isValidDateKey(trimmedDate)) {
      showAlert(
        'Tanggal Tidak Valid',
        'Pilih tanggal transaksi yang valid menggunakan kalender.'
      );
      return;
    }

    try {
      setIsSaving(true);
      await addTransaction({
        title: trimmedTitle,
        amount: numericAmount,
        type,
        category,
        transactionDate: trimmedDate,
        receiptPhotoUri: receiptPhotoUri ?? undefined,
      });
      handleGoBack();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      showAlert('Gagal Menyimpan Transaksi', msg);
    } finally {
      setIsSaving(false);
    }
  };

  const activeTypeColor = type === 'outflow' ? colors.danger : colors.accent;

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
          Catat Transaksi
        </Text>
        <View style={{ width: 38 }} />
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* PILIHAN TIPE: PEMASUKAN (KIRI) / PENGELUARAN (KANAN) */}
          <View
            style={[
              styles.segmentedWrap,
              { backgroundColor: colors.surfaceMuted },
            ]}
          >
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => handleChangeType('inflow')}
              style={[
                styles.segmentBtn,
                type === 'inflow' && { backgroundColor: colors.accent },
              ]}
            >
              <Ionicons
                name="arrow-down-circle-outline"
                size={18}
                color={type === 'inflow' ? '#FFFFFF' : colors.textSecondary}
              />
              <Text
                style={[
                  styles.segmentLabel,
                  {
                    color: type === 'inflow' ? '#FFFFFF' : colors.textSecondary,
                  },
                ]}
              >
                Pemasukan
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => handleChangeType('outflow')}
              style={[
                styles.segmentBtn,
                type === 'outflow' && { backgroundColor: colors.danger },
              ]}
            >
              <Ionicons
                name="arrow-up-circle-outline"
                size={18}
                color={type === 'outflow' ? '#FFFFFF' : colors.textSecondary}
              />
              <Text
                style={[
                  styles.segmentLabel,
                  {
                    color:
                      type === 'outflow' ? '#FFFFFF' : colors.textSecondary,
                  },
                ]}
              >
                Pengeluaran
              </Text>
            </TouchableOpacity>
          </View>

          {/* KARTU FORM UTAMA (KAS RUPIAH) */}
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            {/* NOMINAL */}
            <Text style={[styles.label, { color: colors.textSecondary }]}>
              Nominal (Rupiah)
            </Text>
            <View
              style={[
                styles.amountRow,
                {
                  backgroundColor: colors.surfaceMuted,
                  borderColor:
                    numericAmount > 0 ? activeTypeColor : colors.border,
                },
              ]}
            >
              <Text style={[styles.currencyPrefix, { color: activeTypeColor }]}>
                Rp
              </Text>
              <TextInput
                style={[styles.amountInput, { color: colors.textPrimary }]}
                value={amountInput}
                onChangeText={(val) => setAmountInput(val.replace(/[^\d]/g, ''))}
                placeholder="0"
                placeholderTextColor={colors.textMuted}
                keyboardType="number-pad"
                returnKeyType="next"
              />
            </View>
            {numericAmount > 0 ? (
              <Text style={[styles.helperText, { color: colors.textMuted }]}>
                Terbaca: {formatRupiah(numericAmount)}
              </Text>
            ) : null}

            {/* KETERANGAN */}
            <Text
              style={[
                styles.label,
                { color: colors.textSecondary, marginTop: 14 },
              ]}
            >
              Keterangan
            </Text>
            <TextInput
              style={[
                styles.textInput,
                {
                  backgroundColor: colors.surfaceMuted,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                },
              ]}
              value={title}
              onChangeText={setTitle}
              placeholder={
                type === 'outflow'
                  ? 'Contoh: Makan siang / Bensin'
                  : 'Contoh: Gaji bulanan / Project'
              }
              placeholderTextColor={colors.textMuted}
            />

            {/* KATEGORI */}
            <Text
              style={[
                styles.label,
                { color: colors.textSecondary, marginTop: 14 },
              ]}
            >
              Kategori
            </Text>
            <View style={styles.chipWrap}>
              {categories.map((cat) => {
                const isSelected = category === cat;
                return (
                  <TouchableOpacity
                    key={cat}
                    activeOpacity={0.8}
                    onPress={() => setCategory(cat)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: isSelected
                          ? type === 'outflow'
                            ? colors.dangerSoft
                            : colors.accentSoft
                          : colors.surfaceMuted,
                        borderColor: isSelected
                          ? activeTypeColor
                          : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        {
                          color: isSelected
                            ? activeTypeColor
                            : colors.textSecondary,
                        },
                      ]}
                    >
                      {cat}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* TANGGAL (PILIH LEWAT KALENDER, TIDAK BISA DIKETIK) */}
            <Text
              style={[
                styles.label,
                { color: colors.textSecondary, marginTop: 14 },
              ]}
            >
              Tanggal
            </Text>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setDatePickerVisible(true)}
              style={[
                styles.datePickerBtn,
                {
                  backgroundColor: colors.surfaceMuted,
                  borderColor: colors.border,
                },
              ]}
            >
              <View style={styles.datePickerLeft}>
                <Ionicons
                  name="calendar-outline"
                  size={18}
                  color={colors.accent}
                />
                <Text
                  style={[styles.datePickerText, { color: colors.textPrimary }]}
                >
                  {formatDateDisplay(transactionDate)}
                </Text>
              </View>
              <Ionicons
                name="chevron-down"
                size={18}
                color={colors.textMuted}
              />
            </TouchableOpacity>
          </View>

          {/* BUKTI FOTO STRUK */}
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.receiptHeader}>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                Foto Struk (Opsional)
              </Text>
              {receiptPhotoUri ? (
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() => setReceiptPhotoUri(null)}
                  hitSlop={8}
                >
                  <Text style={[styles.removeLink, { color: colors.danger }]}>
                    Hapus
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>

            {receiptPhotoUri ? (
              <View style={styles.previewWrap}>
                <Image
                  source={{ uri: receiptPhotoUri }}
                  style={styles.previewImage}
                  resizeMode="cover"
                />
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={handleOpenCamera}
                  style={[
                    styles.retakeBtn,
                    {
                      backgroundColor: colors.surfaceMuted,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Ionicons
                    name="camera-outline"
                    size={16}
                    color={colors.textPrimary}
                  />
                  <Text
                    style={[styles.retakeText, { color: colors.textPrimary }]}
                  >
                    Foto Ulang
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={handleOpenCamera}
                style={[
                  styles.cameraBtn,
                  {
                    backgroundColor: colors.surfaceMuted,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Ionicons
                  name="camera-outline"
                  size={20}
                  color={colors.accent}
                />
                <Text
                  style={[styles.cameraBtnText, { color: colors.textPrimary }]}
                >
                  Ambil Foto Struk
                </Text>
              </TouchableOpacity>
            )}
          </View>

          {/* TOMBOL SIMPAN */}
          <TouchableOpacity
            activeOpacity={0.85}
            disabled={isSaving}
            onPress={handleSave}
            style={[
              styles.saveBtn,
              {
                backgroundColor: activeTypeColor,
                opacity: isSaving ? 0.65 : 1,
              },
            ]}
          >
            {isSaving ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <Ionicons
                  name="checkmark-circle-outline"
                  size={20}
                  color="#FFFFFF"
                />
                <Text style={styles.saveBtnText}>
                  Simpan {type === 'outflow' ? 'Pengeluaran' : 'Pemasukan'}
                </Text>
              </>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* MODAL KAMERA STRUK */}
      <Modal
        visible={cameraModalVisible}
        animationType="slide"
        onRequestClose={() => {
          if (!isCapturing) setCameraModalVisible(false);
        }}
      >
        <View style={styles.cameraContainer}>
          <CameraView
            ref={cameraRef}
            style={StyleSheet.absoluteFill}
            facing={cameraFacing}
            onCameraReady={() => setIsCameraReady(true)}
          />

          <View style={styles.cameraOverlay}>
            <SafeAreaView edges={['top']} style={styles.cameraTopBar}>
              <TouchableOpacity
                activeOpacity={0.8}
                disabled={isCapturing}
                onPress={() => setCameraModalVisible(false)}
                style={styles.cameraRoundBtn}
              >
                <Ionicons name="close" size={22} color="#FFFFFF" />
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                disabled={isCapturing}
                onPress={() => {
                  setIsCameraReady(false);
                  setCameraFacing((prev) =>
                    prev === 'back' ? 'front' : 'back'
                  );
                }}
                style={styles.cameraRoundBtn}
              >
                <Ionicons
                  name="camera-reverse-outline"
                  size={22}
                  color="#FFFFFF"
                />
              </TouchableOpacity>
            </SafeAreaView>

            <SafeAreaView edges={['bottom']} style={styles.cameraBottomBar}>
              <TouchableOpacity
                activeOpacity={0.85}
                disabled={!isCameraReady || isCapturing}
                onPress={handleCaptureReceipt}
                style={[
                  styles.shutterOuter,
                  { opacity: !isCameraReady || isCapturing ? 0.5 : 1 },
                ]}
              >
                {isCapturing ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <View style={styles.shutterInner} />
                )}
              </TouchableOpacity>
              {!isCameraReady ? (
                <Text style={styles.cameraHint}>Menyiapkan kamera...</Text>
              ) : null}
            </SafeAreaView>
          </View>
        </View>
      </Modal>

      {/* MODAL PILIH TANGGAL */}
      <DatePickerModal
        visible={datePickerVisible}
        value={transactionDate}
        isDarkMode={isDarkMode}
        title="Pilih Tanggal Transaksi"
        onSelect={(dateKey) => setTransactionDate(dateKey)}
        onClose={() => setDatePickerVisible(false)}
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
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 18, fontWeight: '700', letterSpacing: -0.3 },

  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 32,
  },

  segmentedWrap: {
    flexDirection: 'row',
    borderRadius: 14,
    padding: 4,
    marginBottom: 14,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 42,
    borderRadius: 11,
  },
  segmentLabel: { fontSize: 13, fontWeight: '700' },

  card: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 16,
    marginBottom: 14,
  },
  label: { fontSize: 12, fontWeight: '600', marginBottom: 6 },
  sectionTitle: { fontSize: 14, fontWeight: '700' },

  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 52,
    gap: 8,
  },
  currencyPrefix: { fontSize: 18, fontWeight: '700' },
  amountInput: {
    flex: 1,
    fontSize: 22,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  helperText: { fontSize: 11, marginTop: 6 },

  textInput: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 44,
    fontSize: 14,
  },

  datePickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 44,
  },
  datePickerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  datePickerText: {
    fontSize: 14,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },

  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipText: { fontSize: 12, fontWeight: '600' },

  receiptHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  removeLink: { fontSize: 12, fontWeight: '600' },
  cameraBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  cameraBtnText: { fontSize: 13, fontWeight: '600' },
  previewWrap: { gap: 10 },
  previewImage: {
    width: '100%',
    height: 190,
    borderRadius: 12,
  },
  retakeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 40,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
  },
  retakeText: { fontSize: 13, fontWeight: '600' },

  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    borderRadius: 14,
    marginTop: 4,
  },
  saveBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },

  cameraContainer: { flex: 1, backgroundColor: '#000000' },
  cameraOverlay: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'space-between',
  },
  cameraTopBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 12,
  },
  cameraRoundBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraBottomBar: {
    alignItems: 'center',
    paddingBottom: 28,
    gap: 10,
  },
  shutterOuter: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FFFFFF',
  },
  cameraHint: { color: '#FFFFFF', fontSize: 12, fontWeight: '500' },
});