import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AlertCircle, AlertTriangle, CheckCircle2, Inbox, Info, Lock, WifiOff } from 'lucide-react-native';
import { useAppTheme } from '@/design/theme';
import { FONT_FAMILY, RADIUS, SPACING, TYPOGRAPHY } from '@/design/tokens';
import { ApiError, getErrorMessage } from '@/api/client';
import { AppButton } from './AppButton';

export function SkeletonBlock({
  height,
  width = '100%',
  radius = RADIUS.control,
}: {
  height: number;
  width?: number | `${number}%`;
  radius?: number;
}) {
  const { colors } = useAppTheme();
  return (
    <View
      style={{
        height,
        width,
        borderRadius: radius,
        backgroundColor: colors.surfaceSubtle,
      }}
    />
  );
}

export function ListSkeleton({ count = 3 }: { count?: number }) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.skeletonList} accessibilityLabel="Memuat konten">
      {Array.from({ length: count }).map((_, idx) => (
        <View
          key={idx}
          style={[
            styles.skeletonCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <SkeletonBlock height={140} radius={RADIUS.control} />
          <SkeletonBlock height={18} width="72%" radius={6} />
          <SkeletonBlock height={14} width="48%" radius={6} />
        </View>
      ))}
    </View>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.stateBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={[styles.iconCircle, { backgroundColor: colors.surfaceSubtle }]}>
        <Inbox size={24} color={colors.textSecondary} strokeWidth={1.85} />
      </View>
      <Text style={[TYPOGRAPHY.h3, styles.stateTitle, { color: colors.textPrimary }]}>{title}</Text>
      <Text style={[TYPOGRAPHY.body, styles.stateDesc, { color: colors.textSecondary }]}>
        {description}
      </Text>
      {actionLabel && onAction ? (
        <AppButton label={actionLabel} onPress={onAction} variant="primary" size="sm" />
      ) : null}
    </View>
  );
}

export function ErrorState({
  error,
  title = 'Gagal memuat data',
  onRetry,
}: {
  error: unknown;
  title?: string;
  onRetry?: () => void;
}) {
  const { colors } = useAppTheme();
  const isNetwork = error instanceof ApiError && error.status === 0;
  const requestId = error instanceof ApiError ? error.requestId : null;

  return (
    <View
      accessibilityRole="alert"
      style={[styles.stateBox, { backgroundColor: colors.surface, borderColor: colors.border }]}
    >
      <View style={[styles.iconCircle, { backgroundColor: colors.dangerBg }]}>
        {isNetwork ? (
          <WifiOff size={24} color={colors.danger} strokeWidth={1.85} />
        ) : (
          <AlertCircle size={24} color={colors.danger} strokeWidth={1.85} />
        )}
      </View>
      <Text style={[TYPOGRAPHY.h3, styles.stateTitle, { color: colors.textPrimary }]}>{title}</Text>
      <Text style={[TYPOGRAPHY.body, styles.stateDesc, { color: colors.textSecondary }]}>
        {getErrorMessage(error)}
      </Text>
      {requestId ? (
        <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
          Kode referensi: {requestId}
        </Text>
      ) : null}
      {onRetry ? (
        <AppButton label="Coba Lagi" onPress={onRetry} variant="primary" size="sm" />
      ) : null}
    </View>
  );
}

export function NoAccessState({
  title = 'Akses tidak tersedia',
  description,
  actionLabel,
  onAction,
}: {
  title?: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.stateBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={[styles.iconCircle, { backgroundColor: colors.warningBg }]}>
        <Lock size={24} color={colors.warning} strokeWidth={1.85} />
      </View>
      <Text style={[TYPOGRAPHY.h3, styles.stateTitle, { color: colors.textPrimary }]}>{title}</Text>
      <Text style={[TYPOGRAPHY.body, styles.stateDesc, { color: colors.textSecondary }]}>
        {description}
      </Text>
      {actionLabel && onAction ? (
        <AppButton label={actionLabel} onPress={onAction} variant="primary" size="sm" />
      ) : null}
    </View>
  );
}

export function InlineAlert({
  tone,
  title,
  message,
}: {
  tone: 'info' | 'warning' | 'danger' | 'success';
  title?: string;
  message: string;
}) {
  const { colors } = useAppTheme();
  const map = {
    info: { bg: colors.brandSoft, border: colors.brandPrimary, text: colors.brandPrimary },
    warning: { bg: colors.warningBg, border: colors.warning, text: colors.warning },
    danger: { bg: colors.dangerBg, border: colors.danger, text: colors.danger },
    success: { bg: colors.successBg, border: colors.success, text: colors.success },
  }[tone];

  return (
    <View
      accessibilityRole="alert"
      style={[
        styles.inlineAlert,
        { backgroundColor: map.bg, borderColor: map.border },
      ]}
    >
      <View style={styles.alertIconWrap}>
        {tone === 'success' ? (
          <CheckCircle2 size={18} color={map.text} strokeWidth={2.2} />
        ) : tone === 'warning' ? (
          <AlertTriangle size={18} color={map.text} strokeWidth={2.2} />
        ) : tone === 'danger' ? (
          <AlertCircle size={18} color={map.text} strokeWidth={2.2} />
        ) : (
          <Info size={18} color={map.text} strokeWidth={2.2} />
        )}
      </View>
      <View style={styles.alertBody}>
        {title ? (
          <Text style={[styles.alertTitle, { color: map.text }]}>{title}</Text>
        ) : null}
        <Text style={[styles.alertMessage, { color: map.text }]}>{message}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  skeletonList: {
    gap: SPACING.base,
  },
  skeletonCard: {
    padding: SPACING.md,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    gap: SPACING.sm,
  },
  stateBox: {
    alignItems: 'center',
    padding: SPACING.xl,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    gap: SPACING.sm,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.xs,
  },
  stateTitle: {
    textAlign: 'center',
  },
  stateDesc: {
    textAlign: 'center',
    marginBottom: SPACING.xs,
  },
  inlineAlert: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  alertIconWrap: {
    paddingTop: 1,
  },
  alertBody: {
    flex: 1,
    gap: 2,
  },
  alertTitle: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 13.5,
    lineHeight: 18,
  },
  alertMessage: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 13,
    lineHeight: 19,
  },
});
