import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FONT_FAMILY } from '@/design/tokens';

interface GofestWordmarkProps {
  tone?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
}

export function GofestWordmark({ tone = 'light', size = 'md' }: GofestWordmarkProps) {
  const textColor = tone === 'light' ? '#FFFFFF' : '#142146';
  const accentColor = tone === 'light' ? '#2B83FF' : '#0B63F6';
  const fontSize = size === 'sm' ? 18 : size === 'lg' ? 28 : 24;

  return (
    <View style={styles.row} accessibilityRole="text" accessibilityLabel="GOFEST">
      <Text
        style={[
          styles.word,
          {
            color: textColor,
            fontSize,
            lineHeight: Math.round(fontSize * 1.15),
          },
        ]}
      >
        GOFEST
      </Text>
      <View
        style={[
          styles.accentDot,
          {
            backgroundColor: accentColor,
            width: Math.round(fontSize * 0.28),
            height: Math.round(fontSize * 0.28),
            borderRadius: Math.round(fontSize * 0.14),
            marginBottom: Math.round(fontSize * 0.14),
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  word: {
    fontFamily: FONT_FAMILY.extrabold,
    letterSpacing: 1.5,
  },
  accentDot: {
    marginLeft: 3,
  },
});
