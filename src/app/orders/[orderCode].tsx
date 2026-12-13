import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Linking,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as Clipboard from 'expo-clipboard';
import {
  ArrowLeftRight,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  RefreshCw,
  Ticket as TicketIcon,
} from 'lucide-react-native';
import { ApiError, getErrorMessage } from '@/api/client';
import { accountApi, orderApi } from '@/api/endpoints';
import type { DirectPaymentChannel, PaymentInstructions } from '@/api/types';
import { useAuth } from '@/auth/auth-context';
import { getGuestOrderToken, saveGuestOrderAccess } from '@/auth/storage';
import { createIdempotencyKey } from '@/store/checkout-draft';
import { useAppTheme } from '@/design/theme';
import { useI18n } from '@/i18n';
import { useToast } from '@/store/toast';
import { FONT_FAMILY, LAYOUT, SPACING, TYPOGRAPHY } from '@/design/tokens';
import {
  formatCountdown,
  formatEventDateTime,
  formatIdr,
  formatIdrNumeric,
  mapOrderStatus,
  mapPaymentStatus,
  mapTicketStatus,
} from '@/utils/format';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import {
  PAYMENT_CHANNELS,
  PaymentMethodLogo,
  formatPaymentMethodLabel,
  getChannelMeta,
} from '@/components/ui/PaymentMethodLogo';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { ErrorState, InlineAlert, ListSkeleton } from '@/components/ui/ScreenState';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { StepCircleBar } from '@/components/ui/StepCircleBar';

export default function OrderStatusScreen() {
  const params = useLocalSearchParams<{ orderCode: string; token?: string }>();
  const orderCode = params.orderCode?.trim().toUpperCase() ?? '';
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { colors, resolvedScheme } = useAppTheme();
  const { locale, t } = useI18n();
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();

  const [orderToken, setOrderToken] = useState<string | null>(null);
  const [tokenLoaded, setTokenLoaded] = useState(false);
  const [appActive, setAppActive] = useState(true);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [selectingChannel, setSelectingChannel] = useState<DirectPaymentChannel | null>(null);
  const [pickingMethod, setPickingMethod] = useState(false);
  const [activeInstructions, setActiveInstructions] = useState<PaymentInstructions | null>(null);
  const [syncBusy, setSyncBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const zeroQueriedRef = useRef(false);

  const [refundSheet, setRefundSheet] = useState(false);
  const [refundReason, setRefundReason] = useState('');
  const [refundSubmitting, setRefundSubmitting] = useState(false);
  const [refundError, setRefundError] = useState<string | null>(null);
  const refundIdempotencyRef = useRef(createIdempotencyKey());

  useEffect(() => {
    let active = true;
    const resolveToken = async () => {
      if (params.token) {
        const clean = params.token.trim();
        await saveGuestOrderAccess(orderCode, clean, 'Pesanan Gofest');
        if (active) {
          setOrderToken(clean);
          setTokenLoaded(true);
        }
        router.setParams({ token: undefined as unknown as string });
        return;
      }
      const stored = await getGuestOrderToken(orderCode);
      if (active) {
        setOrderToken(stored);
        setTokenLoaded(true);
      }
    };
    void resolveToken();
    return () => {
      active = false;
    };
  }, [orderCode, params.token, router]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      setAppActive(state === 'active');
    });
    return () => sub.remove();
  }, []);

  const statusQuery = useQuery({
    queryKey: ['order', 'status', orderCode, orderToken],
    queryFn: () => orderApi.getStatus(orderCode, orderToken),
    enabled: Boolean(orderCode) && tokenLoaded,
    refetchInterval: (query) => {
      const currentOrder = query.state.data?.order;
      if (!appActive || !currentOrder || currentOrder.status !== 'PENDING_PAYMENT') {
        return false;
      }
      return 15_000;
    },
  });

  const order = statusQuery.data?.order ?? null;
  const paymentProvider = statusQuery.data?.paymentProvider ?? 'xendit';
  const serverTime = statusQuery.data?.serverTime;
  const dataUpdatedAt = statusQuery.dataUpdatedAt;

  const serverOffsetMs =
    serverTime && dataUpdatedAt > 0
      ? new Date(serverTime).getTime() - dataUpdatedAt
      : 0;

  useEffect(() => {
    if (order?.status !== 'PENDING_PAYMENT') return;
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, [order?.status]);

  const expiresAtIso = activeInstructions?.expiresAt ?? order?.expiresAt ?? null;
  const remainingMs = useMemo(() => {
    if (!expiresAtIso) return 0;
    return Math.max(0, new Date(expiresAtIso).getTime() - (nowMs + serverOffsetMs));
  }, [expiresAtIso, nowMs, serverOffsetMs]);

  useEffect(() => {
    if (order?.status === 'PENDING_PAYMENT' && remainingMs === 0 && !zeroQueriedRef.current) {
      zeroQueriedRef.current = true;
      void statusQuery.refetch();
    }
  }, [order?.status, remainingMs, statusQuery]);

  const handleSyncPayment = useCallback(async () => {
    setActionError(null);
    setSyncBusy(true);
    try {
      const res = await orderApi.syncPayment(orderCode, orderToken);
      await statusQuery.refetch();
      await queryClient.invalidateQueries({ queryKey: ['account'] });
      if (res.order.status === 'PAID') {
        showToast('Pembayaran berhasil! Tiket kamu sudah aktif.', 'success');
      } else {
        showToast('Pembayaran belum masuk. Selesaikan pembayaran terlebih dahulu.', 'info');
      }
    } catch (err) {
      setActionError(getErrorMessage(err));
    } finally {
      setSyncBusy(false);
    }
  }, [orderCode, orderToken, queryClient, showToast, statusQuery]);

  const handleSelectChannel = async (channelCode: DirectPaymentChannel) => {
    setActionError(null);
    setSelectingChannel(channelCode);
    try {
      const session = await orderApi.createPaymentSession(orderCode, orderToken, channelCode);
      if (session.alreadyPaid) {
        await statusQuery.refetch();
        await queryClient.invalidateQueries({ queryKey: ['account'] });
        showToast('Pembayaran berhasil! Tiket kamu sudah aktif.', 'success');
        return;
      }
      if (session.paymentInstructions) {
        setActiveInstructions(session.paymentInstructions);
        setPickingMethod(false);
      }
      await statusQuery.refetch();
    } catch (err) {
      setActionError(getErrorMessage(err));
    } finally {
      setSelectingChannel(null);
    }
  };

  const handleSimulateMockPay = async () => {
    setActionError(null);
    setSelectingChannel('QRIS');
    try {
      await orderApi.mockPay(orderCode, orderToken);
      await statusQuery.refetch();
      await queryClient.invalidateQueries({ queryKey: ['account'] });
      showToast('Pembayaran berhasil! Tiket kamu sudah aktif.', 'success');
    } catch (err) {
      setActionError(getErrorMessage(err));
    } finally {
      setSelectingChannel(null);
    }
  };

  const handleRefund = async () => {
    setRefundError(null);
    if (!order) return;
    if (refundReason.trim().length < 5) {
      setRefundError('Alasan pengembalian dana minimal 5 karakter.');
      return;
    }
    setRefundSubmitting(true);
    try {
      await accountApi.requestRefund({
        orderId: order.id,
        ticketAmount: Math.max(0, order.subtotal - order.discount),
        feeAmount: order.platformFee,
        reason: refundReason.trim(),
        idempotencyKey: refundIdempotencyRef.current,
      });
      refundIdempotencyRef.current = createIdempotencyKey();
      setRefundSheet(false);
      setRefundReason('');
      await statusQuery.refetch();
      showToast('Permintaan pengembalian dana berhasil dikirim.', 'success');
    } catch (err) {
      setRefundError(getErrorMessage(err));
    } finally {
      setRefundSubmitting(false);
    }
  };

  const isUnauthorized =
    statusQuery.error instanceof ApiError &&
    (statusQuery.error.status === 401 || statusQuery.error.status === 403);

  const orderStatusInfo = order ? mapOrderStatus(order.status) : null;
  const paymentStatusInfo = order?.payment ? mapPaymentStatus(order.payment.status) : null;
  const canShowTickets =
    order && ['PAID', 'PARTIALLY_REFUNDED', 'REFUND_PENDING'].includes(order.status);

  const shownInstructions =
    order?.status === 'PENDING_PAYMENT' && !pickingMethod
      ? (activeInstructions ?? order.paymentInstructions ?? null)
      : null;

  const activeChannelMeta = getChannelMeta(shownInstructions?.channelCode);
  const humanPaymentMethod = formatPaymentMethodLabel(order?.payment?.method);
  const qrisChannels = PAYMENT_CHANNELS.filter((c) => c.group === 'qris');
  const vaChannels = PAYMENT_CHANNELS.filter((c) => c.group === 'va');

  const cardSurfaceStyle = {
    backgroundColor: colors.surface,
    borderColor: resolvedScheme === 'dark' ? colors.border : 'rgba(20, 33, 70, 0.06)',
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader
        title={
          order?.status === 'PENDING_PAYMENT'
            ? shownInstructions
              ? 'Selesaikan Pembayaran'
              : 'Pilih Metode Pembayaran'
            : t.order.title
        }
        subtitle={orderCode}
      />

      {order?.status === 'PENDING_PAYMENT' ? (
        <View style={styles.stepWrap}>
          <StepCircleBar
            total={4}
            current={shownInstructions ? 4 : 3}
            onSelectStep={(s) => {
              if (s === 3 && shownInstructions) setPickingMethod(true);
            }}
          />
        </View>
      ) : null}

      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: Math.max(insets.bottom, SPACING.lg) + 36 },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={statusQuery.isRefetching}
            onRefresh={() => void statusQuery.refetch()}
            tintColor={colors.brandPrimary}
          />
        }
      >
        <View style={styles.maxWrap}>
          {statusQuery.isLoading ? (
            <ListSkeleton count={2} />
          ) : isUnauthorized ? (
            <View style={[styles.card, cardSurfaceStyle]}>
              <Text style={[TYPOGRAPHY.h2, { color: colors.textPrimary }]}>
                Masuk untuk melihat pesanan ini
              </Text>
              <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>
                Pesanan ini terhubung ke akun Gofest pemiliknya. Silakan masuk terlebih dahulu.
              </Text>
              <AppButton
                label="Masuk ke Akun"
                onPress={() => router.push('/auth/login')}
                fullWidth
              />
            </View>
          ) : statusQuery.isError || !order ? (
            <ErrorState error={statusQuery.error} onRetry={() => void statusQuery.refetch()} />
          ) : (
            <>
              {/* Order Brief Card */}
              <View style={[styles.card, cardSurfaceStyle]}>
                <View style={styles.topRow}>
                  <View style={styles.codeBlock}>
                    <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                      {t.order.orderCodeLabel}
                    </Text>
                    <View style={styles.codeCopyRow}>
                      <Text
                        style={[TYPOGRAPHY.h3, styles.tabular, { color: colors.textPrimary }]}
                        numberOfLines={1}
                      >
                        {order.orderCode}
                      </Text>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Salin kode pesanan"
                        onPress={async () => {
                          await Clipboard.setStringAsync(order.orderCode);
                          showToast('Kode pesanan disalin.', 'info');
                        }}
                        style={styles.copyIconBtn}
                      >
                        <Copy size={15} color={colors.brandPrimary} strokeWidth={2} />
                      </Pressable>
                    </View>
                  </View>
                  {orderStatusInfo ? (
                    <StatusBadge label={orderStatusInfo.label} tone={orderStatusInfo.tone} />
                  ) : null}
                </View>

                <View style={[styles.hairline, { backgroundColor: colors.border }]} />

                <Text style={[TYPOGRAPHY.h3, { color: colors.textPrimary }]}>
                  {order.event.title}
                </Text>
                <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                  {formatEventDateTime(order.event.startsAt, order.event.timezone, locale)}
                  {order.event.venueName ? ` • ${order.event.venueName}` : ''}
                </Text>
              </View>

              {actionError ? <InlineAlert tone="danger" message={actionError} /> : null}

              {/* PENDING PAYMENT: Method Selection OR Active QRIS / Bank VA Instructions */}
              {order.status === 'PENDING_PAYMENT' ? (
                <>
                  {/* Countdown & Total Banner */}
                  <View style={[styles.timerBanner, cardSurfaceStyle]}>
                    <View style={styles.timerLeft}>
                      <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                        Total Pembayaran
                      </Text>
                      <Text style={[styles.totalBig, { color: colors.textPrimary }]}>
                        {formatIdrNumeric(order.total)}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.countdownBadge,
                        { backgroundColor: colors.warningBg },
                      ]}
                    >
                      <Clock size={14} color={colors.warning} strokeWidth={2.2} />
                      <Text style={[styles.countdownText, { color: colors.warning }]}>
                        {formatCountdown(remainingMs)}
                      </Text>
                    </View>
                  </View>

                  {paymentProvider === 'mock' ? (
                    <View style={[styles.card, cardSurfaceStyle]}>
                      <Text style={[TYPOGRAPHY.h3, { color: colors.textPrimary }]}>
                        Simulasi Pembayaran
                      </Text>
                      <AppButton
                        label="Bayar Sekarang"
                        loading={Boolean(selectingChannel)}
                        onPress={() => void handleSimulateMockPay()}
                        fullWidth
                      />
                    </View>
                  ) : shownInstructions ? (
                    /* LIVE QRIS OR BANK VIRTUAL ACCOUNT INSTRUCTION CARD */
                    <View style={[styles.card, cardSurfaceStyle]}>
                      <View style={styles.methodActiveHeader}>
                        <View style={styles.methodActiveLeft}>
                          <PaymentMethodLogo channelCode={shownInstructions.channelCode} size="md" />
                          <View style={styles.flex}>
                            <Text style={[TYPOGRAPHY.h3, { color: colors.textPrimary }]}>
                              {activeChannelMeta?.name ?? 'Pembayaran'}
                            </Text>
                            <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                              {shownInstructions.type === 'QRIS'
                                ? 'Scan QR pakai e-wallet atau m-banking'
                                : 'Transfer ke Nomor Virtual Account'}
                            </Text>
                          </View>
                        </View>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => setPickingMethod(true)}
                          style={({ pressed }) => [
                            styles.switchBtn,
                            {
                              backgroundColor: colors.surfaceSubtle,
                              opacity: pressed ? 0.78 : 1,
                            },
                            Platform.OS === 'web'
                              ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                              : undefined,
                          ]}
                        >
                          <ArrowLeftRight size={14} color={colors.brandPrimary} strokeWidth={2.1} />
                          <Text style={[TYPOGRAPHY.captionMedium, { color: colors.brandPrimary }]}>
                            Ganti
                          </Text>
                        </Pressable>
                      </View>

                      <View style={[styles.hairline, { backgroundColor: colors.border }]} />

                      {shownInstructions.type === 'QRIS' ? (
                        <View style={styles.qrBlock}>
                          <View style={styles.qrFrame}>
                            {shownInstructions.qrImageDataUri ? (
                              <Image
                                source={{ uri: shownInstructions.qrImageDataUri }}
                                style={styles.qrImage}
                                contentFit="contain"
                                accessibilityLabel="Kode QRIS Pembayaran"
                              />
                            ) : (
                              <ActivityIndicator color={colors.brandPrimary} />
                            )}
                          </View>
                          <Text
                            style={[
                              TYPOGRAPHY.caption,
                              { color: colors.textSecondary, textAlign: 'center', maxWidth: 270 },
                            ]}
                          >
                            Scan QRIS di atas menggunakan GoPay, OVO, DANA, ShopeePay, BCA, Mandiri, atau bank lainnya.
                          </Text>
                        </View>
                      ) : (
                        <View style={styles.vaBlock}>
                          <View
                            style={[
                              styles.vaBox,
                              {
                                backgroundColor: colors.surfaceSubtle,
                                borderColor: colors.border,
                              },
                            ]}
                          >
                            <View style={styles.vaLabelRow}>
                              <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                                Nomor Virtual Account
                              </Text>
                              {shownInstructions.accountHolderName ? (
                                <Text style={[TYPOGRAPHY.captionMedium, { color: colors.textSecondary }]}>
                                  {shownInstructions.accountHolderName}
                                </Text>
                              ) : null}
                            </View>
                            <View style={styles.vaNumberRow}>
                              <Text
                                style={[styles.vaNumber, { color: colors.textPrimary }]}
                                selectable
                              >
                                {shownInstructions.virtualAccountNumber}
                              </Text>
                              <Pressable
                                accessibilityRole="button"
                                accessibilityLabel="Salin nomor virtual account"
                                onPress={async () => {
                                  if (!shownInstructions.virtualAccountNumber) return;
                                  await Clipboard.setStringAsync(
                                    shownInstructions.virtualAccountNumber,
                                  );
                                  showToast('Nomor Virtual Account disalin.', 'success');
                                }}
                                style={({ pressed }) => [
                                  styles.copyPill,
                                  {
                                    backgroundColor: colors.brandPrimary,
                                    opacity: pressed ? 0.86 : 1,
                                  },
                                  Platform.OS === 'web'
                                    ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                                    : undefined,
                                ]}
                              >
                                <Copy size={14} color="#FFFFFF" strokeWidth={2.2} />
                                <Text style={styles.copyPillText}>Salin</Text>
                              </Pressable>
                            </View>
                          </View>

                          <View
                            style={[
                              styles.vaBox,
                              {
                                backgroundColor: colors.surfaceSubtle,
                                borderColor: colors.border,
                              },
                            ]}
                          >
                            <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                              Nominal Transfer
                            </Text>
                            <View style={styles.vaNumberRow}>
                              <Text style={[styles.vaAmount, { color: colors.brandPrimary }]}>
                                {formatIdrNumeric(order.total)}
                              </Text>
                              <Pressable
                                accessibilityRole="button"
                                accessibilityLabel="Salin nominal transfer"
                                onPress={async () => {
                                  await Clipboard.setStringAsync(String(order.total));
                                  showToast('Nominal pembayaran disalin.', 'info');
                                }}
                                style={({ pressed }) => [
                                  styles.copyGhostPill,
                                  {
                                    borderColor: colors.border,
                                    backgroundColor: colors.surface,
                                    opacity: pressed ? 0.8 : 1,
                                  },
                                  Platform.OS === 'web'
                                    ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                                    : undefined,
                                ]}
                              >
                                <Copy size={13} color={colors.textPrimary} strokeWidth={2} />
                                <Text style={[TYPOGRAPHY.captionMedium, { color: colors.textPrimary }]}>
                                  Salin
                                </Text>
                              </Pressable>
                            </View>
                          </View>
                        </View>
                      )}

                      <AppButton
                        label={t.order.checkStatusCta}
                        icon={<RefreshCw size={16} color="#FFFFFF" strokeWidth={2.1} />}
                        loading={syncBusy}
                        onPress={() => void handleSyncPayment()}
                        fullWidth
                      />
                    </View>
                  ) : (
                    /* IN-APP PAYMENT METHOD SELECTOR WITH LOGOS */
                    <View style={styles.methodGroups}>
                      {/* QRIS Section */}
                      <View style={styles.groupBlock}>
                        <Text
                          style={[
                            TYPOGRAPHY.captionMedium,
                            styles.groupHeading,
                            { color: colors.textSecondary },
                          ]}
                        >
                          QRIS INSTAN
                        </Text>
                        <View style={[styles.methodListCard, cardSurfaceStyle]}>
                          {qrisChannels.map((channel) => {
                            const busy = selectingChannel === channel.code;
                            return (
                              <Pressable
                                key={channel.code}
                                accessibilityRole="button"
                                accessibilityLabel={`Bayar dengan ${channel.name}`}
                                disabled={Boolean(selectingChannel)}
                                onPress={() => void handleSelectChannel(channel.code)}
                                style={({ pressed }) => [
                                  styles.methodRow,
                                  {
                                    backgroundColor: pressed ? colors.surfaceSubtle : 'transparent',
                                    opacity: selectingChannel && !busy ? 0.55 : 1,
                                  },
                                  Platform.OS === 'web'
                                    ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                                    : undefined,
                                ]}
                              >
                                <PaymentMethodLogo channelCode={channel.code} />
                                <View style={styles.methodText}>
                                  <Text style={[TYPOGRAPHY.bodyMedium, { color: colors.textPrimary }]}>
                                    {channel.name}
                                  </Text>
                                  <Text
                                    style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}
                                    numberOfLines={1}
                                  >
                                    {channel.subtitle}
                                  </Text>
                                </View>
                                {busy ? (
                                  <ActivityIndicator size="small" color={colors.brandPrimary} />
                                ) : (
                                  <ChevronRight size={18} color={colors.textSecondary} strokeWidth={2} />
                                )}
                              </Pressable>
                            );
                          })}
                        </View>
                      </View>

                      {/* Virtual Account Bank Section */}
                      <View style={styles.groupBlock}>
                        <Text
                          style={[
                            TYPOGRAPHY.captionMedium,
                            styles.groupHeading,
                            { color: colors.textSecondary },
                          ]}
                        >
                          VIRTUAL ACCOUNT BANK
                        </Text>
                        <View style={[styles.methodListCard, cardSurfaceStyle]}>
                          {vaChannels.map((channel, idx) => {
                            const busy = selectingChannel === channel.code;
                            const isLast = idx === vaChannels.length - 1;
                            return (
                              <Pressable
                                key={channel.code}
                                accessibilityRole="button"
                                accessibilityLabel={`Bayar dengan ${channel.name}`}
                                disabled={Boolean(selectingChannel)}
                                onPress={() => void handleSelectChannel(channel.code)}
                                style={({ pressed }) => [
                                  styles.methodRow,
                                  !isLast && {
                                    borderBottomWidth: StyleSheet.hairlineWidth,
                                    borderBottomColor: colors.border,
                                  },
                                  {
                                    backgroundColor: pressed ? colors.surfaceSubtle : 'transparent',
                                    opacity: selectingChannel && !busy ? 0.55 : 1,
                                  },
                                  Platform.OS === 'web'
                                    ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                                    : undefined,
                                ]}
                              >
                                <PaymentMethodLogo channelCode={channel.code} />
                                <View style={styles.methodText}>
                                  <Text style={[TYPOGRAPHY.bodyMedium, { color: colors.textPrimary }]}>
                                    {channel.name}
                                  </Text>
                                  <Text
                                    style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}
                                    numberOfLines={1}
                                  >
                                    {channel.subtitle}
                                  </Text>
                                </View>
                                {busy ? (
                                  <ActivityIndicator size="small" color={colors.brandPrimary} />
                                ) : (
                                  <ChevronRight size={18} color={colors.textSecondary} strokeWidth={2} />
                                )}
                              </Pressable>
                            );
                          })}
                        </View>
                      </View>
                    </View>
                  )}
                </>
              ) : null}

              {order.status === 'PAYMENT_REVIEW' ? (
                <InlineAlert
                  tone="warning"
                  title="Pembayaran Sedang Diperiksa"
                  message="Pembayaran kamu sedang diverifikasi. Mohon tunggu beberapa saat."
                />
              ) : null}

              {order.status === 'EXPIRED' || order.status === 'CANCELLED' ? (
                <View style={[styles.card, cardSurfaceStyle]}>
                  <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>
                    {order.status === 'EXPIRED'
                      ? 'Waktu pembayaran sudah habis. Kamu bisa memesan tiket lagi.'
                      : 'Pesanan ini sudah dibatalkan.'}
                  </Text>
                  <AppButton
                    label={t.order.reorderCta}
                    onPress={() =>
                      router.push({ pathname: '/events/[slug]', params: { slug: order.event.slug } })
                    }
                    fullWidth
                  />
                </View>
              ) : null}

              {order.status === 'REFUND_PENDING' ? (
                <InlineAlert
                  tone="warning"
                  title="Pengembalian Dana Diproses"
                  message="Permintaan pengembalian dana kamu sedang ditinjau."
                />
              ) : null}

              {order.status === 'REFUNDED' ? (
                <InlineAlert
                  tone="info"
                  title="Dana Dikembalikan"
                  message="Pengembalian dana untuk pesanan ini sudah selesai."
                />
              ) : null}

              {/* Digital Tickets */}
              {canShowTickets ? (
                <View style={[styles.card, cardSurfaceStyle]}>
                  <View style={styles.topRow}>
                    <View style={styles.codeCopyRow}>
                      <CheckCircle2 size={20} color={colors.success} strokeWidth={2.1} />
                      <Text style={[TYPOGRAPHY.h3, { color: colors.textPrimary }]}>
                        Tiket Digital ({order.tickets.length})
                      </Text>
                    </View>
                  </View>

                  {order.event.type === 'ONLINE' && order.event.onlineAccessUrl ? (
                    <View
                      style={[
                        styles.onlineBox,
                        { backgroundColor: colors.brandSoft, borderColor: colors.brandPrimary },
                      ]}
                    >
                      <Text style={[TYPOGRAPHY.label, { color: colors.brandPrimary }]}>
                        Akses Acara Online
                      </Text>
                      {order.event.onlineAccessNote ? (
                        <Text style={[TYPOGRAPHY.caption, { color: colors.textPrimary }]}>
                          {order.event.onlineAccessNote}
                        </Text>
                      ) : null}
                      <AppButton
                        label="Buka Tautan Acara"
                        size="sm"
                        onPress={() => {
                          if (order.event.onlineAccessUrl) {
                            void Linking.openURL(order.event.onlineAccessUrl).catch(() => {});
                          }
                        }}
                      />
                    </View>
                  ) : null}

                  {order.tickets.length === 0 ? (
                    <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>
                      Tiket sedang disiapkan. Tarik layar ke bawah untuk memuat ulang.
                    </Text>
                  ) : (
                    order.tickets.map((ticket) => {
                      const tStatus = mapTicketStatus(ticket.status);
                      return (
                        <Pressable
                          key={ticket.id}
                          accessibilityRole="button"
                          onPress={() =>
                            router.push({
                              pathname: '/tickets/[ticketCode]',
                              params: orderToken
                                ? { ticketCode: ticket.ticketCode, token: orderToken }
                                : { ticketCode: ticket.ticketCode },
                            })
                          }
                          style={[
                            styles.ticketLinkRow,
                            { backgroundColor: colors.background, borderColor: colors.border },
                          ]}
                        >
                          <TicketIcon size={20} color={colors.brandPrimary} strokeWidth={1.9} />
                          <View style={styles.flex}>
                            <Text style={[TYPOGRAPHY.bodyMedium, { color: colors.textPrimary }]}>
                              {ticket.holderName}
                            </Text>
                            <Text
                              style={[TYPOGRAPHY.caption, styles.tabular, { color: colors.textSecondary }]}
                            >
                              {ticket.ticketCode}
                            </Text>
                          </View>
                          <StatusBadge label={tStatus.label} tone={tStatus.tone} />
                        </Pressable>
                      );
                    })
                  )}
                </View>
              ) : null}

              {/* Transaction Breakdown — ZERO raw provider enum strings */}
              <View style={[styles.card, cardSurfaceStyle]}>
                <Text style={[TYPOGRAPHY.h3, { color: colors.textPrimary }]}>
                  Rincian Transaksi
                </Text>
                {order.items.map((item) => (
                  <View key={item.id} style={styles.summaryRow}>
                    <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary, flex: 1 }]}>
                      {item.ticketNameSnapshot} x {item.quantity}
                    </Text>
                    <Text style={[TYPOGRAPHY.bodyMedium, styles.tabular, { color: colors.textPrimary }]}>
                      {formatIdrNumeric(item.lineTotal)}
                    </Text>
                  </View>
                ))}
                <View style={[styles.hairline, { backgroundColor: colors.border }]} />
                <View style={styles.summaryRow}>
                  <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>Subtotal</Text>
                  <Text style={[TYPOGRAPHY.body, styles.tabular, { color: colors.textPrimary }]}>
                    {formatIdrNumeric(order.subtotal)}
                  </Text>
                </View>
                {order.discount > 0 ? (
                  <View style={styles.summaryRow}>
                    <Text style={[TYPOGRAPHY.body, { color: colors.success }]}>Diskon</Text>
                    <Text style={[TYPOGRAPHY.body, styles.tabular, { color: colors.success }]}>
                      -{formatIdrNumeric(order.discount)}
                    </Text>
                  </View>
                ) : null}
                <View style={styles.summaryRow}>
                  <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>Biaya Layanan</Text>
                  <Text style={[TYPOGRAPHY.body, styles.tabular, { color: colors.textPrimary }]}>
                    {formatIdrNumeric(order.platformFee)}
                  </Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={[TYPOGRAPHY.h3, { color: colors.textPrimary }]}>Total</Text>
                  <Text style={[TYPOGRAPHY.h3, styles.tabular, { color: colors.brandPrimary }]}>
                    {formatIdr(order.total, t.common.free)}
                  </Text>
                </View>
                {humanPaymentMethod ? (
                  <View style={styles.summaryRow}>
                    <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                      Metode Pembayaran
                    </Text>
                    <Text style={[TYPOGRAPHY.captionMedium, { color: colors.textPrimary }]}>
                      {humanPaymentMethod}
                    </Text>
                  </View>
                ) : null}
                {paymentStatusInfo ? (
                  <View style={styles.summaryRow}>
                    <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                      Status Pembayaran
                    </Text>
                    <StatusBadge
                      label={
                        order.status === 'PENDING_PAYMENT'
                          ? 'Menunggu Pembayaran'
                          : paymentStatusInfo.label
                      }
                      tone={paymentStatusInfo.tone}
                    />
                  </View>
                ) : null}
              </View>

              {isAuthenticated &&
              order.total > 0 &&
              (order.status === 'PAID' || order.status === 'PARTIALLY_REFUNDED') ? (
                <AppButton
                  label={t.order.requestRefundCta}
                  variant="outline"
                  onPress={() => {
                    setRefundError(null);
                    setRefundSheet(true);
                  }}
                  fullWidth
                />
              ) : null}
            </>
          )}
        </View>
      </ScrollView>

      <BottomSheetModal
        visible={refundSheet}
        title="Ajukan Pengembalian Dana"
        onClose={() => setRefundSheet(false)}
        footer={
          <View style={styles.footerRow}>
            <AppButton
              label="Batal"
              variant="outline"
              onPress={() => setRefundSheet(false)}
              style={styles.half}
            />
            <AppButton
              label="Kirim Permintaan"
              loading={refundSubmitting}
              onPress={() => void handleRefund()}
              style={styles.half}
            />
          </View>
        }
      >
        <View style={styles.paymentStack}>
          {refundError ? <InlineAlert tone="danger" message={refundError} /> : null}
          <AppInput
            label="Alasan Pengembalian Dana"
            value={refundReason}
            onChangeText={setRefundReason}
            placeholder="Jelaskan alasan pengajuan pengembalian dana"
            multiline
            numberOfLines={3}
            required
          />
        </View>
      </BottomSheetModal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  stepWrap: {
    paddingHorizontal: SPACING.base,
    paddingBottom: SPACING.xs,
  },
  scroll: {
    padding: SPACING.base,
  },
  maxWrap: {
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    alignSelf: 'center',
    gap: SPACING.base,
  },
  card: {
    padding: SPACING.lg,
    borderRadius: 24,
    borderWidth: 1,
    gap: SPACING.md,
    shadowColor: '#142146',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 18,
    elevation: 4,
  },
  timerBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: SPACING.lg,
    borderRadius: 24,
    borderWidth: 1,
    gap: SPACING.md,
    shadowColor: '#142146',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 18,
    elevation: 4,
  },
  timerLeft: {
    gap: 2,
    flex: 1,
  },
  totalBig: {
    fontFamily: FONT_FAMILY.extrabold,
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
  },
  countdownBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  countdownText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 15,
    fontVariant: ['tabular-nums'],
  },
  methodGroups: {
    gap: SPACING.lg,
  },
  groupBlock: {
    gap: SPACING.sm,
  },
  groupHeading: {
    paddingHorizontal: 6,
    letterSpacing: 0.7,
  },
  methodListCard: {
    borderRadius: 24,
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: '#142146',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.05,
    shadowRadius: 16,
    elevation: 3,
  },
  methodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingHorizontal: SPACING.base,
    paddingVertical: 14,
    minHeight: 68,
  },
  methodText: {
    flex: 1,
    gap: 2,
  },
  methodActiveHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  methodActiveLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    flex: 1,
  },
  switchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  qrBlock: {
    alignItems: 'center',
    gap: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  qrFrame: {
    width: 244,
    height: 244,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    padding: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E4E8F0',
    shadowColor: '#142146',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 4,
  },
  qrImage: {
    width: 214,
    height: 214,
  },
  vaBlock: {
    gap: SPACING.md,
  },
  vaBox: {
    borderRadius: 18,
    borderWidth: 1,
    padding: SPACING.base,
    gap: 8,
  },
  vaLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  vaNumberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  vaNumber: {
    fontFamily: FONT_FAMILY.extrabold,
    fontSize: 20,
    lineHeight: 26,
    letterSpacing: 1,
    fontVariant: ['tabular-nums'],
    flex: 1,
  },
  vaAmount: {
    fontFamily: FONT_FAMILY.extrabold,
    fontSize: 19,
    lineHeight: 24,
    fontVariant: ['tabular-nums'],
    flex: 1,
  },
  copyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
  },
  copyPillText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 13,
    color: '#FFFFFF',
  },
  copyGhostPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  codeBlock: { flex: 1, gap: 2 },
  codeCopyRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  copyIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hairline: { height: StyleSheet.hairlineWidth },
  paymentStack: { gap: SPACING.md },
  onlineBox: {
    padding: SPACING.md,
    borderRadius: 16,
    borderWidth: 1,
    gap: SPACING.sm,
  },
  ticketLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    padding: SPACING.md,
    borderRadius: 18,
    borderWidth: 1,
    minHeight: 62,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  footerRow: { flexDirection: 'row', gap: SPACING.sm },
  half: { flex: 1 },
  tabular: { fontVariant: ['tabular-nums'] },
});
