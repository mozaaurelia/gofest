import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { creatorApi } from '@/api/endpoints';
import { useAppTheme } from '@/design/theme';
import { SPACING } from '@/design/tokens';
import { EventFormView } from '@/features/creator/EventFormView';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { ErrorState, ListSkeleton } from '@/components/ui/ScreenState';

export default function CreatorEditEventScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAppTheme();

  const query = useQuery({
    queryKey: ['creator', 'event', id],
    queryFn: () => creatorApi.getEvent(id!),
    enabled: Boolean(id),
  });

  if (query.isLoading) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        <ScreenHeader title="Edit Event" />
        <View style={styles.pad}>
          <ListSkeleton count={2} />
        </View>
      </View>
    );
  }

  if (query.isError || !query.data?.event) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        <ScreenHeader title="Edit Event" />
        <View style={styles.pad}>
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        </View>
      </View>
    );
  }

  return <EventFormView mode="edit" initialEvent={query.data.event} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  pad: { padding: SPACING.base },
});
