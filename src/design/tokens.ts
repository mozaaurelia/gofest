export type ColorSchemePreference = 'light' | 'dark' | 'system';

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceSubtle: string;
  brandPrimary: string;
  brandPressed: string;
  brandSoft: string;
  brandForeground: string;
  brandAccent: string;
  textPrimary: string;
  textSecondary: string;
  textTertiary: string;
  border: string;
  borderInput: string;
  borderStrong: string;
  success: string;
  successBg: string;
  warning: string;
  warningBg: string;
  danger: string;
  dangerBg: string;
  scrim: string;
  qrSurface: string;
  qrInk: string;
  tabBarBg: string;
  navPillBg: string;
  navActiveBg: string;
  navActiveIcon: string;
  navInactiveIcon: string;
}

export const LIGHT_COLORS: ThemeColors = {
  background: '#F4F6FA',
  surface: '#FFFFFF',
  surfaceSubtle: '#ECEFF5',
  brandPrimary: '#0B63F6',
  brandPressed: '#084CC2',
  brandSoft: '#EBF2FF',
  brandForeground: '#FFFFFF',
  brandAccent: '#142146',
  textPrimary: '#111827',
  textSecondary: '#526074',
  textTertiary: '#66758B',
  border: '#E4E8F0',
  borderInput: '#8B97AA',
  borderStrong: '#7A8699',
  success: '#087A47',
  successBg: '#ECFDF3',
  warning: '#A15C00',
  warningBg: '#FFF8EB',
  danger: '#BA2532',
  dangerBg: '#FEF2F2',
  scrim: 'rgba(16, 24, 40, 0.72)',
  qrSurface: '#FFFFFF',
  qrInk: '#101828',
  tabBarBg: '#FFFFFF',
  navPillBg: '#FFFFFF',
  navActiveBg: '#142146',
  navActiveIcon: '#FFFFFF',
  navInactiveIcon: '#142146',
};

export const DARK_COLORS: ThemeColors = {
  background: '#0E131D',
  surface: '#171E2C',
  surfaceSubtle: '#20293A',
  brandPrimary: '#5B9BFF',
  brandPressed: '#3B82F6',
  brandSoft: '#162847',
  brandForeground: '#081226',
  brandAccent: '#E2E8F0',
  textPrimary: '#F5F7FB',
  textSecondary: '#AEBAC9',
  textTertiary: '#94A3B8',
  border: '#273245',
  borderInput: '#66758F',
  borderStrong: '#8492A6',
  success: '#4ADE97',
  successBg: '#0E2E20',
  warning: '#F7B955',
  warningBg: '#36260B',
  danger: '#F87171',
  dangerBg: '#3B1519',
  scrim: 'rgba(8, 12, 20, 0.84)',
  qrSurface: '#FFFFFF',
  qrInk: '#101828',
  tabBarBg: '#141B27',
  navPillBg: '#192233',
  navActiveBg: '#3B82F6',
  navActiveIcon: '#FFFFFF',
  navInactiveIcon: '#CBD5E1',
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  xxxl: 40,
} as const;

export const RADIUS = {
  sm: 10,
  control: 14,
  card: 20,
  sheet: 24,
  pill: 999,
} as const;

export const FONT_FAMILY = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
} as const;

export const TYPOGRAPHY = {
  display: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 30,
    lineHeight: 37,
    letterSpacing: -0.7,
  },
  h1: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 23,
    lineHeight: 30,
    letterSpacing: -0.45,
  },
  h2: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 19,
    lineHeight: 26,
    letterSpacing: -0.3,
  },
  h3: {
    fontFamily: FONT_FAMILY.semibold,
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: -0.15,
  },
  body: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 15,
    lineHeight: 22,
  },
  bodyMedium: {
    fontFamily: FONT_FAMILY.semibold,
    fontSize: 15,
    lineHeight: 22,
  },
  label: {
    fontFamily: FONT_FAMILY.semibold,
    fontSize: 14,
    lineHeight: 20,
  },
  caption: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12,
    lineHeight: 17,
  },
  captionMedium: {
    fontFamily: FONT_FAMILY.semibold,
    fontSize: 12,
    lineHeight: 17,
  },
} as const;

export const MOTION = {
  fast: 180,
  standard: 220,
  sheet: 260,
} as const;

export const LAYOUT = {
  maxContentWidth: 760,
  minTapTarget: 48,
  minIconTarget: 44,
  floatingTabBarClearance: 104,
} as const;
