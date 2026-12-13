import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { TRANSLATIONS, type AppLocale } from './translations';

const LOCALE_STORAGE_KEY = 'gofest.locale.v1';

interface I18nContextValue {
  locale: AppLocale;
  t: (typeof TRANSLATIONS)[AppLocale];
  setLocale: (next: AppLocale) => void;
}

const I18nContext = createContext<I18nContextValue | null>(null);

async function readLocale(): Promise<AppLocale> {
  try {
    const raw =
      Platform.OS === 'web'
        ? typeof window !== 'undefined'
          ? window.localStorage.getItem(LOCALE_STORAGE_KEY)
          : null
        : await SecureStore.getItemAsync(LOCALE_STORAGE_KEY);
    if (raw === 'id' || raw === 'en') return raw;
  } catch {
    // Keep Indonesian as default locale.
  }
  return 'id';
}

async function persistLocale(locale: AppLocale): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined') window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    } else {
      await SecureStore.setItemAsync(LOCALE_STORAGE_KEY, locale);
    }
  } catch {
    // Ignore storage persistence errors.
  }
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<AppLocale>('id');

  useEffect(() => {
    let mounted = true;
    void readLocale().then((saved) => {
      if (mounted) setLocaleState(saved);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const setLocale = useCallback((next: AppLocale) => {
    setLocaleState(next);
    void persistLocale(next);
  }, []);

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      t: TRANSLATIONS[locale],
      setLocale,
    }),
    [locale, setLocale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used inside I18nProvider');
  }
  return ctx;
}
