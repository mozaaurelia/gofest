import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import Animated, { SlideInLeft, SlideInRight } from 'react-native-reanimated';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Minus,
  Plus,
  Tag,
} from 'lucide-react-native';
import {
  IDENTITY_LABELS,
  IDENTITY_TYPES,
  createOrderSchema,
} from '@gofest/shared';
import { ApiError, getErrorMessage } from '@/api/client';
import { orderApi, publicApi } from '@/api/endpoints';
import type { IdentityType, TicketTypeItem } from '@/api/types';
import { useAuth } from '@/auth/auth-context';
import { saveGuestOrderAccess } from '@/auth/storage';
import {
  resolveEffectiveHolder,
  useCheckoutDraft,
  type BuyerDraft,
} from '@/store/checkout-draft';
import { useAppTheme } from '@/design/theme';
import { useI18n } from '@/i18n';
import { useToast } from '@/store/toast';
import { FONT_FAMILY, LAYOUT, RADIUS, SPACING, TYPOGRAPHY } from '@/design/tokens';
import {
  formatEventDateTime,
  formatIdr,
  formatIdrNumeric,
  isHolderUnderage,
} from '@/utils/format';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import { DateInput } from '@/components/ui/DateInput';
import { PhoneCountryInput } from '@/components/ui/PhoneCountryInput';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { ErrorState, InlineAlert, ListSkeleton } from '@/components/ui/ScreenState';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { StepCircleBar } from '@/components/ui/StepCircleBar';

interface HolderSlot {
  key: string;
  ticketTypeId: string;
  ticketTypeName: string;
  position: number;
  index: number;
}

function formatCheckoutErrorMessage(pathKey: string, rawMessage: string): string {
  if (pathKey === 'acceptTerms') {
    return 'Silakan centang persetujuan Syarat & Ketentuan untuk melanjutkan pesanan.';
  }
  if (pathKey === 'buyerIdentityNumber' || pathKey.endsWith('.identityNumber')) {
    if (/invalid|required|min/i.test(rawMessage)) {
      return 'Masukkan nomor identitas berupa angka yang valid (minimal 3 digit).';
    }
  }
  if (/expected true|invalid literal/i.test(rawMessage)) {
    return 'Silakan centang persetujuan Syarat & Ketentuan untuk melanjutkan pesanan.';
  }
  return rawMessage.endsWith('.') ? rawMessage : `${rawMessage}.`;
}

export default function CheckoutScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, reduceMotion } = useAppTheme();
  const { locale, t } = useI18n();
  const { user, isAuthenticated, isStaffOnly, isHydrating, setIntendedPath } = useAuth();
  const { showToast } = useToast();
  const {
    draft,
    initForEvent,
    setQuantity,
    updateBuyer,
    updateHolder,
    toggleCopyFromBuyer,
    setCouponCode,
    setAcceptTerms,
    clearDraft,
  } = useCheckoutDraft();

  const [step, setStep] = useState<1 | 2>(1);
  const [stepDir, setStepDir] = useState<'forward' | 'back'>('forward');
  const goToCheckoutStep = (next: 1 | 2) => {
    setStepDir(next >= step ? 'forward' : 'back');
    setStep(next);
  };
  const [mountTime] = useState(() => Date.now());
  const [couponInput, setCouponInput] = useState(draft.couponCode);
  const [debouncedCoupon, setDebouncedCoupon] = useState(draft.couponCode);
  const [debouncedBuyerEmail, setDebouncedBuyerEmail] = useState(draft.buyer.email);

  const [expandedSlot, setExpandedSlot] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [qtyConfirmPending, setQtyConfirmPending] = useState<{
    ticketTypeId: string;
    nextQty: number;
  } | null>(null);

  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);

  useEffect(() => {
    if (isHydrating) return;
    if (isStaffOnly) {
      showToast('Akun petugas check-in tidak dapat membeli tiket.', 'warning');
      router.replace('/staff');
      return;
    }
    if (!isAuthenticated && slug) {
      setIntendedPath(`/checkout/${slug}`);
      router.replace('/auth/login');
    }
  }, [isHydrating, isAuthenticated, isStaffOnly, router, setIntendedPath, showToast, slug]);

  const eventQuery = useQuery({
    queryKey: ['public', 'event', slug],
    queryFn: ({ signal }) => publicApi.getEvent(slug!, signal),
    enabled: Boolean(slug) && isAuthenticated,
  });

  const event = eventQuery.data?.event;

  useEffect(() => {
    if (event) {
      initForEvent(event.slug, event.id);
    }
  }, [event, initForEvent]);

  // Pre-fill available account details without overwriting user edits.
  const buyerName = draft.buyer.name;
  const buyerEmail = draft.buyer.email;
  const buyerPhone = draft.buyer.phone;
  useEffect(() => {
    if (!isAuthenticated || !user) return;
    const patch: Partial<BuyerDraft> = {};
    if (!buyerName && user.name) patch.name = user.name;
    if (!buyerEmail && user.email) patch.email = user.email;
    if (!buyerPhone && user.phone) patch.phone = user.phone;
    if (Object.keys(patch).length > 0) updateBuyer(patch);
  }, [isAuthenticated, user, buyerName, buyerEmail, buyerPhone, updateBuyer]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedCoupon(draft.couponCode.trim().toUpperCase()), 400);
    return () => clearTimeout(timer);
  }, [draft.couponCode]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedBuyerEmail(draft.buyer.email.trim()), 500);
    return () => clearTimeout(timer);
  }, [draft.buyer.email]);

  const activeTicketTypes = useMemo(
    () => (event?.ticketTypes ?? []).filter((tt) => tt.isActive),
    [event?.ticketTypes],
  );

  const selectedItems = useMemo(
    () =>
      Object.entries(draft.quantities)
        .filter(([, qty]) => qty > 0)
        .map(([ticketTypeId, quantity]) => ({ ticketTypeId, quantity })),
    [draft.quantities],
  );

  const totalQuantity = useMemo(
    () => selectedItems.reduce((sum, item) => sum + item.quantity, 0),
    [selectedItems],
  );

  const holderSlots = useMemo<HolderSlot[]>(() => {
    const slots: HolderSlot[] = [];
    let runningIndex = 1;
    for (const item of selectedItems) {
      const tt = activeTicketTypes.find((entry) => entry.id === item.ticketTypeId);
      for (let pos = 0; pos < item.quantity; pos += 1) {
        slots.push({
          key: `${item.ticketTypeId}:${pos}`,
          ticketTypeId: item.ticketTypeId,
          ticketTypeName: tt?.name ?? 'Tiket',
          position: pos,
          index: runningIndex,
        });
        runningIndex += 1;
      }
    }
    return slots;
  }, [selectedItems, activeTicketTypes]);

  const activeExpandedSlot =
    expandedSlot && holderSlots.some((s) => s.key === expandedSlot)
      ? expandedSlot
      : holderSlots[0]?.key ?? null;

  const quoteQuery = useQuery({
    queryKey: ['orders', 'quote', event?.id, selectedItems, debouncedCoupon, debouncedBuyerEmail],
    queryFn: ({ signal }) =>
      orderApi.quote(
        {
          eventId: event!.id,
          items: selectedItems,
          couponCode: debouncedCoupon || undefined,
          buyerEmail: debouncedBuyerEmail.includes('@') ? debouncedBuyerEmail : undefined,
        },
        signal,
      ),
    enabled: Boolean(event?.id) && selectedItems.length > 0,
    retry: false,
    staleTime: 0,
  });

  const quote = selectedItems.length > 0 ? quoteQuery.data ?? null : null;
  const quoteLoading = selectedItems.length > 0 && (quoteQuery.isLoading || quoteQuery.isFetching);
  const quoteError =
    selectedItems.length > 0 && quoteQuery.isError ? getErrorMessage(quoteQuery.error) : null;

  const canPurchase = Boolean(
    event && event.status !== 'CANCELLED' && new Date(event.endsAt).getTime() > mountTime,
  );

  const quoteReady =
    Boolean(quote) &&
    !quoteLoading &&
    !quoteError &&
    totalQuantity > 0 &&
    canPurchase &&
    debouncedCoupon === draft.couponCode.trim().toUpperCase();

  const applyQuantityChange = (tt: TicketTypeItem, delta: 1 | -1) => {
    const current = draft.quantities[tt.id] ?? 0;
    const max = Math.min(tt.maxPerOrder, tt.available ?? 0);
    let next = current;
    if (delta === 1) {
      if (current === 0) next = Math.min(tt.minPerOrder, max);
      else next = Math.min(max, current + 1);
    } else {
      if (current <= tt.minPerOrder) next = 0;
      else next = current - 1;
    }
    if (next === current) return;

    // Warn before removing a ticket slot that already holds entered attendee details.
    if (next < current) {
      const hasEnteredData = Array.from({ length: current - next }).some((_, offset) => {
        const key = `${tt.id}:${next + offset}`;
        const h = draft.holders[key];
        return Boolean(h && (h.name || h.email || h.identityNumber || h.birthDate));
      });
      if (hasEnteredData) {
        setQtyConfirmPending({ ticketTypeId: tt.id, nextQty: next });
        return;
      }
    }
    setQuantity(tt.id, next);
  };

  const buildOrderPayload = () => {
    if (!event) return null;
    const attendees = holderSlots.map((slot) => {
      const eff = resolveEffectiveHolder(
        draft.holders[slot.key],
        draft.buyer,
        Boolean(draft.copiedFromBuyer[slot.key]),
      );
      return {
        ticketTypeId: slot.ticketTypeId,
        position: slot.position,
        name: eff.name.trim(),
        email: eff.email.trim().toLowerCase(),
        phone: eff.phone.trim(),
        identityType: eff.identityType as IdentityType,
        identityNumber: eff.identityNumber.trim(),
        gender: eff.gender as 'MALE' | 'FEMALE',
        birthDate: eff.birthDate.trim(),
      };
    });

    return {
      eventId: event.id,
      buyerName: draft.buyer.name.trim(),
      buyerEmail: draft.buyer.email.trim().toLowerCase(),
      buyerPhone: draft.buyer.phone.trim(),
      buyerIdentityType: draft.buyer.identityType as IdentityType,
      buyerIdentityNumber: draft.buyer.identityNumber.trim(),
      attendees,
      couponCode: draft.couponCode.trim().toUpperCase() || undefined,
      items: selectedItems,
      acceptTerms: draft.acceptTerms as true,
      idempotencyKey: draft.idempotencyKey,
    };
  };

  const isHolderComplete = (slotKey: string): boolean => {
    const eff = resolveEffectiveHolder(
      draft.holders[slotKey],
      draft.buyer,
      Boolean(draft.copiedFromBuyer[slotKey]),
    );
    return Boolean(
      eff.name.trim().length >= 2 &&
        eff.email.includes('@') &&
        eff.phone.trim().length >= 7 &&
        eff.identityType &&
        eff.identityNumber.trim().length >= 3 &&
        eff.gender &&
        /^\d{4}-\d{2}-\d{2}$/.test(eff.birthDate),
    );
  };

  const handleOpenConfirmation = () => {
    setFormError(null);
    const payload = buildOrderPayload();
    if (!payload) return;

    const parsed = createOrderSchema.safeParse(payload);
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      let firstInvalidHolderKey: string | null = null;
      let firstMessage: string | null = null;

      for (const issue of parsed.error.issues) {
        const pathKey = issue.path.join('.');
        const friendly = formatCheckoutErrorMessage(pathKey, issue.message);
        if (!nextErrors[pathKey]) nextErrors[pathKey] = friendly;
        if (!firstMessage) firstMessage = friendly;
        if (issue.path[0] === 'attendees' && typeof issue.path[1] === 'number' && !firstInvalidHolderKey) {
          const slot = holderSlots[issue.path[1]];
          if (slot) firstInvalidHolderKey = slot.key;
        }
      }
      const summaryMessage =
        firstMessage ?? 'Periksa kembali data pemesanan yang masih belum lengkap.';
      setFieldErrors(nextErrors);
      setFormError(summaryMessage);
      showToast(summaryMessage, 'error', { title: 'Lengkapi Data Pesanan' });

      const onlyTermsMissing =
        Object.keys(nextErrors).length === 1 && Boolean(nextErrors.acceptTerms);
      if (onlyTermsMissing) {
        scrollRef.current?.scrollToEnd({ animated: true });
      } else if (firstInvalidHolderKey) {
        setExpandedSlot(firstInvalidHolderKey);
      } else {
        scrollRef.current?.scrollTo({ y: 0, animated: true });
      }
      return;
    }

    setFieldErrors({});
    setConfirmOpen(true);
  };

  const handlePlaceOrder = async () => {
    if (submitting) return;
    const payload = buildOrderPayload();
    if (!payload || !event) return;

    const parsed = createOrderSchema.safeParse(payload);
    if (!parsed.success) {
      setConfirmOpen(false);
      handleOpenConfirmation();
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      const result = await orderApi.create(parsed.data);
      await saveGuestOrderAccess(result.order.orderCode, result.accessToken, event.title);
      clearDraft();
      setConfirmOpen(false);
      showToast(
        result.reused ? 'Pesanan sebelumnya dibuka kembali.' : 'Pesanan berhasil dibuat.',
        'success',
      );
      router.replace({
        pathname: '/orders/[orderCode]',
        params: { orderCode: result.order.orderCode },
      });
    } catch (err) {
      setConfirmOpen(false);
      if (err instanceof ApiError) {
        if (err.code === 'TICKET_SOLD_OUT') {
          goToCheckoutStep(1);
          setFormError(err.message);
          showToast(err.message, 'error');
          void eventQuery.refetch();
          return;
        }
        if (err.status === 0) {
          setFormError(
            'Koneksi terputus saat membuat pesanan. Periksa daftar tiket/pesanan Anda atau coba kirim ulang dengan niat transaksi yang sama.',
          );
          return;
        }
        if (Object.keys(err.fieldErrors).length > 0) {
          setFieldErrors(err.fieldErrors);
        }
      }
      setFormError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (isHydrating || !isAuthenticated || eventQuery.isLoading) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        <ScreenHeader title="Pesan Tiket" />
        <View style={styles.pad}>
          <ListSkeleton count={2} />
        </View>
      </View>
    );
  }

  if (eventQuery.isError || !event) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        <ScreenHeader title="Pesan Tiket" />
        <View style={styles.pad}>
          <ErrorState error={eventQuery.error} onRetry={() => void eventQuery.refetch()} />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader
        title={step === 1 ? t.checkout.selectTicketTitle : t.checkout.step2}
        subtitle={event.title}
        onBack={() => {
          if (step === 2) goToCheckoutStep(1);
          else router.back();
        }}
      />

      <View style={styles.progressStrip}>
        <StepCircleBar
          total={4}
          current={step}
          onSelectStep={(targetStep) => {
            if (targetStep === 1) goToCheckoutStep(1);
          }}
        />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={[
            styles.scroll,
            { paddingBottom: Math.max(insets.bottom, SPACING.base) + 120 },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.maxWrap}>
            {formError ? <InlineAlert tone="danger" message={formError} /> : null}
            {quoteError ? <InlineAlert tone="danger" message={quoteError} /> : null}

            {step === 1 ? (
              <Animated.View
                key="checkout-step-1"
                entering={
                  reduceMotion
                    ? undefined
                    : (stepDir === 'forward' ? SlideInRight : SlideInLeft).duration(220)
                }
                style={styles.sectionStack}
              >
                <View style={[styles.eventBanner, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <Text style={[TYPOGRAPHY.h3, { color: colors.textPrimary }]}>{event.title}</Text>
                  <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                    {formatEventDateTime(event.startsAt, event.timezone, locale)}
                    {event.venueName ? ` • ${event.venueName}` : ''}
                  </Text>
                </View>

                {activeTicketTypes.length === 0 ? (
                  <InlineAlert tone="warning" message="Belum ada kategori tiket yang aktif untuk acara ini." />
                ) : (
                  activeTicketTypes.map((tt) => {
                    const available = tt.available ?? 0;
                    const sellable = canPurchase && tt.isOnSale !== false && available >= tt.minPerOrder;
                    const qty = draft.quantities[tt.id] ?? 0;
                    const max = Math.min(tt.maxPerOrder, available);
                    const isSoldOut = available < tt.minPerOrder;

                    return (
                      <View
                        key={tt.id}
                        style={[
                          styles.ticketRowCard,
                          {
                            backgroundColor: colors.surface,
                            borderColor: qty > 0 ? colors.brandPrimary : colors.border,
                            opacity: sellable ? 1 : 0.72,
                          },
                        ]}
                      >
                        <View style={styles.ticketRowTop}>
                          <View style={styles.ticketRowInfo}>
                            <Text style={[TYPOGRAPHY.h3, { color: colors.textPrimary }]}>
                              {tt.name}
                            </Text>
                            {tt.description ? (
                              <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                                {tt.description}
                              </Text>
                            ) : null}
                          </View>
                          {!sellable ? (
                            <StatusBadge
                              label={isSoldOut ? t.common.soldOut : t.checkout.salesClosed}
                              tone={isSoldOut ? 'warning' : 'neutral'}
                            />
                          ) : null}
                        </View>

                        <View style={styles.ticketRowMeta}>
                          <Text
                            style={[
                              TYPOGRAPHY.caption,
                              { color: colors.textSecondary },
                            ]}
                          >
                            {sellable
                              ? `${t.checkout.remainingPrefix} ${available} • Min ${tt.minPerOrder}, maks ${tt.maxPerOrder}`
                              : tt.salesEndAt
                                ? `Penjualan berakhir ${formatEventDateTime(tt.salesEndAt, event.timezone, locale)}`
                                : t.checkout.salesClosed}
                          </Text>
                        </View>

                        <View style={[styles.ticketRowFooter, { borderTopColor: colors.border }]}>
                          <Text
                            style={[
                              TYPOGRAPHY.h3,
                              { color: colors.textPrimary, fontVariant: ['tabular-nums'] },
                            ]}
                          >
                            {formatIdr(tt.price, t.common.free)}
                          </Text>

                          <View style={styles.stepper}>
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={`Kurangi jumlah ${tt.name}`}
                              disabled={!sellable || qty <= 0}
                              onPress={() => applyQuantityChange(tt, -1)}
                              style={[
                                styles.stepBtn,
                                {
                                  borderColor: colors.borderInput,
                                  backgroundColor: colors.surface,
                                  opacity: !sellable || qty <= 0 ? 0.4 : 1,
                                },
                              ]}
                            >
                              <Minus size={18} color={colors.textPrimary} strokeWidth={2} />
                            </Pressable>
                            <Text
                              style={[
                                TYPOGRAPHY.bodyMedium,
                                styles.qtyText,
                                { color: colors.textPrimary },
                              ]}
                            >
                              {qty}
                            </Text>
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={`Tambah jumlah ${tt.name}`}
                              disabled={!sellable || qty >= max}
                              onPress={() => applyQuantityChange(tt, 1)}
                              style={[
                                styles.stepBtn,
                                {
                                  borderColor: colors.brandPrimary,
                                  backgroundColor: colors.brandPrimary,
                                  opacity: !sellable || qty >= max ? 0.4 : 1,
                                },
                              ]}
                            >
                              <Plus size={18} color={colors.brandForeground} strokeWidth={2} />
                            </Pressable>
                          </View>
                        </View>
                      </View>
                    );
                  })
                )}
              </Animated.View>
            ) : (
              <Animated.View
                key="checkout-step-2"
                entering={
                  reduceMotion
                    ? undefined
                    : (stepDir === 'forward' ? SlideInRight : SlideInLeft).duration(220)
                }
                style={styles.sectionStack}
              >
                {!isAuthenticated ? (
                  <View
                    style={[
                      styles.guestPrompt,
                      { backgroundColor: colors.brandSoft, borderColor: colors.brandPrimary },
                    ]}
                  >
                    <Text style={[TYPOGRAPHY.caption, { color: colors.brandPrimary, flex: 1 }]}>
                      Checkout dapat dilanjutkan sebagai tamu, atau masuk untuk mengisi data kontak otomatis.
                    </Text>
                    <AppButton
                      label="Masuk"
                      size="sm"
                      variant="outline"
                      onPress={() => {
                        setIntendedPath(`/checkout/${event.slug}`);
                        router.push('/auth/login');
                      }}
                    />
                  </View>
                ) : null}

                <View style={[styles.formCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <Text style={[TYPOGRAPHY.h3, { color: colors.textPrimary }]}>
                    {t.checkout.buyerSectionTitle}
                  </Text>
                  <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                    {t.checkout.buyerSectionHint}
                  </Text>

                  <AppInput
                    label="Nama Lengkap Pemesan"
                    value={draft.buyer.name}
                    onChangeText={(v) => updateBuyer({ name: v })}
                    placeholder="Nama sesuai kartu identitas"
                    required
                    error={fieldErrors.buyerName}
                  />
                  <AppInput
                    label="Email Pemesan"
                    value={draft.buyer.email}
                    onChangeText={(v) => updateBuyer({ email: v })}
                    placeholder="nama@email.com"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    required
                    error={fieldErrors.buyerEmail}
                  />
                  <PhoneCountryInput
                    label="Nomor Telepon Pemesan"
                    value={draft.buyer.phone}
                    onChangeE164={(v) => updateBuyer({ phone: v })}
                    required
                    error={fieldErrors.buyerPhone}
                  />

                  <View style={styles.fieldGroup}>
                    <Text style={[TYPOGRAPHY.label, { color: colors.textPrimary }]}>
                      Jenis Identitas <Text style={{ color: colors.danger }}>*</Text>
                    </Text>
                    <View style={styles.chipRow}>
                      {IDENTITY_TYPES.map((idType) => {
                        const active = draft.buyer.identityType === idType;
                        return (
                          <Pressable
                            key={idType}
                            accessibilityRole="radio"
                            accessibilityState={{ selected: active }}
                            onPress={() => updateBuyer({ identityType: idType })}
                            style={[
                              styles.radioChip,
                              {
                                backgroundColor: active ? colors.brandPrimary : colors.surfaceSubtle,
                                borderColor: active ? colors.brandPrimary : colors.border,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                TYPOGRAPHY.captionMedium,
                                { color: active ? colors.brandForeground : colors.textPrimary },
                              ]}
                            >
                              {IDENTITY_LABELS[idType]}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                    {fieldErrors.buyerIdentityType ? (
                      <Text style={[TYPOGRAPHY.caption, { color: colors.danger }]}>
                        {fieldErrors.buyerIdentityType}
                      </Text>
                    ) : null}
                  </View>

                  <AppInput
                    label="Nomor Identitas Pemesan"
                    value={draft.buyer.identityNumber}
                    onChangeText={(v) => {
                      updateBuyer({ identityNumber: v.replace(/\D/g, '').slice(0, 30) });
                      if (fieldErrors.buyerIdentityNumber) {
                        setFieldErrors((p) => ({ ...p, buyerIdentityNumber: '' }));
                      }
                    }}
                    keyboardType="number-pad"
                    inputMode="numeric"
                    placeholder="Masukkan angka nomor identitas"
                    helperText="Masukkan angka sesuai kartu identitas yang dipilih."
                    required
                    error={fieldErrors.buyerIdentityNumber}
                  />
                </View>

                <View style={styles.holderHeader}>
                  <Text style={[TYPOGRAPHY.h3, { color: colors.textPrimary }]}>
                    {t.checkout.holdersSectionTitle} ({holderSlots.length})
                  </Text>
                  <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                    {t.checkout.underageNote}
                  </Text>
                </View>

                {holderSlots.map((slot, slotIdx) => {
                  const isCopied = Boolean(draft.copiedFromBuyer[slot.key]);
                  const holder = resolveEffectiveHolder(
                    draft.holders[slot.key],
                    draft.buyer,
                    isCopied,
                  );
                  const underage = isHolderUnderage(holder.birthDate);
                  const isOpen = activeExpandedSlot === slot.key;
                  const complete = isHolderComplete(slot.key);
                  const errPrefix = `attendees.${slotIdx}`;

                  return (
                    <View
                      key={slot.key}
                      style={[
                        styles.holderCard,
                        { backgroundColor: colors.surface, borderColor: colors.border },
                      ]}
                    >
                      <Pressable
                        accessibilityRole="button"
                        accessibilityState={{ expanded: isOpen }}
                        onPress={() => setExpandedSlot(isOpen ? null : slot.key)}
                        style={styles.holderAccordionHeader}
                      >
                        <View style={styles.holderTitleCol}>
                          <Text style={[TYPOGRAPHY.bodyMedium, { color: colors.textPrimary }]}>
                            Peserta {slot.index} • {slot.ticketTypeName}
                          </Text>
                          <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                            {holder.name ? holder.name : 'Belum diisi'}
                          </Text>
                        </View>
                        <StatusBadge
                          label={complete ? 'Lengkap' : 'Perlu diisi'}
                          tone={complete ? 'success' : 'warning'}
                        />
                        {isOpen ? (
                          <ChevronUp size={20} color={colors.textSecondary} strokeWidth={1.9} />
                        ) : (
                          <ChevronDown size={20} color={colors.textSecondary} strokeWidth={1.9} />
                        )}
                      </Pressable>

                      {isOpen ? (
                        <View style={[styles.holderBody, { borderTopColor: colors.border }]}>
                          <Pressable
                            accessibilityRole="checkbox"
                            accessibilityState={{ checked: isCopied }}
                            onPress={() => toggleCopyFromBuyer(slot.key, !isCopied)}
                            style={styles.checkboxRow}
                          >
                            <View
                              style={[
                                styles.checkboxBox,
                                {
                                  backgroundColor: isCopied ? colors.brandPrimary : colors.surface,
                                  borderColor: isCopied ? colors.brandPrimary : colors.borderInput,
                                },
                              ]}
                            >
                              {isCopied ? <Check size={14} color="#FFFFFF" strokeWidth={2.4} /> : null}
                            </View>
                            <Text style={[TYPOGRAPHY.label, { color: colors.textPrimary, flex: 1 }]}>
                              {t.checkout.copyFromBuyer}
                            </Text>
                          </Pressable>

                          <AppInput
                            label="Nama Lengkap Peserta"
                            value={holder.name}
                            onChangeText={(v) => updateHolder(slot.key, { name: v })}
                            required
                            error={fieldErrors[`${errPrefix}.name`]}
                          />
                          <AppInput
                            label="Email Peserta"
                            value={holder.email}
                            onChangeText={(v) => updateHolder(slot.key, { email: v })}
                            keyboardType="email-address"
                            autoCapitalize="none"
                            required
                            error={fieldErrors[`${errPrefix}.email`]}
                          />
                          <PhoneCountryInput
                            label="Nomor Telepon Peserta"
                            value={holder.phone}
                            onChangeE164={(v) => updateHolder(slot.key, { phone: v })}
                            required
                            error={fieldErrors[`${errPrefix}.phone`]}
                          />

                          <View style={styles.fieldGroup}>
                            <Text style={[TYPOGRAPHY.label, { color: colors.textPrimary }]}>
                              Jenis Kelamin <Text style={{ color: colors.danger }}>*</Text>
                            </Text>
                            <View style={styles.chipRow}>
                              {(
                                [
                                  ['MALE', 'Laki-laki'],
                                  ['FEMALE', 'Perempuan'],
                                ] as const
                              ).map(([val, label]) => {
                                const active = holder.gender === val;
                                return (
                                  <Pressable
                                    key={val}
                                    accessibilityRole="radio"
                                    accessibilityState={{ selected: active }}
                                    onPress={() => updateHolder(slot.key, { gender: val })}
                                    style={[
                                      styles.radioChip,
                                      {
                                        backgroundColor: active
                                          ? colors.brandPrimary
                                          : colors.surfaceSubtle,
                                        borderColor: active ? colors.brandPrimary : colors.border,
                                      },
                                    ]}
                                  >
                                    <Text
                                      style={[
                                        TYPOGRAPHY.captionMedium,
                                        { color: active ? colors.brandForeground : colors.textPrimary },
                                      ]}
                                    >
                                      {label}
                                    </Text>
                                  </Pressable>
                                );
                              })}
                            </View>
                            {fieldErrors[`${errPrefix}.gender`] ? (
                              <Text style={[TYPOGRAPHY.caption, { color: colors.danger }]}>
                                {fieldErrors[`${errPrefix}.gender`]}
                              </Text>
                            ) : null}
                          </View>

                          <DateInput
                            label="Tanggal Lahir Peserta"
                            value={holder.birthDate}
                            onChange={(v) => updateHolder(slot.key, { birthDate: v })}
                            required
                            error={fieldErrors[`${errPrefix}.birthDate`]}
                          />

                          {underage ? (
                            <InlineAlert
                              tone="info"
                              message="Usia peserta di bawah 17 tahun (WIB). KTP dan SIM dinonaktifkan; pilih Paspor atau Kartu Pelajar."
                            />
                          ) : null}

                          <View style={styles.fieldGroup}>
                            <Text style={[TYPOGRAPHY.label, { color: colors.textPrimary }]}>
                              Jenis Identitas Peserta <Text style={{ color: colors.danger }}>*</Text>
                            </Text>
                            <View style={styles.chipRow}>
                              {IDENTITY_TYPES.map((idType) => {
                                const blocked =
                                  underage && (idType === 'KTP' || idType === 'SIM');
                                const active = holder.identityType === idType;
                                return (
                                  <Pressable
                                    key={idType}
                                    accessibilityRole="radio"
                                    accessibilityState={{ selected: active, disabled: blocked }}
                                    disabled={blocked}
                                    onPress={() => updateHolder(slot.key, { identityType: idType })}
                                    style={[
                                      styles.radioChip,
                                      {
                                        backgroundColor: active
                                          ? colors.brandPrimary
                                          : colors.surfaceSubtle,
                                        borderColor: active ? colors.brandPrimary : colors.border,
                                        opacity: blocked ? 0.35 : 1,
                                      },
                                    ]}
                                  >
                                    <Text
                                      style={[
                                        TYPOGRAPHY.captionMedium,
                                        { color: active ? colors.brandForeground : colors.textPrimary },
                                      ]}
                                    >
                                      {IDENTITY_LABELS[idType]}
                                    </Text>
                                  </Pressable>
                                );
                              })}
                            </View>
                            {fieldErrors[`${errPrefix}.identityType`] ? (
                              <Text style={[TYPOGRAPHY.caption, { color: colors.danger }]}>
                                {fieldErrors[`${errPrefix}.identityType`]}
                              </Text>
                            ) : null}
                          </View>

                          <AppInput
                            label="Nomor Identitas Peserta"
                            value={holder.identityNumber}
                            onChangeText={(v) => {
                              updateHolder(slot.key, {
                                identityNumber: v.replace(/\D/g, '').slice(0, 30),
                              });
                              const errKey = `${errPrefix}.identityNumber`;
                              if (fieldErrors[errKey]) {
                                setFieldErrors((p) => ({ ...p, [errKey]: '' }));
                              }
                            }}
                            keyboardType="number-pad"
                            inputMode="numeric"
                            placeholder="Masukkan angka nomor identitas"
                            required
                            error={fieldErrors[`${errPrefix}.identityNumber`]}
                          />
                        </View>
                      ) : null}
                    </View>
                  );
                })}

                <View style={[styles.formCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <View style={styles.couponHeader}>
                    <Tag size={17} color={colors.brandPrimary} strokeWidth={1.9} />
                    <Text style={[TYPOGRAPHY.h3, { color: colors.textPrimary }]}>
                      {t.checkout.couponLabel}
                    </Text>
                  </View>
                  <View style={styles.couponRow}>
                    <View style={styles.flex}>
                      <AppInput
                        label="Kode Kupon (Opsional)"
                        value={couponInput}
                        onChangeText={(v) => setCouponInput(v.toUpperCase())}
                        placeholder={t.checkout.couponPlaceholder}
                        autoCapitalize="characters"
                      />
                    </View>
                    <View style={styles.couponBtnWrap}>
                      {draft.couponCode ? (
                        <AppButton
                          label={t.checkout.removeCoupon}
                          variant="outline"
                          size="sm"
                          onPress={() => {
                            setCouponInput('');
                            setCouponCode('');
                          }}
                        />
                      ) : (
                        <AppButton
                          label={t.checkout.applyCoupon}
                          variant="secondary"
                          size="sm"
                          onPress={() => setCouponCode(couponInput.trim().toUpperCase())}
                        />
                      )}
                    </View>
                  </View>
                </View>

                {quote ? (
                  <View style={[styles.formCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <Text style={[TYPOGRAPHY.h3, { color: colors.textPrimary }]}>
                      {t.checkout.summaryTitle}
                    </Text>
                    {quote.lines.map((line) => (
                      <View key={line.ticketTypeId} style={styles.summaryRow}>
                        <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary, flex: 1 }]}>
                          {line.name} x {line.quantity}
                        </Text>
                        <Text style={[TYPOGRAPHY.bodyMedium, styles.tabular, { color: colors.textPrimary }]}>
                          {formatIdrNumeric(line.lineTotal)}
                        </Text>
                      </View>
                    ))}
                    <View style={[styles.hairline, { backgroundColor: colors.border }]} />
                    <View style={styles.summaryRow}>
                      <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>
                        {t.checkout.subtotal}
                      </Text>
                      <Text style={[TYPOGRAPHY.body, styles.tabular, { color: colors.textPrimary }]}>
                        {formatIdrNumeric(quote.subtotal)}
                      </Text>
                    </View>
                    {quote.discount > 0 ? (
                      <View style={styles.summaryRow}>
                        <Text style={[TYPOGRAPHY.body, { color: colors.success }]}>
                          {t.checkout.discount} {quote.couponCode ? `(${quote.couponCode})` : ''}
                        </Text>
                        <Text style={[TYPOGRAPHY.bodyMedium, styles.tabular, { color: colors.success }]}>
                          -{formatIdrNumeric(quote.discount)}
                        </Text>
                      </View>
                    ) : null}
                    <View style={styles.summaryRow}>
                      <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>
                        {t.checkout.platformFee}
                      </Text>
                      <Text style={[TYPOGRAPHY.body, styles.tabular, { color: colors.textPrimary }]}>
                        {formatIdrNumeric(quote.platformFee)}
                      </Text>
                    </View>
                    <View style={[styles.hairline, { backgroundColor: colors.border }]} />
                    <View style={styles.summaryRow}>
                      <Text style={[TYPOGRAPHY.h3, { color: colors.textPrimary }]}>
                        {t.checkout.total}
                      </Text>
                      <Text style={[TYPOGRAPHY.h2, styles.tabular, { color: colors.brandPrimary }]}>
                        {formatIdr(quote.total, t.common.free)}
                      </Text>
                    </View>
                  </View>
                ) : null}

                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: draft.acceptTerms }}
                  onPress={() => {
                    const nextVal = !draft.acceptTerms;
                    setAcceptTerms(nextVal);
                    if (nextVal && fieldErrors.acceptTerms) {
                      setFieldErrors((p) => {
                        const rest = { ...p };
                        delete rest.acceptTerms;
                        return rest;
                      });
                    }
                  }}
                  style={[
                    styles.termsCard,
                    {
                      backgroundColor: fieldErrors.acceptTerms ? colors.dangerBg : colors.surface,
                      borderColor: fieldErrors.acceptTerms ? colors.danger : colors.border,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.checkboxBox,
                      {
                        backgroundColor: draft.acceptTerms ? colors.brandPrimary : colors.surface,
                        borderColor: fieldErrors.acceptTerms
                          ? colors.danger
                          : draft.acceptTerms
                            ? colors.brandPrimary
                            : colors.borderInput,
                      },
                    ]}
                  >
                    {draft.acceptTerms ? <Check size={14} color="#FFFFFF" strokeWidth={2.4} /> : null}
                  </View>
                  <View style={styles.termsTextCol}>
                    <Text style={[styles.termsLabel, { color: colors.textPrimary }]}>
                      {t.checkout.acceptTerms}
                    </Text>
                    {fieldErrors.acceptTerms ? (
                      <Text style={[styles.termsErrorText, { color: colors.danger }]}>
                        {fieldErrors.acceptTerms}
                      </Text>
                    ) : null}
                  </View>
                </Pressable>
              </Animated.View>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <View
        style={[
          styles.stickyFooter,
          {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            paddingBottom: Math.max(insets.bottom, SPACING.md),
          },
        ]}
      >
        <View style={styles.stickyInner}>
          <View style={styles.totalCol}>
            <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
              {totalQuantity > 0 ? `${totalQuantity} tiket dipilih` : 'Belum ada tiket'}
            </Text>
            {quoteLoading ? (
              <View style={styles.loadingPrice}>
                <ActivityIndicator size="small" color={colors.brandPrimary} />
                <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                  Menghitung...
                </Text>
              </View>
            ) : (
              <Text style={[TYPOGRAPHY.h2, styles.tabular, { color: colors.textPrimary }]}>
                {quote ? formatIdr(quote.total, t.common.free) : 'Rp0'}
              </Text>
            )}
          </View>

          {step === 1 ? (
            <AppButton
              label={t.checkout.nextToDetails}
              disabled={!quoteReady}
              onPress={() => {
                goToCheckoutStep(2);
                scrollRef.current?.scrollTo({ y: 0, animated: false });
              }}
              style={styles.ctaBtn}
            />
          ) : (
            <AppButton
              label={t.checkout.reviewOrderCta}
              disabled={!quoteReady}
              onPress={handleOpenConfirmation}
              style={styles.ctaBtn}
            />
          )}
        </View>
      </View>

      <BottomSheetModal
        visible={confirmOpen}
        title={t.checkout.confirmTitle}
        dismissible={!submitting}
        onClose={() => setConfirmOpen(false)}
        footer={
          <View style={styles.footerRow}>
            <AppButton
              label={t.checkout.confirmEdit}
              variant="outline"
              disabled={submitting}
              onPress={() => setConfirmOpen(false)}
              style={styles.halfBtn}
            />
            <AppButton
              label={t.checkout.confirmProceed}
              loading={submitting}
              onPress={() => void handlePlaceOrder()}
              style={styles.halfBtn}
            />
          </View>
        }
      >
        <View style={styles.confirmList}>
          <View style={styles.summaryRow}>
            <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>Acara</Text>
            <Text style={[TYPOGRAPHY.bodyMedium, { color: colors.textPrimary, flex: 1, textAlign: 'right' }]}>
              {event.title}
            </Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>Pemesan</Text>
            <Text style={[TYPOGRAPHY.bodyMedium, { color: colors.textPrimary }]}>
              {draft.buyer.name}
            </Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>Email E-Ticket</Text>
            <Text style={[TYPOGRAPHY.bodyMedium, { color: colors.textPrimary }]}>
              {draft.buyer.email}
            </Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>Jumlah Tiket</Text>
            <Text style={[TYPOGRAPHY.bodyMedium, { color: colors.textPrimary }]}>
              {totalQuantity} tiket
            </Text>
          </View>
          {quote ? (
            <View style={styles.summaryRow}>
              <Text style={[TYPOGRAPHY.h3, { color: colors.textPrimary }]}>Total Final</Text>
              <Text style={[TYPOGRAPHY.h2, styles.tabular, { color: colors.brandPrimary }]}>
                {formatIdr(quote.total, t.common.free)}
              </Text>
            </View>
          ) : null}
        </View>
      </BottomSheetModal>

      <BottomSheetModal
        visible={Boolean(qtyConfirmPending)}
        title="Kurangi jumlah tiket?"
        onClose={() => setQtyConfirmPending(null)}
        footer={
          <View style={styles.footerRow}>
            <AppButton
              label="Batal"
              variant="outline"
              onPress={() => setQtyConfirmPending(null)}
              style={styles.halfBtn}
            />
            <AppButton
              label="Ya, Kurangi"
              variant="danger"
              onPress={() => {
                if (qtyConfirmPending) {
                  setQuantity(qtyConfirmPending.ticketTypeId, qtyConfirmPending.nextQty);
                }
                setQtyConfirmPending(null);
              }}
              style={styles.halfBtn}
            />
          </View>
        }
      >
        <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>
          Sebagian data peserta yang sudah Anda ketik untuk slot tiket yang dikurangi akan terhapus.
        </Text>
      </BottomSheetModal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  pad: { padding: SPACING.base, maxWidth: LAYOUT.maxContentWidth, width: '100%', alignSelf: 'center' },
  progressStrip: {
    paddingVertical: SPACING.xs,
    paddingHorizontal: SPACING.base,
  },
  progressInner: {
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    alignSelf: 'center',
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  progressCol: { flex: 1, gap: 4 },
  progressBar: { height: 3, borderRadius: 2 },
  scroll: { padding: SPACING.base },
  maxWrap: { width: '100%', maxWidth: LAYOUT.maxContentWidth, alignSelf: 'center', gap: SPACING.base },
  sectionStack: { gap: SPACING.base },
  eventBanner: {
    padding: SPACING.base,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    gap: 4,
  },
  ticketRowCard: {
    padding: SPACING.base,
    borderRadius: RADIUS.card,
    borderWidth: 1.5,
    gap: SPACING.sm,
  },
  ticketRowTop: { flexDirection: 'row', justifyContent: 'space-between', gap: SPACING.sm },
  ticketRowInfo: { flex: 1, gap: 3 },
  ticketRowMeta: { marginTop: 2 },
  ticketRowFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: SPACING.md,
    borderTopWidth: 1,
  },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  stepBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyText: { minWidth: 24, textAlign: 'center', fontVariant: ['tabular-nums'] },
  guestPrompt: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    padding: SPACING.md,
    borderRadius: RADIUS.control,
    borderWidth: 1,
  },
  formCard: {
    padding: SPACING.base,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    gap: SPACING.md,
  },
  fieldGroup: { gap: 6 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  radioChip: {
    minHeight: 40,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  holderHeader: { gap: 4 },
  holderCard: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    overflow: 'hidden',
  },
  holderAccordionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    padding: SPACING.base,
    minHeight: 62,
  },
  holderTitleCol: { flex: 1, gap: 2 },
  holderBody: {
    padding: SPACING.base,
    borderTopWidth: 1,
    gap: SPACING.md,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    minHeight: 40,
  },
  checkboxBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  couponHeader: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  couponRow: { flexDirection: 'row', alignItems: 'flex-end', gap: SPACING.sm },
  couponBtnWrap: { paddingBottom: 2 },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  tabular: { fontVariant: ['tabular-nums'] },
  hairline: { height: 1 },
  termsCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 15,
    borderRadius: 16,
    borderWidth: 1.5,
  },
  termsTextCol: {
    flex: 1,
    gap: 6,
  },
  termsLabel: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 13.5,
    lineHeight: 20,
  },
  termsErrorText: {
    fontFamily: FONT_FAMILY.semibold,
    fontSize: 12.5,
    lineHeight: 18,
  },
  stickyFooter: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: 1,
    paddingTop: SPACING.md,
    paddingHorizontal: SPACING.base,
  },
  stickyInner: {
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  totalCol: { gap: 2 },
  loadingPrice: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ctaBtn: { minWidth: 170 },
  confirmList: { gap: SPACING.sm },
  footerRow: { flexDirection: 'row', gap: SPACING.sm },
  halfBtn: { flex: 1 },
});
