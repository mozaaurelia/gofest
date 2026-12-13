import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useAppTheme } from '@/design/theme';
import { FONT_FAMILY } from '@/design/tokens';

interface StepCircleBarProps {
  total: number;
  current: number;
  onSelectStep?: (step: number) => void;
}

export function StepCircleBar({ total, current, onSelectStep }: StepCircleBarProps) {
  const { colors, resolvedScheme } = useAppTheme();
  const steps = Array.from({ length: total }, (_, idx) => idx + 1);

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 1, max: total, now: current }}
      accessibilityLabel={`Langkah ${current} dari ${total}`}
      style={styles.container}
    >
      {steps.map((num, idx) => {
        const isActive = num === current;
        const isDone = num < current;
        const canTap = Boolean(onSelectStep && num < current);

        const circleBg = isActive
          ? colors.navActiveBg
          : isDone
            ? colors.brandPrimary
            : resolvedScheme === 'dark'
              ? colors.surfaceSubtle
              : '#E5EAF3';

        const numberColor =
          isActive || isDone ? '#FFFFFF' : colors.textSecondary;

        const circleNode = (
          <View
            style={[
              styles.circleRing,
              isActive
                ? {
                    borderColor:
                      resolvedScheme === 'dark'
                        ? 'rgba(91, 155, 255, 0.32)'
                        : 'rgba(20, 33, 70, 0.14)',
                    borderWidth: 3,
                  }
                : styles.circleRingIdle,
            ]}
          >
            <View style={[styles.circle, { backgroundColor: circleBg }]}>
              <Text style={[styles.number, { color: numberColor }]}>{num}</Text>
            </View>
          </View>
        );

        return (
          <React.Fragment key={num}>
            {canTap ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Kembali ke langkah ${num}`}
                onPress={() => onSelectStep?.(num)}
                style={[
                  styles.tapWrap,
                  Platform.OS === 'web'
                    ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                    : undefined,
                ]}
              >
                {circleNode}
              </Pressable>
            ) : (
              <View style={styles.tapWrap}>{circleNode}</View>
            )}

            {idx < steps.length - 1 ? (
              <View
                style={[
                  styles.connector,
                  {
                    backgroundColor:
                      num < current
                        ? colors.brandPrimary
                        : resolvedScheme === 'dark'
                          ? colors.border
                          : '#DCE2EE',
                  },
                ]}
              />
            ) : null}
          </React.Fragment>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    maxWidth: 340,
    alignSelf: 'center',
    paddingVertical: 10,
  },
  tapWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleRing: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleRingIdle: {
    borderWidth: 0,
  },
  circle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  number: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 14,
    lineHeight: 18,
    fontVariant: ['tabular-nums'],
  },
  connector: {
    flex: 1,
    height: 2.5,
    borderRadius: 2,
    marginHorizontal: 6,
  },
});
