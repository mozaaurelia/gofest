import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { gfColors } from "@/constants/gf-theme";
import Svg, { Circle, Rect } from "react-native-svg";
import { useTranslation } from "@/context/language-context";

type Props = {
  title?: string;
};

function EventGuideIllustration() {
  return (
    <Svg viewBox="0 0 28 18" width={28} height={18}>
      <Rect x={3} y={2} width={22} height={14} rx={3} fill="#E2E5EA" stroke="#D1D5DB" strokeWidth={0.8} />
      <Rect x={6} y={5.5} width={7} height={2.4} rx={1.2} fill="#2FA8C0" />
      <Rect x={6} y={9.2} width={10} height={2.4} rx={1.2} fill="#FACC15" />
      <Rect x={17.5} y={5.5} width={4} height={6} rx={1} fill="#F43F5E" />
      <Circle cx={22} cy={14.5} r={1.4} fill="#22C55E" />
    </Svg>
  );
}

export default function EventGuideSectionHeader({ title }: Props) {
  const { t } = useTranslation();
  const display = title ?? t("eventGuide.header");
  return (
    <View style={styles.row}>
      <Text style={styles.title}>{display}</Text>
      <EventGuideIllustration />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: "#FFFFFF",
  },
  title: {
    fontSize: 16,
    fontWeight: "800",
    color: gfColors.text,
  },
});
