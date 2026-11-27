import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { colors, money } from "../theme";

/**
 * `settings` : réponse de GET /client/settings (contient serviceFeePercent,
 * premiumServiceFeePercent, freePointsCap).
 * Les libellés restent corrects même si `settings` n'est pas encore chargé
 * (affichage générique en attendant).
 */
export function getPremiumBenefits(settings, t) {
  return [
    {
      icon: "pricetag",
      title: t("benefits.feesTitle"),
      text: settings
        ? t("benefits.feesText", { premium: settings.premiumServiceFeePercent, normal: settings.serviceFeePercent })
        : t("benefits.feesGeneric"),
    },
    {
      icon: "trending-up",
      title: t("benefits.ceilingTitle"),
      text: settings
        ? t("benefits.ceilingText", { cap: settings.freePointsCap })
        : t("benefits.ceilingGeneric"),
    },
    { icon: "shield-checkmark", title: t("benefits.trustTitle"), text: t("benefits.trustText") },
    { icon: "people", title: t("benefits.referralTitle"), text: t("benefits.referralText") },
    { icon: "flash", title: t("benefits.vipTitle"), text: t("benefits.vipText") },
    {
      icon: "time",
      title: t("benefits.graceTitle"),
      text: t("benefits.graceText", { days: settings?.premiumGraceDays ?? 3 }),
    },
  ];
}

export default function PremiumBenefitsList({ settings, compact }) {
  const { t } = useTranslation();
  const benefits = getPremiumBenefits(settings, t);
  return (
    <View>
      {benefits.map((b) => (
        <View key={b.title} style={[styles.row, compact && { marginBottom: 12 }]}>
          <View style={styles.iconWrap}>
            <Ionicons name={b.icon} size={18} color={colors.premium} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{b.title}</Text>
            {!compact && <Text style={styles.text}>{b.text}</Text>}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "flex-start", marginBottom: 18 },
  iconWrap: {
    width: 34, height: 34, borderRadius: 12, backgroundColor: colors.premiumSoft,
    alignItems: "center", justifyContent: "center", marginRight: 12, marginTop: 1,
  },
  title: { fontSize: 14.5, fontWeight: "700", color: colors.ink },
  text: { fontSize: 12.5, color: colors.inkSoft, marginTop: 2, lineHeight: 17 },
});
