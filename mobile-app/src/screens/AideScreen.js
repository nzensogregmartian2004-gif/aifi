import { useTranslation } from "react-i18next";
import React, { useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, fonts } from "../theme";
import { ONBOARDING_SEEN_KEY } from "./OnboardingScreen";

const FAQ = [
  {
    q: "faqAide.1.q",
    a: "faqAide.1.a",
  },
  {
    q: "faqAide.2.q",
    a: "faqAide.2.a",
  },
  {
    q: "faqAide.3.q",
    a: "faqAide.3.a",
  },
  {
    q: "faqAide.4.q",
    a: "faqAide.4.a",
  },
];

function FaqItem({ item }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <Pressable style={styles.faqItem} onPress={() => setOpen((v) => !v)}>
      <View style={styles.faqHeader}>
        <Text style={styles.faqQuestion}>{t(item.q)}</Text>
        <Ionicons name={open ? "chevron-up" : "chevron-down"} size={18} color={colors.inkSoft} />
      </View>
      {open && <Text style={styles.faqAnswer}>{t(item.a)}</Text>}
    </Pressable>
  );
}

export default function AideScreen({ navigation }) {
  const { t } = useTranslation();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.paper }} contentContainerStyle={{ padding: 20, paddingTop: 60, paddingBottom: 40 }}>
      <Text style={styles.title}>Aide</Text>
      <Text style={styles.subtitle}>{t("aide.subtitle")}</Text>

      <Pressable style={styles.mainCard} onPress={() => navigation.navigate("AideMessages")}>
        <View style={styles.mainCardIcon}>
          <Ionicons name="chatbubbles" size={22} color={colors.white} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.mainCardTitle}>{t("aide.chatTitle")}</Text>
          <Text style={styles.mainCardText}>{t("aide.chatText")}</Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.inkSoft} />
      </Pressable>

      <Text style={styles.sectionLabel}>{t("aide.faqTitle")}</Text>
      <View style={styles.faqCard}>
        {FAQ.map((item, i) => (
          <View key={item.q}>
            <FaqItem item={item} />
            {i < FAQ.length - 1 && <View style={styles.faqDivider} />}
          </View>
        ))}
      </View>

      <Pressable
        style={styles.linkRow}
        onPress={() => navigation.navigate("Onboarding")}
      >
        <Ionicons name="play-circle-outline" size={20} color={colors.gold} />
        <Text style={styles.linkText}>{t("aide.replayIntro")}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.display, fontSize: 26, fontWeight: "800", color: colors.ink },
  subtitle: { color: colors.inkSoft, fontSize: 14, marginTop: 4, marginBottom: 22 },
  mainCard: {
    flexDirection: "row", alignItems: "center", backgroundColor: colors.ink,
    borderRadius: 18, padding: 16, gap: 14,
  },
  mainCardIcon: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: colors.gold,
    alignItems: "center", justifyContent: "center",
  },
  mainCardTitle: { color: "#fff", fontSize: 15, fontWeight: "700" },
  mainCardText: { color: "#8895ac", fontSize: 12.5, marginTop: 2 },
  sectionLabel: { fontSize: 13, fontWeight: "700", color: colors.inkSoft, textTransform: "uppercase", letterSpacing: 0.4, marginTop: 26, marginBottom: 10 },
  faqCard: { backgroundColor: "#fff", borderRadius: 18, borderWidth: 1, borderColor: colors.line, overflow: "hidden" },
  faqItem: { padding: 16 },
  faqHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  faqQuestion: { fontSize: 14.5, fontWeight: "600", color: colors.ink, flex: 1, marginRight: 10 },
  faqAnswer: { fontSize: 13.5, color: colors.inkSoft, marginTop: 10, lineHeight: 19 },
  faqDivider: { height: 1, backgroundColor: colors.line, marginHorizontal: 16 },
  linkRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 24, justifyContent: "center" },
  linkText: { color: colors.gold, fontSize: 14, fontWeight: "700" },
});
