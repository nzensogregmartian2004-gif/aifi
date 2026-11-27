import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { Card } from "./ui";
import { colors, money } from "../theme";

// Index du palier courant : le plus haut palier dont le minimum est <= points
function currentIndex(tiers, value) {
  let idx = -1;
  tiers.forEach((tier, i) => {
    if (value >= tier.minPoints) idx = i;
  });
  return idx;
}

// Grille visible par tous les clients, y compris les comptes qui viennent d'être créés.
// `points` = points retenus pour le plafond (déjà plafonnés à freePointsCap sans AIFI+).
export default function PointsGridCard({ points, ceilingPoints, freePointsCap, isPremium, ceilingTiers = [], durationTiers = [] }) {
  const { t } = useTranslation();
  if (!ceilingTiers.length && !durationTiers.length) return null;
  // Le palier surligné correspond au plafond (points réels), pas au niveau de confiance affiché.
  const myIdx = typeof ceilingPoints === "number" ? currentIndex(ceilingTiers, ceilingPoints) : -1;

  return (
    <Card style={styles.card}>
      <Text style={styles.title}>{t("grid.title")}</Text>
      <Text style={styles.intro}>{t("grid.intro")}</Text>
      {myIdx >= 0 && typeof points === "number" && (
        <Text style={styles.note}>{t("grid.yourLevel", { points, tier: ceilingTiers[myIdx].minPoints })}</Text>
      )}

      {ceilingTiers.length > 0 && (
        <>
          <Text style={styles.section}>{t("grid.points")}</Text>
          {ceilingTiers.map((tier, i) => {
            const locked = !isPremium && typeof freePointsCap === "number" && tier.minPoints > freePointsCap;
            return (
              <Row
                key={tier.id}
                left={t("grid.rowPoints", { count: tier.minPoints })}
                right={`${money(tier.ceiling)} FCFA`}
                highlight={i === myIdx}
                locked={locked}
              />
            );
          })}
        </>
      )}

      {durationTiers.length > 0 && (
        <>
          <Text style={styles.section}>{t("grid.amount")}</Text>
          {durationTiers.map((d) => (
            <Row
              key={d.id}
              left={t("grid.rowFrom", { amount: money(d.minAmount) })}
              right={t("grid.rowDays", { days: d.durationDays })}
            />
          ))}
          <Text style={styles.note}>{t("grid.durationNote")}</Text>
        </>
      )}
    </Card>
  );
}

function Row({ left, right, highlight, locked }) {
  const { t } = useTranslation();
  return (
    <View style={[styles.row, highlight && styles.rowHighlight]}>
      <View style={styles.leftCell}>
        <Text style={[styles.cell, highlight && styles.strong]}>
          {left}
          {highlight ? `  ${t("grid.you")}` : ""}
        </Text>
        {locked && (
          <View style={styles.lockPill}>
            <Ionicons name="lock-closed" size={11} color={colors.premium} />
            <Text style={styles.lockText}>{t("grid.locked")}</Text>
          </View>
        )}
      </View>
      <Text style={[styles.cellRight, highlight && styles.strong]}>{right}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 14 },
  title: { fontSize: 16, fontWeight: "700", color: colors.ink, marginBottom: 6 },
  intro: { fontSize: 14, color: colors.inkSoft, lineHeight: 20, marginBottom: 4 },
  section: { fontSize: 13, fontWeight: "700", color: colors.ink, marginTop: 14, marginBottom: 4 },
  row: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    paddingVertical: 8, paddingHorizontal: 10, borderRadius: 8,
  },
  rowHighlight: { backgroundColor: colors.premiumSoft },
  leftCell: { flex: 1 },
  cell: { fontSize: 14, color: colors.ink },
  cellRight: { fontSize: 14, color: colors.ink, marginLeft: 8 },
  strong: { fontWeight: "700", color: colors.premium },
  lockPill: {
    flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start",
    marginTop: 3, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6,
    backgroundColor: colors.premiumSoft,
  },
  lockText: { fontSize: 11, fontWeight: "700", color: colors.premium },
  note: { fontSize: 12, color: colors.inkSoft, marginTop: 8, lineHeight: 17 },
});
