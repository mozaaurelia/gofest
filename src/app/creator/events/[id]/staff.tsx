import React, { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getErrorMessage } from '@/api/client';
import { creatorApi } from '@/api/endpoints';
import { useAppTheme } from '@/design/theme';
import { useToast } from '@/store/toast';
import { LAYOUT, RADIUS, SPACING, TYPOGRAPHY } from '@/design/tokens';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { EmptyState, ErrorState, InlineAlert, ListSkeleton } from '@/components/ui/ScreenState';
import { StatusBadge } from '@/components/ui/StatusBadge';

export default function CreatorEventStaffScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();
  const { showToast } = useToast();

  const [sheetOpen, setSheetOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'CHECK_IN' | 'MANAGER'>('CHECK_IN');
  const [formError, setFormError] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ['creator', 'staff', id],
    queryFn: () => creatorApi.listStaff(id!),
    enabled: Boolean(id),
  });

  const addMutation = useMutation({
    mutationFn: () => creatorApi.addStaff(id!, { email: email.trim().toLowerCase(), role }),
    onSuccess: () => {
      setSheetOpen(false);
      setEmail('');
      setFormError(null);
      showToast('Staf berhasil ditugaskan ke event.', 'success');
      void queryClient.invalidateQueries({ queryKey: ['creator', 'staff', id] });
    },
    onError: (err) => setFormError(getErrorMessage(err)),
  });

  const removeMutation = useMutation({
    mutationFn: (staffId: string) => creatorApi.removeStaff(id!, staffId),
    onSuccess: () => {
      showToast('Akses staf dicabut.', 'info');
      void queryClient.invalidateQueries({ queryKey: ['creator', 'staff', id] });
    },
    onError: (err) => showToast(getErrorMessage(err), 'error'),
  });

  const staffList = query.data?.staff ?? [];

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader
        title="Staf Check-in Event"
        rightSlot={<AppButton label="Tambah" size="sm" onPress={() => setSheetOpen(true)} />}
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
          ) : staffList.length === 0 ? (
            <EmptyState
              title="Belum ada staf ditugaskan"
              description="Tambahkan email akun Gofest petugas untuk memindai QR di pintu masuk acara ini."
              actionLabel="Tambah Staf"
              onAction={() => setSheetOpen(true)}
            />
          ) : (
            staffList.map((member) => (
              <View
                key={member.id}
                style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                <View style={styles.row}>
                  <View style={styles.flex}>
                    <Text style={[TYPOGRAPHY.bodyMedium, { color: colors.textPrimary }]}>
                      {member.user.name}
                    </Text>
                    <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                      {member.user.email}
                    </Text>
                  </View>
                  <StatusBadge label={member.role} tone="brand" />
                </View>
                <AppButton
                  label="Cabut Penugasan"
                  variant="outline"
                  size="sm"
                  loading={removeMutation.isPending && removeMutation.variables === member.id}
                  onPress={() => removeMutation.mutate(member.id)}
                />
              </View>
            ))
          )}
        </View>
      </ScrollView>

      <BottomSheetModal
        visible={sheetOpen}
        title="Tugaskan Staf Check-in"
        onClose={() => setSheetOpen(false)}
        footer={
          <AppButton
            label="Tambahkan Staf"
            loading={addMutation.isPending}
            onPress={() => addMutation.mutate()}
            fullWidth
          />
        }
      >
        {formError ? <InlineAlert tone="danger" message={formError} /> : null}
        <AppInput
          label="Email Akun Terdaftar"
          value={email}
          onChangeText={setEmail}
          placeholder="staf@email.com"
          keyboardType="email-address"
          autoCapitalize="none"
          required
        />
        <View style={styles.row}>
          {(['CHECK_IN', 'MANAGER'] as const).map((r) => {
            const active = role === r;
            return (
              <Pressable
                key={r}
                accessibilityRole="radio"
                onPress={() => setRole(r)}
                style={[
                  styles.roleChip,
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
                  {r}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </BottomSheetModal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  scroll: { padding: SPACING.base, paddingBottom: SPACING.xxxl },
  maxWrap: { width: '100%', maxWidth: LAYOUT.maxContentWidth, alignSelf: 'center', gap: SPACING.md },
  card: { padding: SPACING.base, borderRadius: RADIUS.card, borderWidth: 1, gap: SPACING.sm },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.sm },
  roleChip: {
    flex: 1,
    minHeight: 40,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
