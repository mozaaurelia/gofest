import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Svg, { ClipPath, Defs, G, Path, Rect } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { Moon, Smartphone, Sun } from 'lucide-react-native';
import { useAppTheme } from '@/design/theme';
import { FONT_FAMILY, type ColorSchemePreference } from '@/design/tokens';
import { useI18n } from '@/i18n';
import type { AppLocale } from '@/i18n/translations';
import { BottomSheetModal, InlineBottomSheet } from './BottomSheetModal';

export function FlagIndonesia({ width = 26, height = 18 }: { width?: number; height?: number }) {
  return (
    <Svg width={width} height={height} viewBox="0 0 28 20">
      <Defs>
        <ClipPath id="idFlagClip">
          <Rect x="0.5" y="0.5" width="27" height="19" rx="3.5" ry="3.5" />
        </ClipPath>
      </Defs>
      <G clipPath="url(#idFlagClip)">
        <Rect x="0" y="0" width="28" height="10" fill="#DC2626" />
        <Rect x="0" y="10" width="28" height="10" fill="#FFFFFF" />
      </G>
      <Rect
        x="0.5"
        y="0.5"
        width="27"
        height="19"
        rx="3.5"
        ry="3.5"
        fill="none"
        stroke="rgba(15, 23, 42, 0.14)"
        strokeWidth="1"
      />
    </Svg>
  );
}

export function FlagUnitedKingdom({ width = 26, height = 18 }: { width?: number; height?: number }) {
  return (
    <Svg width={width} height={height} viewBox="0 0 28 20">
      <Defs>
        <ClipPath id="ukFlagClip">
          <Rect x="0.5" y="0.5" width="27" height="19" rx="3.5" ry="3.5" />
        </ClipPath>
      </Defs>
      <G clipPath="url(#ukFlagClip)">
        <Rect x="0" y="0" width="28" height="20" fill="#012169" />
        <Path d="M0 0L28 20M28 0L0 20" stroke="#FFFFFF" strokeWidth="3.8" />
        <Path d="M0 0L28 20M28 0L0 20" stroke="#C8102E" strokeWidth="1.7" />
        <Path d="M14 0V20M0 10H28" stroke="#FFFFFF" strokeWidth="5.8" />
        <Path d="M14 0V20M0 10H28" stroke="#C8102E" strokeWidth="3.2" />
      </G>
      <Rect
        x="0.5"
        y="0.5"
        width="27"
        height="19"
        rx="3.5"
        ry="3.5"
        fill="none"
        stroke="rgba(15, 23, 42, 0.14)"
        strokeWidth="1"
      />
    </Svg>
  );
}

function RadioIndicator({ selected }: { selected: boolean }) {
  const { colors, resolvedScheme } = useAppTheme();
  const inactiveBorder = resolvedScheme === 'dark' ? '#475569' : '#B5C0D0';
  return (
    <View
      style={[
        styles.radioOuter,
        {
          borderColor: selected ? colors.brandPrimary : inactiveBorder,
        },
      ]}
    >
      {selected ? (
        <View style={[styles.radioInner, { backgroundColor: colors.brandPrimary }]} />
      ) : null}
    </View>
  );
}

interface LanguageOptionListProps {
  onSelectComplete?: () => void;
}

export function LanguageOptionList({ onSelectComplete }: LanguageOptionListProps) {
  const { colors, reduceMotion } = useAppTheme();
  const { locale, setLocale } = useI18n();

  const options: { value: AppLocale; label: string; flag: React.ReactNode }[] = [
    { value: 'id', label: 'Bahasa Indonesia', flag: <FlagIndonesia /> },
    { value: 'en', label: 'English', flag: <FlagUnitedKingdom /> },
  ];

  const handleSelect = (next: AppLocale) => {
    if (Platform.OS !== 'web' && !reduceMotion) {
      void Haptics.selectionAsync().catch(() => {});
    }
    setLocale(next);
    onSelectComplete?.();
  };

  return (
    <View style={styles.optionList}>
      {options.map((opt) => {
        const selected = locale === opt.value;
        return (
          <Pressable
            key={opt.value}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={opt.label}
            onPress={() => handleSelect(opt.value)}
            style={({ pressed }) => [
              styles.optionRow,
              {
                backgroundColor: pressed ? colors.surfaceSubtle : 'transparent',
              },
              Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
            ]}
          >
            <View style={styles.optionLeft}>
              <View style={styles.flagWrap}>{opt.flag}</View>
              <Text style={[styles.optionLabel, { color: colors.textPrimary }]}>{opt.label}</Text>
            </View>
            <RadioIndicator selected={selected} />
          </Pressable>
        );
      })}
    </View>
  );
}

interface PickerSheetProps {
  visible: boolean;
  onClose: () => void;
  inline?: boolean;
}

export function LanguagePickerSheet({ visible, onClose, inline = false }: PickerSheetProps) {
  const SheetComponent = inline ? InlineBottomSheet : BottomSheetModal;
  return (
    <SheetComponent visible={visible} onClose={onClose}>
      <LanguageOptionList onSelectComplete={onClose} />
    </SheetComponent>
  );
}

export function ThemePickerSheet({ visible, onClose, inline = false }: PickerSheetProps) {
  const { colors, preference, setPreference, reduceMotion } = useAppTheme();
  const { locale } = useI18n();

  const options: {
    value: ColorSchemePreference;
    label: string;
    Icon: typeof Sun;
  }[] = [
    { value: 'light', label: locale === 'id' ? 'Terang' : 'Light', Icon: Sun },
    { value: 'dark', label: locale === 'id' ? 'Gelap' : 'Dark', Icon: Moon },
    { value: 'system', label: locale === 'id' ? 'Sistem' : 'System', Icon: Smartphone },
  ];

  const handleSelect = (next: ColorSchemePreference) => {
    if (Platform.OS !== 'web' && !reduceMotion) {
      void Haptics.selectionAsync().catch(() => {});
    }
    setPreference(next);
    onClose();
  };

  const SheetComponent = inline ? InlineBottomSheet : BottomSheetModal;

  return (
    <SheetComponent visible={visible} onClose={onClose}>
      <View style={styles.optionList}>
        {options.map(({ value, label, Icon }) => {
          const selected = preference === value;
          return (
            <Pressable
              key={value}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={label}
              onPress={() => handleSelect(value)}
              style={({ pressed }) => [
                styles.optionRow,
                {
                  backgroundColor: pressed ? colors.surfaceSubtle : 'transparent',
                },
                Platform.OS === 'web'
                  ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                  : undefined,
              ]}
            >
              <View style={styles.optionLeft}>
                <View style={styles.iconSlot}>
                  <Icon size={20} color={colors.textPrimary} strokeWidth={1.9} />
                </View>
                <Text style={[styles.optionLabel, { color: colors.textPrimary }]}>{label}</Text>
              </View>
              <RadioIndicator selected={selected} />
            </Pressable>
          );
        })}
      </View>
    </SheetComponent>
  );
}

const styles = StyleSheet.create({
  optionList: {
    gap: 6,
    paddingVertical: 4,
  },
  optionRow: {
    minHeight: 58,
    paddingHorizontal: 6,
    paddingVertical: 12,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  optionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    flex: 1,
  },
  flagWrap: {
    width: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconSlot: {
    width: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionLabel: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 16.5,
    lineHeight: 22,
    letterSpacing: -0.2,
  },
  radioOuter: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2.2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
});
