import React, { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getErrorMessage } from '@/api/client';
import { creatorApi } from '@/api/endpoints';
import type { CouponItem } from '@/api/types';
import { useAppTheme } from '@/design/theme';
import { useToast } from '@/store/toast';
import { LAYOUT, RADIUS, SPACING, TYPOGRAPHY } from '@/design/tokens';
import { formatIdrNumeric } from '@/utils/format';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { EmptyState, ErrorState, InlineAlert, ListSkeleton } from '@/components/ui/ScreenState';
import { StatusBadge } from '@/components/ui/StatusBadge';

export default function CreatorEventCouponsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();
  const { showToast } = useToast();

  const [sheetOpen, setSheetOpen] = useState(false);
  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState<'PERCENTAGE' | 'FIXED_AMOUNT'>('PERCENTAGE');
  const [discountValue, setDiscountValue] = useState('10');
  const [maxDiscount, setMaxDiscount] = useState('');
  const [minimumPurchase, setMinimumPurchase] = useState('');
  const [maxRedemptions, setMaxRedemptions] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ['creator', 'coupons', id],
    queryFn: () => creatorApi.listCoupons(id!),
    enabled: Boolean(id),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      creatorApi.createCoupon(id!, {
        code: code.trim().toUpperCase(),
        discountType,
        discountValue: Number.parseInt(discountValue, 10) || 0,
        maxDiscount: maxDiscount ? Number.parseInt(maxDiscount, 10) : undefined,
        minimumPurchase: minimumPurchase ? Number.parseInt(minimumPurchase, 10) : undefined,
        maxRedemptions: maxRedemptions ? Number.parseInt(maxRedemptions, 10) : undefined,
      }),
    onSuccess: () => {
      setSheetOpen(false);
      setCode('');
      setFormError(null);
      showToast('Kupon promo berhasil dibuat.', 'success');
      void queryClient.invalidateQueries({ queryKey: ['creator', 'coupons', id] });
    },
    onError: (err) => setFormError(getErrorMessage(err)),
  });

  const toggleMutation = useMutation({
    mutationFn: (c: CouponItem) =>
      c.isActive
        ? creatorApi.deactivateCoupon(c.id)
        : creatorApi.updateCoupon(c.id, { isActive: true }),
    onSuccess: () => {
      showToast('Status kupon diperbarui.', 'info');
      void queryClient.invalidateQueries({ queryKey: ['creator', 'coupons', id] });
    },
    onError: (err) => showToast(getErrorMessage(err), 'error'),
  });

  const coupons = query.data?.coupons ?? [];

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader
        title="Kupon Promo"
        rightSlot={<AppButton label="Buat Kupon" size="sm" onPress={() => setSheetOpen(true)} />}
      />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={query.isRefetching}
            onRefresh={() => void query.refetch()}
            tintColor={colors.brandPrimary}
          />
        }
      >
        <View style={styles.maxWrap}>
          {query.isLoading ? (
            <ListSkeleton count={2} />
          ) : query.isError ? (
            <ErrorState error={query.error} onRetry={() => void query.refetch()} />
          ) : coupons.length === 0 ? (
            <EmptyState
              title="Belum ada kupon promo"
              description="Buat kode diskon persentase atau nominal tetap untuk peserta event Anda."
              actionLabel="Buat Kupon Promo"
              onAction={() => setSheetOpen(true)}
            />
          ) : (
            coupons.map((c) => (
              <View
                key={c.id}
                style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                <View style={styles.row}>
                  <Text style={[TYPOGRAPHY.h3, { color: colors.brandPrimary }]}>{c.code}</Text>
                  <StatusBadge
                    label={c.isActive ? 'Aktif' : 'Nonaktif'}
                    tone={c.isActive ? 'success' : 'neutral'}
                  />
                </View>
                <Text style={[TYPOGRAPHY.bodyMedium, { color: colors.textPrimary }]}>
                  Diskon:{' '}
                  {c.discountType === 'PERCENTAGE'
                    ? `${c.discountValue}%`
                    : formatIdrNumeric(c.discountValue)}
                </Text>
                <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                  Terpakai {c.redeemedCount}
                  {c.maxRedemptions ? ` / ${c.maxRedemptions}` : ''}
                </Text>
                <AppButton
                  label={c.isActive ? 'Nonaktifkan Kupon' : 'Aktifkan Kupon'}
                  variant="outline"
                  size="sm"
                  onPress={() => toggleMutation.mutate(c)}
                />
              </View>
            ))
          )}
        </View>
      </ScrollView>

      <BottomSheetModal
        visible={sheetOpen}
        title="Buat Kupon Promo"
        onClose={() => setSheetOpen(false)}
        footer={
          <AppButton
            label="Simpan Kupon"
            loading={createMutation.isPending}
            onPress={() => createMutation.mutate()}
            fullWidth
          />
        }
      >
        {formError ? <InlineAlert tone="danger" message={formError} /> : null}
        <AppInput
          label="Kode Kupon"
          value={code}
          onChangeText={(v) => setCode(v.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))}
          placeholder="PROMO20"
          autoCapitalize="characters"
          required
        />
        <View style={styles.row}>
          {(
            [
              ['PERCENTAGE', 'Persentase (%)'],
              ['FIXED_AMOUNT', 'Nominal (IDR)'],
            ] as const
          ).map(([val, label]) => {
            const active = discountType === val;
            return (
              <Pressable
                key={val}
                accessibilityRole="radio"
                onPress={() => setDiscountType(val)}
                style={[
                  styles.typeChip,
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
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <AppInput
          label={discountType === 'PERCENTAGE' ? 'Persentase Diskon (1-100)' : 'Nominal Diskon (IDR)'}
          value={discountValue}
          onChangeText={(v) => setDiscountValue(v.replace(/\D/g, ''))}
          keyboardType="number-pad"
          required
        />
        {discountType === 'PERCENTAGE' ? (
          <AppInput
            label="Maksimal Potongan IDR (Opsional)"
            value={maxDiscount}
            onChangeText={(v) => setMaxDiscount(v.replace(/\D/g, ''))}
            keyboardType="number-pad"
          />
        ) : null}
        <AppInput
          label="Minimal Pembelian IDR (Opsional)"
          value={minimumPurchase}
          onChangeText={(v) => setMinimumPurchase(v.replace(/\D/g, ''))}
          keyboardType="number-pad"
        />
        <AppInput
          label="Batas Penggunaan (Opsional)"
          value={maxRedemptions}
          onChangeText={(v) => setMaxRedemptions(v.replace(/\D/g, ''))}
          keyboardType="number-pad"
        />
      </BottomSheetModal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { padding: SPACING.base, paddingBottom: SPACING.xxxl },
  maxWrap: { width: '100%', maxWidth: LAYOUT.maxContentWidth, alignSelf: 'center', gap: SPACING.md },
  card: { padding: SPACING.base, borderRadius: RADIUS.card, borderWidth: 1, gap: SPACING.sm },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.sm },
  typeChip: {
    flex: 1,
    minHeight: 40,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
