import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, ActivityIndicator } from "react-native";
import { useTranslation } from "react-i18next";
import { api, apiErrorMessage } from "../api/client";
import { Card, SectionLabel } from "./ui";
import { colors, radius, money } from "../theme";

// Couleur par niveau renvoyé par le serveur ; le libellé affiché est traduit ensuite
const LEVEL_COLORS = {
  Aucun: colors.success,
  Sursis: colors.gold,
  "Majoré": colors.warn,
  "Élevé": colors.danger,
  Suspendu: colors.ink,
};
const LEVEL_KEYS = { Aucun: "none", Sursis: "grace", "Majoré": "surcharged", "Élevé": "high", Suspendu: "suspended" };

/** Niveau de risque d'un client, calculé par le serveur à partir de ses retards (sursis puis majoration). */
export default function AdminRiskCard({ userId }) {
  const { t } = useTranslation();
  const [risk, setRisk] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data } = await api.get(`/admin/users/${userId}/risk`);
        if (active) setRisk(data);
      } catch (err) {
        if (active) setRisk({ error: apiErrorMessage(err) });
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [userId]);

  if (loading) {
    return (
      <Card>
        <ActivityIndicator color={colors.gold} />
      </Card>
    );
  }
  if (!risk || risk.error) {
    return (
      <Card>
        <SectionLabel>{t("adminRisk.title")}</SectionLabel>
        <Text style={styles.muted}>{risk?.error || t("adminRisk.unavailable")}</Text>
      </Card>
    );
  }

  const levelLabel = risk.suspended ? "Suspendu" : risk.level;
  const levelColor = LEVEL_COLORS[levelLabel] || colors.ink;
  const levelText = t(`adminRisk.levels.${LEVEL_KEYS[levelLabel] || "none"}`);
  const noOverdue = risk.overdueCount === 0;

  return (
    <Card>
      <SectionLabel>{t("adminRisk.title")}</SectionLabel>
      <View style={styles.headerRow}>
        <View style={[styles.levelChip, { backgroundColor: levelColor }]}>
          <Text style={styles.levelText}>{levelText}</Text>
        </View>
        <Text style={styles.points}>{risk.points} pts</Text>
      </View>

      {noOverdue ? (
        <Text style={styles.muted}>{t("adminRisk.noOverdue")}</Text>
      ) : (
        <>
          <Row label={t("adminRisk.overdueRequests")} value={`${risk.overdueCount} (${money(risk.overdueAmount)} FCFA)`} />
          {risk.graceDaysLeft > 0 && (
            <Row label={t("adminRisk.graceLeft")} value={t("adminRisk.days", { count: risk.graceDaysLeft })} />
          )}
          <Row label={t("adminRisk.daysBilled")} value={t("adminRisk.days", { count: risk.daysLate })} />
          <Row label={t("adminRisk.surchargeTotal")} value={`+${money(risk.surchargeTotal)} FCFA`} />
          <Row label={t("adminRisk.surchargeDaily")} value={`+${money(risk.dailyAmount)} FCFA`} />
          <Row label={t("adminRisk.pointsPerDay")} value={`-${risk.pointsOnce} pts`} />
        </>
      )}

      <Text style={styles.hint}>{t("adminRisk.hint", { days: risk.graceDays })}</Text>
    </Card>
  );
}

function Row({ label, value }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  levelChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill },
  levelText: { color: colors.white, fontSize: 13, fontWeight: "800" },
  points: { fontSize: 18, fontWeight: "800", color: colors.ink },
  row: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.line },
  rowLabel: { fontSize: 12.5, color: colors.inkSoft },
  rowValue: { fontSize: 12.5, fontWeight: "700", color: colors.ink },
  muted: { fontSize: 13, color: colors.inkSoft },
  hint: { fontSize: 11.5, color: colors.inkSoft, marginTop: 10, lineHeight: 17 },
});
