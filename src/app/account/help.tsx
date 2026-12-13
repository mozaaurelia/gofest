import React from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import {
  ChevronRight,
  ExternalLink,
  FileText,
  Headphones,
  Mail,
  MessageCircle,
  Phone,
} from 'lucide-react-native';
import { publicApi } from '@/api/endpoints';
import { useAppTheme } from '@/design/theme';
import { FONT_FAMILY, LAYOUT, SPACING, TYPOGRAPHY } from '@/design/tokens';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { ErrorState, ListSkeleton } from '@/components/ui/ScreenState';

export default function HelpScreen() {
  const router = useRouter();
  const { colors, resolvedScheme } = useAppTheme();

  const settingsQuery = useQuery({
    queryKey: ['public', 'settings'],
    queryFn: () => publicApi.getSettings(),
    staleTime: 120_000,
  });

  const cmsQuery = useQuery({
    queryKey: ['public', 'cms-site'],
    queryFn: () => publicApi.getCmsSite(),
    staleTime: 120_000,
  });

  const contactEmail = cmsQuery.data?.settings?.email || settingsQuery.data?.settings?.contactEmail;
  const contactPhone = cmsQuery.data?.settings?.phone || settingsQuery.data?.settings?.contactPhone;
  const whatsapp = cmsQuery.data?.settings?.whatsapp;
  const isDark = resolvedScheme === 'dark';
  const cardBorder = isDark ? colors.border : 'rgba(20, 33, 70, 0.06)';

  const openSafeUrl = (url: string) => {
    if (!/^(https?:|mailto:|tel:)/i.test(url)) return;
    void Linking.openURL(url).catch(() => {});
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader title="Bantuan & Kontak" />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.maxWrap}>
          <View style={[styles.introCard, { backgroundColor: colors.surface, borderColor: cardBorder }]}>
            <View style={[styles.introIcon, { backgroundColor: colors.brandSoft }]}>
              <Headphones size={22} color={colors.brandPrimary} strokeWidth={2.1} />
            </View>
            <View style={styles.introCopy}>
              <Text style={[styles.introTitle, { color: colors.textPrimary }]}>
                Butuh bantuan pesanan atau tiket?
              </Text>
              <Text style={[styles.introDesc, { color: colors.textSecondary }]}>
                Hubungi kanal resmi Gofest atau baca ketentuan layanan di bawah ini.
              </Text>
            </View>
          </View>

          {settingsQuery.isLoading && cmsQuery.isLoading ? (
            <ListSkeleton count={2} />
          ) : settingsQuery.isError && cmsQuery.isError ? (
            <ErrorState
              error={settingsQuery.error}
              onRetry={() => {
                void settingsQuery.refetch();
                void cmsQuery.refetch();
              }}
            />
          ) : (
            <>
              <View style={styles.section}>
                <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
                  Kontak Resmi
                </Text>
                <View style={[styles.groupCard, { backgroundColor: colors.surface, borderColor: cardBorder }]}>
                  {!contactEmail && !contactPhone && !whatsapp ? (
                    <View style={styles.emptyPad}>
                      <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>
                        Kontak layanan belum dipublikasikan oleh administrator platform.
                      </Text>
                    </View>
                  ) : (
                    <>
                      {contactEmail ? (
                        <Pressable
                          accessibilityRole="link"
                          onPress={() => openSafeUrl(`mailto:${contactEmail}`)}
                          style={({ pressed }) => [
                            styles.row,
                            {
                              backgroundColor: pressed ? colors.surfaceSubtle : 'transparent',
                              borderBottomColor: colors.border,
                              borderBottomWidth: contactPhone || whatsapp ? StyleSheet.hairlineWidth : 0,
                            },
                          ]}
                        >
                          <View style={[styles.iconTile, { backgroundColor: colors.brandSoft }]}>
                            <Mail size={18} color={colors.brandPrimary} strokeWidth={2} />
                          </View>
                          <View style={styles.rowBody}>
                            <Text style={[styles.rowSub, { color: colors.textSecondary }]}>Email</Text>
                            <Text style={[styles.rowLabel, { color: colors.textPrimary }]} numberOfLines={1}>
                              {contactEmail}
                            </Text>
                          </View>
                          <ExternalLink size={16} color={colors.textTertiary} strokeWidth={2} />
                        </Pressable>
                      ) : null}

                      {contactPhone ? (
                        <Pressable
                          accessibilityRole="link"
                          onPress={() => openSafeUrl(`tel:${contactPhone.replace(/\s+/g, '')}`)}
                          style={({ pressed }) => [
                            styles.row,
                            {
                              backgroundColor: pressed ? colors.surfaceSubtle : 'transparent',
                              borderBottomColor: colors.border,
                              borderBottomWidth: whatsapp ? StyleSheet.hairlineWidth : 0,
                            },
                          ]}
                        >
                          <View style={[styles.iconTile, { backgroundColor: colors.brandSoft }]}>
                            <Phone size={18} color={colors.brandPrimary} strokeWidth={2} />
                          </View>
                          <View style={styles.rowBody}>
                            <Text style={[styles.rowSub, { color: colors.textSecondary }]}>Telepon</Text>
                            <Text style={[styles.rowLabel, { color: colors.textPrimary }]} numberOfLines={1}>
                              {contactPhone}
                            </Text>
                          </View>
                          <ExternalLink size={16} color={colors.textTertiary} strokeWidth={2} />
                        </Pressable>
                      ) : null}

                      {whatsapp ? (
                        <Pressable
                          accessibilityRole="link"
                          onPress={() =>
                            openSafeUrl(`https://wa.me/${whatsapp.replace(/[^\d]/g, '')}`)
                          }
                          style={({ pressed }) => [
                            styles.row,
                            { backgroundColor: pressed ? colors.surfaceSubtle : 'transparent' },
                          ]}
                        >
                          <View style={[styles.iconTile, { backgroundColor: colors.successBg }]}>
                            <MessageCircle size={18} color={colors.success} strokeWidth={2} />
                          </View>
                          <View style={styles.rowBody}>
                            <Text style={[styles.rowSub, { color: colors.textSecondary }]}>WhatsApp</Text>
                            <Text style={[styles.rowLabel, { color: colors.textPrimary }]} numberOfLines={1}>
                              {whatsapp}
                            </Text>
                          </View>
                          <ExternalLink size={16} color={colors.textTertiary} strokeWidth={2} />
                        </Pressable>
                      ) : null}
                    </>
                  )}
                </View>
              </View>

              <View style={styles.section}>
                <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
                  Dokumen Legal
                </Text>
                <View style={[styles.groupCard, { backgroundColor: colors.surface, borderColor: cardBorder }]}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => router.push({ pathname: '/legal/[slug]', params: { slug: 'terms' } })}
                    style={({ pressed }) => [
                      styles.row,
                      {
                        backgroundColor: pressed ? colors.surfaceSubtle : 'transparent',
                        borderBottomColor: colors.border,
                        borderBottomWidth: StyleSheet.hairlineWidth,
                      },
                    ]}
                  >
                    <View style={[styles.iconTile, { backgroundColor: colors.surfaceSubtle }]}>
                      <FileText size={18} color={colors.textSecondary} strokeWidth={2} />
                    </View>
                    <View style={styles.rowBody}>
                      <Text style={[styles.rowLabel, { color: colors.textPrimary }]}>
                        Syarat & Ketentuan
                      </Text>
                    </View>
                    <ChevronRight size={17} color={colors.textTertiary} strokeWidth={2} />
                  </Pressable>

                  <Pressable
                    accessibilityRole="button"
                    onPress={() => router.push({ pathname: '/legal/[slug]', params: { slug: 'privacy' } })}
                    style={({ pressed }) => [
                      styles.row,
                      { backgroundColor: pressed ? colors.surfaceSubtle : 'transparent' },
                    ]}
                  >
                    <View style={[styles.iconTile, { backgroundColor: colors.surfaceSubtle }]}>
                      <FileText size={18} color={colors.textSecondary} strokeWidth={2} />
                    </View>
                    <View style={styles.rowBody}>
                      <Text style={[styles.rowLabel, { color: colors.textPrimary }]}>
                        Kebijakan Privasi
                      </Text>
                    </View>
                    <ChevronRight size={17} color={colors.textTertiary} strokeWidth={2} />
                  </Pressable>
                </View>
              </View>
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { padding: SPACING.base, paddingBottom: SPACING.xxl },
  maxWrap: { width: '100%', maxWidth: LAYOUT.maxContentWidth, alignSelf: 'center', gap: 18 },
  introCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: 22,
    borderWidth: 1,
  },
  introIcon: {
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  introCopy: {
    flex: 1,
    gap: 3,
  },
  introTitle: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 15.5,
    lineHeight: 21,
  },
  introDesc: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 13,
    lineHeight: 19,
  },
  section: {
    gap: 8,
  },
  sectionTitle: {
    fontFamily: FONT_FAMILY.semibold,
    fontSize: 13,
    paddingHorizontal: 6,
  },
  groupCard: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
  },
  emptyPad: {
    padding: 16,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    minHeight: 60,
    paddingHorizontal: 15,
    paddingVertical: 11,
  },
  iconTile: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowBody: {
    flex: 1,
    gap: 1,
  },
  rowLabel: {
    fontFamily: FONT_FAMILY.semibold,
    fontSize: 14.5,
    lineHeight: 20,
  },
  rowSub: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12,
  },
});
