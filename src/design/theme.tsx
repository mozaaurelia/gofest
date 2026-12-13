import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Platform, useColorScheme } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import {
  DARK_COLORS,
  LIGHT_COLORS,
  type ColorSchemePreference,
  type ThemeColors,
} from './tokens';

const THEME_STORAGE_KEY = 'gofest.theme.pref.v1';

interface ThemeContextValue {
  preference: ColorSchemePreference;
  resolvedScheme: 'light' | 'dark';
  colors: ThemeColors;
  reduceMotion: boolean;
  setPreference: (next: ColorSchemePreference) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

async function readThemePreference(): Promise<ColorSchemePreference> {
  try {
    const raw =
      Platform.OS === 'web'
        ? typeof window !== 'undefined'
          ? window.localStorage.getItem(THEME_STORAGE_KEY)
          : null
        : await SecureStore.getItemAsync(THEME_STORAGE_KEY);
    if (raw === 'light' || raw === 'dark' || raw === 'system') return raw;
  } catch {
    // Fallback to light baseline when storage is unavailable.
  }
  return 'light';
}

async function persistThemePreference(pref: ColorSchemePreference): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined') window.localStorage.setItem(THEME_STORAGE_KEY, pref);
    } else {
      await SecureStore.setItemAsync(THEME_STORAGE_KEY, pref);
    }
  } catch {
    // Ignore preference storage errors cleanly.
  }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [preference, setPreferenceState] = useState<ColorSchemePreference>('light');
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let mounted = true;
    void readThemePreference().then((saved) => {
      if (mounted) setPreferenceState(saved);
    });
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(Boolean(enabled));
      })
      .catch(() => {});

    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
      setReduceMotion(Boolean(enabled));
    });

    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  const setPreference = useCallback((next: ColorSchemePreference) => {
    setPreferenceState(next);
    void persistThemePreference(next);
  }, []);

  const resolvedScheme: 'light' | 'dark' =
    preference === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : preference;

  const value = useMemo<ThemeContextValue>(
    () => ({
      preference,
      resolvedScheme,
      colors: resolvedScheme === 'dark' ? DARK_COLORS : LIGHT_COLORS,
      reduceMotion,
      setPreference,
    }),
    [preference, resolvedScheme, reduceMotion, setPreference],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useAppTheme must be used inside ThemeProvider');
  }
  return ctx;
}
