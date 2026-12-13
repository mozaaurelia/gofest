import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Image as RNImage,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type ViewStyle,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { CalendarDays, Languages, MessageSquareHeart, User, X } from 'lucide-react-native';
import { useAppTheme } from '@/design/theme';
import { useI18n } from '@/i18n';
import { FONT_FAMILY, LAYOUT, SPACING } from '@/design/tokens';
import { LanguagePickerSheet } from './PreferenceSheets';

const PEEKING_OTTER = require('@/assets/images/gofest-otter-peek.webp');
const OTTER_ASPECT_RATIO = 720 / 523;

interface AppMenuModalProps {
  visible: boolean;
  onClose: () => void;
}

export function AppMenuModal({ visible, onClose }: AppMenuModalProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const { colors, resolvedScheme, reduceMotion } = useAppTheme();
  const { t } = useI18n();

  const [mounted, setMounted] = useState(visible);
  const [languageSheetOpen, setLanguageSheetOpen] = useState(false);

  if (visible && !mounted) setMounted(true);

  const offscreenX = Math.max(windowWidth, 360);
  const translateX = useSharedValue(-offscreenX);
  const scrimOpacity = useSharedValue(0);
  const otterPeekY = useSharedValue(48);

  const finishClose = useCallback(
    (after?: () => void) => {
      setLanguageSheetOpen(false);
      setMounted(false);
      onClose();
      after?.();
    },
    [onClose],
  );

  const animateClose = useCallback(
    (after?: () => void) => {
      setLanguageSheetOpen(false);
      if (reduceMotion) {
        translateX.set(-offscreenX);
        scrimOpacity.set(0);
        otterPeekY.set(48);
        finishClose(after);
        return;
      }
      scrimOpacity.set(
        withTiming(0, {
          duration: 190,
          easing: Easing.out(Easing.cubic),
        }),
      );
      otterPeekY.set(
        withTiming(48, {
          duration: 180,
          easing: Easing.in(Easing.cubic),
        }),
      );
      translateX.set(
        withTiming(
          -offscreenX,
          {
            duration: 220,
            easing: Easing.in(Easing.cubic),
          },
          (finished) => {
            if (finished) {
              runOnJS(finishClose)(after);
            }
          },
        ),
      );
    },
    [finishClose, offscreenX, otterPeekY, reduceMotion, scrimOpacity, translateX],
  );

  useEffect(() => {
    if (visible) {
      if (Platform.OS !== 'web' && !reduceMotion) {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      }
      if (reduceMotion) {
        translateX.set(0);
        scrimOpacity.set(1);
        otterPeekY.set(0);
        return;
      }
      translateX.set(-offscreenX);
      scrimOpacity.set(0);
      otterPeekY.set(48);
      scrimOpacity.set(
        withTiming(1, {
          duration: 210,
          easing: Easing.out(Easing.cubic),
        }),
      );
      translateX.set(
        withSpring(0, {
          damping: 26,
          stiffness: 280,
          mass: 0.82,
        }),
      );
      otterPeekY.set(
        withDelay(
          110,
          withSpring(0, {
            damping: 18,
            stiffness: 220,
            mass: 0.9,
          }),
        ),
      );
    } else if (mounted) {
      scrimOpacity.set(withTiming(0, { duration: reduceMotion ? 0 : 180 }));
      otterPeekY.set(withTiming(48, { duration: reduceMotion ? 0 : 160 }));
      translateX.set(
        withTiming(
          -offscreenX,
          { duration: reduceMotion ? 0 : 210, easing: Easing.in(Easing.cubic) },
          (finished) => {
            if (finished) {
              runOnJS(setMounted)(false);
            }
          },
        ),
      );
    }
  }, [mounted, offscreenX, otterPeekY, reduceMotion, scrimOpacity, translateX, visible]);

  useEffect(() => {
    if (!mounted || Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (languageSheetOpen) {
        setLanguageSheetOpen(false);
      } else {
        animateClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [animateClose, languageSheetOpen, mounted]);

  const swipeCloseGesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(!languageSheetOpen)
        .activeOffsetX(-12)
        .failOffsetY([-20, 20])
        .onUpdate((event) => {
          if (event.translationX <= 0) {
            translateX.set(Math.max(-offscreenX, event.translationX));
            scrimOpacity.set(
              interpolate(event.translationX, [0, -offscreenX], [1, 0], Extrapolation.CLAMP),
            );
          }
        })
        .onEnd((event) => {
          if (
            event.translationX < -offscreenX * 0.24 ||
            (event.translationX < -20 && event.velocityX < -620)
          ) {
            runOnJS(animateClose)();
          } else {
            translateX.set(withSpring(0, { damping: 26, stiffness: 300 }));
            scrimOpacity.set(withTiming(1, { duration: 160 }));
          }
        }),
    [animateClose, languageSheetOpen, offscreenX, scrimOpacity, translateX],
  );

  const scrimAnimatedStyle = useAnimatedStyle(() => ({
    opacity: scrimOpacity.get(),
  }));

  const panelAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.get() }],
  }));

  const otterAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: otterPeekY.get() }],
  }));

  const navigateAndClose = (path: string) => {
    animateClose(() => {
      router.push(path as never);
    });
  };

  if (!mounted) return null;

  const isDark = resolvedScheme === 'dark';
  const iconColor = isDark ? '#E2E8F0' : '#142146';
  const gradientColors: [string, string, string] = isDark
    ? ['#0D1320', '#131C2E', '#0A0F1A']
    : ['#D6DBE3', '#E9EDF3', '#F6F8FB'];

  const maxOtterWidth = Math.min(Math.round(windowWidth * 0.84), 348);
  const maxOtterHeight = Math.max(150, Math.round(windowHeight * 0.31));
  const otterHeight = Math.min(Math.round(maxOtterWidth / OTTER_ASPECT_RATIO), maxOtterHeight);
  const otterWidth = Math.round(otterHeight * OTTER_ASPECT_RATIO);

  const menuItems = [
    {
      key: 'account',
      label: t.menu.account,
      icon: <User size={21} color={iconColor} strokeWidth={1.9} />,
      onPress: () => navigateAndClose('/(tabs)/account'),
    },
    {
      key: 'explore',
      label: t.menu.exploreEvents,
      icon: <CalendarDays size={21} color={iconColor} strokeWidth={1.9} />,
      onPress: () => navigateAndClose('/(tabs)/explore'),
    },
    {
      key: 'language',
      label: t.menu.language,
      icon: <Languages size={21} color={iconColor} strokeWidth={1.9} />,
      onPress: () => setLanguageSheetOpen(true),
    },
    {
      key: 'help',
      label: t.menu.helpCenter,
      icon: <MessageSquareHeart size={21} color={iconColor} strokeWidth={1.9} />,
      onPress: () => navigateAndClose('/account/help'),
    },
  ];

  return (
    <Modal
      visible={mounted || visible}
      animationType="none"
      presentationStyle="overFullScreen"
      transparent
      statusBarTranslucent
      onRequestClose={() => {
        if (languageSheetOpen) {
          setLanguageSheetOpen(false);
        } else {
          animateClose();
        }
      }}
    >
      <GestureHandlerRootView style={styles.root}>
        <Animated.View style={[styles.scrim, scrimAnimatedStyle]} />

        <GestureDetector gesture={swipeCloseGesture}>
          <Animated.View style={[styles.fullPanel, panelAnimatedStyle]}>
            <LinearGradient
              colors={gradientColors}
              locations={[0, 0.52, 1]}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
              style={StyleSheet.absoluteFill}
            />

            <View
              style={[
                styles.contentWrap,
                { paddingTop: Math.max(insets.top, SPACING.sm) + 10 },
              ]}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t.menu.closeLabel}
                onPress={() => animateClose()}
                style={({ pressed }) => [
                  styles.closeCircle,
                  {
                    backgroundColor: pressed ? colors.surfaceSubtle : colors.surface,
                    borderColor: isDark ? colors.border : 'rgba(20, 33, 70, 0.05)',
                  },
                  Platform.OS === 'web'
                    ? ({
                        cursor: 'pointer',
                        boxShadow: isDark
                          ? '0 6px 18px rgba(0, 0, 0, 0.35)'
                          : '0 6px 18px rgba(20, 33, 70, 0.1)',
                      } as unknown as ViewStyle)
                    : styles.closeShadow,
                ]}
              >
                <X size={22} color={iconColor} strokeWidth={2} />
              </Pressable>

              <View
                style={[
                  styles.menuCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: isDark ? colors.border : 'rgba(20, 33, 70, 0.05)',
                  },
                  Platform.OS === 'web'
                    ? ({
                        boxShadow: isDark
                          ? '0 14px 36px rgba(0, 0, 0, 0.42)'
                          : '0 14px 34px rgba(20, 33, 70, 0.09)',
                      } as unknown as ViewStyle)
                    : styles.cardShadow,
                ]}
              >
                {menuItems.map((item, idx) => {
                  const isLast = idx === menuItems.length - 1;
                  return (
                    <View key={item.key}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={item.label}
                        onPress={item.onPress}
                        style={({ pressed }) => [
                          styles.menuRow,
                          {
                            backgroundColor: pressed ? colors.surfaceSubtle : 'transparent',
                          },
                          Platform.OS === 'web'
                            ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                            : undefined,
                        ]}
                      >
                        <View style={styles.iconSlot}>{item.icon}</View>
                        <Text style={[styles.menuLabel, { color: colors.textPrimary }]}>
                          {item.label}
                        </Text>
                      </Pressable>
                      {!isLast ? (
                        <View
                          style={[
                            styles.rowDivider,
                            {
                              backgroundColor: isDark
                                ? colors.border
                                : 'rgba(20, 33, 70, 0.08)',
                            },
                          ]}
                        />
                      ) : null}
                    </View>
                  );
                })}
              </View>
            </View>

            {/* Playful peeking Gofest otter mascot anchored flush to bottom edge */}
            <Animated.View
              pointerEvents="none"
              style={[styles.mascotAnchor, otterAnimatedStyle]}
            >
              <RNImage
                source={PEEKING_OTTER}
                resizeMode="contain"
                accessible={false}
                style={{ width: otterWidth, height: otterHeight }}
              />
            </Animated.View>

            {/* In-modal draggable language picker sheet */}
            <LanguagePickerSheet
              visible={languageSheetOpen}
              onClose={() => setLanguageSheetOpen(false)}
              inline
            />
          </Animated.View>
        </GestureDetector>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.28)',
  },
  fullPanel: {
    flex: 1,
    width: '100%',
    height: '100%',
    overflow: 'hidden',
  },
  contentWrap: {
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: 20,
    zIndex: 2,
  },
  closeCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeShadow: {
    shadowColor: '#142146',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 14,
    elevation: 5,
  },
  menuCard: {
    marginTop: 22,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  cardShadow: {
    shadowColor: '#142146',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.1,
    shadowRadius: 24,
    elevation: 8,
  },
  menuRow: {
    minHeight: 62,
    paddingHorizontal: 22,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
  },
  iconSlot: {
    width: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuLabel: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 16.5,
    lineHeight: 22,
    letterSpacing: -0.2,
  },
  rowDivider: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: 20,
  },
  mascotAnchor: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'flex-end',
    zIndex: 1,
  },
});
