import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { getConcertDetailById } from "@/constants/concert-detail-data";
import { useTranslation } from "@/context/language-context";
import { eventAddress, eventDate, eventSubtitle } from "@/utils/event-i18n";
import { EventGuideHeader, EventGuideSectionHeader, EventGuideContent } from "@/components/event-guide";
import { OnboardingBackground } from "@/components/onboarding";

export default function EventGuideScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const concert = getConcertDetailById(id);

  if (!concert) return null;

  const title = `${concert.title} ${eventSubtitle(t, concert) ?? ""}`.trim();
  const displayTitle = title.length > 32 ? `${title.slice(0, 32)}...` : title;
  const subtitle = `${eventDate(t, concert)} • ${eventAddress(t, concert)}`;

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <OnboardingBackground />
      <EventGuideHeader title={displayTitle} subtitle={subtitle} />

      <ScrollView bounces contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <EventGuideSectionHeader />

        <View style={styles.divider} />

        <EventGuideContent timeRange={concert.timeRange} address={eventAddress(t, concert)} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "transparent",
  },
  scrollContent: {
    flexGrow: 1,
  },
  divider: {
    height: 8,
    backgroundColor: "#F0F2F4",
  },
});
