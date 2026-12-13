import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { CalendarDays, Globe, MapPin } from 'lucide-react-native';
import type { EventSummaryItem } from '@/api/types';
import { resolveAssetUrl } from '@/api/client';
import { useAppTheme } from '@/design/theme';
import { useI18n } from '@/i18n';
import { FONT_FAMILY, SPACING, TYPOGRAPHY } from '@/design/tokens';
import { formatEventDateRange, formatIdr } from '@/utils/format';
import { StatusBadge } from './StatusBadge';

interface EventCardProps {
  event: EventSummaryItem;
  onPress: () => void;
  onPressOrganizer?: (slug: string) => void;
  compact?: boolean;
}

const FALLBACK_GRADIENTS: [string, string][] = [
  ['#132245', '#0B63F6'],
  ['#1A1F36', '#2E4057'],
  ['#0F2942', '#1C5D99'],
  ['#2A1728', '#5B2C4E'],
  ['#0E2A24', '#1B5E4E'],
];

function hashIndex(id: string): number {
  let sum = 0;
  for (let i = 0; i < id.length; i += 1) {
    sum = (sum + id.charCodeAt(i)) % FALLBACK_GRADIENTS.length;
  }
  return sum;
}

export function EventCard({ event, onPress, onPressOrganizer, compact = false }: EventCardProps) {
  const { colors, resolvedScheme } = useAppTheme();
  const { locale, t } = useI18n();
  const posterUrl = resolveAssetUrl(event.coverKey ?? event.coverImageKey);
  const logoUrl = resolveAssetUrl(event.organizer?.logoKey);
  const dateText = formatEventDateRange(event.startsAt, event.endsAt, event.timezone, locale);
  const locationText =
    event.type === 'ONLINE'
      ? t.common.online
      : [event.venueName, event.city].filter(Boolean).join(', ') || t.common.offline;
  const priceLabel =
    event.priceFrom === 0
      ? t.common.free
      : event.priceFrom != null
        ? formatIdr(event.priceFrom, t.common.free)
        : null;

  const [mountTime] = useState(() => Date.now());
  const isEnded = event.status === 'COMPLETED' || new Date(event.endsAt).getTime() <= mountTime;
  const statusTag =
    event.status === 'CANCELLED'
      ? { label: t.common.cancelled, tone: 'danger' as const }
      : isEnded
        ? { label: t.common.ended, tone: 'neutral' as const }
        : event.isSoldOut
          ? { label: t.common.soldOut, tone: 'warning' as const }
          : event.priceFrom === 0
            ? { label: t.common.free, tone: 'success' as const }
            : event.type === 'ONLINE'
              ? { label: t.common.online, tone: 'brand' as const }
              : null;

  const grad = FALLBACK_GRADIENTS[hashIndex(event.id)]!;

  return (
    <View
      style={[
        styles.card,
        compact ? styles.compactCard : undefined,
        {
          backgroundColor: colors.surface,
          borderColor:
            resolvedScheme === 'dark' ? colors.border : 'rgba(20, 33, 70, 0.06)',
        },
        Platform.OS === 'web'
          ? ({
              boxShadow:
                resolvedScheme === 'dark'
                  ? '0 10px 28px rgba(0, 0, 0, 0.34)'
                  : '0 8px 24px rgba(20, 33, 70, 0.06)',
            } as unknown as ViewStyle)
          : styles.cardShadow,
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${event.title}, ${dateText}`}
        onPress={onPress}
        style={({ pressed }) => [
          styles.mainTap,
          { opacity: pressed ? 0.94 : 1 },
          Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
        ]}
      >
        <View style={styles.posterWrap}>
          <View style={[styles.posterFrame, { backgroundColor: colors.surfaceSubtle }]}>
            {posterUrl ? (
              <Image
                source={{ uri: posterUrl }}
                contentFit="cover"
                transition={180}
                accessibilityLabel={`Poster ${event.title}`}
                style={styles.poster}
              />
            ) : (
              <LinearGradient
                colors={grad}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.posterFallback}
              >
                <View style={styles.fallbackCircle} />
                <Text style={styles.fallbackKicker} numberOfLines={1}>
                  {(event.category?.name ?? 'GOFEST').toUpperCase()}
                </Text>
                <Text style={styles.fallbackTitle} numberOfLines={2}>
                  {event.title}
                </Text>
              </LinearGradient>
            )}

            {statusTag ? (
              <View style={styles.badgeOverlay}>
                <StatusBadge label={statusTag.label} tone={statusTag.tone} />
              </View>
            ) : null}

            {priceLabel ? (
              <View style={styles.priceBadge}>
                <Text style={styles.priceBadgeText}>{priceLabel}</Text>
              </View>
            ) : null}
          </View>
        </View>

        <View style={styles.content}>
          {event.category?.name ? (
            <Text style={[styles.catLabel, { color: colors.brandPrimary }]} numberOfLines={1}>
              {event.category.name}
            </Text>
          ) : null}

          <Text style={[styles.title, { color: colors.textPrimary }]} numberOfLines={2}>
            {event.title}
          </Text>

          <View style={styles.metaStack}>
            <View style={styles.metaRow}>
              <CalendarDays size={14} color={colors.brandPrimary} strokeWidth={2} />
              <Text
                style={[TYPOGRAPHY.captionMedium, styles.metaText, { color: colors.textSecondary }]}
                numberOfLines={1}
              >
                {dateText}
              </Text>
            </View>

            <View style={styles.metaRow}>
              {event.type === 'ONLINE' ? (
                <Globe size={14} color={colors.textSecondary} strokeWidth={2} />
              ) : (
                <MapPin size={14} color={colors.textSecondary} strokeWidth={2} />
              )}
              <Text
                style={[TYPOGRAPHY.caption, styles.metaText, { color: colors.textSecondary }]}
                numberOfLines={1}
              >
                {locationText}
              </Text>
            </View>
          </View>
        </View>
      </Pressable>

      {event.organizer ? (
        <View style={styles.footerWrap}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Penyelenggara ${event.organizer.organizationName}`}
            disabled={!onPressOrganizer}
            onPress={() => {
              if (event.organizer?.slug && onPressOrganizer) {
                onPressOrganizer(event.organizer.slug);
              }
            }}
            style={({ pressed }) => [
              styles.organizerRow,
              {
                backgroundColor: pressed && onPressOrganizer
                  ? colors.brandSoft
                  : colors.surfaceSubtle,
              },
              Platform.OS === 'web' && onPressOrganizer
                ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                : undefined,
            ]}
          >
            {logoUrl ? (
              <Image
                source={{ uri: logoUrl }}
                contentFit="contain"
                style={[styles.orgLogo, { backgroundColor: colors.surface }]}
              />
            ) : (
              <View style={[styles.orgInitial, { backgroundColor: colors.navActiveBg }]}>
                <Text style={styles.orgInitialText}>
                  {event.organizer.organizationName.slice(0, 1).toUpperCase()}
                </Text>
              </View>
            )}
            <Text
              style={[TYPOGRAPHY.captionMedium, styles.orgName, { color: colors.textPrimary }]}
              numberOfLines={1}
            >
              {event.organizer.organizationName}
            </Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 24,
    borderWidth: 1,
    overflow: 'hidden',
  },
  cardShadow: {
    shadowColor: '#142146',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.07,
    shadowRadius: 18,
    elevation: 4,
  },
  compactCard: {
    width: 280,
  },
  mainTap: {
    width: '100%',
  },
  posterWrap: {
    padding: 8,
    paddingBottom: 0,
  },
  posterFrame: {
    width: '100%',
    aspectRatio: 16 / 10,
    borderRadius: 18,
    overflow: 'hidden',
    position: 'relative',
  },
  poster: {
    width: '100%',
    height: '100%',
  },
  posterFallback: {
    flex: 1,
    alignItems: 'flex-start',
    justifyContent: 'flex-end',
    padding: SPACING.base,
    gap: 4,
    overflow: 'hidden',
  },
  fallbackCircle: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    top: -45,
    right: -35,
  },
  fallbackKicker: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 10,
    letterSpacing: 1.2,
    color: 'rgba(255, 255, 255, 0.82)',
  },
  fallbackTitle: {
    fontFamily: FONT_FAMILY.extrabold,
    fontSize: 17,
    lineHeight: 22,
    letterSpacing: -0.3,
    color: '#FFFFFF',
    paddingRight: 96,
  },
  badgeOverlay: {
    position: 'absolute',
    top: 10,
    left: 10,
  },
  priceBadge: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.82)',
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  priceBadgeText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 12,
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },
  content: {
    paddingHorizontal: SPACING.base,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.md,
    gap: 4,
  },
  catLabel: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 11,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  title: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 17,
    lineHeight: 23,
    letterSpacing: -0.3,
  },
  metaStack: {
    marginTop: 4,
    gap: 4,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaText: {
    flex: 1,
  },
  footerWrap: {
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.md,
  },
  organizerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    minHeight: 38,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  orgLogo: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  orgInitial: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orgInitialText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 11,
    color: '#FFFFFF',
  },
  orgName: {
    flex: 1,
  },
});
