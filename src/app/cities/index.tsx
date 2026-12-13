import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { ChevronRight, MapPin } from 'lucide-react-native';
import { EVENT_CITIES } from '@gofest/shared';
import { publicApi } from '@/api/endpoints';
import { resolveAssetUrl } from '@/api/client';
import type { CmsCityItem } from '@/api/types';
import { useAppTheme } from '@/design/theme';
import { LAYOUT, RADIUS, SPACING, TYPOGRAPHY } from '@/design/tokens';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { ErrorState, ListSkeleton } from '@/components/ui/ScreenState';

export default function CitiesListScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();

  const cmsQuery = useQuery({
    queryKey: ['public', 'cms-site'],
    queryFn: () => publicApi.getCmsSite(),
    staleTime: 60_000,
  });

  const cities = useMemo<CmsCityItem[]>(() => {
    const published = (cmsQuery.data?.cities ?? []).filter((c) => c.visible !== false);
    if (published.length > 0) return published;
    return EVENT_CITIES.map((city) => ({
      name: city.name,
      slug: city.slug,
      builtInIllustration: city.slug,
    }));
  }, [cmsQuery.data?.cities]);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader title="Pilih Kota" subtitle="Acara berdasarkan destinasi publikasi" />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.maxWrap}>
          {cmsQuery.isLoading ? (
            <ListSkeleton count={3} />
          ) : cmsQuery.isError ? (
            <ErrorState error={cmsQuery.error} onRetry={() => void cmsQuery.refetch()} />
          ) : (
            cities.map((city) => {
              const image = resolveAssetUrl(city.imageKey);
              return (
                <Pressable
                  key={city.slug}
                  accessibilityRole="button"
                  onPress={() =>
                    router.push({ pathname: '/cities/[slug]', params: { slug: city.slug } })
                  }
                  style={({ pressed }) => [
                    styles.row,
                    {
                      backgroundColor: pressed ? colors.surfaceSubtle : colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  {image ? (
                    <Image source={{ uri: image }} contentFit="cover" style={styles.thumb} />
                  ) : (
                    <View style={[styles.iconBox, { backgroundColor: colors.brandSoft }]}>
                      <MapPin size={20} color={colors.brandPrimary} strokeWidth={2} />
                    </View>
                  )}
                  <View style={styles.info}>
                    <Text style={[TYPOGRAPHY.h3, { color: colors.textPrimary }]}>{city.name}</Text>
                    <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                      Lihat daftar acara di {city.name}
                    </Text>
                  </View>
                  <ChevronRight size={20} color={colors.textSecondary} strokeWidth={1.9} />
                </Pressable>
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
  content: { padding: SPACING.base, paddingBottom: SPACING.xxl },
  maxWrap: {
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    alignSelf: 'center',
    gap: SPACING.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    padding: SPACING.md,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    minHeight: 72,
  },
  thumb: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.control,
  },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: {
    flex: 1,
    gap: 2,
  },
});
