import { useFinance } from '@/context/FinanceContext';
import { fetchCryptoPricesAsync } from '@/services/apiService';
import { formatRupiah } from '@/utils/formatters';
import { Ionicons } from '@expo/vector-icons';
import { CameraType, CameraView, useCameraPermissions } from 'expo-camera';
import * as DocumentPicker from 'expo-document-picker';
import * as Location from 'expo-location';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { sendInstantLocalNotification } from '../services/notificationService';

const OUTFLOW_CATEGORIES = [
  { id: 'Kuliner', label: 'Kuliner', icon: 'fast-food-outline' as const },
  { id: 'Transport', label: 'Transport', icon: 'car-outline' as const },
  { id: 'Belanja', label: 'Belanja', icon: 'cart-outline' as const },
  { id: 'Tagihan', label: 'Tagihan', icon: 'receipt-outline' as const },
  { id: 'Lainnya', label: 'Lainnya', icon: 'grid-outline' as const },
];

const INFLOW_CATEGORIES = [
  { id: 'Gaji', label: 'Gaji', icon: 'cash-outline' as const },
  { id: 'Freelance', label: 'Freelance', icon: 'laptop-outline' as const },
  { id: 'Bonus', label: 'Bonus', icon: 'gift-outline' as const },
  { id: 'Lainnya', label: 'Lainnya', icon: 'add-circle-outline' as const },
];

const CRYPTO_TOKENS = [
  { symbol: 'BTC', name: 'Bitcoin' },
  { symbol: 'ETH', name: 'Ethereum' },
  { symbol: 'SOL', name: 'Solana' },
  { symbol: 'USDT', name: 'Tether' },
];

const getDateOffsetKey = (daysOffset: number): string => {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const buildIsoFromDateKey = (dateKey: string): string | null => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return null;
  const [year, month, day] = dateKey.split('-').map(Number);
  const now = new Date();
  const parsed = new Date(year, month - 1, day, now.getHours(), now.getMinutes(), now.getSeconds());
  if (isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
};

export default function AddTransactionScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ presetType?: string; presetAsset?: string }>();
  const { addTransaction, isDarkMode, notificationsEnabled, todayOutflow, dailyLimit } =
    useFinance();

  const todayKey = getDateOffsetKey(0);
  const yesterdayKey = getDateOffsetKey(-1);

  const [assetType, setAssetType] = useState<'cash' | 'crypto'>('cash');
  const [type, setType] = useState<'inflow' | 'outflow'>('outflow');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Kuliner');
  const [transactionDate, setTransactionDate] = useState<string>(todayKey);
  const [isSaving, setIsSaving] = useState(false);

  // State khusus Crypto & Live Price API
  const [selectedCrypto, setSelectedCrypto] = useState('BTC');
  const [cryptoAmount, setCryptoAmount] = useState('');
  const [loadingPrice, setLoadingPrice] = useState(false);
  const [livePrices, setLivePrices] = useState<Record<string, number>>({
    BTC: 1400000000,
    ETH: 55000000,
    SOL: 2800000,
    USDT: 16000,
  });

  // State Device Access 1: expo-camera (Foto Struk)
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [cameraModalVisible, setCameraModalVisible] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<CameraType>('back');
  const [receiptPhotoUri, setReceiptPhotoUri] = useState<string | null>(null);
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const cameraRef = useRef<CameraView>(null);

  // State Device Access 2: expo-document-picker (Lampiran Invoice / Bukti PDF)
  const [attachedDoc, setAttachedDoc] = useState<DocumentPicker.DocumentPickerAsset | null>(null);

  // State Device Access 3: expo-location (Tag Lokasi GPS Transaksi)
  const [taggedLocation, setTaggedLocation] = useState<Location.LocationObject | null>(null);
  const [loadingLocation, setLoadingLocation] = useState(false);

  // Terapkan parameter otomatis saat layar dibuka dari tap notifikasi
  useEffect(() => {
    if (params.presetAsset === 'cash' || params.presetAsset === 'crypto') {
      setAssetType(params.presetAsset);
    }
    if (params.presetType === 'inflow' || params.presetType === 'outflow') {
      setType(params.presetType);
      setCategory(params.presetType === 'inflow' ? 'Gaji' : 'Kuliner');
    }
  }, [params.presetAsset, params.presetType]);

  useEffect(() => {
    if (assetType === 'crypto') {
      loadLivePrices();
    }
  }, [assetType]);

  const loadLivePrices = async () => {
    try {
      setLoadingPrice(true);
      const prices = await fetchCryptoPricesAsync();
      const priceMap: Record<string, number> = {};
      prices.forEach((p) => {
        priceMap[p.symbol.toUpperCase()] = p.priceIdr;
      });
      setLivePrices((prev) => ({ ...prev, ...priceMap }));
    } catch {
      console.log('Menggunakan harga estimasi fallback lokal.');
    } finally {
      setLoadingPrice(false);
    }
  };

  const handleSelectWallet = (selected: 'cash' | 'crypto') => {
    setAssetType(selected);
  };

  const handleSelectTransactionType = (selected: 'inflow' | 'outflow') => {
    setType(selected);
  };

  const handleCryptoAmountChange = (text: string) => {
    setCryptoAmount(text);
    const parsedQty = parseFloat(text);
    const currentUnitPrice = livePrices[selectedCrypto.toUpperCase()] || 0;

    if (!isNaN(parsedQty) && parsedQty > 0 && currentUnitPrice > 0) {
      const calculatedTotal = Math.round(parsedQty * currentUnitPrice);
      setAmount(calculatedTotal.toString());
    } else if (text === '') {
      setAmount('');
    }
  };

  const handleSelectToken = (symbol: string) => {
    setSelectedCrypto(symbol);
    const parsedQty = parseFloat(cryptoAmount);
    const currentUnitPrice = livePrices[symbol.toUpperCase()] || 0;

    if (!isNaN(parsedQty) && parsedQty > 0 && currentUnitPrice > 0) {
      const calculatedTotal = Math.round(parsedQty * currentUnitPrice);
      setAmount(calculatedTotal.toString());
    }
  };

  const handleGoBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/' as any);
    }
  };

  const handleQuickAddAmount = (addValue: number) => {
    const cleanCurrent = parseInt(amount.replace(/[^0-9]/g, ''), 10) || 0;
    setAmount((cleanCurrent + addValue).toString());
  };

  // Handler Kamera Struk (expo-camera)
  const handleOpenCamera = async () => {
    if (!cameraPermission?.granted) {
      const permissionResult = await requestCameraPermission();
      if (!permissionResult.granted) {
        Alert.alert('Izin Kamera Ditolak', 'Aktifkan izin kamera untuk memotret struk transaksi.');
        return;
      }
    }
    setIsCameraReady(false);
    setCameraModalVisible(true);
  };

  const toggleCameraFacing = () => {
    if (isCapturing) return;
    setIsCameraReady(false);
    setCameraFacing((current) => (current === 'back' ? 'front' : 'back'));
  };

  const handleCaptureReceipt = async () => {
    if (!cameraRef.current || !isCameraReady || isCapturing) return;

    try {
      setIsCapturing(true);
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.7,
        skipProcessing: true,
      });

      if (photo?.uri) {
        setReceiptPhotoUri(photo.uri);
        setCameraModalVisible(false);
      }
    } catch (error) {
      console.warn('Gagal mengambil foto struk:', error);
      Alert.alert(
        'Gagal Mengambil Foto',
        'Tunggu pratinjau kamera muncul sepenuhnya lalu coba tekan tombol foto kembali.'
      );
    } finally {
      setIsCapturing(false);
    }
  };

  // Handler Document Picker (expo-document-picker)
  const handlePickDocument = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      copyToCacheDirectory: true,
    });

    if (!result.canceled) {
      setAttachedDoc(result.assets[0]);
    }
  };

  // Handler GPS Location (expo-location)
  const handleTagLocation = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Izin Lokasi Ditolak', 'Aktifkan izin lokasi untuk menandai titik GPS transaksi.');
      return;
    }

    try {
      setLoadingLocation(true);
      const currentPos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setTaggedLocation(currentPos);
    } catch {
      Alert.alert('Gagal Mengambil Lokasi', 'Pastikan GPS perangkat dalam keadaan aktif.');
    } finally {
      setLoadingLocation(false);
    }
  };

  const handleSave = async () => {
    const cleanAmountStr = amount.replace(/[^0-9]/g, '');
    const numericAmount = parseInt(cleanAmountStr, 10);

    const defaultTitle =
      assetType === 'crypto'
        ? `${type === 'inflow' ? 'Beli' : 'Jual'} ${selectedCrypto}`
        : title;

    if (assetType === 'cash' && !title.trim()) {
      Alert.alert('Perhatian', 'Harap isi keterangan transaksi.');
      return;
    }

    if (isNaN(numericAmount) || numericAmount <= 0) {
      Alert.alert('Perhatian', 'Masukkan total nilai nominal Rupiah yang valid.');
      return;
    }

    if (assetType === 'crypto') {
      const numericCoin = parseFloat(cryptoAmount);
      if (isNaN(numericCoin) || numericCoin <= 0) {
        Alert.alert('Perhatian', 'Masukkan jumlah coin/token crypto yang valid.');
        return;
      }
    }

    const isoTimestamp = buildIsoFromDateKey(transactionDate.trim());
    if (!isoTimestamp) {
      Alert.alert('Format Tanggal Salah', 'Gunakan format YYYY-MM-DD (contoh: 2026-11-23).');
      return;
    }

    try {
      setIsSaving(true);
      await addTransaction({
        title: defaultTitle.trim(),
        amount: numericAmount,
        type,
        category,
        assetType,
        cryptoSymbol: selectedCrypto,
        cryptoAmount: assetType === 'crypto' ? parseFloat(cryptoAmount) : undefined,
        transactionDate: isoTimestamp,
        receiptPhotoUri: receiptPhotoUri ?? undefined,
        documentAttachment: attachedDoc
          ? {
              name: attachedDoc.name,
              uri: attachedDoc.uri,
              mimeType: attachedDoc.mimeType,
              size: attachedDoc.size,
            }
          : undefined,
        locationCoords: taggedLocation
          ? {
              latitude: taggedLocation.coords.latitude,
              longitude: taggedLocation.coords.longitude,
              accuracy: taggedLocation.coords.accuracy,
            }
          : undefined,
      });

      // Peringatan notifikasi lokal otomatis saat pengeluaran kas hari ini melewati limit
      if (
        notificationsEnabled &&
        assetType === 'cash' &&
        type === 'outflow' &&
        transactionDate.trim() === todayKey &&
        todayOutflow + numericAmount > dailyLimit
      ) {
        try {
          await sendInstantLocalNotification(
            'Peringatan Limit Harian',
            `Pengeluaran hari ini melewati batas ${formatRupiah(dailyLimit)} (total: ${formatRupiah(todayOutflow + numericAmount)}).`,
            { route: '/settings' }
          );
        } catch (notifError) {
          console.warn('Gagal mengirim notifikasi limit harian:', notifError);
        }
      }

      handleGoBack();
    } finally {
      setIsSaving(false);
    }
  };

  const categories = type === 'outflow' ? OUTFLOW_CATEGORIES : INFLOW_CATEGORIES;
  const activeUnitPrice = livePrices[selectedCrypto.toUpperCase()] || 0;

  return (
    <SafeAreaView style={[styles.container, isDarkMode && { backgroundColor: '#0f172a' }]}>
      {/* HEADER */}
      <View style={[styles.header, { borderBottomColor: isDarkMode ? '#334155' : '#f1f5f9' }]}>
        <Pressable onPress={handleGoBack} style={[styles.backButton, isDarkMode && { backgroundColor: '#1e293b' }]}>
          <Ionicons name="arrow-back" size={22} color={isDarkMode ? '#ffffff' : '#0f172a'} />
        </Pressable>
        <Text style={[styles.headerTitle, isDarkMode && { color: '#ffffff' }]}>Catat Transaksi</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView contentContainerStyle={styles.formContent} showsVerticalScrollIndicator={false}>
        {/* PILIHAN DOMPET: KAS vs CRYPTO */}
        <Text style={[styles.label, isDarkMode && { color: '#cbd5e1' }]}>Pilih Dompet / Akun</Text>
        <View style={styles.walletSelectorContainer}>
          <Pressable
            style={[styles.walletChip, assetType === 'cash' && styles.walletChipActive]}
            onPress={() => handleSelectWallet('cash')}
          >
            <Ionicons name="wallet-outline" size={16} color={assetType === 'cash' ? '#ffffff' : '#64748b'} />
            <Text style={[styles.walletChipText, assetType === 'cash' && styles.walletChipTextActive]}>Kas (Rupiah)</Text>
          </Pressable>

          <Pressable
            style={[styles.walletChip, assetType === 'crypto' && styles.walletChipActiveCrypto]}
            onPress={() => handleSelectWallet('crypto')}
          >
            <Ionicons name="logo-bitcoin" size={16} color={assetType === 'crypto' ? '#ffffff' : '#64748b'} />
            <Text style={[styles.walletChipText, assetType === 'crypto' && styles.walletChipTextActive]}>Aset Crypto</Text>
          </Pressable>
        </View>

        {/* TOGGLE PEMASUKAN / PENGELUARAN */}
        <View style={styles.typeSelectorContainer}>
          <Pressable
            style={[styles.typeSegment, type === 'outflow' && styles.typeSegmentOutflow]}
            onPress={() => handleSelectTransactionType('outflow')}
          >
            <Ionicons name="arrow-up-circle-outline" size={18} color={type === 'outflow' ? '#dc2626' : '#64748b'} />
            <Text style={[styles.typeSegmentText, type === 'outflow' && styles.typeTextOutflow]}>
              {assetType === 'crypto' ? 'Jual / Tarik (-)' : 'Pengeluaran (-)'}
            </Text>
          </Pressable>

          <Pressable
            style={[styles.typeSegment, type === 'inflow' && styles.typeSegmentInflow]}
            onPress={() => handleSelectTransactionType('inflow')}
          >
            <Ionicons name="arrow-down-circle-outline" size={18} color={type === 'inflow' ? '#16a34a' : '#64748b'} />
            <Text style={[styles.typeSegmentText, type === 'inflow' && styles.typeTextInflow]}>
              {assetType === 'crypto' ? 'Beli / Deposit (+)' : 'Pemasukan (+)'}
            </Text>
          </Pressable>
        </View>

        {/* SEKSI KHUSUS CRYPTO */}
        {assetType === 'crypto' && (
          <View style={[styles.cryptoSection, isDarkMode && { backgroundColor: '#1e293b', borderColor: '#334155' }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <Text style={[styles.label, { marginBottom: 0 }, isDarkMode && { color: '#cbd5e1' }]}>Pilih Token Crypto</Text>
              {loadingPrice && <ActivityIndicator size="small" color="#f59e0b" />}
            </View>

            <View style={styles.tokenRow}>
              {CRYPTO_TOKENS.map((token) => (
                <Pressable
                  key={token.symbol}
                  style={[styles.tokenChip, selectedCrypto === token.symbol && styles.tokenChipSelected]}
                  onPress={() => handleSelectToken(token.symbol)}
                >
                  <Text style={[styles.tokenChipText, selectedCrypto === token.symbol && styles.tokenChipTextSelected]}>
                    {token.symbol}
                  </Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.livePriceBadge}>
              <Ionicons name="stats-chart-outline" size={14} color="#d97706" />
              <Text style={styles.livePriceText}>
                Harga Live {selectedCrypto}: <Text style={{ fontWeight: 'bold' }}>{formatRupiah(activeUnitPrice)}</Text>
              </Text>
            </View>

            <View style={styles.inputGroup}>
              <Text style={[styles.label, isDarkMode && { color: '#cbd5e1' }]}>Jumlah Coin ({selectedCrypto})</Text>
              <View style={[styles.amountInputRow, isDarkMode && { backgroundColor: '#0f172a', borderColor: '#475569' }]}>
                <TextInput
                  style={[styles.amountInput, isDarkMode && { color: '#ffffff' }]}
                  placeholder="Contoh: 0.005"
                  placeholderTextColor="#94a3b8"
                  keyboardType="numeric"
                  value={cryptoAmount}
                  onChangeText={handleCryptoAmountChange}
                />
                <Text style={{ fontWeight: 'bold', color: '#64748b' }}>{selectedCrypto}</Text>
              </View>
            </View>
          </View>
        )}

        {/* INPUT TOTAL NILAI RUPIAH */}
        <View style={styles.inputGroup}>
          <Text style={[styles.label, isDarkMode && { color: '#cbd5e1' }]}>
            {assetType === 'crypto' ? 'Total Nilai Aset Terhitung (Rp)' : 'Nominal Transaksi (Rp)'}
          </Text>
          <View style={[styles.amountInputRow, isDarkMode && { backgroundColor: '#1e293b', borderColor: '#334155' }]}>
            <Text style={[styles.currencyPrefix, isDarkMode && { color: '#ffffff' }]}>Rp</Text>
            <TextInput
              style={[styles.amountInput, isDarkMode && { color: '#ffffff' }]}
              placeholder="0"
              placeholderTextColor="#94a3b8"
              keyboardType="numeric"
              value={amount}
              onChangeText={setAmount}
            />
          </View>
        </View>

        {/* PRESET NOMINAL CEPAT (KAS ONLY) */}
        {assetType === 'cash' && (
          <View style={styles.quickAmountRow}>
            <Pressable style={styles.quickChip} onPress={() => handleQuickAddAmount(10000)}>
              <Text style={styles.quickChipText}>+10rb</Text>
            </Pressable>
            <Pressable style={styles.quickChip} onPress={() => handleQuickAddAmount(20000)}>
              <Text style={styles.quickChipText}>+20rb</Text>
            </Pressable>
            <Pressable style={styles.quickChip} onPress={() => handleQuickAddAmount(50000)}>
              <Text style={styles.quickChipText}>+50rb</Text>
            </Pressable>
            <Pressable style={styles.quickChip} onPress={() => handleQuickAddAmount(100000)}>
              <Text style={styles.quickChipText}>+100rb</Text>
            </Pressable>
          </View>
        )}

        {/* PILIHAN KATEGORI (KAS ONLY) */}
        {assetType === 'cash' && (
          <View style={styles.inputGroup}>
            <Text style={[styles.label, isDarkMode && { color: '#cbd5e1' }]}>Kategori</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryContainer}>
              {categories.map((cat) => {
                const isSelected = category === cat.id;
                return (
                  <Pressable
                    key={cat.id}
                    style={[styles.categoryChip, isSelected && styles.categoryChipSelected]}
                    onPress={() => setCategory(cat.id)}
                  >
                    <Ionicons name={cat.icon} size={16} color={isSelected ? '#ffffff' : '#64748b'} />
                    <Text style={[styles.categoryChipText, isSelected && styles.categoryChipTextSelected]}>
                      {cat.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* TANGGAL TRANSAKSI HISTORIS */}
        <View style={styles.inputGroup}>
          <Text style={[styles.label, isDarkMode && { color: '#cbd5e1' }]}>Tanggal Transaksi</Text>

          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
            <Pressable
              style={[styles.dateChip, transactionDate === todayKey && styles.dateChipActive]}
              onPress={() => setTransactionDate(todayKey)}
            >
              <Text style={[styles.dateChipText, transactionDate === todayKey && styles.dateChipTextActive]}>
                Hari Ini
              </Text>
            </Pressable>

            <Pressable
              style={[styles.dateChip, transactionDate === yesterdayKey && styles.dateChipActive]}
              onPress={() => setTransactionDate(yesterdayKey)}
            >
              <Text style={[styles.dateChipText, transactionDate === yesterdayKey && styles.dateChipTextActive]}>
                Kemarin
              </Text>
            </Pressable>
          </View>

          <View style={[styles.textInputWrapper, isDarkMode && { backgroundColor: '#1e293b', borderColor: '#334155' }]}>
            <Ionicons name="calendar-outline" size={20} color="#94a3b8" style={{ marginRight: 8 }} />
            <TextInput
              style={[styles.textInput, isDarkMode && { color: '#ffffff' }]}
              placeholder="YYYY-MM-DD (Contoh: 2026-11-23)"
              placeholderTextColor="#94a3b8"
              value={transactionDate}
              onChangeText={setTransactionDate}
              maxLength={10}
            />
          </View>
        </View>

        {/* KETERANGAN TRANSAKSI */}
        <View style={styles.inputGroup}>
          <Text style={[styles.label, isDarkMode && { color: '#cbd5e1' }]}>Keterangan / Catatan</Text>
          <View style={[styles.textInputWrapper, isDarkMode && { backgroundColor: '#1e293b', borderColor: '#334155' }]}>
            <Ionicons name="create-outline" size={20} color="#94a3b8" style={{ marginRight: 8 }} />
            <TextInput
              style={[styles.textInput, isDarkMode && { color: '#ffffff' }]}
              placeholder={
                assetType === 'crypto'
                  ? `${type === 'inflow' ? 'Beli' : 'Jual'} ${selectedCrypto}`
                  : 'Contoh: Nasi Goreng & Es Teh'
              }
              placeholderTextColor="#94a3b8"
              value={title}
              onChangeText={setTitle}
            />
          </View>
        </View>

        {/* SEKSI BUKTI & LOKASI PERANGKAT (NATIVE DEVICE ACCESS) */}
        <View style={styles.inputGroup}>
          <Text style={[styles.label, isDarkMode && { color: '#cbd5e1' }]}>
            Lampiran Bukti & Lokasi (Device Access)
          </Text>

          <View style={styles.deviceActionRow}>
            <Pressable
              style={[styles.deviceBtn, isDarkMode && { backgroundColor: '#1e293b', borderColor: '#334155' }]}
              onPress={handleOpenCamera}
            >
              <Ionicons name="camera-outline" size={18} color="#0284c7" />
              <Text style={[styles.deviceBtnText, isDarkMode && { color: '#e2e8f0' }]}>Foto Struk</Text>
            </Pressable>

            <Pressable
              style={[styles.deviceBtn, isDarkMode && { backgroundColor: '#1e293b', borderColor: '#334155' }]}
              onPress={handlePickDocument}
            >
              <Ionicons name="document-attach-outline" size={18} color="#7c3aed" />
              <Text style={[styles.deviceBtnText, isDarkMode && { color: '#e2e8f0' }]}>Dokumen</Text>
            </Pressable>

            <Pressable
              style={[styles.deviceBtn, isDarkMode && { backgroundColor: '#1e293b', borderColor: '#334155' }]}
              onPress={handleTagLocation}
              disabled={loadingLocation}
            >
              {loadingLocation ? (
                <ActivityIndicator size="small" color="#16a34a" />
              ) : (
                <Ionicons name="location-outline" size={18} color="#16a34a" />
              )}
              <Text style={[styles.deviceBtnText, isDarkMode && { color: '#e2e8f0' }]}>Lokasi GPS</Text>
            </Pressable>
          </View>

          {receiptPhotoUri && (
            <View style={[styles.attachmentCard, isDarkMode && { backgroundColor: '#1e293b', borderColor: '#334155' }]}>
              <Image source={{ uri: receiptPhotoUri }} style={styles.receiptThumb} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.attachmentTitle, isDarkMode && { color: '#ffffff' }]}>Foto Struk Terlampir</Text>
                <Text style={styles.attachmentSub} numberOfLines={1}>
                  {receiptPhotoUri}
                </Text>
              </View>
              <Pressable onPress={() => setReceiptPhotoUri(null)}>
                <Ionicons name="close-circle" size={22} color="#ef4444" />
              </Pressable>
            </View>
          )}

          {attachedDoc && (
            <View style={[styles.attachmentCard, isDarkMode && { backgroundColor: '#1e293b', borderColor: '#334155' }]}>
              <View style={styles.docIconBox}>
                <Ionicons name="document-text" size={22} color="#7c3aed" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.attachmentTitle, isDarkMode && { color: '#ffffff' }]} numberOfLines={1}>
                  {attachedDoc.name}
                </Text>
                <Text style={styles.attachmentSub}>
                  {attachedDoc.size ? `${(attachedDoc.size / 1024).toFixed(1)} KB` : 'Ukuran N/A'} •{' '}
                  {attachedDoc.mimeType ?? 'Dokumen'}
                </Text>
              </View>
              <Pressable onPress={() => setAttachedDoc(null)}>
                <Ionicons name="close-circle" size={22} color="#ef4444" />
              </Pressable>
            </View>
          )}

          {taggedLocation && (
            <View style={[styles.attachmentCard, isDarkMode && { backgroundColor: '#1e293b', borderColor: '#334155' }]}>
              <View style={[styles.docIconBox, { backgroundColor: '#dcfce7' }]}>
                <Ionicons name="navigate" size={20} color="#16a34a" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.attachmentTitle, isDarkMode && { color: '#ffffff' }]}>
                  Lat: {taggedLocation.coords.latitude.toFixed(5)}, Lng: {taggedLocation.coords.longitude.toFixed(5)}
                </Text>
                <Text style={styles.attachmentSub}>
                  Akurasi: ±{taggedLocation.coords.accuracy ? Math.round(taggedLocation.coords.accuracy) : 0} meter
                </Text>
              </View>
              <Pressable onPress={() => setTaggedLocation(null)}>
                <Ionicons name="close-circle" size={22} color="#ef4444" />
              </Pressable>
            </View>
          )}
        </View>

        {/* TOMBOL AKSI */}
        <View style={styles.actions}>
          <Pressable style={styles.cancelButton} onPress={handleGoBack} disabled={isSaving}>
            <Text style={styles.cancelText}>Batal</Text>
          </Pressable>
          <Pressable
            style={[
              styles.submitButton,
              type === 'inflow' ? styles.submitInflow : styles.submitOutflow,
              isSaving && { opacity: 0.7 },
            ]}
            onPress={handleSave}
            disabled={isSaving}
          >
            {isSaving ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <>
                <Ionicons name="checkmark-sharp" size={20} color="white" style={{ marginRight: 6 }} />
                <Text style={styles.submitText}>Simpan Transaksi</Text>
              </>
            )}
          </Pressable>
        </View>
      </ScrollView>

      {/* MODAL KAMERA STRUK (expo-camera) */}
      <Modal
        visible={cameraModalVisible}
        animationType="slide"
        onRequestClose={() => setCameraModalVisible(false)}
      >
        <View style={styles.cameraModalContainer}>
          <CameraView
            ref={cameraRef}
            style={styles.cameraPreview}
            facing={cameraFacing}
            onCameraReady={() => setIsCameraReady(true)}
          />

          <View style={styles.cameraTopBar}>
            <Pressable style={styles.cameraIconBtn} onPress={() => setCameraModalVisible(false)}>
              <Ionicons name="close" size={24} color="#ffffff" />
            </Pressable>
            <Text style={styles.cameraModalTitle}>
              {isCameraReady ? 'Foto Struk Transaksi' : 'Menyiapkan Kamera...'}
            </Text>
            <Pressable style={styles.cameraIconBtn} onPress={toggleCameraFacing}>
              <Ionicons name="camera-reverse-outline" size={24} color="#ffffff" />
            </Pressable>
          </View>

          <View style={styles.cameraBottomBar}>
            <Pressable
              style={[styles.shutterButton, (!isCameraReady || isCapturing) && { opacity: 0.45 }]}
              onPress={handleCaptureReceipt}
              disabled={!isCameraReady || isCapturing}
            >
              {isCapturing ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <View style={styles.shutterInner} />
              )}
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#ffffff' },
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
    backgroundColor: '#f8fafc',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: { fontSize: 16, fontWeight: 'bold', color: '#0f172a' },
  formContent: { padding: 20 },

  walletSelectorContainer: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  walletChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#f1f5f9',
  },
  walletChipActive: { backgroundColor: '#0f172a' },
  walletChipActiveCrypto: { backgroundColor: '#f59e0b' },
  walletChipText: { fontSize: 13, fontWeight: 'bold', color: '#64748b' },
  walletChipTextActive: { color: '#ffffff' },

  typeSelectorContainer: {
    flexDirection: 'row',
    backgroundColor: '#f1f5f9',
    borderRadius: 14,
    padding: 4,
    marginBottom: 20,
  },
  typeSegment: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    gap: 6,
  },
  typeSegmentOutflow: { backgroundColor: '#ffffff', elevation: 1 },
  typeSegmentInflow: { backgroundColor: '#ffffff', elevation: 1 },
  typeSegmentText: { fontSize: 13, fontWeight: '600', color: '#64748b' },
  typeTextOutflow: { color: '#dc2626' },
  typeTextInflow: { color: '#16a34a' },

  cryptoSection: {
    marginBottom: 16,
    backgroundColor: '#fffbeb',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#fef3c7',
  },
  tokenRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  tokenChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#fde68a',
  },
  tokenChipSelected: { backgroundColor: '#f59e0b', borderColor: '#f59e0b' },
  tokenChipText: { fontSize: 13, fontWeight: 'bold', color: '#d97706' },
  tokenChipTextSelected: { color: '#ffffff' },

  livePriceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#fef3c7',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    marginBottom: 14,
  },
  livePriceText: { fontSize: 11, color: '#92400e' },

  inputGroup: { marginBottom: 18 },
  label: { fontSize: 12, fontWeight: '600', color: '#475569', marginBottom: 8 },
  amountInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  currencyPrefix: { fontSize: 22, fontWeight: 'bold', color: '#0f172a', marginRight: 8 },
  amountInput: { flex: 1, fontSize: 18, fontWeight: 'bold', color: '#0f172a' },

  quickAmountRow: { flexDirection: 'row', gap: 8, marginBottom: 20 },
  quickChip: {
    flex: 1,
    backgroundColor: '#f1f5f9',
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  quickChipText: { fontSize: 12, fontWeight: '600', color: '#475569' },

  dateChip: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 8, backgroundColor: '#f1f5f9' },
  dateChipActive: { backgroundColor: '#0f172a' },
  dateChipText: { fontSize: 12, fontWeight: '600', color: '#64748b' },
  dateChipTextActive: { color: '#ffffff' },

  categoryContainer: { gap: 8, paddingVertical: 2 },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 6,
  },
  categoryChipSelected: { backgroundColor: '#0f172a', borderColor: '#0f172a' },
  categoryChipText: { fontSize: 12, fontWeight: '600', color: '#64748b' },
  categoryChipTextSelected: { color: '#ffffff' },

  textInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  textInput: { flex: 1, fontSize: 14, color: '#0f172a' },

  // Styles Device Access
  deviceActionRow: { flexDirection: 'row', gap: 8 },
  deviceBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  deviceBtnText: { fontSize: 12, fontWeight: '600', color: '#334155' },
  attachmentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
    padding: 10,
    borderRadius: 12,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  receiptThumb: { width: 44, height: 44, borderRadius: 8 },
  docIconBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#ede9fe',
    justifyContent: 'center',
    alignItems: 'center',
  },
  attachmentTitle: { fontSize: 13, fontWeight: '600', color: '#0f172a' },
  attachmentSub: { fontSize: 11, color: '#64748b', marginTop: 2 },

  // Modal Kamera
  cameraModalContainer: { flex: 1, backgroundColor: '#000000' },
  cameraPreview: { flex: 1 },
  cameraTopBar: {
    position: 'absolute',
    top: 48,
    left: 20,
    right: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cameraModalTitle: { color: '#ffffff', fontSize: 16, fontWeight: 'bold' },
  cameraIconBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(15, 23, 42, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cameraBottomBar: {
    position: 'absolute',
    bottom: 44,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  shutterButton: {
    width: 74,
    height: 74,
    borderRadius: 37,
    borderWidth: 4,
    borderColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  shutterInner: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#ffffff',
  },

  actions: { flexDirection: 'row', gap: 12, marginTop: 12 },
  cancelButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
  },
  cancelText: { color: '#64748b', fontWeight: 'bold' },
  submitButton: {
    flex: 2,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: 12,
  },
  submitOutflow: { backgroundColor: '#0f172a' },
  submitInflow: { backgroundColor: '#16a34a' },
  submitText: { color: '#ffffff', fontWeight: 'bold', fontSize: 14 },
});