import React from "react";
import { StyleSheet, View } from "react-native";
import { useTranslation } from "@/context/language-context";
import { WristbandQuestion } from "@/components/wristband";

type Props = {
  timeRange: string;
  address: string;
};

export default function EventGuideContent({ timeRange, address }: Props) {
  const { t } = useTranslation();
  const items = [
    {
      question: t("eventGuide.schedule.title"),
      bullets: [
        t("eventGuide.schedule.gate"),
        t("eventGuide.schedule.show", { time: timeRange }),
        t("eventGuide.schedule.arrive"),
      ],
    },
    {
      question: t("eventGuide.bring.title"),
      bullets: [t("eventGuide.bring.evoucher"), t("eventGuide.bring.id"), t("eventGuide.bring.wristband")],
    },
    {
      question: t("eventGuide.rules.title"),
      bullets: [t("eventGuide.rules.prohibited"), t("eventGuide.rules.reentry"), t("eventGuide.rules.smoking")],
    },
    {
      question: t("eventGuide.location.title"),
      bullets: [address, t("eventGuide.location.transport")],
    },
    {
      question: t("eventGuide.help.title"),
      answer: t("eventGuide.help.body"),
    },
  ];

  return (
    <View style={styles.wrap}>
      {items.map((qa, idx) => (
        <WristbandQuestion key={idx} question={qa.question} answer={qa.answer} bullets={qa.bullets} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: 20,
    paddingTop: 6,
    paddingBottom: 32,
    backgroundColor: "#FFFFFF",
  },
});
