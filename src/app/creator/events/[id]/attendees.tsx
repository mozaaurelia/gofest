import React, { useState } from 'react';
import { Platform, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Download } from 'lucide-react-native';
import { getErrorMessage } from '@/api/client';
import { creatorApi } from '@/api/endpoints';
import { useAppTheme } from '@/design/theme';
import { useToast } from '@/store/toast';
import { LAYOUT, RADIUS, SPACING, TYPOGRAPHY } from '@/design/tokens';
import { formatShortDateTime, mapTicketStatus } from '@/utils/format';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { EmptyState, ErrorState, ListSkeleton } from '@/components/ui/ScreenState';
import { StatusBadge } from '@/components/ui/StatusBadge';

export default function CreatorEventAttendeesScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAppTheme();
  const { showToast } = useToast();
  const [search, setSearch] = useState('');
  const [exporting, setExporting] = useState(false);

  const query = useQuery({
    queryKey: ['creator', 'attendees', id, search],
    queryFn: () =>
      creatorApi.listAttendees(id!, {
        page: 1,
        limit: 50,
        q: search.trim() || undefined,
      }),
    enabled: Boolean(id),
  });

  const handleExportCsv = async () => {
    if (!id) return;
    setExporting(true);
    try {
      const csv = await creatorApi.exportAttendeesCsv(id);
      const filename = `peserta-${id}-${new Date().toISOString().slice(0, 10)}.csv`;

      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        link.click();
        URL.revokeObjectURL(url);
        showToast('CSV peserta berhasil diunduh.', 'success');
      } else {
        const tempFile = new File(Paths.cache, filename);
        tempFile.write(csv);
        const canShare = await Sharing.isAvailableAsync();
        if (canShare) {
          await Sharing.shareAsync(tempFile.uri, {
            mimeType: 'text/csv',
            dialogTitle: 'Export Daftar Peserta (CSV)',
          });
        } else {
          showToast('Fitur berbagi file tidak tersedia pada perangkat ini.', 'info');
        }
        try {
          tempFile.delete();
        } catch {
          // Ignore cache cleanup errors.
        }
      }
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setExporting(false);
    }
  };

  const attendees = query.data?.data ?? [];

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader
        title="Daftar Peserta"
        rightSlot={
          <AppButton
            label="CSV"
            variant="outline"
            size="sm"
            icon={<Download size={15} color={colors.textPrimary} strokeWidth={2} />}
            loading={exporting}
            onPress={() => void handleExportCsv()}
          />
        }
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
          <AppInput
            label="Cari Peserta"
            value={search}
            onChangeText={setSearch}
            placeholder="Kode tiket, nama, atau email peserta"
          />

          {query.isLoading ? (
            <ListSkeleton count={3} />
          ) : query.isError ? (
            <ErrorState error={query.error} onRetry={() => void query.refetch()} />
          ) : attendees.length === 0 ? (
            <EmptyState
              title="Belum ada peserta terdaftar"
              description="Peserta yang telah menyelesaikan pembayaran akan muncul di sini."
            />
          ) : (
            attendees.map((att) => {
              const st = mapTicketStatus(att.status);
              return (
                <View
                  key={att.id}
                  style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
                >
                  <View style={styles.row}>
                    <Text style={[TYPOGRAPHY.bodyMedium, { color: colors.textPrimary, flex: 1 }]}>
                      {att.holderName}
                    </Text>
                    <StatusBadge label={st.label} tone={st.tone} />
                  </View>
                  <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                    {att.holderEmail}
                  </Text>
                  <Text style={[TYPOGRAPHY.captionMedium, styles.tabular, { color: colors.textSecondary }]}>
                    {att.ticketCode}
                    {att.ticketType?.name ? ` • ${att.ticketType.name}` : ''}
                  </Text>
                  {att.checkedInAt ? (
                    <Text style={[TYPOGRAPHY.caption, { color: colors.success }]}>
                      Check-in: {formatShortDateTime(att.checkedInAt)}
                    </Text>
                  ) : null}
                </View>
              );
            })
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { padding: SPACING.base, paddingBottom: SPACING.xxxl },
  maxWrap: { width: '100%', maxWidth: LAYOUT.maxContentWidth, alignSelf: 'center', gap: SPACING.md },
  card: { padding: SPACING.base, borderRadius: RADIUS.card, borderWidth: 1, gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.sm },
  tabular: { fontVariant: ['tabular-nums'] },
});
