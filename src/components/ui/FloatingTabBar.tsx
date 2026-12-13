import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type ViewStyle,
} from 'react-native';
import type { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Compass, Home, Ticket, User } from 'lucide-react-native';
import { useAppTheme } from '@/design/theme';
import { useI18n } from '@/i18n';

type FloatingTabBarProps = Parameters<
  NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>
>[0];

const ICON_MAP = {
  index: Home,
  explore: Compass,
  tickets: Ticket,
  account: User,
} as const;

const CIRCLE_SIZE = 48;
const PILL_PADDING_H = 10;

export function FloatingTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
}: FloatingTabBarProps) {
  const { colors, resolvedScheme, reduceMotion } = useAppTheme();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const bottomOffset = Math.max(insets.bottom, Platform.OS === 'ios' ? 14 : 12);

  const [trackWidth, setTrackWidth] = useState(0);
  const [translateX] = useState(() => new Animated.Value(0));
  const [indicatorScale] = useState(() => new Animated.Value(1));
  const positionedRef = useRef(false);

  const routeCount = Math.max(1, state.routes.length);
  const slotWidth = trackWidth > 0 ? trackWidth / routeCount : 0;

  useEffect(() => {
    if (slotWidth <= 0) return;
    const targetX = state.index * slotWidth + (slotWidth - CIRCLE_SIZE) / 2;

    if (!positionedRef.current || reduceMotion) {
      translateX.setValue(targetX);
      positionedRef.current = true;
      return;
    }

    Animated.parallel([
      Animated.spring(translateX, {
        toValue: targetX,
        stiffness: 250,
        damping: 24,
        mass: 0.78,
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.sequence([
        Animated.timing(indicatorScale, {
          toValue: 0.9,
          duration: 85,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.spring(indicatorScale, {
          toValue: 1,
          stiffness: 320,
          damping: 20,
          mass: 0.65,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ]),
    ]).start();
  }, [indicatorScale, reduceMotion, slotWidth, state.index, translateX]);

  const handleTrackLayout = (event: LayoutChangeEvent) => {
    const nextWidth = event.nativeEvent.layout.width;
    if (nextWidth > 0 && Math.abs(nextWidth - trackWidth) > 0.5) {
      setTrackWidth(nextWidth);
    }
  };

  const labelByRoute: Record<string, string> = {
    index: t.tabs.home,
    explore: t.tabs.explore,
    tickets: t.tabs.tickets,
    account: t.tabs.account,
  };

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.outer,
        {
          paddingBottom: bottomOffset,
        },
      ]}
    >
      <View
        accessibilityRole="tablist"
        style={[
          styles.pill,
          {
            backgroundColor: colors.navPillBg,
            borderColor:
              resolvedScheme === 'dark' ? 'rgba(255, 255, 255, 0.08)' : 'rgba(20, 33, 70, 0.06)',
          },
          Platform.OS === 'web'
            ? ({
                boxShadow:
                  resolvedScheme === 'dark'
                    ? '0 10px 30px rgba(0, 0, 0, 0.45)'
                    : '0 10px 30px rgba(20, 33, 70, 0.12)',
              } as unknown as ViewStyle)
            : styles.nativeShadow,
        ]}
      >
        <View style={styles.track} onLayout={handleTrackLayout}>
          {/* Smoothly sliding deep-navy active circle indicator */}
          {slotWidth > 0 ? (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.slidingCircle,
                {
                  backgroundColor: colors.navActiveBg,
                  transform: [{ translateX }, { scale: indicatorScale }],
                },
              ]}
            />
          ) : null}

          {state.routes.map((route, index) => {
            const isFocused = state.index === index;
            const options = descriptors[route.key]?.options;
            const IconComponent =
              ICON_MAP[route.name as keyof typeof ICON_MAP] ?? Home;
            const accessibleLabel =
              options?.tabBarAccessibilityLabel ??
              labelByRoute[route.name] ??
              options?.title ??
              route.name;

            const onPress = () => {
              const event = emitter.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (!isFocused && !event.defaultPrevented) {
                if (Platform.OS !== 'web' && !reduceMotion) {
                  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                }
                navigateToTab(route.key);
              }
            };

            const onLongPress = () => {
              emitter.emit({
                type: 'tabLongPress',
                target: route.key,
              });
            };

            return (
              <Pressable
                key={route.key}
                accessibilityRole="tab"
                accessibilityState={isFocused ? { selected: true } : {}}
                accessibilityLabel={accessibleLabel}
                testID={`tab-${route.name}`}
                onPress={onPress}
                onLongPress={onLongPress}
                style={({ pressed }) => [
                  styles.tabSlot,
                  { opacity: pressed ? 0.78 : 1 },
                  Platform.OS === 'web'
                    ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                    : undefined,
                ]}
              >
                <View style={styles.iconCenter}>
                  <IconComponent
                    size={23}
                    color={isFocused ? colors.navActiveIcon : colors.navInactiveIcon}
                    strokeWidth={isFocused ? 2.15 : 1.95}
                  />
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  pill: {
    width: '100%',
    maxWidth: 344,
    height: 68,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: PILL_PADDING_H,
    justifyContent: 'center',
  },
  track: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
  },
  slidingCircle: {
    position: 'absolute',
    left: 0,
    width: CIRCLE_SIZE,
    height: CIRCLE_SIZE,
    borderRadius: CIRCLE_SIZE / 2,
  },
  nativeShadow: {
    shadowColor: '#0F1D40',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.13,
    shadowRadius: 22,
    elevation: 12,
  },
  tabSlot: {
    flex: 1,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCenter: {
    width: CIRCLE_SIZE,
    height: CIRCLE_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
