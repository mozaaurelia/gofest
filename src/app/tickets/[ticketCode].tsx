import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as Brightness from 'expo-brightness';
import { CalendarDays, MapPin, Maximize2, RefreshCw, X } from 'lucide-react-native';
import { ApiError, getErrorMessage } from '@/api/client';
import { accountApi, orderApi } from '@/api/endpoints';
import { useAuth } from '@/auth/auth-context';
import { useAppTheme } from '@/design/theme';
import { useI18n } from '@/i18n';
import { useToast } from '@/store/toast';
import { LAYOUT, RADIUS, SPACING, TYPOGRAPHY } from '@/design/tokens';
import {
  formatEventDateTime,
  formatShortDateTime,
  mapTicketStatus,
} from '@/utils/format';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { ErrorState, InlineAlert, ListSkeleton } from '@/components/ui/ScreenState';
import { StatusBadge } from '@/components/ui/StatusBadge';

export default function TicketDetailScreen() {
  const params = useLocalSearchParams<{ ticketCode: string; token?: string }>();
  const ticketCode = params.ticketCode?.trim().toUpperCase() ?? '';
  const router = useRouter();
  const { colors } = useAppTheme();
  const { locale, t } = useI18n();
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();

  const [orderToken, setOrderToken] = useState<string | null>(params.token?.trim() ?? null);
  const [manualToken, setManualToken] = useState('');
  const [qrAttempt, setQrAttempt] = useState(0);
  const [fullscreenQr, setFullscreenQr] = useState(false);
  const [regenModal, setRegenModal] = useState(false);
  const [regenBusy, setRegenBusy] = useState(false);
  const savedBrightnessRef = useRef<number | null>(null);

  useEffect(() => {
    if (params.token) {
      router.setParams({ token: undefined as unknown as string });
    }
  }, [params.token, router]);

  const ticketQuery = useQuery({
    queryKey: ['ticket', ticketCode, orderToken, isAuthenticated],
    queryFn: () => {
      if (isAuthenticated && !orderToken) {
        return accountApi.getTicket(ticketCode);
      }
      return orderApi.getTicket(ticketCode, orderToken);
    },
    enabled: Boolean(ticketCode),
    retry: false,
  });

  const ticket = ticketQuery.data?.ticket;
  const qrAllowed =
    Boolean(ticket) &&
    ticket?.status === 'VALID' &&
    ticket?.qrAvailable !== false &&
    ticket?.event.status !== 'CANCELLED';

  // Fetch private QR strictly with gcTime: 0 / staleTime: 0 to honor Cache-Control: private, no-store.
  const qrQuery = useQuery({
    queryKey: ['ticket', 'qr', ticketCode, orderToken, qrAttempt],
    queryFn: ({ signal }) => orderApi.getTicketQrDataUri(ticketCode, orderToken, signal),
    enabled: Boolean(ticketCode) && qrAllowed,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });

  const qrUri = qrQuery.data ?? null;
  const qrLoading = qrQuery.isLoading || qrQuery.isFetching;
  const qrError = qrQuery.isError ? getErrorMessage(qrQuery.error) : null;

  // Raise screen brightness while fullscreen QR is displayed and restore cleanly on exit.
  useEffect(() => {
    if (Platform.OS === 'web') return;
    let active = true;

    const adjustBrightness = async () => {
      try {
        if (fullscreenQr) {
          const current = await Brightness.getBrightnessAsync();
          if (active) savedBrightnessRef.current = current;
          await Brightness.setBrightnessAsync(1);
        } else if (savedBrightnessRef.current !== null) {
          const prev = savedBrightnessRef.current;
          savedBrightnessRef.current = null;
          await Brightness.setBrightnessAsync(prev);
        }
      } catch {
        // Ignore if brightness capability is restricted on device.
      }
    };

    void adjustBrightness();
    return () => {
      active = false;
      if (savedBrightnessRef.current !== null) {
        const prev = savedBrightnessRef.current;
        savedBrightnessRef.current = null;
        void Brightness.setBrightnessAsync(prev).catch(() => {});
      }
    };
  }, [fullscreenQr]);

  const handleRegenerateQr = async () => {
    if (!ticket) return;
    const orderCode = ticket.orderCode ?? ticket.order?.orderCode;
    if (!orderCode) return;

    setRegenBusy(true);
    try {
      await orderApi.regenerateTicketQr(orderCode, ticket.id, orderToken);
      setRegenModal(false);
      setQrAttempt((prev) => prev + 1);
      showToast('Kode QR diperbarui. Kode QR lama sudah tidak berlaku.', 'success');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setRegenBusy(false);
    }
  };

  const isUnauthorized =
    ticketQuery.error instanceof ApiError &&
    (ticketQuery.error.status === 401 || ticketQuery.error.status === 403);

  const statusInfo = ticket ? mapTicketStatus(ticket.status) : null;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader title="Tiket Digital" subtitle={ticketCode} />

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={ticketQuery.isRefetching}
            onRefresh={() => {
              void ticketQuery.refetch();
              setQrAttempt((a) => a + 1);
            }}
            tintColor={colors.brandPrimary}
          />
        }
      >
        <View style={styles.maxWrap}>
          {ticketQuery.isLoading ? (
            <ListSkeleton count={2} />
          ) : isUnauthorized ? (
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[TYPOGRAPHY.h3, { color: colors.textPrimary }]}>
                Token Akses Diperlukan
              </Text>
              <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>
                Tiket tamu hanya dapat dibuka menggunakan token akses pesanan resmi atau dengan masuk ke akun pemilik pesanan.
              </Text>
              <AppInput
                label="Token Akses Pesanan"
                value={manualToken}
                onChangeText={setManualToken}
                placeholder="Tempel token akses pesanan"
                autoCapitalize="none"
              />
              <AppButton
                label="Buka Tiket"
                onPress={() => {
                  if (manualToken.trim().length >= 10) {
                    setOrderToken(manualToken.trim());
                  }
                }}
                fullWidth
              />
            </View>
          ) : ticketQuery.isError || !ticket ? (
            <ErrorState error={ticketQuery.error} onRetry={() => void ticketQuery.refetch()} />
          ) : (
            <>
              <View style={[styles.eTicket, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <View style={styles.ticketTop}>
                  <View style={styles.topRow}>
                    <Text style={[TYPOGRAPHY.captionMedium, { color: colors.brandPrimary }]}>
                      {ticket.ticketType.name}
                    </Text>
                    {statusInfo ? <StatusBadge label={statusInfo.label} tone={statusInfo.tone} /> : null}
                  </View>

                  <Text style={[TYPOGRAPHY.h2, { color: colors.textPrimary }]}>
                    {ticket.event.title}
                  </Text>

                  <View style={styles.metaLine}>
                    <CalendarDays size={16} color={colors.brandPrimary} strokeWidth={1.9} />
                    <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary, flex: 1 }]}>
                      {formatEventDateTime(ticket.event.startsAt, ticket.event.timezone, locale)}
                    </Text>
                  </View>

                  <View style={styles.metaLine}>
                    <MapPin size={16} color={colors.textSecondary} strokeWidth={1.9} />
                    <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary, flex: 1 }]}>
                      {ticket.event.type === 'ONLINE'
                        ? 'Acara Online'
                        : [ticket.event.venueName, ticket.event.city].filter(Boolean).join(', ')}
                    </Text>
                  </View>

                  <View style={styles.holderGrid}>
                    <View style={styles.holderCell}>
                      <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                        Pemegang Tiket
                      </Text>
                      <Text style={[TYPOGRAPHY.bodyMedium, { color: colors.textPrimary }]}>
                        {ticket.holderName}
                      </Text>
                    </View>
                    <View style={styles.holderCell}>
                      <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                        Kode Tiket
                      </Text>
                      <Text style={[TYPOGRAPHY.bodyMedium, styles.tabular, { color: colors.textPrimary }]}>
                        {ticket.ticketCode}
                      </Text>
                    </View>
                  </View>
                </View>

                <View style={styles.perforationRow}>
                  <View style={[styles.notchLeft, { backgroundColor: colors.background, borderColor: colors.border }]} />
                  <View style={[styles.dashedLine, { borderColor: colors.border }]} />
                  <View style={[styles.notchRight, { backgroundColor: colors.background, borderColor: colors.border }]} />
                </View>

                <View style={styles.qrSection}>
                  {ticket.status === 'CHECKED_IN' ? (
                    <InlineAlert
                      tone="info"
                      title="Tiket Sudah Check-in"
                      message={`Diverifikasi di pintu masuk pada ${formatShortDateTime(ticket.checkedInAt, ticket.event.timezone)}.`}
                    />
                  ) : !qrAllowed ? (
                    <InlineAlert
                      tone="warning"
                      title="QR Tidak Aktif"
                      message="Kode QR hanya tersedia untuk tiket berstatus Berlaku pada acara yang aktif."
                    />
                  ) : qrLoading ? (
                    <View style={[styles.qrFrame, { backgroundColor: colors.qrSurface }]}>
                      <ActivityIndicator size="large" color={colors.brandPrimary} />
                      <Text style={[TYPOGRAPHY.caption, { color: colors.qrInk }]}>
                        Memuat QR dari server...
                      </Text>
                    </View>
                  ) : qrError || !qrUri ? (
                    <View style={styles.qrErrorStack}>
                      <InlineAlert tone="danger" message={qrError ?? t.tickets.offlineQrNotice} />
                      <AppButton
                        label="Muat Ulang QR"
                        variant="outline"
                        size="sm"
                        onPress={() => setQrAttempt((a) => a + 1)}
                      />
                    </View>
                  ) : (
                    <>
                      <View style={[styles.qrFrame, { backgroundColor: colors.qrSurface }]}>
                        <Image
                          source={{ uri: qrUri }}
                          cachePolicy="none"
                          contentFit="contain"
                          accessibilityLabel={`Kode QR tiket ${ticket.ticketCode}`}
                          style={styles.qrImage}
                        />
                      </View>
                      <Text style={[TYPOGRAPHY.caption, styles.qrHint, { color: colors.textSecondary }]}>
                        Tunjukkan QR ini kepada petugas di pintu masuk acara.
                      </Text>
                      <View style={styles.qrActions}>
                        <AppButton
                          label={t.tickets.fullscreenQrCta}
                          icon={<Maximize2 size={16} color={colors.brandForeground} strokeWidth={2} />}
                          onPress={() => setFullscreenQr(true)}
                          style={styles.half}
                        />
                        <AppButton
                          label={t.tickets.regenerateQrCta}
                          variant="outline"
                          icon={<RefreshCw size={16} color={colors.textPrimary} strokeWidth={1.9} />}
                          onPress={() => setRegenModal(true)}
                          style={styles.half}
                        />
                      </View>
                    </>
                  )}
                </View>
              </View>
            </>
          )}
        </View>
      </ScrollView>

      <Modal
        visible={fullscreenQr}
        animationType="slide"
        onRequestClose={() => setFullscreenQr(false)}
        statusBarTranslucent
      >
        <View style={styles.fullscreenModal}>
          <View style={styles.fullscreenHeader}>
            <Text style={[TYPOGRAPHY.h3, { color: '#101828', flex: 1 }]} numberOfLines={1}>
              {ticket?.event.title}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Tutup layar penuh QR"
              onPress={() => setFullscreenQr(false)}
              style={styles.fullscreenClose}
            >
              <X size={24} color="#101828" strokeWidth={2} />
            </Pressable>
          </View>
          <View style={styles.fullscreenBody}>
            {qrUri ? (
              <Image
                source={{ uri: qrUri }}
                cachePolicy="none"
                contentFit="contain"
                style={styles.fullscreenQrImg}
              />
            ) : null}
            <Text style={[TYPOGRAPHY.h2, styles.tabular, { color: '#101828' }]}>
              {ticket?.ticketCode}
            </Text>
            <Text style={[TYPOGRAPHY.body, { color: '#526074' }]}>
              {ticket?.holderName} • {ticket?.ticketType.name}
            </Text>
          </View>
        </View>
      </Modal>

      <BottomSheetModal
        visible={regenModal}
        title={t.tickets.regenerateConfirmTitle}
        onClose={() => setRegenModal(false)}
        footer={
          <View style={styles.qrActions}>
            <AppButton
              label="Batal"
              variant="outline"
              onPress={() => setRegenModal(false)}
              style={styles.half}
            />
            <AppButton
              label="Ya, Perbarui QR"
              variant="danger"
              loading={regenBusy}
              onPress={() => void handleRegenerateQr()}
              style={styles.half}
            />
          </View>
        }
      >
        <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>
          {t.tickets.regenerateConfirmDesc}
        </Text>
      </BottomSheetModal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { padding: SPACING.base, paddingBottom: SPACING.xxxl },
  maxWrap: { width: '100%', maxWidth: LAYOUT.maxContentWidth, alignSelf: 'center', gap: SPACING.base },
  card: {
    padding: SPACING.base,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    gap: SPACING.md,
  },
  eTicket: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    overflow: 'hidden',
  },
  ticketTop: {
    padding: SPACING.lg,
    gap: SPACING.sm,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  metaLine: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  holderGrid: {
    flexDirection: 'row',
    gap: SPACING.base,
    marginTop: SPACING.sm,
  },
  holderCell: { flex: 1, gap: 2 },
  perforationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 24,
    position: 'relative',
  },
  notchLeft: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1,
    marginLeft: -10,
  },
  notchRight: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1,
    marginRight: -10,
  },
  dashedLine: {
    flex: 1,
    borderTopWidth: 1.5,
    borderStyle: 'dashed',
    marginHorizontal: 6,
  },
  qrSection: {
    padding: SPACING.lg,
    alignItems: 'center',
    gap: SPACING.md,
  },
  qrFrame: {
    padding: SPACING.lg,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    borderColor: '#E1E5EC',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 256,
    minHeight: 256,
    gap: SPACING.sm,
  },
  qrImage: {
    width: 224,
    height: 224,
  },
  qrHint: { textAlign: 'center' },
  qrErrorStack: { width: '100%', gap: SPACING.sm, alignItems: 'center' },
  qrActions: { flexDirection: 'row', gap: SPACING.sm, width: '100%' },
  half: { flex: 1 },
  tabular: { fontVariant: ['tabular-nums'] },
  fullscreenModal: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    paddingTop: 56,
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.xl,
  },
  fullscreenHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  fullscreenClose: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullscreenBody: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.md,
  },
  fullscreenQrImg: {
    width: 300,
    height: 300,
  },
});
