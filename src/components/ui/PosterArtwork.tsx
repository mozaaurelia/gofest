import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import type { EventSummaryItem } from '@/api/types';
import { FONT_FAMILY } from '@/design/tokens';
import type { AppLocale } from '@/i18n/translations';
import { formatEventDateRange, formatIdr } from '@/utils/format';

export interface PosterTheme {
  backdropLight: [string, string, string];
  backdropDark: [string, string, string];
  cardGradient: [string, string, string];
  inkPrimary: string;
  inkSecondary: string;
  accent: string;
  variant: 'dark-stage' | 'editorial-card' | 'midnight-blue' | 'crimson-noir' | 'forest-velvet';
}

export const POSTER_THEMES: PosterTheme[] = [
  {
    // Clean pale silver mist backdrop (crisp contrast for real GoFest navy/blue logo!)
    backdropLight: ['#DCE1EA', '#E7EBF2', '#F4F6FA'],
    backdropDark: ['#181D29', '#131823', '#0E131D'],
    cardGradient: ['#0D131F', '#142038', '#090D16'],
    inkPrimary: '#F8FAFC',
    inkSecondary: '#CBD5E1',
    accent: '#E7C573',
    variant: 'dark-stage',
  },
  {
    // Gallery soft pearl backdrop
    backdropLight: ['#D9DFEA', '#E8ECF4', '#F4F6FA'],
    backdropDark: ['#1C222D', '#151B25', '#0E131D'],
    cardGradient: ['#1E242E', '#2B3340', '#161B24'],
    inkPrimary: '#111827',
    inkSecondary: '#475569',
    accent: '#0B63F6',
    variant: 'editorial-card',
  },
  {
    // Cool ice-blue mist backdrop
    backdropLight: ['#D2DFEF', '#E4ECF7', '#F4F6FA'],
    backdropDark: ['#121E36', '#101829', '#0E131D'],
    cardGradient: ['#0A1B3F', '#0F3682', '#08142E'],
    inkPrimary: '#FFFFFF',
    inkSecondary: '#BFDBFE',
    accent: '#60A5FA',
    variant: 'midnight-blue',
  },
  {
    // Soft blush-stone mist backdrop
    backdropLight: ['#E4DBD9', '#EFE9E7', '#F4F6FA'],
    backdropDark: ['#24171A', '#1A1318', '#0E131D'],
    cardGradient: ['#1C1115', '#3D1922', '#120A0D'],
    inkPrimary: '#FFF7ED',
    inkSecondary: '#FDBA74',
    accent: '#FB923C',
    variant: 'crimson-noir',
  },
  {
    // Soft sage-mist backdrop
    backdropLight: ['#D5E3DF', '#E6EFEC', '#F4F6FA'],
    backdropDark: ['#11211D', '#101A19', '#0E131D'],
    cardGradient: ['#0B1F1B', '#143B32', '#071411'],
    inkPrimary: '#ECFDF5',
    inkSecondary: '#A7F3D0',
    accent: '#34D399',
    variant: 'forest-velvet',
  },
];

export function getPosterTheme(index: number): PosterTheme {
  return POSTER_THEMES[Math.abs(index) % POSTER_THEMES.length]!;
}

interface PosterArtworkProps {
  event: EventSummaryItem;
  themeIndex: number;
  locale: AppLocale;
  freeLabel: string;
}

export function PosterArtwork({ event, themeIndex, locale, freeLabel }: PosterArtworkProps) {
  const theme = getPosterTheme(themeIndex);
  const dateText = formatEventDateRange(event.startsAt, event.endsAt, event.timezone, locale);
  const locationText =
    event.type === 'ONLINE'
      ? 'ONLINE SESSION'
      : [event.venueName, event.city].filter(Boolean).join(' • ') || 'INDONESIA';
  const orgName = event.organizer?.organizationName ?? 'GOFEST';
  const priceText =
    event.priceFrom != null ? formatIdr(event.priceFrom, freeLabel) : null;

  if (theme.variant === 'editorial-card') {
    return (
      <LinearGradient colors={theme.cardGradient} style={styles.fill}>
        <View style={styles.galleryTopMeta}>
          <Text style={styles.galleryTopLabel} numberOfLines={1}>
            {orgName.toUpperCase()}
          </Text>
          {event.category?.name ? (
            <View style={styles.galleryDotBadge}>
              <Text style={styles.galleryDotText}>{event.category.name.slice(0, 1).toUpperCase()}</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.gallerySheet}>
          {event.category?.name ? (
            <Text style={styles.galleryKicker} numberOfLines={1}>
              {event.category.name.toUpperCase()}
            </Text>
          ) : null}
          <Text style={styles.galleryTitle} numberOfLines={3}>
            {event.title}
          </Text>
          <View style={styles.galleryDivider} />
          <Text style={styles.galleryDate} numberOfLines={2}>
            {dateText}
          </Text>
          <Text style={styles.galleryLocation} numberOfLines={2}>
            {locationText}
          </Text>
          <View style={styles.galleryFooterChip}>
            <Text style={styles.galleryFooterText}>
              {priceText ? `${priceText} • GOFEST` : 'TIKET DI GOFEST'}
            </Text>
          </View>
        </View>
      </LinearGradient>
    );
  }

  return (
    <LinearGradient
      colors={theme.cardGradient}
      start={{ x: 0.1, y: 0 }}
      end={{ x: 0.9, y: 1 }}
      style={styles.fill}
    >
      {/* Subtle geometric stage beam accents */}
      <View
        style={[
          styles.stageRing,
          { borderColor: `${theme.accent}33` },
        ]}
      />
      <View
        style={[
          styles.stageRingInner,
          { borderColor: `${theme.accent}24` },
        ]}
      />

      <View style={styles.darkInner}>
        <View style={styles.topRow}>
          <Text style={[styles.orgKicker, { color: theme.accent }]} numberOfLines={1}>
            {orgName.toUpperCase()}
          </Text>
          {event.category?.name ? (
            <View style={[styles.catPill, { borderColor: `${theme.accent}55` }]}>
              <Text style={[styles.catPillText, { color: theme.inkPrimary }]} numberOfLines={1}>
                {event.category.name}
              </Text>
            </View>
          ) : null}
        </View>

        <View style={styles.centerBlock}>
          <Text style={[styles.posterTitle, { color: theme.inkPrimary }]} numberOfLines={4}>
            {event.title}
          </Text>
        </View>

        <View style={styles.bottomBlock}>
          <View style={[styles.accentRule, { backgroundColor: theme.accent }]} />
          <Text style={[styles.posterDate, { color: theme.inkPrimary }]} numberOfLines={1}>
            {dateText}
          </Text>
          <Text style={[styles.posterLoc, { color: theme.inkSecondary }]} numberOfLines={1}>
            {locationText}
          </Text>
          <View style={styles.posterMetaFoot}>
            <Text style={[styles.footBrand, { color: theme.inkSecondary }]}>GOFEST LIVE</Text>
            {priceText ? (
              <Text style={[styles.footPrice, { color: theme.accent }]}>{priceText}</Text>
            ) : null}
          </View>
        </View>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
    width: '100%',
    height: '100%',
    position: 'relative',
    overflow: 'hidden',
  },
  stageRing: {
    position: 'absolute',
    width: 240,
    height: 240,
    borderRadius: 120,
    borderWidth: 1.5,
    top: -80,
    right: -70,
  },
  stageRingInner: {
    position: 'absolute',
    width: 170,
    height: 170,
    borderRadius: 85,
    borderWidth: 1,
    bottom: 24,
    left: -60,
  },
  darkInner: {
    flex: 1,
    padding: 18,
    paddingBottom: 26,
    justifyContent: 'space-between',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  orgKicker: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 10,
    letterSpacing: 1.3,
    flex: 1,
  },
  catPill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  catPillText: {
    fontFamily: FONT_FAMILY.semibold,
    fontSize: 10,
  },
  centerBlock: {
    paddingVertical: 10,
  },
  posterTitle: {
    fontFamily: FONT_FAMILY.extrabold,
    fontSize: 22,
    lineHeight: 27,
    letterSpacing: -0.5,
  },
  bottomBlock: {
    gap: 4,
  },
  accentRule: {
    width: 32,
    height: 3,
    borderRadius: 2,
    marginBottom: 6,
  },
  posterDate: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 12,
    letterSpacing: 0.2,
  },
  posterLoc: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 11,
  },
  posterMetaFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255, 255, 255, 0.16)',
  },
  footBrand: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 9,
    letterSpacing: 1.4,
  },
  footPrice: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  // Editorial gallery poster variant (inspired by IMG_6964)
  galleryTopMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 8,
  },
  galleryTopLabel: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 9,
    letterSpacing: 1.2,
    color: '#E2E8F0',
    flex: 1,
  },
  galleryDotBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#0B63F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  galleryDotText: {
    fontFamily: FONT_FAMILY.extrabold,
    fontSize: 10,
    color: '#FFFFFF',
  },
  gallerySheet: {
    flex: 1,
    marginHorizontal: 12,
    marginBottom: 22,
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  galleryKicker: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 10,
    letterSpacing: 1.2,
    color: '#0B63F6',
  },
  galleryTitle: {
    fontFamily: FONT_FAMILY.extrabold,
    fontSize: 18,
    lineHeight: 23,
    letterSpacing: -0.4,
    color: '#111827',
    textAlign: 'center',
  },
  galleryDivider: {
    width: 28,
    height: 2,
    backgroundColor: '#CBD5E1',
    marginVertical: 4,
  },
  galleryDate: {
    fontFamily: FONT_FAMILY.semibold,
    fontSize: 12,
    color: '#1E293B',
    textAlign: 'center',
  },
  galleryLocation: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 11,
    color: '#475569',
    textAlign: 'center',
  },
  galleryFooterChip: {
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: '#EBF2FF',
  },
  galleryFooterText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 10,
    color: '#0B63F6',
    letterSpacing: 0.4,
  },
});
