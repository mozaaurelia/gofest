import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Platform, StyleSheet, Text, View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { Easing, SlideInDown, SlideInRight } from 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/plus-jakarta-sans';
import { ThemeProvider, useAppTheme } from '@/design/theme';
import { I18nProvider } from '@/i18n';
import { AuthProvider, useAuth } from '@/auth/auth-context';
import { saveGuestOrderAccess } from '@/auth/storage';
import { CheckoutDraftProvider } from '@/store/checkout-draft';
import { ToastProvider } from '@/store/toast';
import { WebOnlyRoleScreen } from '@/components/auth/WebOnlyRoleScreen';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { SPACING, TYPOGRAPHY } from '@/design/tokens';
import { parseDeepLinkDestination } from '@/utils/deep-link';

void SplashScreen.preventAutoHideAsync().catch(() => {});

const webSlideRight = SlideInRight.duration(240).easing(Easing.out(Easing.cubic));
const webSlideUp = SlideInDown.duration(260).easing(Easing.out(Easing.cubic));
const sheets = new Set(['auth/login', 'auth/register', 'checkout/[slug]']);

function AppShell() {
  const { colors, resolvedScheme, reduceMotion } = useAppTheme();
  const { isHydrating, accountMode } = useAuth();
  const router = useRouter();
  const [pendingLink, setPendingLink] = useState<{ url: string } | null>(null);
  const handledLink = useRef<typeof pendingLink>(null);

  const [fontsLoaded, fontError] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

  const isReady = (fontsLoaded || Boolean(fontError)) && !isHydrating;

  useEffect(() => {
    if (Platform.OS === 'web') return;
    void Linking.getInitialURL().then((initial) => {
      if (initial) setPendingLink({ url: initial });
    });
    const sub = Linking.addEventListener('url', ({ url }) => {
      setPendingLink({ url });
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (isReady) {
      void SplashScreen.hideAsync().catch(() => {});
    }
  }, [isReady]);

  useEffect(() => {
    if (!isReady || !pendingLink || handledLink.current === pendingLink) return;
    handledLink.current = pendingLink;
    if (accountMode === 'web_only' || accountMode === 'staff_only') return;

    const dest = parseDeepLinkDestination(pendingLink.url);
    if (!dest) return;

    const navigate = () =>
      router.push({
        pathname: dest.pathname as never,
        params: dest.params as never,
      });
    if (dest.orderToken) {
      void saveGuestOrderAccess(dest.orderToken.code, dest.orderToken.token, 'Pesanan Gofest').then(
        navigate,
      );
    } else {
      navigate();
    }
  }, [accountMode, isReady, pendingLink, router]);

  if (!isReady) {
    return (
      <View style={[styles.splash, { backgroundColor: colors.background }]}>
        <BrandLogo height={38} />
        <ActivityIndicator color={colors.brandPrimary} style={styles.splashSpinner} />
        <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
          Menyiapkan sesi Gofest...
        </Text>
      </View>
    );
  }

  if (accountMode === 'web_only') {
    return (
      <View style={[styles.root, { backgroundColor: colors.background }]}>
        <StatusBar style={resolvedScheme === 'dark' ? 'light' : 'dark'} />
        <WebOnlyRoleScreen />
      </View>
    );
  }

  const isWeb = Platform.OS === 'web';
  const isStaff = accountMode === 'staff_only';
  const rightTransition = reduceMotion || isWeb ? 'none' : 'slide_from_right';
  const bottomTransition = reduceMotion || isWeb ? 'none' : 'slide_from_bottom';

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <StatusBar style={resolvedScheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenLayout={
          isWeb && !reduceMotion
            ? ({ children, route }) => (
                <Animated.View
                  style={styles.root}
                  entering={
                    route.name === 'index' || route.name === '(tabs)'
                      ? undefined
                      : sheets.has(route.name)
                        ? webSlideUp
                        : webSlideRight
                  }
                >
                  {children}
                </Animated.View>
              )
            : undefined
        }
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
          animation: rightTransition,
          animationDuration: 240,
          gestureEnabled: true,
          fullScreenGestureEnabled: true,
        }}
      >
        <Stack.Screen name="index" options={{ animation: 'none' }} />
        <Stack.Protected guard={!isStaff}>
          <Stack.Screen name="(tabs)" options={{ animation: 'none' }} />
          <Stack.Screen
            name="my-tickets"
            options={{
              animation: rightTransition,
              animationDuration: 240,
            }}
          />
          <Stack.Screen
            name="events/[slug]"
            options={{
              animation: rightTransition,
              animationDuration: 240,
            }}
          />
          <Stack.Screen
            name="checkout/[slug]"
            options={{
              animation: bottomTransition,
              animationDuration: 260,
            }}
          />
          <Stack.Screen
            name="auth/login"
            options={{
              animation: bottomTransition,
              animationDuration: 260,
            }}
          />
          <Stack.Screen
            name="auth/register"
            options={{
              animation: bottomTransition,
              animationDuration: 260,
            }}
          />
          <Stack.Screen
            name="auth/forgot-password"
            options={{
              animation: rightTransition,
              animationDuration: 230,
            }}
          />
          <Stack.Screen
            name="auth/reset-password"
            options={{
              animation: rightTransition,
              animationDuration: 230,
            }}
          />
          <Stack.Screen
            name="account/profile"
            options={{
              animation: rightTransition,
            }}
          />
          <Stack.Screen
            name="account/change-password"
            options={{
              animation: rightTransition,
            }}
          />
          <Stack.Screen
            name="account/security"
            options={{
              animation: rightTransition,
            }}
          />
          <Stack.Screen
            name="account/help"
            options={{
              animation: rightTransition,
            }}
          />
          <Stack.Screen
            name="orders/history"
            options={{
              animation: rightTransition,
            }}
          />
          <Stack.Screen
            name="orders/[orderCode]"
            options={{
              animation: rightTransition,
            }}
          />
          <Stack.Screen
            name="tickets/[ticketCode]"
            options={{
              animation: rightTransition,
            }}
          />
          <Stack.Screen name="cities/index" />
          <Stack.Screen name="cities/[slug]" />
          <Stack.Screen name="legal/[slug]" />
          <Stack.Screen name="organizers/[slug]" />
        </Stack.Protected>
        <Stack.Protected guard={false}>
          <Stack.Screen name="creator" />
        </Stack.Protected>
        <Stack.Protected guard={isStaff}>
          <Stack.Screen
            name="staff/index"
            options={{
              animation: rightTransition,
              gestureEnabled: false,
            }}
          />
          <Stack.Screen
            name="staff/scanner/[eventId]"
            options={{
              animation: rightTransition,
            }}
          />
        </Stack.Protected>
      </Stack>
    </View>
  );
}

export default function RootLayout() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: (failureCount, error) => {
              const status = (error as { status?: number })?.status;
              if (status && status >= 400 && status < 500) return false;
              return failureCount < 1;
            },
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  return (
    <GestureHandlerRootView style={styles.root}>
      <ErrorBoundary>
        <SafeAreaProvider>
          <QueryClientProvider client={queryClient}>
            <ThemeProvider>
              <I18nProvider>
                <AuthProvider>
                  <CheckoutDraftProvider>
                    <ToastProvider>
                      <AppShell />
                    </ToastProvider>
                  </CheckoutDraftProvider>
                </AuthProvider>
              </I18nProvider>
            </ThemeProvider>
          </QueryClientProvider>
        </SafeAreaProvider>
      </ErrorBoundary>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  splash: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.md,
    padding: SPACING.xl,
  },
  splashSpinner: {
    marginTop: SPACING.sm,
  },
});
