import { useTranslation } from "react-i18next";
import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, Modal, ScrollView, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../api/client";
import { colors, fonts, money } from "../theme";

const FAQ = [
  {
    q: "faqHelp.1.q",
    a: "faqHelp.1.a",
  },
  {
    q: "faqHelp.2.q",
    a: "faqHelp.2.a",
  },
  {
    q: "faqHelp.3.q",
    a: "faqHelp.3.a",
  },
  {
    q: "faqHelp.4.q",
    a: "faqHelp.4.a",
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

/**
 * `navigation` est optionnel : si fourni, un lien permet de revoir la
 * présentation initiale de l'application (écran Onboarding).
 */
export default function HelpDocModal({ visible, onClose, navigation }) {
  const { t } = useTranslation();
  const [tiers, setTiers] = useState([]);

  useEffect(() => {
    if (!visible) return;
    api.get("/client/duration-tiers").then(({ data }) => setTiers(data)).catch(() => {});
  }, [visible]);

  const sortedTiers = [...tiers].sort((a, b) => a.minAmount - b.minAmount);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.title}>{t("help.howItWorks")}</Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={24} color={colors.inkSoft} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 10 }}>
            <Text style={styles.sectionLabel}>{t("help.delayByAmount")}</Text>
            {sortedTiers.length > 0 ? (
              <View style={styles.table}>
                <View style={[styles.tableRow, styles.tableHeaderRow]}>
                  <Text style={[styles.tableCell, styles.tableHeaderText, { flex: 1.3 }]}>{t("help.from")}</Text>
                  <Text style={[styles.tableCell, styles.tableHeaderText]}>{t("help.delay")}</Text>
                </View>
                {sortedTiers.map((t, i) => (
                  <View key={t.id || i} style={[styles.tableRow, i % 2 === 1 && styles.tableRowAlt]}>
                    <Text style={[styles.tableCell, { flex: 1.3, fontWeight: "700" }]}>{money(t.minAmount)} FCFA</Text>
                    <Text style={styles.tableCell}>{t.durationDays} jours</Text>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={styles.faqAnswer}>{t("help.noTable")}</Text>
            )}

            <Text style={[styles.sectionLabel, { marginTop: 22 }]}>{t("aide.faqTitle")}</Text>
            <View style={styles.faqCard}>
              {FAQ.map((item, i) => (
                <View key={item.q}>
                  <FaqItem item={item} />
                  {i < FAQ.length - 1 && <View style={styles.faqDivider} />}
                </View>
              ))}
            </View>

            {!!navigation && (
              <Pressable
                style={styles.linkRow}
                onPress={() => {
                  onClose?.();
                  navigation.navigate("Onboarding");
                }}
              >
                <Ionicons name="play-circle-outline" size={20} color={colors.gold} />
                <Text style={styles.linkText}>{t("aide.replayIntro")}</Text>
              </Pressable>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(15,27,51,0.5)", justifyContent: "flex-end" },
  card: {
    backgroundColor: colors.paper, borderTopLeftRadius: 22, borderTopRightRadius: 22,
    padding: 22, paddingTop: 18, maxHeight: "82%",
  },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 14 },
  title: { fontFamily: fonts.display, fontSize: 19, fontWeight: "800", color: colors.ink },
  sectionLabel: { fontSize: 12, fontWeight: "700", color: colors.inkSoft, textTransform: "uppercase", letterSpacing: 0.4, marginBottom: 10 },
  table: { backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.line, overflow: "hidden" },
  tableRow: { flexDirection: "row", paddingVertical: 10, paddingHorizontal: 14 },
  tableHeaderRow: { backgroundColor: colors.ink },
  tableRowAlt: { backgroundColor: colors.paper },
  tableCell: { flex: 1, fontSize: 13.5, color: colors.ink },
  tableHeaderText: { color: "#fff", fontWeight: "700", fontSize: 11.5, textTransform: "uppercase", letterSpacing: 0.3 },
  faqCard: { backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.line, overflow: "hidden" },
  faqItem: { padding: 14 },
  faqHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  faqQuestion: { fontSize: 14, fontWeight: "600", color: colors.ink, flex: 1, marginRight: 10 },
  faqAnswer: { fontSize: 13, color: colors.inkSoft, marginTop: 10, lineHeight: 19 },
  faqDivider: { height: 1, backgroundColor: colors.line, marginHorizontal: 14 },
  linkRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 22, marginBottom: 8, justifyContent: "center" },
  linkText: { color: colors.gold, fontSize: 14, fontWeight: "700" },
});
