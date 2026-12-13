import React, { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2 } from 'lucide-react-native';
import { ApiError, getErrorMessage } from '@/api/client';
import { creatorApi } from '@/api/endpoints';
import { useAppTheme } from '@/design/theme';
import { useToast } from '@/store/toast';
import { LAYOUT, RADIUS, SPACING, TYPOGRAPHY } from '@/design/tokens';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import { ReauthModal } from '@/components/ui/ReauthModal';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { EmptyState, ErrorState, InlineAlert, ListSkeleton } from '@/components/ui/ScreenState';

type PendingBankAction =
  | { type: 'add'; payload: { bankName: string; accountHolder: string; accountNumber: string } }
  | { type: 'delete'; id: string };

export default function CreatorBankAccountsScreen() {
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();
  const { showToast } = useToast();

  const [addSheet, setAddSheet] = useState(false);
  const [bankName, setBankName] = useState('');
  const [accountHolder, setAccountHolder] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pendingReauthAction, setPendingReauthAction] = useState<PendingBankAction | null>(null);

  const query = useQuery({
    queryKey: ['creator', 'bank-accounts'],
    queryFn: () => creatorApi.listBankAccounts(),
  });

  const executeAction = async (action: PendingBankAction, reauthToken?: string) => {
    setBusy(true);
    setFormError(null);
    try {
      if (action.type === 'add') {
        await creatorApi.addBankAccount(action.payload, reauthToken);
        setAddSheet(false);
        setBankName('');
        setAccountHolder('');
        setAccountNumber('');
        showToast('Rekening bank berhasil ditambahkan.', 'success');
      } else {
        await creatorApi.deleteBankAccount(action.id, reauthToken);
        showToast('Rekening bank dihapus.', 'info');
      }
      await queryClient.invalidateQueries({ queryKey: ['creator', 'bank-accounts'] });
    } catch (err) {
      if (err instanceof ApiError && err.code === 'REAUTH_REQUIRED') {
        setPendingReauthAction(action);
        return;
      }
      const msg = getErrorMessage(err);
      if (action.type === 'add') setFormError(msg);
      else showToast(msg, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitAdd = () => {
    if (!bankName.trim() || !accountHolder.trim() || !/^\d{6,30}$/.test(accountNumber.trim())) {
      setFormError('Lengkapi nama bank, nama pemilik rekening, dan nomor rekening (6-30 digit).');
      return;
    }
    void executeAction({
      type: 'add',
      payload: {
        bankName: bankName.trim(),
        accountHolder: accountHolder.trim(),
        accountNumber: accountNumber.trim(),
      },
    });
  };

  const accounts = query.data?.accounts ?? [];

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader
        title="Rekening Bank"
        rightSlot={<AppButton label="Tambah" size="sm" onPress={() => setAddSheet(true)} />}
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
          <InlineAlert
            tone="info"
            message="Penambahan dan penghapusan rekening bank dilindungi verifikasi ulang kata sandi (re-auth) sesuai kebijakan keamanan server."
          />

          {query.isLoading ? (
            <ListSkeleton count={2} />
          ) : query.isError ? (
            <ErrorState error={query.error} onRetry={() => void query.refetch()} />
          ) : accounts.length === 0 ? (
            <EmptyState
              title="Belum ada rekening bank"
              description="Tambahkan rekening bank untuk mengajukan pencairan dana penjualan."
              actionLabel="Tambah Rekening"
              onAction={() => setAddSheet(true)}
            />
          ) : (
            accounts.map((acc) => (
              <View
                key={acc.id}
                style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                <View style={styles.row}>
                  <View style={[styles.iconBox, { backgroundColor: colors.brandSoft }]}>
                    <Building2 size={20} color={colors.brandPrimary} strokeWidth={1.9} />
                  </View>
                  <View style={styles.flex}>
                    <Text style={[TYPOGRAPHY.h3, { color: colors.textPrimary }]}>
                      {acc.bankName}
                    </Text>
                    <Text style={[TYPOGRAPHY.bodyMedium, { color: colors.textSecondary }]}>
                      {acc.accountNumber} • {acc.accountHolder}
                    </Text>
                  </View>
                </View>
                <AppButton
                  label="Hapus Rekening"
                  variant="outline"
                  size="sm"
                  loading={busy}
                  onPress={() => void executeAction({ type: 'delete', id: acc.id })}
                />
              </View>
            ))
          )}
        </View>
      </ScrollView>

      <BottomSheetModal
        visible={addSheet}
        title="Tambah Rekening Bank"
        onClose={() => setAddSheet(false)}
        footer={
          <AppButton label="Simpan Rekening" loading={busy} onPress={handleSubmitAdd} fullWidth />
        }
      >
        {formError ? <InlineAlert tone="danger" message={formError} /> : null}
        <AppInput label="Nama Bank" value={bankName} onChangeText={setBankName} placeholder="BCA / Mandiri / BNI / BRI" required />
        <AppInput label="Nama Pemilik Rekening" value={accountHolder} onChangeText={setAccountHolder} required />
        <AppInput
          label="Nomor Rekening (6-30 Digit)"
          value={accountNumber}
          onChangeText={(v) => setAccountNumber(v.replace(/\D/g, ''))}
          keyboardType="number-pad"
          required
        />
      </BottomSheetModal>

      <ReauthModal
        visible={Boolean(pendingReauthAction)}
        title="Verifikasi Kata Sandi"
        description="Server meminta konfirmasi ulang kata sandi akun Anda sebelum mengubah data rekening bank."
        onClose={() => setPendingReauthAction(null)}
        onVerified={(reauthToken) => {
          const action = pendingReauthAction;
          setPendingReauthAction(null);
          if (action) void executeAction(action, reauthToken);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  scroll: { padding: SPACING.base, paddingBottom: SPACING.xxxl },
  maxWrap: { width: '100%', maxWidth: LAYOUT.maxContentWidth, alignSelf: 'center', gap: SPACING.md },
  card: { padding: SPACING.base, borderRadius: RADIUS.card, borderWidth: 1, gap: SPACING.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  iconBox: { width: 42, height: 42, borderRadius: RADIUS.sm, alignItems: 'center', justifyContent: 'center' },
});
