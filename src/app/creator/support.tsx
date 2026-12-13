import React, { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getErrorMessage } from '@/api/client';
import { creatorApi } from '@/api/endpoints';
import { useAppTheme } from '@/design/theme';
import { useToast } from '@/store/toast';
import { LAYOUT, RADIUS, SPACING, TYPOGRAPHY } from '@/design/tokens';
import { formatShortDateTime } from '@/utils/format';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { EmptyState, ErrorState, InlineAlert, ListSkeleton } from '@/components/ui/ScreenState';
import { StatusBadge } from '@/components/ui/StatusBadge';

export default function CreatorSupportScreen() {
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();
  const { showToast } = useToast();

  const [sheetOpen, setSheetOpen] = useState(false);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ['creator', 'support'],
    queryFn: () => creatorApi.listSupport({ page: 1, limit: 30 }),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      creatorApi.createSupport({ subject: subject.trim(), message: message.trim() }),
    onSuccess: () => {
      setSheetOpen(false);
      setSubject('');
      setMessage('');
      setFormError(null);
      showToast('Tiket bantuan terkirim.', 'success');
      void queryClient.invalidateQueries({ queryKey: ['creator', 'support'] });
    },
    onError: (err) => setFormError(getErrorMessage(err)),
  });

  const handleSubmit = () => {
    if (subject.trim().length < 5) {
      setFormError('Subjek minimal 5 karakter.');
      return;
    }
    if (message.trim().length < 10) {
      setFormError('Pesan minimal 10 karakter.');
      return;
    }
    setFormError(null);
    createMutation.mutate();
  };

  const items = query.data?.data ?? [];

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader
        title="Bantuan Creator"
        rightSlot={
          <AppButton label="Buat Tiket" size="sm" onPress={() => setSheetOpen(true)} />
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
          {query.isLoading ? (
            <ListSkeleton count={2} />
          ) : query.isError ? (
            <ErrorState error={query.error} onRetry={() => void query.refetch()} />
          ) : items.length === 0 ? (
            <EmptyState
              title="Belum ada tiket bantuan"
              description="Kirim pertanyaan operasional atau kendala pencairan kepada tim Gofest."
              actionLabel="Buat Tiket Bantuan"
              onAction={() => setSheetOpen(true)}
            />
          ) : (
            items.map((item) => (
              <View
                key={item.id}
                style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                <View style={styles.row}>
                  <Text style={[TYPOGRAPHY.h3, { color: colors.textPrimary, flex: 1 }]}>
                    {item.subject}
                  </Text>
                  <StatusBadge
                    label={item.status}
                    tone={item.status === 'RESOLVED' ? 'success' : 'warning'}
                  />
                </View>
                <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>
                  {item.message}
                </Text>
                {item.adminReply ? (
                  <InlineAlert tone="info" title="Balasan Tim Gofest" message={item.adminReply} />
                ) : null}
                <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                  Dibuat {formatShortDateTime(item.createdAt)}
                </Text>
              </View>
            ))
          )}
        </View>
      </ScrollView>

      <BottomSheetModal
        visible={sheetOpen}
        title="Buat Tiket Bantuan"
        onClose={() => setSheetOpen(false)}
        footer={
          <AppButton
            label="Kirim Tiket"
            loading={createMutation.isPending}
            onPress={handleSubmit}
            fullWidth
          />
        }
      >
        {formError ? <InlineAlert tone="danger" message={formError} /> : null}
        <AppInput
          label="Subjek"
          value={subject}
          onChangeText={setSubject}
          placeholder="Minimal 5 karakter"
          required
        />
        <AppInput
          label="Pesan"
          value={message}
          onChangeText={setMessage}
          placeholder="Jelaskan kendala Anda (minimal 10 karakter)"
          multiline
          numberOfLines={4}
          required
        />
      </BottomSheetModal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { padding: SPACING.base, paddingBottom: SPACING.xxxl },
  maxWrap: { width: '100%', maxWidth: LAYOUT.maxContentWidth, alignSelf: 'center', gap: SPACING.md },
  card: {
    padding: SPACING.base,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    gap: SPACING.sm,
  },
  row: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: SPACING.sm },
});
