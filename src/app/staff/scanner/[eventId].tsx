import React, { useCallback, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Flashlight,
  Keyboard as KeyboardIcon,
  XCircle,
} from 'lucide-react-native';
import { ApiError, getErrorMessage } from '@/api/client';
import { staffApi } from '@/api/endpoints';
import type { CheckInScanResponse } from '@/api/types';
import { createIdempotencyKey } from '@/store/checkout-draft';
import { useAppTheme } from '@/design/theme';
import { useI18n } from '@/i18n';
import { LAYOUT, RADIUS, SPACING, TYPOGRAPHY } from '@/design/tokens';
import {
  extractQrToken,
  formatShortDateTime,
  mapCheckInResult,
} from '@/utils/format';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { ErrorState, InlineAlert, ListSkeleton, NoAccessState } from '@/components/ui/ScreenState';
import { StatusBadge } from '@/components/ui/StatusBadge';

interface PendingScanPayload {
  eventId: string;
  token?: string;
  ticketCode?: string;
  gate?: string;
  idempotencyKey: string;
}

export default function StaffCheckInScannerScreen() {
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, reduceMotion } = useAppTheme();
  const { t } = useI18n();

  const [permission, requestPermission] = useCameraPermissions();
  const [cameraEnabled, setCameraEnabled] = useState(Platform.OS !== 'web');
  const [torchOn, setTorchOn] = useState(false);
  const [gateName, setGateName] = useState('Pintu Utama');
  const [manualCode, setManualCode] = useState('');
  const [scanBusy, setScanBusy] = useState(false);
  const [lastResult, setLastResult] = useState<CheckInScanResponse | null>(null);
  const [retryPayload, setRetryPayload] = useState<PendingScanPayload | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);

  const inFlightRef = useRef(false);
  const lastScannedFrameRef = useRef<string | null>(null);

  const summaryQuery = useQuery({
    queryKey: ['staff', 'summary', eventId],
    queryFn: () => staffApi.getSummary(eventId!),
    enabled: Boolean(eventId),
    refetchInterval: 15_000,
    retry: false,
  });

  const executeScan = useCallback(
    async (payload: PendingScanPayload) => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      setScanBusy(true);
      setScanError(null);
      setRetryPayload(null);

      try {
        const result = await staffApi.scan(payload);
        setLastResult(result);
        setManualCode('');

        if (Platform.OS !== 'web' && !reduceMotion) {
          void Haptics.notificationAsync(
            result.accepted
              ? Haptics.NotificationFeedbackType.Success
              : Haptics.NotificationFeedbackType.Error,
          ).catch(() => {});
        }

        await queryClient.invalidateQueries({ queryKey: ['staff', 'summary', eventId] });
      } catch (err) {
        const msg = getErrorMessage(err);
        setScanError(msg);
        // Preserve exact idempotencyKey so network timeout can be safely rechecked without double check-in.
        if (err instanceof ApiError && (err.status === 0 || err.status === 429 || err.status >= 500)) {
          setRetryPayload(payload);
        }
      } finally {
        inFlightRef.current = false;
        setScanBusy(false);
      }
    },
    [eventId, queryClient, reduceMotion],
  );

  const handleBarcodeScanned = useCallback(
    (scan: BarcodeScanningResult) => {
      if (!eventId || inFlightRef.current || lastResult) return;
      const token = extractQrToken(scan.data ?? '');
      if (!token || token.length < 4) return;
      if (lastScannedFrameRef.current === token) return;

      lastScannedFrameRef.current = token;
      const isTicketCode = token.length < 20;
      void executeScan({
        eventId,
        ...(isTicketCode ? { ticketCode: token.toUpperCase() } : { token }),
        gate: gateName.trim() || undefined,
        idempotencyKey: createIdempotencyKey(),
      });
    },
    [eventId, executeScan, gateName, lastResult],
  );

  const handleManualSubmit = () => {
    if (!eventId) return;
    const clean = manualCode.trim().toUpperCase();
    if (clean.length < 4) {
      setScanError('Kode tiket minimal 4 karakter.');
      return;
    }
    void executeScan({
      eventId,
      ticketCode: clean,
      gate: gateName.trim() || undefined,
      idempotencyKey: createIdempotencyKey(),
    });
  };

  const handleResumeNextScan = () => {
    setLastResult(null);
    setScanError(null);
    setRetryPayload(null);
    lastScannedFrameRef.current = null;
  };

  const isForbidden =
    summaryQuery.error instanceof ApiError &&
    (summaryQuery.error.status === 401 ||
      summaryQuery.error.status === 403 ||
      summaryQuery.error.status === 404);

  if (summaryQuery.isLoading) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        <ScreenHeader title={t.staff.scannerTitle} />
        <View style={styles.pad}>
          <ListSkeleton count={2} />
        </View>
      </View>
    );
  }

  if (isForbidden) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        <ScreenHeader title={t.staff.scannerTitle} />
        <View style={styles.pad}>
          <NoAccessState
            title="Akses Check-in Tidak Tersedia"
            description="Akun Anda tidak ditugaskan pada acara ini atau akses check-in telah dicabut."
            actionLabel="Kembali ke Daftar Event"
            onAction={() => router.replace('/staff')}
          />
        </View>
      </View>
    );
  }

  if (summaryQuery.isError || !summaryQuery.data) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        <ScreenHeader title={t.staff.scannerTitle} />
        <View style={styles.pad}>
          <ErrorState error={summaryQuery.error} onRetry={() => void summaryQuery.refetch()} />
        </View>
      </View>
    );
  }

  const summary = summaryQuery.data;
  const resultInfo = lastResult ? mapCheckInResult(lastResult.result) : null;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader title={summary.event.title} subtitle={t.staff.scannerTitle} />

      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="always"
        refreshControl={
          <RefreshControl
            refreshing={summaryQuery.isRefetching}
            onRefresh={() => void summaryQuery.refetch()}
            tintColor={colors.brandPrimary}
          />
        }
      >
        <View style={styles.maxWrap}>
          <View style={[styles.statsBar, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.statCell}>
              <Text style={[TYPOGRAPHY.h2, styles.tabular, { color: colors.success }]}>
                {summary.counts.checkedIn}
              </Text>
              <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>Masuk</Text>
            </View>
            <View style={[styles.statDiv, { backgroundColor: colors.border }]} />
            <View style={styles.statCell}>
              <Text style={[TYPOGRAPHY.h2, styles.tabular, { color: colors.textPrimary }]}>
                {summary.counts.valid}
              </Text>
              <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>Belum Masuk</Text>
            </View>
            <View style={[styles.statDiv, { backgroundColor: colors.border }]} />
            <View style={styles.statCell}>
              <Text style={[TYPOGRAPHY.h2, styles.tabular, { color: colors.brandPrimary }]}>
                {Math.round(summary.attendanceRate)}%
              </Text>
              <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>Kehadiran</Text>
            </View>
          </View>

          {lastResult && resultInfo ? (
            <View
              accessibilityRole="alert"
              style={[
                styles.resultCard,
                {
                  backgroundColor:
                    resultInfo.tone === 'success'
                      ? colors.successBg
                      : resultInfo.tone === 'warning'
                        ? colors.warningBg
                        : colors.dangerBg,
                  borderColor:
                    resultInfo.tone === 'success'
                      ? colors.success
                      : resultInfo.tone === 'warning'
                        ? colors.warning
                        : colors.danger,
                },
              ]}
            >
              <View style={styles.resultTop}>
                {resultInfo.tone === 'success' ? (
                  <CheckCircle2 size={28} color={colors.success} strokeWidth={2.2} />
                ) : resultInfo.tone === 'warning' ? (
                  <AlertTriangle size={28} color={colors.warning} strokeWidth={2.2} />
                ) : (
                  <XCircle size={28} color={colors.danger} strokeWidth={2.2} />
                )}
                <View style={styles.flex}>
                  <Text
                    style={[
                      TYPOGRAPHY.h2,
                      {
                        color:
                          resultInfo.tone === 'success'
                            ? colors.success
                            : resultInfo.tone === 'warning'
                              ? colors.warning
                              : colors.danger,
                      },
                    ]}
                  >
                    {resultInfo.label}
                  </Text>
                  <Text style={[TYPOGRAPHY.body, { color: colors.textPrimary }]}>
                    {lastResult.message}
                  </Text>
                </View>
              </View>

              {lastResult.ticket ? (
                <View style={[styles.ticketDetails, { backgroundColor: colors.surface }]}>
                  <Text style={[TYPOGRAPHY.bodyMedium, { color: colors.textPrimary }]}>
                    {lastResult.ticket.holderName} • {lastResult.ticket.ticketTypeName}
                  </Text>
                  <Text style={[TYPOGRAPHY.caption, styles.tabular, { color: colors.textSecondary }]}>
                    Kode: {lastResult.ticket.ticketCode} • Order: {lastResult.ticket.orderCode}
                  </Text>
                  {lastResult.ticket.checkedInAt ? (
                    <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                      Waktu check-in: {formatShortDateTime(lastResult.ticket.checkedInAt, summary.event.timezone)}
                    </Text>
                  ) : null}
                </View>
              ) : null}

              <AppButton label={t.staff.nextScanCta} onPress={handleResumeNextScan} fullWidth />
            </View>
          ) : null}

          {scanError ? (
            <View style={styles.errorBlock}>
              <InlineAlert
                tone="danger"
                title="Status Verifikasi Belum Terkonfirmasi"
                message={`${scanError} Jangan anggap tiket sudah check-in sebelum server merespons.`}
              />
              {retryPayload ? (
                <AppButton
                  label="Coba Verifikasi Ulang (Aman / Idempoten)"
                  variant="outline"
                  loading={scanBusy}
                  onPress={() => void executeScan(retryPayload)}
                  fullWidth
                />
              ) : null}
            </View>
          ) : null}

          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.modeRow}>
              <Pressable
                accessibilityRole="tab"
                accessibilityState={{ selected: cameraEnabled }}
                onPress={() => setCameraEnabled(true)}
                style={[
                  styles.modeBtn,
                  {
                    backgroundColor: cameraEnabled ? colors.brandSoft : colors.surfaceSubtle,
                    borderColor: cameraEnabled ? colors.brandPrimary : colors.border,
                  },
                ]}
              >
                <Camera
                  size={17}
                  color={cameraEnabled ? colors.brandPrimary : colors.textSecondary}
                  strokeWidth={1.9}
                />
                <Text
                  style={[
                    TYPOGRAPHY.label,
                    { color: cameraEnabled ? colors.brandPrimary : colors.textSecondary },
                  ]}
                >
                  Kamera QR
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="tab"
                accessibilityState={{ selected: !cameraEnabled }}
                onPress={() => setCameraEnabled(false)}
                style={[
                  styles.modeBtn,
                  {
                    backgroundColor: !cameraEnabled ? colors.brandSoft : colors.surfaceSubtle,
                    borderColor: !cameraEnabled ? colors.brandPrimary : colors.border,
                  },
                ]}
              >
                <KeyboardIcon
                  size={17}
                  color={!cameraEnabled ? colors.brandPrimary : colors.textSecondary}
                  strokeWidth={1.9}
                />
                <Text
                  style={[
                    TYPOGRAPHY.label,
                    { color: !cameraEnabled ? colors.brandPrimary : colors.textSecondary },
                  ]}
                >
                  Input Manual
                </Text>
              </Pressable>
            </View>

            {cameraEnabled ? (
              Platform.OS === 'web' ? (
                <InlineAlert
                  tone="info"
                  message="Pemindai kamera native berjalan di iOS dan Android. Di browser web, gunakan tab Input Manual kode tiket."
                />
              ) : !permission?.granted ? (
                <View style={styles.permissionBox}>
                  <Text style={[TYPOGRAPHY.h3, { color: colors.textPrimary }]}>
                    {t.staff.cameraPermissionTitle}
                  </Text>
                  <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>
                    {t.staff.cameraPermissionDesc}
                  </Text>
                  <AppButton
                    label={t.staff.grantCameraCta}
                    onPress={() => void requestPermission()}
                    fullWidth
                  />
                </View>
              ) : (
                <View style={styles.cameraContainer}>
                  <CameraView
                    style={styles.camera}
                    facing="back"
                    enableTorch={torchOn}
                    barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                    onBarcodeScanned={lastResult || scanBusy ? undefined : handleBarcodeScanned}
                  />
                  <View style={styles.cameraOverlay} pointerEvents="box-none">
                    <View style={styles.scanFrame} />
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={torchOn ? 'Matikan senter' : 'Nyalakan senter'}
                      onPress={() => setTorchOn((prev) => !prev)}
                      style={[
                        styles.torchBtn,
                        { backgroundColor: torchOn ? colors.brandPrimary : 'rgba(16,24,40,0.72)' },
                      ]}
                    >
                      <Flashlight size={20} color="#FFFFFF" strokeWidth={2} />
                      <Text style={[TYPOGRAPHY.captionMedium, { color: '#FFFFFF' }]}>
                        {torchOn ? 'Senter Aktif' : 'Senter'}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              )
            ) : null}

            <AppInput
              label={t.staff.gateLabel}
              value={gateName}
              onChangeText={setGateName}
              placeholder="Pintu Utama"
              maxLength={40}
            />

            <AppInput
              label={t.staff.manualEntryLabel}
              value={manualCode}
              onChangeText={(v) => setManualCode(v.toUpperCase())}
              placeholder={t.staff.manualPlaceholder}
              autoCapitalize="characters"
              onSubmitEditing={handleManualSubmit}
            />

            <AppButton
              label={t.staff.scanSubmitCta}
              loading={scanBusy}
              disabled={manualCode.trim().length < 4}
              onPress={handleManualSubmit}
              fullWidth
            />
          </View>

          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[TYPOGRAPHY.h3, { color: colors.textPrimary }]}>
              Riwayat Pemindaian Terbaru
            </Text>
            {summary.recentScans.length === 0 ? (
              <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                Belum ada riwayat pemindaian untuk acara ini.
              </Text>
            ) : (
              summary.recentScans.slice(0, 10).map((scan) => {
                const badge = mapCheckInResult(scan.result);
                return (
                  <View key={scan.id} style={[styles.scanLogRow, { borderBottomColor: colors.border }]}>
                    <View style={styles.flex}>
                      <Text style={[TYPOGRAPHY.bodyMedium, { color: colors.textPrimary }]}>
                        {scan.holderName || scan.ticketCode || 'Tiket tidak dikenali'}
                      </Text>
                      <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                        {scan.ticketCode || '-'} • {scan.gate || 'Gate'} •{' '}
                        {formatShortDateTime(scan.scannedAt, summary.event.timezone)}
                      </Text>
                    </View>
                    <StatusBadge label={badge.label} tone={badge.tone} />
                  </View>
                );
              })
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  pad: { padding: SPACING.base, maxWidth: LAYOUT.maxContentWidth, width: '100%', alignSelf: 'center' },
  scroll: { padding: SPACING.base, paddingBottom: SPACING.xxxl },
  maxWrap: { width: '100%', maxWidth: LAYOUT.maxContentWidth, alignSelf: 'center', gap: SPACING.base },
  statsBar: {
    flexDirection: 'row',
    borderRadius: RADIUS.card,
    borderWidth: 1,
    paddingVertical: SPACING.md,
  },
  statCell: { flex: 1, alignItems: 'center', gap: 2 },
  statDiv: { width: 1, height: '100%' },
  tabular: { fontVariant: ['tabular-nums'] },
  resultCard: {
    padding: SPACING.base,
    borderRadius: RADIUS.card,
    borderWidth: 1.5,
    gap: SPACING.md,
  },
  resultTop: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACING.md },
  ticketDetails: {
    padding: SPACING.md,
    borderRadius: RADIUS.control,
    gap: 3,
  },
  errorBlock: { gap: SPACING.sm },
  card: {
    padding: SPACING.base,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    gap: SPACING.md,
  },
  modeRow: { flexDirection: 'row', gap: SPACING.sm },
  modeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    borderRadius: RADIUS.control,
    borderWidth: 1,
  },
  permissionBox: { gap: SPACING.sm, paddingVertical: SPACING.sm },
  cameraContainer: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: RADIUS.control,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#10141C',
  },
  camera: { flex: 1 },
  cameraOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: SPACING.base,
  },
  scanFrame: {
    width: 196,
    height: 196,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    marginTop: SPACING.lg,
  },
  torchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: SPACING.md,
    minHeight: 40,
    borderRadius: RADIUS.control,
  },
  scanLogRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    paddingVertical: SPACING.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
