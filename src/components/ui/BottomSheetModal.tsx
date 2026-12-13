import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { X } from 'lucide-react-native';
import { useAppTheme } from '@/design/theme';
import { FONT_FAMILY, LAYOUT, SPACING } from '@/design/tokens';

export interface BottomSheetModalProps {
  visible: boolean;
  title?: string;
  subtitle?: string;
  onClose: () => void;
  dismissible?: boolean;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

interface BottomSheetSurfaceProps extends BottomSheetModalProps {
  onExitComplete: () => void;
}

function BottomSheetSurface({
  visible,
  title,
  subtitle,
  onClose,
  onExitComplete,
  dismissible = true,
  children,
  footer,
}: BottomSheetSurfaceProps) {
  const { colors, resolvedScheme, reduceMotion } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const offscreenY = Math.max(windowHeight, 720);

  const translateY = useSharedValue(offscreenY);
  const backdropOpacity = useSharedValue(0);

  const triggerHaptic = useCallback(() => {
    if (Platform.OS !== 'web' && !reduceMotion) {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
  }, [reduceMotion]);

  const requestClose = useCallback(
    (withHaptic = false) => {
      if (!dismissible) return;
      if (withHaptic) triggerHaptic();
      onClose();
    },
    [dismissible, onClose, triggerHaptic],
  );

  useEffect(() => {
    if (visible) {
      if (reduceMotion) {
        translateY.set(0);
        backdropOpacity.set(1);
        return;
      }
      translateY.set(offscreenY);
      backdropOpacity.set(0);
      backdropOpacity.set(
        withTiming(1, {
          duration: 220,
          easing: Easing.out(Easing.cubic),
        }),
      );
      translateY.set(
        withSpring(0, {
          damping: 26,
          stiffness: 290,
          mass: 0.82,
        }),
      );
    } else {
      backdropOpacity.set(
        withTiming(0, {
          duration: reduceMotion ? 0 : 190,
          easing: Easing.out(Easing.cubic),
        }),
      );
      translateY.set(
        withTiming(
          offscreenY,
          {
            duration: reduceMotion ? 0 : 210,
            easing: Easing.in(Easing.cubic),
          },
          (finished) => {
            if (finished) {
              runOnJS(onExitComplete)();
            }
          },
        ),
      );
    }
  }, [backdropOpacity, offscreenY, onExitComplete, reduceMotion, translateY, visible]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') requestClose(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [requestClose]);

  const dragGesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(dismissible)
        .activeOffsetY(6)
        .failOffsetX([-16, 16])
        .onUpdate((event) => {
          if (event.translationY >= 0) {
            translateY.set(event.translationY);
            backdropOpacity.set(
              interpolate(event.translationY, [0, 340], [1, 0.12], Extrapolation.CLAMP),
            );
          } else {
            translateY.set(event.translationY * 0.14);
          }
        })
        .onEnd((event) => {
          if (event.translationY > 96 || (event.translationY > 18 && event.velocityY > 680)) {
            runOnJS(requestClose)(true);
          } else {
            translateY.set(
              withSpring(0, {
                damping: 24,
                stiffness: 320,
                mass: 0.8,
              }),
            );
            backdropOpacity.set(withTiming(1, { duration: 160 }));
          }
        }),
    [backdropOpacity, dismissible, requestClose, translateY],
  );

  const scrimAnimatedStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.get(),
  }));

  const sheetAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.get() }],
  }));

  const hasHeader = Boolean(title);

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.backdrop}
    >
      <Animated.View style={[styles.scrim, scrimAnimatedStyle]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Tutup panel"
          disabled={!dismissible}
          style={StyleSheet.absoluteFill}
          onPress={() => requestClose(false)}
        />
      </Animated.View>

      <Animated.View
        style={[
          styles.sheet,
          {
            backgroundColor: colors.surface,
            borderColor: resolvedScheme === 'dark' ? colors.border : 'rgba(20, 33, 70, 0.08)',
            paddingBottom: Math.max(insets.bottom, SPACING.base),
          },
          Platform.OS === 'web'
            ? ({
                boxShadow: '0 -12px 40px rgba(15, 23, 42, 0.18)',
              } as unknown as ViewStyle)
            : styles.sheetShadow,
          sheetAnimatedStyle,
        ]}
      >
        <GestureDetector gesture={dragGesture}>
          <View style={styles.dragZone}>
            <View style={[styles.handleWrap, !hasHeader ? styles.handleWrapCompact : undefined]}>
              <View
                style={[
                  styles.handle,
                  {
                    backgroundColor:
                      resolvedScheme === 'dark'
                        ? 'rgba(255, 255, 255, 0.24)'
                        : 'rgba(15, 23, 42, 0.16)',
                  },
                ]}
              />
            </View>
            {hasHeader ? (
              <View style={[styles.header, { borderBottomColor: colors.border }]}>
                <View style={styles.titleBlock}>
                  <Text style={[styles.title, { color: colors.textPrimary }]} numberOfLines={1}>
                    {title}
                  </Text>
                  {subtitle ? (
                    <Text
                      style={[styles.subtitle, { color: colors.textSecondary }]}
                      numberOfLines={1}
                    >
                      {subtitle}
                    </Text>
                  ) : null}
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Tutup"
                  disabled={!dismissible}
                  onPress={() => requestClose(false)}
                  style={({ pressed }) => [
                    styles.closeBtn,
                    {
                      backgroundColor: pressed ? colors.surfaceSubtle : 'transparent',
                    },
                  ]}
                >
                  <X size={20} color={colors.textPrimary} strokeWidth={2.1} />
                </Pressable>
              </View>
            ) : null}
          </View>
        </GestureDetector>

        <ScrollView
          style={styles.bodyScroll}
          contentContainerStyle={[
            styles.bodyContent,
            !hasHeader ? styles.bodyContentCompact : undefined,
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>

        {footer ? (
          <View style={[styles.footer, { borderTopColor: colors.border }]}>{footer}</View>
        ) : null}
      </Animated.View>
    </KeyboardAvoidingView>
  );
}

export function BottomSheetModal(props: BottomSheetModalProps) {
  const [mounted, setMounted] = useState(props.visible);
  if (props.visible && !mounted) setMounted(true);

  const handleExitComplete = useCallback(() => {
    setMounted(false);
  }, []);

  if (!mounted) return null;

  return (
    <Modal
      visible={mounted || props.visible}
      transparent
      animationType="none"
      onRequestClose={props.dismissible === false ? undefined : props.onClose}
      statusBarTranslucent
    >
      <GestureHandlerRootView style={styles.modalRoot}>
        <BottomSheetSurface {...props} onExitComplete={handleExitComplete} />
      </GestureHandlerRootView>
    </Modal>
  );
}

/**
 * Renders the exact same draggable bottom sheet inside an already-open Modal
 * without mounting a nested native Modal (prevents iOS modal stacking issues).
 */
export function InlineBottomSheet(props: BottomSheetModalProps) {
  const [mounted, setMounted] = useState(props.visible);
  if (props.visible && !mounted) setMounted(true);

  const handleExitComplete = useCallback(() => {
    setMounted(false);
  }, []);

  if (!mounted) return null;

  return (
    <View style={styles.inlineOverlay} pointerEvents="box-none">
      <BottomSheetSurface {...props} onExitComplete={handleExitComplete} />
    </View>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
  },
  inlineOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 50,
  },
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  scrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.56)',
  },
  sheet: {
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    maxHeight: '88%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderBottomWidth: 0,
    overflow: 'hidden',
  },
  sheetShadow: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: -10 },
    shadowOpacity: 0.18,
    shadowRadius: 26,
    elevation: 20,
  },
  dragZone: {
    width: '100%',
  },
  handleWrap: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 6,
  },
  handleWrapCompact: {
    paddingTop: 12,
    paddingBottom: 10,
  },
  handle: {
    width: 44,
    height: 5,
    borderRadius: 999,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  titleBlock: {
    flex: 1,
    marginRight: SPACING.sm,
    gap: 2,
  },
  title: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12.5,
    lineHeight: 17,
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -6,
  },
  bodyScroll: {
    flexGrow: 0,
  },
  bodyContent: {
    padding: SPACING.lg,
    gap: SPACING.base,
  },
  bodyContentCompact: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.xs,
    paddingBottom: SPACING.md,
    gap: 4,
  },
  footer: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
