export type PoolCategory = 'kas_kerja' | 'proyek_tetap' | 'modal_usaha';
export type PoolStatus = 'open' | 'berjalan' | 'selesai';
export type TxType = 'topup' | 'alokasi' | 'pencairan';

export interface WorkPool {
  id: string;
  title: string;
  description: string;
  category: PoolCategory;
  targetAmount: number;
  fundedAmount: number;
  userAllocated: number;
  realizedGain: number;
  estimatedGain: number;
  estReturnPct: number;
  workersCount: number;
  status: PoolStatus;
  dueDate: string | null;
}

export interface CapitalTransaction {
  id: string;
  poolId: string | null;
  poolTitle: string;
  txType: TxType;
  amount: number;
  gainAmount: number;
  status: 'berhasil' | 'gagal';
  note: string | null;
  receiptUri: string | null;
  docUri: string | null;
  gpsCoords: string | null;
  createdAt: string;
}

export interface TransactionReceipt {
  txId: string;
  txType: TxType;
  poolTitle?: string;
  amount: number;
  gainAmount: number;
  newBalance: number;
  createdAt: string;
}

export interface ExecuteTxPayload {
  poolId?: string;
  amount: number;
  gainAmount?: number;
  note?: string;
  receiptUri?: string | null;
  docUri?: string | null;
  gpsCoords?: string | null;
}

export const CATEGORY_META: Record<
  PoolCategory,
  { label: string; shortLabel: string; color: string; desc: string }
> = {
  kas_kerja: {
    label: 'Kas Operasional',
    shortLabel: 'Kas Kerja',
    color: '#10B981',
    desc: 'Likuid, bisa ditarik kapan saja',
  },
  proyek_tetap: {
    label: 'Proyek Tetap',
    shortLabel: 'Proyek',
    color: '#3B82F6',
    desc: 'Order jelas dengan tenggat waktu',
  },
  modal_usaha: {
    label: 'Modal Usaha Baru',
    shortLabel: 'Usaha Baru',
    color: '#F59E0B',
    desc: 'Stok & alat untuk kerja baru',
  },
};

export const TX_TYPE_META: Record<
  TxType,
  {
    label: string;
    sign: '+' | '-';
    icon: 'arrow-down-circle' | 'briefcase' | 'arrow-up-circle';
  }
> = {
  topup: {
    label: 'Isi Kas',
    sign: '+',
    icon: 'arrow-down-circle',
  },
  alokasi: {
    label: 'Alokasi Modal',
    sign: '-',
    icon: 'briefcase',
  },
  pencairan: {
    label: 'Pencairan',
    sign: '+',
    icon: 'arrow-up-circle',
  },
};

const MONTHS_ID = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
];

// Aman di semua versi Hermes Android tanpa bergantung penuh pada Intl ICU
export const formatRupiah = (amount: number): string => {
  const rounded = Math.round(Math.abs(amount));
  const formatted = rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return amount < 0 ? `-Rp${formatted}` : `Rp${formatted}`;
};

export const formatDueDate = (dueDate: string | null): string => {
  if (!dueDate) return 'Fleksibel';
  const parts = dueDate.split('-');
  if (parts.length !== 3) return dueDate;
  const year = parts[0];
  const monthIdx = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  if (monthIdx < 0 || monthIdx > 11 || Number.isNaN(day)) return dueDate;
  return `${day} ${MONTHS_ID[monthIdx]} ${year}`;
};

export const formatDateTimeId = (isoString: string): string => {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  const day = date.getDate();
  const month = MONTHS_ID[date.getMonth()];
  const hh = date.getHours().toString().padStart(2, '0');
  const mm = date.getMinutes().toString().padStart(2, '0');
  return `${day} ${month} · ${hh}:${mm}`;
};