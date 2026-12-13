import React from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useAppTheme } from '@/design/theme';
import { LAYOUT, SPACING, TYPOGRAPHY } from '@/design/tokens';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'md' | 'sm';

interface AppButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  disabled?: boolean;
  disabledReason?: string;
  icon?: React.ReactNode;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

export function AppButton({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  disabledReason,
  icon,
  fullWidth = false,
  style,
  accessibilityLabel,
}: AppButtonProps) {
  const { colors, reduceMotion } = useAppTheme();
  const isInactive = disabled || loading;

  const palette = (() => {
    switch (variant) {
      case 'primary':
        return {
          bg: colors.brandPrimary,
          bgPressed: colors.brandPressed,
          text: colors.brandForeground,
          border: colors.brandPrimary,
        };
      case 'secondary':
        return {
          bg: colors.brandSoft,
          bgPressed: colors.border,
          text: colors.brandPrimary,
          border: colors.brandSoft,
        };
      case 'outline':
        return {
          bg: colors.surface,
          bgPressed: colors.surfaceSubtle,
          text: colors.textPrimary,
          border: colors.borderInput,
        };
      case 'danger':
        return {
          bg: colors.danger,
          bgPressed: '#921C27',
          text: '#FFFFFF',
          border: colors.danger,
        };
      case 'ghost':
        return {
          bg: 'transparent',
          bgPressed: colors.surfaceSubtle,
          text: colors.brandPrimary,
          border: 'transparent',
        };
    }
  })();

  const handlePress = () => {
    if (isInactive) return;
    if (Platform.OS !== 'web' && !reduceMotion) {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    onPress();
  };

  return (
    <View style={[fullWidth ? styles.fullWidth : undefined, style]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityState={{ disabled: isInactive, busy: loading }}
        disabled={isInactive}
        onPress={handlePress}
        style={({ pressed }) => [
          styles.base,
          size === 'sm' ? styles.sm : styles.md,
          {
            backgroundColor: pressed && !isInactive ? palette.bgPressed : palette.bg,
            borderColor: palette.border,
            opacity: isInactive ? 0.56 : 1,
          },
          Platform.OS === 'web'
            ? ({ cursor: isInactive ? 'not-allowed' : 'pointer' } as unknown as ViewStyle)
            : undefined,
        ]}
      >
        {loading ? (
          <ActivityIndicator size="small" color={palette.text} />
        ) : (
          <>
            {icon}
            <Text
              style={[
                size === 'sm' ? TYPOGRAPHY.label : TYPOGRAPHY.bodyMedium,
                { color: palette.text, textAlign: 'center' },
              ]}
              numberOfLines={1}
            >
              {label}
            </Text>
          </>
        )}
      </Pressable>
      {disabled && disabledReason ? (
        <Text style={[TYPOGRAPHY.caption, styles.reason, { color: colors.textSecondary }]}>
          {disabledReason}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fullWidth: {
    width: '100%',
  },
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: SPACING.lg,
  },
  md: {
    minHeight: 52,
    paddingVertical: SPACING.md,
  },
  sm: {
    minHeight: LAYOUT.minIconTarget,
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
  },
  reason: {
    marginTop: SPACING.xs,
  },
});
