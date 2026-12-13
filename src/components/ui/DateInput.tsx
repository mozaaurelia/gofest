import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CalendarDays } from 'lucide-react-native';
import { ageOnDate, checkoutToday } from '@gofest/shared';
import { useAppTheme } from '@/design/theme';
import { RADIUS, SPACING, TYPOGRAPHY } from '@/design/tokens';
import { AppInput } from './AppInput';
import { AppButton } from './AppButton';
import { BottomSheetModal } from './BottomSheetModal';

interface DateInputProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string | null;
  helperText?: string;
  required?: boolean;
}

const MONTHS = [
  '01', '02', '03', '04', '05', '06',
  '07', '08', '09', '10', '11', '12',
];

export function DateInput({
  label,
  value,
  onChange,
  error,
  helperText,
  required = false,
}: DateInputProps) {
  const { colors } = useAppTheme();
  const [open, setOpen] = useState(false);

  const [initialYear, initialMonth, initialDay] = useMemo(() => {
    const parts = value.split('-');
    if (parts.length === 3) return [parts[0], parts[1], parts[2]];
    return ['2000', '01', '01'];
  }, [value]);

  const [year, setYear] = useState(initialYear);
  const [month, setMonth] = useState(initialMonth);
  const [day, setDay] = useState(initialDay);

  const today = checkoutToday();
  const computedAge = useMemo(() => (value ? ageOnDate(value, today) : null), [value, today]);

  const handleFormatTyped = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 8);
    if (digits.length <= 4) {
      onChange(digits);
    } else if (digits.length <= 6) {
      onChange(`${digits.slice(0, 4)}-${digits.slice(4)}`);
    } else {
      onChange(`${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}`);
    }
  };

  const applySheet = () => {
    const y = year.padStart(4, '0').slice(0, 4);
    const m = month.padStart(2, '0').slice(0, 2);
    const d = day.padStart(2, '0').slice(0, 2);
    onChange(`${y}-${m}-${d}`);
    setOpen(false);
  };

  return (
    <View>
      <AppInput
        label={label}
        value={value}
        onChangeText={handleFormatTyped}
        placeholder="YYYY-MM-DD (contoh: 2002-08-17)"
        keyboardType="number-pad"
        inputMode="numeric"
        maxLength={10}
        required={required}
        error={error}
        helperText={
          helperText ??
          (computedAge !== null ? `Usia saat ini (WIB): ${computedAge} tahun` : undefined)
        }
        rightAdornment={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Buka pemilih tanggal lahir"
            onPress={() => {
              const parts = value.split('-');
              if (parts.length === 3) {
                setYear(parts[0]);
                setMonth(parts[1]);
                setDay(parts[2]);
              }
              setOpen(true);
            }}
            style={styles.calendarBtn}
          >
            <CalendarDays size={20} color={colors.brandPrimary} strokeWidth={1.85} />
          </Pressable>
        }
      />

      <BottomSheetModal
        visible={open}
        title="Pilih Tanggal Lahir"
        onClose={() => setOpen(false)}
        footer={<AppButton label="Gunakan Tanggal Ini" onPress={applySheet} fullWidth />}
      >
        <View style={styles.pickerRow}>
          <View style={styles.pickerCol}>
            <AppInput
              label="Tahun (1900-sekarang)"
              value={year}
              onChangeText={(t) => setYear(t.replace(/\D/g, '').slice(0, 4))}
              keyboardType="number-pad"
              maxLength={4}
            />
          </View>
          <View style={styles.pickerColSmall}>
            <AppInput
              label="Tanggal"
              value={day}
              onChangeText={(t) => setDay(t.replace(/\D/g, '').slice(0, 2))}
              keyboardType="number-pad"
              maxLength={2}
            />
          </View>
        </View>
        <Text style={[TYPOGRAPHY.label, { color: colors.textPrimary }]}>Bulan</Text>
        <View style={styles.monthGrid}>
          {MONTHS.map((m) => {
            const active = month === m;
            return (
              <Pressable
                key={m}
                accessibilityRole="button"
                onPress={() => setMonth(m)}
                style={[
                  styles.monthChip,
                  {
                    backgroundColor: active ? colors.brandPrimary : colors.surfaceSubtle,
                    borderColor: active ? colors.brandPrimary : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    TYPOGRAPHY.label,
                    { color: active ? colors.brandForeground : colors.textPrimary },
                  ]}
                >
                  {m}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </BottomSheetModal>
    </View>
  );
}

const styles = StyleSheet.create({
  calendarBtn: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -8,
  },
  pickerRow: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  pickerCol: {
    flex: 2,
  },
  pickerColSmall: {
    flex: 1,
  },
  monthGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  monthChip: {
    width: '22%',
    minHeight: 44,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
