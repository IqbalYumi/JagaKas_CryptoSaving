// ============================================================================
// 1. INTERFACE UNTUK MENAMPUNG OBJECT DARI EXTERNAL API (Kriteria 1 - 10%)
// ============================================================================
export interface ExternalCryptoPrice {
  symbol: string;
  name: string;
  priceIdr: number;
  lastUpdated: string;
}

export interface ApiResponse<T> {
  status: 'success' | 'error';
  message: string;
  data: T;
}

// Interface Tambahan untuk Data Grafik Crypto
export interface CryptoPricePoint {
  timestamp: number;
  price: number;
}

export interface CryptoHistoryData {
  coinId: string;
  prices: CryptoPricePoint[];
  minPrice: number;
  maxPrice: number;
  changePercentage: number;
}

export interface nameEmail {
  name: string;
  email: string;
}

// ============================================================================
// KONFIGURASI CACHE, COOLDOWN, & TIMEOUT COINGECKO
// ============================================================================
const COINGECKO_BASE_URL = 'https://api.coingecko.com/api/v3';
const PRICES_CACHE_TTL_MS = 2 * 60 * 1000;      // cache harga utama 2 menit
const HISTORY_CACHE_TTL_MS = 5 * 60 * 1000;     // cache histori grafik 5 menit
const RATE_LIMIT_COOLDOWN_MS = 2 * 60 * 1000;   // jeda 2 menit saat HTTP 429
const ERROR_COOLDOWN_MS = 60 * 1000;            // jeda 1 menit saat error/timeout
const MAX_RETRY_AFTER_MS = 10 * 60 * 1000;      // batas atas Retry-After 10 menit
const REQUEST_TIMEOUT_MS = 8000;                // batal otomatis setelah 8 detik

interface CacheEntry<T> {
  data: T;
  fetchedAt: number;
}

let coinGeckoCooldownUntil = 0;
let pricesCache: CacheEntry<ExternalCryptoPrice[]> | null = null;
let inFlightPrices: Promise<ExternalCryptoPrice[]> | null = null;

const historyCache = new Map<string, CacheEntry<CryptoHistoryData>>();
const inFlightHistory = new Map<string, Promise<CryptoHistoryData>>();

const fetchWithTimeout = async (
  url: string,
  timeoutMs: number = REQUEST_TIMEOUT_MS
): Promise<Response> => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
  } finally {
    clearTimeout(timeoutId);
  }
};

const applyCoinGeckoCooldown = (response?: Response): number => {
  let waitMs = ERROR_COOLDOWN_MS;

  if (response?.status === 429) {
    const retryAfterSec = Number(response.headers.get('Retry-After'));
    waitMs =
      Number.isFinite(retryAfterSec) && retryAfterSec > 0
        ? Math.min(retryAfterSec * 1000, MAX_RETRY_AFTER_MS)
        : RATE_LIMIT_COOLDOWN_MS;
  }

  const targetUntil = Date.now() + waitMs;
  if (targetUntil > coinGeckoCooldownUntil) {
    coinGeckoCooldownUntil = targetUntil;
  }
  return waitMs;
};

// ============================================================================
// 2. CUSTOM & PRE-BUILT ASYNC FUNCTION (Kriteria 2 - 10%)
// ============================================================================
/**
- Pre-built async function yang digunakan: `fetch()` & `response.json()`
- Custom async function: `fetchCryptoPricesAsync` & `fetchCryptoHistoryAsync`
 */
export const fetchCryptoPricesAsync = async (
  forceRefresh: boolean = false
): Promise<ExternalCryptoPrice[]> => {
  const now = Date.now();

  // 1. Gunakan cache jika masih segar (kecuali forceRefresh = true)
  if (!forceRefresh && pricesCache && now - pricesCache.fetchedAt < PRICES_CACHE_TTL_MS) {
    return pricesCache.data;
  }

  // 2. Jika CoinGecko sedang cooldown (mis. habis HTTP 429), jangan spam ulang
  if (now < coinGeckoCooldownUntil) {
    if (pricesCache) {
      return pricesCache.data;
    }
    const remainingSec = Math.ceil((coinGeckoCooldownUntil - now) / 1000);
    throw new Error(`CoinGecko sedang cooldown (${remainingSec} dtk tersisa).`);
  }

  // 3. Satukan request paralel yang berjalan bersamaan
  if (inFlightPrices) {
    return inFlightPrices;
  }

  inFlightPrices = (async () => {
    try {
      const response = await fetchWithTimeout(
        `${COINGECKO_BASE_URL}/simple/price?ids=bitcoin,ethereum,solana,tether&vs_currencies=idr`
      );

      if (!response.ok) {
        const waitMs = applyCoinGeckoCooldown(response);
        const responseBody = await response.text().catch(() => '');
        const statusText = response.statusText ? ` ${response.statusText}` : '';
        const detail = responseBody ? `: ${responseBody.slice(0, 200)}` : '';
        throw new Error(
          `CoinGecko gagal (${response.status}${statusText}, jeda ${Math.ceil(waitMs / 1000)} dtk)${detail}`
        );
      }

      const rawData = await response.json();
      const missingCoins = ['bitcoin', 'ethereum', 'solana', 'tether'].filter(
        (coin) => typeof rawData?.[coin]?.idr !== 'number'
      );
      if (missingCoins.length > 0) {
        applyCoinGeckoCooldown();
        throw new Error(
          `Respons CoinGecko tidak memuat harga IDR untuk: ${missingCoins.join(', ')}`
        );
      }

      const updatedTime = new Date().toLocaleTimeString('id-ID');
      const formattedData: ExternalCryptoPrice[] = [
        {
          symbol: 'BTC',
          name: 'Bitcoin',
          priceIdr: rawData.bitcoin.idr,
          lastUpdated: updatedTime,
        },
        {
          symbol: 'ETH',
          name: 'Ethereum',
          priceIdr: rawData.ethereum.idr,
          lastUpdated: updatedTime,
        },
        {
          symbol: 'SOL',
          name: 'Solana',
          priceIdr: rawData.solana.idr,
          lastUpdated: updatedTime,
        },
        {
          symbol: 'USDT',
          name: 'Tether',
          priceIdr: rawData.tether.idr,
          lastUpdated: updatedTime,
        },
      ];

      pricesCache = {
        data: formattedData,
        fetchedAt: Date.now(),
      };

      return formattedData;
    } catch (error) {
      if (Date.now() >= coinGeckoCooldownUntil) {
        applyCoinGeckoCooldown();
      }
      console.warn('[Async Fetch Prices Fallback]:', error);

      // Jika sudah ada cache sesi sebelumnya, pakai itu dulu agar tidak kosong
      if (pricesCache) {
        return pricesCache.data;
      }

      // Lempar error agar FinanceContext beralih ke harga tersimpan di database
      throw error;
    } finally {
      inFlightPrices = null;
    }
  })();

  return inFlightPrices;
};

/**
- Custom Async Function Tambahan: Mengambil histori harga crypto untuk Chart
 */
export const fetchCryptoHistoryAsync = async (
  coinId: string = 'bitcoin',
  days: number = 7,
  forceRefresh: boolean = false
): Promise<CryptoHistoryData> => {
  const now = Date.now();
  const cacheKey = `${coinId}_${days}`;
  const cached = historyCache.get(cacheKey);

  // 1. Gunakan cache grafik jika masih segar
  if (!forceRefresh && cached && now - cached.fetchedAt < HISTORY_CACHE_TTL_MS) {
    return cached.data;
  }

  // 2. Ikuti cooldown bersama CoinGecko
  if (now < coinGeckoCooldownUntil) {
    if (cached) {
      return cached.data;
    }
    const remainingSec = Math.ceil((coinGeckoCooldownUntil - now) / 1000);
    throw new Error(`Histori grafik CoinGecko sedang cooldown (${remainingSec} dtk tersisa).`);
  }

  // 3. Cegah request paralel ganda untuk coin & rentang hari yang sama
  const existingRequest = inFlightHistory.get(cacheKey);
  if (existingRequest) {
    return existingRequest;
  }

  const requestPromise = (async () => {
    try {
      const response = await fetchWithTimeout(
        `${COINGECKO_BASE_URL}/coins/${encodeURIComponent(coinId)}/market_chart?vs_currency=idr&days=${days}`
      );

      if (!response.ok) {
        const waitMs = applyCoinGeckoCooldown(response);
        const responseBody = await response.text().catch(() => '');
        const detail = responseBody ? `: ${responseBody.slice(0, 200)}` : '';
        throw new Error(
          `Gagal mengambil histori grafik (${response.status}, jeda ${Math.ceil(waitMs / 1000)} dtk)${detail}`
        );
      }

      const data = await response.json();
      const rawPrices: [number, number][] = Array.isArray(data?.prices) ? data.prices : [];

      const prices: CryptoPricePoint[] = rawPrices.map(([timestamp, price]) => ({
        timestamp,
        price: Math.round(price),
      }));

      const priceValues = prices.map((p) => p.price);
      const minPrice = priceValues.length > 0 ? Math.min(...priceValues) : 0;
      const maxPrice = priceValues.length > 0 ? Math.max(...priceValues) : 0;

      const firstPrice = priceValues[0];
      const lastPrice = priceValues[priceValues.length - 1];
      const changePercentage =
        priceValues.length > 0 && firstPrice > 0
          ? ((lastPrice - firstPrice) / firstPrice) * 100
          : 0;

      const result: CryptoHistoryData = {
        coinId,
        prices,
        minPrice,
        maxPrice,
        changePercentage,
      };

      historyCache.set(cacheKey, {
        data: result,
        fetchedAt: Date.now(),
      });

      return result;
    } catch (error) {
      if (Date.now() >= coinGeckoCooldownUntil) {
        applyCoinGeckoCooldown();
      }
      console.warn(`[Async Fetch Chart Fallback - ${coinId}]:`, error);

      if (cached) {
        return cached.data;
      }

      throw error;
    } finally {
      inFlightHistory.delete(cacheKey);
    }
  })();

  inFlightHistory.set(cacheKey, requestPromise);
  return requestPromise;
};

// ============================================================================
// 3. FUNGSI .then(), .resolve(), DAN .reject() (Kriteria 3 - 10%)
// ============================================================================
/**
- Fungsi validasi yang mengembalikan Promise manual menggunakan resolve() dan reject()
 */
export const validateTransactionPromise = (
  title: string,
  amount: number
): Promise<string> => {
  return new Promise((resolve, reject) => {
    if (!title || title.trim() === '') {
      // Menggunakan reject()
      return reject('Keterangan transaksi tidak boleh kosong!');
    }

    if (Number.isNaN(amount) || amount <= 0) {
      // Menggunakan reject()
      return reject('Nominal transaksi harus lebih besar dari 0!');
    }

    // Menggunakan resolve()
    return resolve('Validasi transaksi berhasil disetujui.');
  });
};

/**
- Memproses transaksi menggunakan chaining method .then() dan .catch()
 */
export const processTransactionWithThen = (title: string, amount: number) => {
  return validateTransactionPromise(title, amount)
    .then((successMessage) => {
      console.log('[.then() Resolved]:', successMessage);
      // Menggunakan Promise.resolve()
      return Promise.resolve({ success: true, message: successMessage });
    })
    .catch((errorMessage) => {
      console.warn('[.then() Rejected]:', errorMessage);
      // Menggunakan Promise.reject()
      return Promise.reject({ success: false, message: errorMessage });
    });
};

// ============================================================================
// HELPER LATIHAN / TEST ENDPOINT USER
// ============================================================================
export const NameEmail = async (
  name?: string,
  email?: string
): Promise<nameEmail[]> => {
  try {
    const response = await fetchWithTimeout(
      'https://jsonplaceholder.typicode.com/users'
    );

    if (!response.ok) {
      throw new Error(`Gagal mengambil data user (${response.status})`);
    }

    const users: nameEmail[] = await response.json();
    const mapped: nameEmail[] = (Array.isArray(users) ? users : []).map((user) => ({
      name: user.name,
      email: user.email,
    }));

    if (name || email) {
      return mapped.filter((user) => {
        const matchName = name
          ? user.name.toLowerCase().includes(name.toLowerCase())
          : true;
        const matchEmail = email
          ? user.email.toLowerCase().includes(email.toLowerCase())
          : true;
        return matchName && matchEmail;
      });
    }

    return mapped;
  } catch (error) {
    console.warn('[Fetch NameEmail Error]:', error);
    throw error;
  }
};