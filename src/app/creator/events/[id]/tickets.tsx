import React, { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getErrorMessage } from '@/api/client';
import { creatorApi } from '@/api/endpoints';
import type { TicketTypeItem } from '@/api/types';
import { useAppTheme } from '@/design/theme';
import { useToast } from '@/store/toast';
import { LAYOUT, RADIUS, SPACING, TYPOGRAPHY } from '@/design/tokens';
import { formatIdr } from '@/utils/format';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { EmptyState, ErrorState, InlineAlert, ListSkeleton } from '@/components/ui/ScreenState';
import { StatusBadge } from '@/components/ui/StatusBadge';

export default function CreatorEventTicketsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();
  const { showToast } = useToast();

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<TicketTypeItem | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('0');
  const [quotaTotal, setQuotaTotal] = useState('100');
  const [minPerOrder, setMinPerOrder] = useState('1');
  const [maxPerOrder, setMaxPerOrder] = useState('5');
  const [formError, setFormError] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ['creator', 'ticket-types', id],
    queryFn: () => creatorApi.listTicketTypes(id!),
    enabled: Boolean(id),
  });

  const openCreate = () => {
    setEditing(null);
    setName('');
    setDescription('');
    setPrice('0');
    setQuotaTotal('100');
    setMinPerOrder('1');
    setMaxPerOrder('5');
    setFormError(null);
    setSheetOpen(true);
  };

  const openEdit = (tt: TicketTypeItem) => {
    setEditing(tt);
    setName(tt.name);
    setDescription(tt.description ?? '');
    setPrice(String(tt.price));
    setQuotaTotal(String(tt.quotaTotal));
    setMinPerOrder(String(tt.minPerOrder));
    setMaxPerOrder(String(tt.maxPerOrder));
    setFormError(null);
    setSheetOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        name: name.trim(),
        description: description.trim() || undefined,
        price: Number.parseInt(price, 10) || 0,
        quotaTotal: Number.parseInt(quotaTotal, 10) || 1,
        minPerOrder: Number.parseInt(minPerOrder, 10) || 1,
        maxPerOrder: Number.parseInt(maxPerOrder, 10) || 5,
      };
      if (editing) return creatorApi.updateTicketType(editing.id, payload);
      return creatorApi.createTicketType(id!, payload);
    },
    onSuccess: () => {
      setSheetOpen(false);
      showToast(editing ? 'Kategori tiket diperbarui.' : 'Kategori tiket ditambahkan.', 'success');
      void queryClient.invalidateQueries({ queryKey: ['creator', 'ticket-types', id] });
    },
    onError: (err) => setFormError(getErrorMessage(err)),
  });

  const toggleMutation = useMutation({
    mutationFn: (tt: TicketTypeItem) =>
      tt.isActive
        ? creatorApi.deactivateTicketType(tt.id)
        : creatorApi.updateTicketType(tt.id, { isActive: true }),
    onSuccess: () => {
      showToast('Status kategori tiket diperbarui.', 'info');
      void queryClient.invalidateQueries({ queryKey: ['creator', 'ticket-types', id] });
    },
    onError: (err) => showToast(getErrorMessage(err), 'error'),
  });

  const items = query.data?.ticketTypes ?? [];

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader
        title="Kategori Tiket"
        rightSlot={<AppButton label="Tambah" size="sm" onPress={openCreate} />}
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
          ) : items.length === 0 ? (
            <EmptyState
              title="Belum ada kategori tiket"
              description="Tambahkan minimal satu kategori tiket aktif sebelum mengajukan publikasi event."
              actionLabel="Tambah Kategori Tiket"
              onAction={openCreate}
            />
          ) : (
            items.map((tt) => (
              <View
                key={tt.id}
                style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                <View style={styles.row}>
                  <Text style={[TYPOGRAPHY.h3, { color: colors.textPrimary, flex: 1 }]}>
                    {tt.name}
                  </Text>
                  <StatusBadge
                    label={tt.isActive ? 'Aktif' : 'Nonaktif'}
                    tone={tt.isActive ? 'success' : 'neutral'}
                  />
                </View>
                <Text style={[TYPOGRAPHY.h3, styles.tabular, { color: colors.brandPrimary }]}>
                  {formatIdr(tt.price)}
                </Text>
                <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                  Kuota {tt.quotaTotal} • Terjual {tt.quotaSold ?? 0} • Tersisa {tt.available ?? 0} • Min {tt.minPerOrder} / Maks {tt.maxPerOrder}
                </Text>
                <View style={styles.row}>
                  <AppButton label="Ubah" variant="outline" size="sm" onPress={() => openEdit(tt)} style={styles.half} />
                  <AppButton
                    label={tt.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                    variant="secondary"
                    size="sm"
                    loading={toggleMutation.isPending}
                    onPress={() => toggleMutation.mutate(tt)}
                    style={styles.half}
                  />
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>

      <BottomSheetModal
        visible={sheetOpen}
        title={editing ? 'Ubah Kategori Tiket' : 'Tambah Kategori Tiket'}
        onClose={() => setSheetOpen(false)}
        footer={
          <AppButton
            label="Simpan Kategori Tiket"
            loading={saveMutation.isPending}
            onPress={() => saveMutation.mutate()}
            fullWidth
          />
        }
      >
        {formError ? <InlineAlert tone="danger" message={formError} /> : null}
        <AppInput label="Nama Kategori" value={name} onChangeText={setName} placeholder="Reguler / VIP / Early Bird" required />
        <AppInput label="Deskripsi (Opsional)" value={description} onChangeText={setDescription} multiline numberOfLines={2} />
        <AppInput label="Harga (IDR, 0 untuk Gratis)" value={price} onChangeText={(v) => setPrice(v.replace(/\D/g, ''))} keyboardType="number-pad" required />
        <AppInput label="Total Kuota" value={quotaTotal} onChangeText={(v) => setQuotaTotal(v.replace(/\D/g, ''))} keyboardType="number-pad" required />
        <View style={styles.row}>
          <View style={styles.half}>
            <AppInput label="Min per Order" value={minPerOrder} onChangeText={(v) => setMinPerOrder(v.replace(/\D/g, ''))} keyboardType="number-pad" />
          </View>
          <View style={styles.half}>
            <AppInput label="Maks per Order" value={maxPerOrder} onChangeText={(v) => setMaxPerOrder(v.replace(/\D/g, ''))} keyboardType="number-pad" />
          </View>
        </View>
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
  half: { flex: 1 },
  tabular: { fontVariant: ['tabular-nums'] },
});
