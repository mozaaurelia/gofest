import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { publicApi } from '@/api/endpoints';
import { ApiError } from '@/api/client';
import { useAppTheme } from '@/design/theme';
import { LAYOUT, RADIUS, SPACING, TYPOGRAPHY } from '@/design/tokens';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { ErrorState, ListSkeleton } from '@/components/ui/ScreenState';

const FALLBACK_LEGAL: Record<string, { title: string; body: string }> = {
  terms: {
    title: 'Syarat & Ketentuan',
    body:
      'Setiap pembelian tiket di Gofest tunduk pada ketersediaan kuota server, batas waktu pembayaran, dan kebijakan penyelenggara acara terkait. Tiket yang sudah diterbitkan hanya berlaku untuk acara dan identitas yang sesuai.',
  },
  privacy: {
    title: 'Kebijakan Privasi',
    body:
      'Gofest memproses data pemesan dan pemegang tiket (nama, email, nomor telepon, dan identitas peserta) untuk menerbitkan tiket digital, mengirim konfirmasi transaksi, dan memverifikasi kehadiran di lokasi acara.',
  },
};

export default function LegalPageScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { colors } = useAppTheme();

  const pageQuery = useQuery({
    queryKey: ['public', 'cms-page', slug],
    queryFn: () => publicApi.getCmsPage(slug!),
    enabled: Boolean(slug),
    retry: false,
  });

  const isNotFound = pageQuery.error instanceof ApiError && pageQuery.error.status === 404;
  const fallback = slug ? FALLBACK_LEGAL[slug] : undefined;
  const page = pageQuery.data?.page;
  const title = page?.title ?? fallback?.title ?? 'Informasi';

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader title={title} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.maxWrap}>
          {pageQuery.isLoading ? (
            <ListSkeleton count={2} />
          ) : page ? (
            <View style={[styles.docCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[TYPOGRAPHY.h2, { color: colors.textPrimary }]}>{page.title}</Text>
              <Text style={[TYPOGRAPHY.body, { color: colors.textPrimary }]}>
                {page.content.replace(/<[^>]+>/g, '\n').trim()}
              </Text>
            </View>
          ) : isNotFound && fallback ? (
            <View style={[styles.docCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[TYPOGRAPHY.h2, { color: colors.textPrimary }]}>{fallback.title}</Text>
              <Text style={[TYPOGRAPHY.body, { color: colors.textPrimary }]}>{fallback.body}</Text>
            </View>
          ) : (
            <ErrorState
              error={pageQuery.error}
              title="Halaman tidak ditemukan"
              onRetry={() => void pageQuery.refetch()}
            />
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { padding: SPACING.base, paddingBottom: SPACING.xxl },
  maxWrap: { width: '100%', maxWidth: LAYOUT.maxContentWidth, alignSelf: 'center' },
  docCard: {
    padding: SPACING.lg,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    gap: SPACING.md,
  },
});
