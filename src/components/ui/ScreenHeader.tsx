import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft } from 'lucide-react-native';
import { useAppTheme } from '@/design/theme';
import { FONT_FAMILY, LAYOUT, SPACING, TYPOGRAPHY } from '@/design/tokens';

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  onBack?: () => void;
  rightSlot?: React.ReactNode;
}

export function ScreenHeader({
  title,
  subtitle,
  showBack = true,
  onBack,
  rightSlot,
}: ScreenHeaderProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, resolvedScheme } = useAppTheme();

  const handleBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)');
    }
  };

  return (
    <View
      style={[
        styles.container,
        {
          paddingTop: Math.max(insets.top, Platform.OS === 'ios' ? 48 : SPACING.sm) + 10,
          backgroundColor: colors.background,
        },
      ]}
    >
      <View style={styles.inner}>
        {showBack ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Kembali"
            onPress={handleBack}
            style={({ pressed }) => [
              styles.backBtn,
              {
                backgroundColor: pressed ? colors.surfaceSubtle : colors.surface,
                borderColor:
                  resolvedScheme === 'dark' ? colors.border : 'rgba(20, 33, 70, 0.06)',
              },
              Platform.OS === 'web'
                ? ({
                    cursor: 'pointer',
                    boxShadow:
                      resolvedScheme === 'dark'
                        ? '0 4px 14px rgba(0, 0, 0, 0.3)'
                        : '0 4px 14px rgba(20, 33, 70, 0.08)',
                  } as unknown as ViewStyle)
                : styles.backShadow,
            ]}
          >
            <ArrowLeft size={20} color={colors.textPrimary} strokeWidth={2.1} />
          </Pressable>
        ) : (
          <View style={styles.spacer} />
        )}
        <View style={styles.titleBlock}>
          <Text
            style={[styles.title, { color: colors.textPrimary }]}
            numberOfLines={1}
            accessibilityRole="header"
          >
            {title}
          </Text>
          {subtitle ? (
            <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        <View style={styles.rightSlot}>{rightSlot}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingBottom: SPACING.sm,
  },
  inner: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.base,
    gap: SPACING.md,
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    alignSelf: 'center',
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backShadow: {
    shadowColor: '#142146',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  spacer: {
    width: 4,
  },
  titleBlock: {
    flex: 1,
    justifyContent: 'center',
    gap: 1,
  },
  title: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.35,
  },
  rightSlot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
});
