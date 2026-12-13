import React, { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ChevronRight,
  Edit3,
  QrCode,
  Receipt,
  Send,
  Tag,
  Ticket,
  Trash2,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react-native';
import { getErrorMessage } from '@/api/client';
import { creatorApi } from '@/api/endpoints';
import { useAppTheme } from '@/design/theme';
import { useToast } from '@/store/toast';
import { LAYOUT, RADIUS, SPACING, TYPOGRAPHY } from '@/design/tokens';
import { formatEventDateTime, formatShortDateTime, mapEventStatus } from '@/utils/format';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { ErrorState, InlineAlert, ListSkeleton } from '@/components/ui/ScreenState';
import { StatusBadge } from '@/components/ui/StatusBadge';

export default function CreatorEventWorkspaceHubScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();
  const { showToast } = useToast();

  const [cancelSheet, setCancelSheet] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [deleteSheet, setDeleteSheet] = useState(false);

  const eventQuery = useQuery({
    queryKey: ['creator', 'event', id],
    queryFn: () => creatorApi.getEvent(id!),
    enabled: Boolean(id),
  });

  const historyQuery = useQuery({
    queryKey: ['creator', 'event-history', id],
    queryFn: () => creatorApi.getEventHistory(id!),
    enabled: Boolean(id),
  });

  const submitMutation = useMutation({
    mutationFn: () => creatorApi.submitEvent(id!),
    onSuccess: () => {
      showToast('Event dikirim untuk review / publikasi.', 'success');
      void queryClient.invalidateQueries({ queryKey: ['creator'] });
    },
    onError: (err) => showToast(getErrorMessage(err), 'error'),
  });

  const cancelMutation = useMutation({
    mutationFn: () => creatorApi.cancelEvent(id!, cancelReason.trim()),
    onSuccess: () => {
      setCancelSheet(false);
      setCancelReason('');
      showToast('Event dibatalkan.', 'info');
      void queryClient.invalidateQueries({ queryKey: ['creator'] });
    },
    onError: (err) => showToast(getErrorMessage(err), 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: () => creatorApi.deleteEvent(id!),
    onSuccess: () => {
      setDeleteSheet(false);
      showToast('Draft event dihapus.', 'info');
      void queryClient.invalidateQueries({ queryKey: ['creator'] });
      router.replace('/creator/(tabs)/events');
    },
    onError: (err) => showToast(getErrorMessage(err), 'error'),
  });

  const event = eventQuery.data?.event;
  const statusInfo = event ? mapEventStatus(event.status) : null;

  const canSubmit = Boolean(
    event && ['DRAFT', 'REJECTED', 'NEEDS_REVISION'].includes(event.status),
  );
  const canCancel = Boolean(event && event.status === 'PUBLISHED');
  const canDelete = Boolean(event && ['DRAFT', 'REJECTED'].includes(event.status));

  const tools = [
    {
      label: 'Edit Informasi Event',
      icon: <Edit3 size={19} color={colors.brandPrimary} strokeWidth={1.9} />,
      onPress: () => router.push({ pathname: '/creator/events/[id]/edit', params: { id: id! } }),
    },
    {
      label: 'Kategori Tiket & Kuota',
      icon: <Ticket size={19} color={colors.brandPrimary} strokeWidth={1.9} />,
      onPress: () => router.push({ pathname: '/creator/events/[id]/tickets', params: { id: id! } }),
    },
    {
      label: 'Kupon Promo',
      icon: <Tag size={19} color={colors.brandPrimary} strokeWidth={1.9} />,
      onPress: () => router.push({ pathname: '/creator/events/[id]/coupons', params: { id: id! } }),
    },
    {
      label: 'Daftar Pesanan Event',
      icon: <Receipt size={19} color={colors.brandPrimary} strokeWidth={1.9} />,
      onPress: () => router.push({ pathname: '/creator/events/[id]/orders', params: { id: id! } }),
    },
    {
      label: 'Peserta & Export CSV',
      icon: <Users size={19} color={colors.brandPrimary} strokeWidth={1.9} />,
      onPress: () => router.push({ pathname: '/creator/events/[id]/attendees', params: { id: id! } }),
    },
    {
      label: 'Staf Check-in',
      icon: <UserCheck size={19} color={colors.brandPrimary} strokeWidth={1.9} />,
      onPress: () => router.push({ pathname: '/creator/events/[id]/staff', params: { id: id! } }),
    },
    {
      label: 'Buka Scanner Check-in',
      icon: <QrCode size={19} color={colors.brandPrimary} strokeWidth={1.9} />,
      onPress: () => router.push({ pathname: '/staff/scanner/[eventId]', params: { eventId: id! } }),
    },
  ];

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader title="Event Workspace" subtitle={event?.title} />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={eventQuery.isRefetching}
            onRefresh={() => {
              void eventQuery.refetch();
              void historyQuery.refetch();
            }}
            tintColor={colors.brandPrimary}
          />
        }
      >
        <View style={styles.maxWrap}>
          {eventQuery.isLoading ? (
            <ListSkeleton count={2} />
          ) : eventQuery.isError || !event ? (
            <ErrorState error={eventQuery.error} onRetry={() => void eventQuery.refetch()} />
          ) : (
            <>
              <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <View style={styles.row}>
                  {statusInfo ? <StatusBadge label={statusInfo.label} tone={statusInfo.tone} /> : null}
                  <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>{event.type}</Text>
                </View>
                <Text style={[TYPOGRAPHY.h2, { color: colors.textPrimary }]}>{event.title}</Text>
                <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                  {formatEventDateTime(event.startsAt, event.timezone)}
                </Text>

                {event.reviewNote ? (
                  <InlineAlert tone="warning" title="Catatan Review Admin" message={event.reviewNote} />
                ) : null}

                <View style={styles.actionStack}>
                  {canSubmit ? (
                    <AppButton
                      label="Ajukan Review / Publikasi"
                      icon={<Send size={16} color={colors.brandForeground} strokeWidth={2} />}
                      loading={submitMutation.isPending}
                      onPress={() => submitMutation.mutate()}
                      fullWidth
                    />
                  ) : null}
                  {canCancel ? (
                    <AppButton
                      label="Batalkan Event"
                      variant="outline"
                      icon={<XCircle size={16} color={colors.danger} strokeWidth={1.9} />}
                      onPress={() => setCancelSheet(true)}
                      fullWidth
                    />
                  ) : null}
                  {canDelete ? (
                    <AppButton
                      label="Hapus Draft Event"
                      variant="outline"
                      icon={<Trash2 size={16} color={colors.danger} strokeWidth={1.9} />}
                      onPress={() => setDeleteSheet(true)}
                      fullWidth
                    />
                  ) : null}
                </View>
              </View>

              <View style={[styles.menuCard, { borderColor: colors.border }]}>
                {tools.map((tool) => (
                  <Pressable
                    key={tool.label}
                    accessibilityRole="button"
                    onPress={tool.onPress}
                    style={({ pressed }) => [
                      styles.menuRow,
                      {
                        backgroundColor: pressed ? colors.surfaceSubtle : colors.surface,
                        borderBottomColor: colors.border,
                      },
                    ]}
                  >
                    {tool.icon}
                    <Text style={[TYPOGRAPHY.bodyMedium, { color: colors.textPrimary, flex: 1 }]}>
                      {tool.label}
                    </Text>
                    <ChevronRight size={18} color={colors.textSecondary} strokeWidth={1.9} />
                  </Pressable>
                ))}
              </View>

              {(historyQuery.data?.history?.length ?? 0) > 0 ? (
                <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <Text style={[TYPOGRAPHY.h3, { color: colors.textPrimary }]}>Riwayat Event</Text>
                  {historyQuery.data!.history.slice(0, 8).map((entry) => (
                    <View key={entry.id} style={[styles.historyRow, { borderBottomColor: colors.border }]}>
                      <Text style={[TYPOGRAPHY.bodyMedium, { color: colors.textPrimary }]}>
                        {entry.action}
                      </Text>
                      <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                        {formatShortDateTime(entry.createdAt)}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </>
          )}
        </View>
      </ScrollView>

      <BottomSheetModal
        visible={cancelSheet}
        title="Batalkan Event?"
        onClose={() => setCancelSheet(false)}
        footer={
          <AppButton
            label="Konfirmasi Pembatalan"
            variant="danger"
            disabled={cancelReason.trim().length < 10}
            loading={cancelMutation.isPending}
            onPress={() => cancelMutation.mutate()}
            fullWidth
          />
        }
      >
        <InlineAlert
          tone="danger"
          message="Membatalkan event yang sudah tayang akan menghentikan penjualan dan menandai pesanan terkait untuk proses pengembalian dana."
        />
        <AppInput
          label="Alasan Pembatalan (Min. 10 Karakter)"
          value={cancelReason}
          onChangeText={setCancelReason}
          multiline
          numberOfLines={3}
          required
        />
      </BottomSheetModal>

      <BottomSheetModal
        visible={deleteSheet}
        title="Hapus Draft Event?"
        onClose={() => setDeleteSheet(false)}
        footer={
          <View style={styles.row}>
            <AppButton
              label="Batal"
              variant="outline"
              onPress={() => setDeleteSheet(false)}
              style={styles.half}
            />
            <AppButton
              label="Ya, Hapus"
              variant="danger"
              loading={deleteMutation.isPending}
              onPress={() => deleteMutation.mutate()}
              style={styles.half}
            />
          </View>
        }
      >
        <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>
          Draft event yang belum memiliki transaksi akan dihapus permanen.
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
    gap: SPACING.sm,
  },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.sm },
  actionStack: { gap: SPACING.sm, marginTop: SPACING.sm },
  menuCard: { borderRadius: RADIUS.card, borderWidth: 1, overflow: 'hidden' },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    minHeight: 54,
    paddingHorizontal: SPACING.base,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  historyRow: {
    paddingVertical: SPACING.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 2,
  },
  half: { flex: 1 },
});
