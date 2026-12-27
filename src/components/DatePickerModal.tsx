import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import {
    Modal,
    Pressable,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';

const MONTH_NAMES_FULL = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const MONTH_NAMES_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

const WEEKDAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

export const getTodayDateKey = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const parseDateKey = (
  value: string
): { year: number; month: number; day: number } | null => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  const check = new Date(year, month - 1, day);
  if (
    check.getFullYear() !== year ||
    check.getMonth() !== month - 1 ||
    check.getDate() !== day
  ) {
    return null;
  }
  return { year, month: month - 1, day };
};

const buildDateKey = (year: number, monthIndex: number, day: number): string => {
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
};

export const formatDateDisplay = (dateKey: string): string => {
  const parsed = parseDateKey(dateKey);
  if (!parsed) return dateKey;
  return `${parsed.day} ${MONTH_NAMES_SHORT[parsed.month]} ${parsed.year}`;
};

interface DatePickerModalProps {
  visible: boolean;
  value: string;
  isDarkMode: boolean;
  title?: string;
  allowClear?: boolean;
  onSelect: (dateKey: string) => void;
  onClear?: () => void;
  onClose: () => void;
}

export function DatePickerModal({
  visible,
  value,
  isDarkMode,
  title = 'Pilih Tanggal',
  allowClear = false,
  onSelect,
  onClear,
  onClose,
}: DatePickerModalProps) {
  const todayKey = getTodayDateKey();
  const initialDate = new Date();

  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());

  // Saat modal dibuka, arahkan bulan kalender ke tanggal yang sedang dipilih
  useEffect(() => {
    if (!visible) return;
    const parsed = parseDateKey(value);
    if (parsed) {
      setViewYear(parsed.year);
      setViewMonth(parsed.month);
    } else {
      const now = new Date();
      setViewYear(now.getFullYear());
      setViewMonth(now.getMonth());
    }
  }, [visible, value]);

  const colors = {
    surface: isDarkMode ? '#0F172A' : '#FFFFFF',
    surfaceMuted: isDarkMode ? '#1E293B' : '#F1F5F9',
    border: isDarkMode ? '#1E293B' : '#E2E8F0',
    textPrimary: isDarkMode ? '#F8FAFC' : '#0F172A',
    textSecondary: isDarkMode ? '#94A3B8' : '#64748B',
    textMuted: isDarkMode ? '#64748B' : '#94A3B8',
    accent: '#10B981',
    accentSoft: isDarkMode ? 'rgba(16, 185, 129, 0.16)' : '#ECFDF5',
  };

  const weeks = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const startOffset = (firstDay.getDay() + 6) % 7; // Senin sebagai kolom pertama
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    const cells: (number | null)[] = Array(startOffset).fill(null);
    for (let day = 1; day <= daysInMonth; day += 1) {
      cells.push(day);
    }
    while (cells.length % 7 !== 0) {
      cells.push(null);
    }

    const rows: (number | null)[][] = [];
    for (let i = 0; i < cells.length; i += 7) {
      rows.push(cells.slice(i, i + 7));
    }
    return rows;
  }, [viewYear, viewMonth]);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((prev) => prev - 1);
    } else {
      setViewMonth((prev) => prev - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((prev) => prev + 1);
    } else {
      setViewMonth((prev) => prev + 1);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <View
          style={[
            styles.sheet,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          {/* HEADER MODAL */}
          <View style={styles.headerRow}>
            <Text style={[styles.title, { color: colors.textPrimary }]}>
              {title}
            </Text>
            <TouchableOpacity onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={22} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* NAVIGASI BULAN */}
          <View
            style={[
              styles.monthBar,
              { backgroundColor: colors.surfaceMuted },
            ]}
          >
            <TouchableOpacity
              onPress={handlePrevMonth}
              hitSlop={8}
              style={styles.navBtn}
              accessibilityLabel="Bulan sebelumnya"
            >
              <Ionicons
                name="chevron-back"
                size={18}
                color={colors.textPrimary}
              />
            </TouchableOpacity>

            <Text style={[styles.monthLabel, { color: colors.textPrimary }]}>
              {MONTH_NAMES_FULL[viewMonth]} {viewYear}
            </Text>

            <TouchableOpacity
              onPress={handleNextMonth}
              hitSlop={8}
              style={styles.navBtn}
              accessibilityLabel="Bulan berikutnya"
            >
              <Ionicons
                name="chevron-forward"
                size={18}
                color={colors.textPrimary}
              />
            </TouchableOpacity>
          </View>

          {/* NAMA HARI */}
          <View style={styles.weekRow}>
            {WEEKDAYS.map((dayName) => (
              <Text
                key={dayName}
                style={[styles.weekdayText, { color: colors.textMuted }]}
              >
                {dayName}
              </Text>
            ))}
          </View>

          {/* GRID TANGGAL */}
          <View style={styles.grid}>
            {weeks.map((row, rowIdx) => (
              <View key={`row-${rowIdx}`} style={styles.weekRow}>
                {row.map((day, colIdx) => {
                  if (day === null) {
                    return <View key={`empty-${colIdx}`} style={styles.dayCell} />;
                  }

                  const dateKey = buildDateKey(viewYear, viewMonth, day);
                  const isSelected = dateKey === value;
                  const isToday = dateKey === todayKey;

                  return (
                    <TouchableOpacity
                      key={dateKey}
                      activeOpacity={0.75}
                      onPress={() => {
                        onSelect(dateKey);
                        onClose();
                      }}
                      style={styles.dayCell}
                    >
                      <View
                        style={[
                          styles.dayCircle,
                          isSelected && { backgroundColor: colors.accent },
                          !isSelected &&
                            isToday && {
                              borderWidth: 1,
                              borderColor: colors.accent,
                              backgroundColor: colors.accentSoft,
                            },
                        ]}
                      >
                        <Text
                          style={[
                            styles.dayText,
                            {
                              color: isSelected
                                ? '#FFFFFF'
                                : isToday
                                ? colors.accent
                                : colors.textPrimary,
                              fontWeight: isSelected || isToday ? '700' : '500',
                            },
                          ]}
                        >
                          {day}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ))}
          </View>

          {/* TOMBOL CEPAT BAWAH */}
          <View style={[styles.footer, { borderTopColor: colors.border }]}>
            {allowClear && onClear ? (
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => {
                  onClear();
                  onClose();
                }}
                style={[
                  styles.footerBtn,
                  {
                    backgroundColor: colors.surfaceMuted,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.footerBtnText,
                    { color: colors.textSecondary },
                  ]}
                >
                  Hapus Filter
                </Text>
              </TouchableOpacity>
            ) : null}

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => {
                onSelect(todayKey);
                onClose();
              }}
              style={[
                styles.footerBtn,
                {
                  backgroundColor: colors.accentSoft,
                  borderColor: colors.accent,
                },
              ]}
            >
              <Text style={[styles.footerBtnText, { color: colors.accent }]}>
                Hari Ini
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  sheet: {
    borderRadius: 20,
    padding: 18,
    borderWidth: StyleSheet.hairlineWidth,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  title: { fontSize: 16, fontWeight: '700' },

  monthBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    paddingHorizontal: 6,
    paddingVertical: 6,
    marginBottom: 14,
  },
  navBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthLabel: { fontSize: 14, fontWeight: '700' },

  grid: { gap: 4, marginBottom: 14 },
  weekRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  weekdayText: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 6,
  },
  dayCell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: 40,
  },
  dayCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayText: {
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },

  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  footerBtn: {
    flex: 1,
    height: 40,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerBtnText: { fontSize: 13, fontWeight: '700' },
});