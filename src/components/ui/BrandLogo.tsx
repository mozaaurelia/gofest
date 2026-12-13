import React from 'react';
import { Image, StyleSheet, View } from 'react-native';

const BRAND_LOGO = require('@/assets/brand/gofest-logo.png');
const CREATOR_LOGO = require('@/assets/brand/gofest-creator-logo-transparent.png');

interface BrandLogoProps {
  variant?: 'default' | 'creator';
  height?: number;
  centered?: boolean;
  pillBackground?: boolean;
}

export function BrandLogo({
  variant = 'default',
  height = 30,
  centered = false,
  pillBackground = false,
}: BrandLogoProps) {
  const aspectRatio = variant === 'creator' ? 4.1 : 3.25;
  const img = (
    <Image
      source={variant === 'creator' ? CREATOR_LOGO : BRAND_LOGO}
      resizeMode="contain"
      accessibilityRole="image"
      accessibilityLabel={variant === 'creator' ? 'Gofest Creator' : 'Gofest'}
      style={[
        styles.logo,
        centered ? styles.centered : undefined,
        { height, width: Math.round(height * aspectRatio) },
      ]}
    />
  );

  if (pillBackground) {
    return <View style={styles.pillWrap}>{img}</View>;
  }
  return img;
}

const styles = StyleSheet.create({
  logo: {
    alignSelf: 'flex-start',
  },
  centered: {
    alignSelf: 'center',
  },
  pillWrap: {
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
