import React, { useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { Check, ChevronDown, Search, X } from 'lucide-react-native';
import {
  getCountries,
  getCountryCallingCode,
  parsePhoneNumberFromString,
  type CountryCode,
} from '@gofest/shared';
import { useAppTheme } from '@/design/theme';
import { useI18n } from '@/i18n';
import { FONT_FAMILY, SPACING, TYPOGRAPHY } from '@/design/tokens';
import { BottomSheetModal } from './BottomSheetModal';

interface CountryOption {
  code: CountryCode;
  dial: string;
  flag: string;
  nameId: string;
  nameEn: string;
}

const PINNED_CODES: CountryCode[] = ['ID', 'US', 'SG', 'MY', 'GB', 'AU', 'JP', 'KR'];

const FALLBACK_NAMES_ID: Record<string, string> = {
  ID: 'Indonesia',
  US: 'Amerika Serikat',
  SG: 'Singapura',
  MY: 'Malaysia',
  GB: 'Inggris',
  AU: 'Australia',
  JP: 'Jepang',
  KR: 'Korea Selatan',
  TH: 'Thailand',
  PH: 'Filipina',
  VN: 'Vietnam',
  NL: 'Belanda',
  DE: 'Jerman',
  FR: 'Prancis',
  CA: 'Kanada',
  IN: 'India',
};

const FALLBACK_NAMES_EN: Record<string, string> = {
  ID: 'Indonesia',
  US: 'United States',
  SG: 'Singapore',
  MY: 'Malaysia',
  GB: 'United Kingdom',
  AU: 'Australia',
  JP: 'Japan',
  KR: 'South Korea',
  TH: 'Thailand',
  PH: 'Philippines',
  VN: 'Vietnam',
  NL: 'Netherlands',
  DE: 'Germany',
  FR: 'France',
  CA: 'Canada',
  IN: 'India',
};

function toFlagEmoji(code: string): string {
  return String.fromCodePoint(
    ...[...code.toUpperCase()].map((letter) => 127397 + letter.charCodeAt(0)),
  );
}

function buildCountryOptions(): CountryOption[] {
  const idDisplay =
    typeof Intl !== 'undefined' && 'DisplayNames' in Intl
      ? new Intl.DisplayNames(['id'], { type: 'region' })
      : null;
  const enDisplay =
    typeof Intl !== 'undefined' && 'DisplayNames' in Intl
      ? new Intl.DisplayNames(['en'], { type: 'region' })
      : null;

  const list = getCountries().map((code) => {
    let nameId = FALLBACK_NAMES_ID[code] ?? code;
    let nameEn = FALLBACK_NAMES_EN[code] ?? code;
    if (idDisplay) {
      try {
        nameId = idDisplay.of(code) ?? nameId;
      } catch {
        // Use fallback map.
      }
    }
    if (enDisplay) {
      try {
        nameEn = enDisplay.of(code) ?? nameEn;
      } catch {
        // Use fallback map.
      }
    }
    return {
      code,
      dial: `+${getCountryCallingCode(code)}`,
      flag: toFlagEmoji(code),
      nameId,
      nameEn,
    };
  });

  const pinnedRank = new Map<CountryCode, number>(
    PINNED_CODES.map((code, index) => [code, index]),
  );

  return list.sort((a, b) => {
    const rankA = pinnedRank.get(a.code);
    const rankB = pinnedRank.get(b.code);
    if (rankA !== undefined && rankB !== undefined) return rankA - rankB;
    if (rankA !== undefined) return -1;
    if (rankB !== undefined) return 1;
    return a.nameId.localeCompare(b.nameId);
  });
}

const ALL_COUNTRIES = buildCountryOptions();

interface PhoneCountryInputProps {
  label: string;
  value: string;
  onChangeE164: (value: string) => void;
  placeholder?: string;
  helperText?: string;
  error?: string | null;
  required?: boolean;
}

export function PhoneCountryInput({
  label,
  value,
  onChangeE164,
  placeholder = '81234567890',
  helperText,
  error,
  required = false,
}: PhoneCountryInputProps) {
  const { colors, resolvedScheme } = useAppTheme();
  const { locale } = useI18n();
  const isId = locale === 'id';

  const parsed = useMemo(
    () => (value ? parsePhoneNumberFromString(value, { defaultCountry: 'ID' }) : undefined),
    [value],
  );
  const [selectedCountry, setSelectedCountry] = useState<CountryCode>(parsed?.country ?? 'ID');
  const [focused, setFocused] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [search, setSearch] = useState('');

  const country =
    parsed?.country && parsed.countryCallingCode !== getCountryCallingCode(selectedCountry)
      ? parsed.country
      : selectedCountry;

  const dialCode = `+${getCountryCallingCode(country)}`;
  const activeFlag = toFlagEmoji(country);

  const localDisplay = useMemo(() => {
    if (!value) return '';
    if (parsed?.nationalNumber) {
      return String(parsed.nationalNumber);
    }
    if (value.startsWith(dialCode)) {
      return value.slice(dialCode.length).replace(/\D/g, '');
    }
    const digits = value.replace(/\D/g, '');
    if (country === 'ID' && digits.startsWith('0')) {
      return digits.replace(/^0+/, '');
    }
    return digits;
  }, [country, dialCode, parsed, value]);

  const handleLocalChange = (raw: string) => {
    const cleaned = raw.replace(/\D/g, '').slice(0, 15);
    if (!cleaned) {
      onChangeE164('');
      return;
    }
    const stripped = cleaned.replace(/^0+/, '');
    if (!stripped) {
      onChangeE164('');
      return;
    }
    const candidate = `${dialCode}${stripped}`;
    const nextParsed = parsePhoneNumberFromString(candidate, { defaultCountry: country });
    onChangeE164(nextParsed?.number ?? candidate);
  };

  const handleSelectCountry = (nextCountry: CountryCode) => {
    setSelectedCountry(nextCountry);
    setPickerOpen(false);
    setSearch('');
    const digits = localDisplay.replace(/\D/g, '');
    if (digits) {
      const nextDial = `+${getCountryCallingCode(nextCountry)}`;
      const candidate = `${nextDial}${digits.replace(/^0+/, '')}`;
      const nextParsed = parsePhoneNumberFromString(candidate, { defaultCountry: nextCountry });
      onChangeE164(nextParsed?.number ?? candidate);
    }
  };

  const filteredCountries = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return ALL_COUNTRIES;
    return ALL_COUNTRIES.filter(
      (item) =>
        item.nameId.toLowerCase().includes(q) ||
        item.nameEn.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        item.dial.includes(q) ||
        item.dial.slice(1).includes(q),
    );
  }, [search]);

  const isDark = resolvedScheme === 'dark';
  const borderColor = error
    ? colors.danger
    : focused
      ? colors.brandPrimary
      : isDark
        ? colors.border
        : '#D8E0EC';

  const fieldBg = focused ? colors.surface : isDark ? colors.surfaceSubtle : '#F8FAFD';

  return (
    <View style={styles.wrapper}>
      <Text style={[TYPOGRAPHY.label, styles.label, { color: colors.textPrimary }]}>
        {label}
        {required ? <Text style={{ color: colors.danger }}> *</Text> : null}
      </Text>

      <View
        style={[
          styles.row,
          {
            backgroundColor: fieldBg,
            borderColor,
            borderWidth: focused || error ? 1.5 : 1,
          },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            isId
              ? `Pilih kode negara telepon, saat ini ${country} ${dialCode}`
              : `Select phone country code, current ${country} ${dialCode}`
          }
          onPress={() => setPickerOpen(true)}
          style={({ pressed }) => [
            styles.countryBtn,
            {
              borderRightColor: isDark ? colors.border : '#DCE3EE',
              backgroundColor: pressed ? colors.surfaceSubtle : 'transparent',
            },
            Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
          ]}
        >
          <Text style={styles.flagGlyph}>{activeFlag}</Text>
          <Text style={[styles.dialText, { color: colors.textPrimary }]}>{dialCode}</Text>
          <ChevronDown size={15} color={colors.textSecondary} strokeWidth={2.1} />
        </Pressable>

        <TextInput
          value={localDisplay}
          onChangeText={handleLocalChange}
          keyboardType="number-pad"
          inputMode="numeric"
          autoComplete="tel"
          textContentType="telephoneNumber"
          placeholder={placeholder}
          placeholderTextColor={colors.textSecondary}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          accessibilityLabel={label}
          style={[
            TYPOGRAPHY.body,
            styles.input,
            { color: colors.textPrimary },
            Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : undefined,
          ]}
        />
      </View>

      {error ? (
        <Text accessibilityRole="alert" style={[styles.error, { color: colors.danger }]}>
          {error}
        </Text>
      ) : helperText ? (
        <Text style={[TYPOGRAPHY.caption, styles.helper, { color: colors.textSecondary }]}>
          {helperText}
        </Text>
      ) : null}

      <BottomSheetModal
        visible={pickerOpen}
        title={isId ? 'Pilih Kode Negara' : 'Select Country Code'}
        onClose={() => {
          setPickerOpen(false);
          setSearch('');
        }}
      >
        <View
          style={[
            styles.searchRow,
            {
              backgroundColor: isDark ? colors.surfaceSubtle : '#F4F7FB',
              borderColor: isDark ? colors.border : '#D8E0EC',
            },
          ]}
        >
          <Search size={17} color={colors.textSecondary} strokeWidth={1.9} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder={
              isId ? 'Cari negara atau kode (+62, +1, US)' : 'Search country or dial code (+62, +1)'
            }
            placeholderTextColor={colors.textSecondary}
            autoCapitalize="none"
            style={[
              TYPOGRAPHY.body,
              styles.searchInput,
              { color: colors.textPrimary },
              Platform.OS === 'web'
                ? ({ outlineStyle: 'none' } as unknown as TextStyle)
                : undefined,
            ]}
          />
          {search ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={isId ? 'Hapus pencarian' : 'Clear search'}
              onPress={() => setSearch('')}
              style={styles.clearBtn}
            >
              <X size={15} color={colors.textSecondary} strokeWidth={2} />
            </Pressable>
          ) : null}
        </View>

        <View style={styles.countryList}>
          {filteredCountries.length === 0 ? (
            <Text style={[TYPOGRAPHY.body, styles.emptySearch, { color: colors.textSecondary }]}>
              {isId ? 'Negara tidak ditemukan.' : 'No matching country found.'}
            </Text>
          ) : (
            filteredCountries.map((item) => {
              const active = item.code === country;
              const displayName = isId ? item.nameId : item.nameEn;
              return (
                <Pressable
                  key={item.code}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={`${displayName} ${item.dial}`}
                  onPress={() => handleSelectCountry(item.code)}
                  style={({ pressed }) => [
                    styles.countryItem,
                    {
                      backgroundColor: active
                        ? colors.brandSoft
                        : pressed
                          ? colors.surfaceSubtle
                          : 'transparent',
                      borderBottomColor: colors.border,
                    },
                    Platform.OS === 'web'
                      ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                      : undefined,
                  ]}
                >
                  <Text style={styles.listFlag}>{item.flag}</Text>
                  <Text
                    style={[
                      styles.countryName,
                      { color: active ? colors.brandPrimary : colors.textPrimary },
                    ]}
                    numberOfLines={1}
                  >
                    {displayName}
                  </Text>
                  <Text style={[styles.listDial, { color: colors.textSecondary }]}>{item.dial}</Text>
                  {active ? (
                    <Check size={16} color={colors.brandPrimary} strokeWidth={2.4} />
                  ) : null}
                </Pressable>
              );
            })
          )}
        </View>
      </BottomSheetModal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
  },
  label: {
    marginBottom: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    borderRadius: 16,
    overflow: 'hidden',
  },
  countryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    minHeight: 52,
    borderRightWidth: 1,
  },
  flagGlyph: {
    fontSize: 18,
    lineHeight: 22,
  },
  dialText: {
    fontFamily: FONT_FAMILY.semibold,
    fontSize: 14.5,
    fontVariant: ['tabular-nums'],
  },
  input: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: SPACING.sm,
    fontVariant: ['tabular-nums'],
  },
  error: {
    marginTop: 6,
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12.5,
    lineHeight: 18,
  },
  helper: {
    marginTop: 5,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.md,
    minHeight: 46,
    borderRadius: 14,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    paddingVertical: SPACING.sm,
  },
  clearBtn: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countryList: {
    marginTop: 4,
  },
  emptySearch: {
    paddingVertical: 18,
    textAlign: 'center',
  },
  countryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 52,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  listFlag: {
    fontSize: 20,
    lineHeight: 24,
  },
  countryName: {
    flex: 1,
    fontFamily: FONT_FAMILY.medium,
    fontSize: 15,
    lineHeight: 20,
  },
  listDial: {
    fontFamily: FONT_FAMILY.semibold,
    fontSize: 13.5,
    fontVariant: ['tabular-nums'],
  },
});
