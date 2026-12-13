import React from 'react';
import { Platform, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react-native';
import { Easing, FadeIn, FadeOut, SlideInUp, SlideOutUp } from 'react-native-reanimated';
import { toast, Toaster } from 'sonner-native';
import { useAppTheme } from '@/design/theme';
import { FONT_FAMILY } from '@/design/tokens';

type ToastTone = 'info' | 'success' | 'warning' | 'error';

interface ToastOptions {
  title?: string;
  duration?: number;
}

const slide = {
  enter: SlideInUp.duration(240).easing(Easing.out(Easing.cubic)),
  exit: SlideOutUp.duration(190).easing(Easing.in(Easing.cubic)),
};
const reduced = { enter: FadeIn.duration(0), exit: FadeOut.duration(0) };

function showToast(message: string, tone: ToastTone = 'info', options?: ToastOptions) {
  toast[tone](options?.title ?? message, {
    description: options?.title ? message : undefined,
    duration: options?.duration ?? (tone === 'error' ? 4500 : 3200),
  });
}

const controls = { showToast, dismissToast: () => toast.dismiss() };

export function useToast() {
  return controls;
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const { colors, resolvedScheme, reduceMotion } = useAppTheme();
  const insets = useSafeAreaInsets();
  const isDark = resolvedScheme === 'dark';

  // Ensure toast sits well below iPhone Dynamic Island / notch and Android status bar
  const topOffset = Math.max(insets.top, Platform.OS === 'ios' ? 59 : 16) + 16;

  return (
    <>
      {children}
      <Toaster
        position="top-center"
        theme={resolvedScheme}
        closeButton
        visibleToasts={2}
        swipeToDismissDirection="up"
        offset={topOffset}
        animation={reduceMotion ? reduced : slide}
        icons={{
          success: <CheckCircle2 color={colors.success} size={20} strokeWidth={2.1} />,
          error: <AlertCircle color={colors.danger} size={20} strokeWidth={2.1} />,
          warning: <AlertTriangle color={colors.warning} size={20} strokeWidth={2.1} />,
          info: <Info color={colors.brandPrimary} size={20} strokeWidth={2.1} />,
        }}
        toastOptions={{
          style: {
            backgroundColor: colors.surface,
            borderRadius: 16,
            borderColor: isDark ? colors.border : 'rgba(20, 33, 70, 0.08)',
            borderWidth: 1,
            ...(Platform.OS === 'web'
              ? ({
                  boxShadow: isDark
                    ? '0 10px 28px rgba(0, 0, 0, 0.4)'
                    : '0 10px 28px rgba(20, 33, 70, 0.12)',
                } as unknown as ViewStyle)
              : {
                  shadowColor: '#142146',
                  shadowOffset: { width: 0, height: 8 },
                  shadowOpacity: isDark ? 0.35 : 0.12,
                  shadowRadius: 18,
                  elevation: 8,
                }),
          },
          titleStyle: {
            color: colors.textPrimary,
            fontFamily: FONT_FAMILY.semibold,
            fontSize: 14,
            lineHeight: 20,
          },
          descriptionStyle: {
            color: colors.textSecondary,
            fontFamily: FONT_FAMILY.regular,
            fontSize: 13,
            lineHeight: 19,
          },
        }}
      />
    </>
  );
}
