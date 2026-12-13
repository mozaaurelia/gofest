import React from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { creatorApi } from '@/api/endpoints';
import { useAppTheme } from '@/design/theme';
import { LAYOUT, RADIUS, SPACING, TYPOGRAPHY } from '@/design/tokens';
import { formatShortDateTime } from '@/utils/format';
import { AppButton } from '@/components/ui/AppButton';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { EmptyState, ErrorState, ListSkeleton } from '@/components/ui/ScreenState';
import { StatusBadge } from '@/components/ui/StatusBadge';

export default function CreatorNotificationsScreen() {
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();

  const query = useQuery({
    queryKey: ['creator', 'notifications'],
    queryFn: () => creatorApi.listNotifications({ page: 1, limit: 30 }),
  });

  const readMutation = useMutation({
    mutationFn: (id: string) => creatorApi.markNotificationRead(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['creator', 'notifications'] });
    },
  });

  const readAllMutation = useMutation({
    mutationFn: () => creatorApi.markAllNotificationsRead(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['creator', 'notifications'] });
    },
  });

  const items = query.data?.notifications ?? [];
  const unread = query.data?.unread ?? 0;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader
        title="Notifikasi Workspace"
        subtitle={unread > 0 ? `${unread} belum dibaca` : undefined}
        rightSlot={
          unread > 0 ? (
            <AppButton
              label="Tandai Semua"
              variant="ghost"
              size="sm"
              loading={readAllMutation.isPending}
              onPress={() => readAllMutation.mutate()}
            />
          ) : null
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
            <ListSkeleton count={3} />
          ) : query.isError ? (
            <ErrorState error={query.error} onRetry={() => void query.refetch()} />
          ) : items.length === 0 ? (
            <EmptyState
              title="Belum ada notifikasi"
              description="Pembaruan review event, pencairan dana, dan pesanan akan tampil di sini."
            />
          ) : (
            items.map((item) => (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                onPress={() => {
                  if (!item.readAt) readMutation.mutate(item.id);
                }}
                style={[
                  styles.card,
                  {
                    backgroundColor: item.readAt ? colors.surface : colors.brandSoft,
                    borderColor: item.readAt ? colors.border : colors.brandPrimary,
                  },
                ]}
              >
                <View style={styles.row}>
                  <Text style={[TYPOGRAPHY.bodyMedium, { color: colors.textPrimary, flex: 1 }]}>
                    {item.title}
                  </Text>
                  {!item.readAt ? <StatusBadge label="Baru" tone="brand" /> : null}
                </View>
                <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>{item.body}</Text>
                <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                  {item.category} • {formatShortDateTime(item.createdAt)}
                </Text>
              </Pressable>
            ))
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { padding: SPACING.base, paddingBottom: SPACING.xxxl },
  maxWrap: { width: '100%', maxWidth: LAYOUT.maxContentWidth, alignSelf: 'center', gap: SPACING.sm },
  card: {
    padding: SPACING.base,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    gap: 6,
  },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.sm },
});
