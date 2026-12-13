import React, { useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getErrorMessage } from '@/api/client';
import { creatorApi } from '@/api/endpoints';
import { createIdempotencyKey } from '@/store/checkout-draft';
import { useAppTheme } from '@/design/theme';
import { useToast } from '@/store/toast';
import { LAYOUT, RADIUS, SPACING, TYPOGRAPHY } from '@/design/tokens';
import { formatIdrNumeric, formatShortDateTime } from '@/utils/format';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { EmptyState, ErrorState, InlineAlert, ListSkeleton } from '@/components/ui/ScreenState';
import { StatusBadge } from '@/components/ui/StatusBadge';

export default function CreatorPayoutsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();
  const { showToast } = useToast();

  const [sheetOpen, setSheetOpen] = useState(false);
  const [selectedBankId, setSelectedBankId] = useState('');
  const [amount, setAmount] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const idempotencyRef = useRef(createIdempotencyKey());

  const overviewQuery = useQuery({
    queryKey: ['creator', 'financial-overview', 'all'],
    queryFn: () => creatorApi.getFinancialOverview('all'),
  });
  const banksQuery = useQuery({
    queryKey: ['creator', 'bank-accounts'],
    queryFn: () => creatorApi.listBankAccounts(),
  });
  const payoutsQuery = useQuery({
    queryKey: ['creator', 'payouts'],
    queryFn: () => creatorApi.listPayouts({ page: 1, limit: 30 }),
  });

  const payoutMutation = useMutation({
    mutationFn: () =>
      creatorApi.requestPayout({
        bankAccountId: selectedBankId,
        amount: Number.parseInt(amount, 10),
        idempotencyKey: idempotencyRef.current,
      }),
    onSuccess: () => {
      setSheetOpen(false);
      setAmount('');
      idempotencyRef.current = createIdempotencyKey();
      showToast('Permintaan penarikan dana dikirim untuk tinjauan admin.', 'success');
      void queryClient.invalidateQueries({ queryKey: ['creator'] });
    },
    onError: (err) => setFormError(getErrorMessage(err)),
  });

  const banks = banksQuery.data?.accounts ?? [];
  const payouts = payoutsQuery.data?.data ?? [];
  const available = overviewQuery.data?.availableBalance ?? 0;

  const handleOpenSheet = () => {
    setFormError(null);
    if (!selectedBankId && banks[0]) setSelectedBankId(banks[0].id);
    idempotencyRef.current = createIdempotencyKey();
    setSheetOpen(true);
  };

  const handleSubmit = () => {
    const parsed = Number.parseInt(amount, 10);
    if (!selectedBankId) {
      setFormError('Pilih rekening bank tujuan.');
      return;
    }
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setFormError('Masukkan nominal penarikan yang valid.');
      return;
    }
    if (parsed > available) {
      setFormError(`Nominal melebihi saldo tersedia (${formatIdrNumeric(available)}).`);
      return;
    }
    setFormError(null);
    payoutMutation.mutate();
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader
        title="Penarikan Dana (Payout)"
        rightSlot={<AppButton label="Ajukan" size="sm" onPress={handleOpenSheet} />}
      />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={payoutsQuery.isRefetching}
            onRefresh={() => {
              void overviewQuery.refetch();
              void payoutsQuery.refetch();
            }}
            tintColor={colors.brandPrimary}
          />
        }
      >
        <View style={styles.maxWrap}>
          <View style={[styles.balanceCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
              Saldo Tersedia (Otoritas Server)
            </Text>
            <Text style={[TYPOGRAPHY.h1, styles.tabular, { color: colors.brandPrimary }]}>
              {formatIdrNumeric(available)}
            </Text>
            <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
              Permintaan penarikan ditinjau dan diproses oleh backend/admin platform.
            </Text>
          </View>

          {payoutsQuery.isLoading ? (
            <ListSkeleton count={2} />
          ) : payoutsQuery.isError ? (
            <ErrorState error={payoutsQuery.error} onRetry={() => void payoutsQuery.refetch()} />
          ) : payouts.length === 0 ? (
            <EmptyState
              title="Belum ada riwayat penarikan"
              description="Ajukan penarikan dana ke rekening terdaftar saat saldo tersedia."
              actionLabel="Ajukan Penarikan"
              onAction={handleOpenSheet}
            />
          ) : (
            payouts.map((item) => {
              const tone =
                item.status === 'COMPLETED'
                  ? 'success'
                  : item.status === 'REJECTED' || item.status === 'FAILED'
                    ? 'danger'
                    : 'warning';
              return (
                <View
                  key={item.id}
                  style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
                >
                  <View style={styles.row}>
                    <Text style={[TYPOGRAPHY.h3, styles.tabular, { color: colors.textPrimary }]}>
                      {formatIdrNumeric(item.amount)}
                    </Text>
                    <StatusBadge label={item.status} tone={tone} />
                  </View>
                  <Text style={[TYPOGRAPHY.bodyMedium, { color: colors.textSecondary }]}>
                    {item.bankName} • {item.accountNumber} ({item.accountHolder})
                  </Text>
                  <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                    Diajukan {formatShortDateTime(item.createdAt)}
                  </Text>
                  {item.rejectionReason ? (
                    <InlineAlert tone="danger" message={item.rejectionReason} />
                  ) : null}
                </View>
              );
            })
          )}
        </View>
      </ScrollView>

      <BottomSheetModal
        visible={sheetOpen}
        title="Ajukan Penarikan Dana"
        onClose={() => setSheetOpen(false)}
        footer={
          banks.length > 0 ? (
            <AppButton
              label="Kirim Permintaan Penarikan"
              loading={payoutMutation.isPending}
              onPress={handleSubmit}
              fullWidth
            />
          ) : (
            <AppButton
              label="Tambah Rekening Bank Dulu"
              onPress={() => {
                setSheetOpen(false);
                router.push('/creator/finance/banks');
              }}
              fullWidth
            />
          )
        }
      >
        {formError ? <InlineAlert tone="danger" message={formError} /> : null}
        {banks.length === 0 ? (
          <InlineAlert
            tone="warning"
            message="Anda belum memiliki rekening bank aktif. Tambahkan rekening terlebih dahulu."
          />
        ) : (
          <>
            <Text style={[TYPOGRAPHY.label, { color: colors.textPrimary }]}>Pilih Rekening Tujuan</Text>
            {banks.map((bank) => {
              const active = selectedBankId === bank.id;
              return (
                <Pressable
                  key={bank.id}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  onPress={() => {
                    setSelectedBankId(bank.id);
                    idempotencyRef.current = createIdempotencyKey();
                  }}
                  style={[
                    styles.bankOption,
                    {
                      backgroundColor: active ? colors.brandSoft : colors.surfaceSubtle,
                      borderColor: active ? colors.brandPrimary : colors.border,
                    },
                  ]}
                >
                  <Text style={[TYPOGRAPHY.bodyMedium, { color: colors.textPrimary }]}>
                    {bank.bankName} • {bank.accountNumber}
                  </Text>
                  <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                    {bank.accountHolder}
                  </Text>
                </Pressable>
              );
            })}
            <AppInput
              label={`Nominal Penarikan (Maks ${formatIdrNumeric(available)})`}
              value={amount}
              onChangeText={(v) => {
                setAmount(v.replace(/\D/g, ''));
                idempotencyRef.current = createIdempotencyKey();
              }}
              keyboardType="number-pad"
              placeholder="100000"
              required
            />
          </>
        )}
      </BottomSheetModal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { padding: SPACING.base, paddingBottom: SPACING.xxxl },
  maxWrap: { width: '100%', maxWidth: LAYOUT.maxContentWidth, alignSelf: 'center', gap: SPACING.md },
  balanceCard: { padding: SPACING.base, borderRadius: RADIUS.card, borderWidth: 1, gap: 4 },
  card: { padding: SPACING.base, borderRadius: RADIUS.card, borderWidth: 1, gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.sm },
  tabular: { fontVariant: ['tabular-nums'] },
  bankOption: { padding: SPACING.md, borderRadius: RADIUS.control, borderWidth: 1, gap: 2 },
});
