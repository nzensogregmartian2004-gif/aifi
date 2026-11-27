import React, { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, Alert, Pressable } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { api, apiErrorMessage } from "../../api/client";
import { Card, ScreenTitle, SectionLabel } from "../../components/ui";
import { Donut } from "../../components/charts";
import { colors, radius, money } from "../../theme";

const LEVEL_COLORS = {
  Aucun: colors.success,
  Faible: "#7BC47F",
  Moyen: colors.warn,
  Élevé: "#E8741C",
  "Très élevé": colors.danger,
  Dangereux: "#8B0000",
  Bloqué: colors.ink,
};

export default function AdminRiskScreen({ navigation }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const { data: d } = await api.get("/admin/risk-overview");
      setData(d);
    } catch (err) {
      Alert.alert("Erreur", apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (loading && !data) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.gold} />
      </View>
    );
  }
  if (!data) return null;

  const maxBucket = Math.max(1, ...data.buckets.map((b) => b.amount));
  const segments = data.levels
    .filter((l) => l.count > 0)
    .map((l) => ({ label: l.label, value: l.count, color: LEVEL_COLORS[l.label] || colors.inkSoft }));

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <ScreenTitle subtitle="Sursis puis majoration quotidienne · sans blocage automatique">Risque</ScreenTitle>

      <View style={styles.kpis}>
        <Kpi label="Encours en retard" value={`${money(data.totalOverdueAmount)} F`} danger />
        <Kpi label="Clients en retard" value={String(data.overdueClients)} />
        <Kpi label="Clients actifs" value={String(data.activeClients)} />
      </View>

      <Card>
        <SectionLabel>Répartition par niveau</SectionLabel>
        <Donut segments={segments} size={150} thickness={16} centerValue={data.overdueClients} centerLabel="en retard" />
      </Card>

      <Card style={{ marginTop: 12 }}>
        <SectionLabel>Encours par tranche de retard</SectionLabel>
        {data.buckets.map((b) => (
          <View key={b.label} style={styles.barRow}>
            <Text style={styles.barLabel}>{b.label}</Text>
            <View style={styles.barTrack}>
              <View style={[styles.barFill, { width: `${(b.amount / maxBucket) * 100}%` }]} />
            </View>
            <Text style={styles.barValue}>{money(b.amount)}</Text>
          </View>
        ))}
      </Card>

      <SectionLabel>Plus gros dossiers en retard</SectionLabel>
      {data.topClients.length === 0 ? (
        <Text style={styles.empty}>Aucun retard pour l'instant.</Text>
      ) : (
        data.topClients.map((c) => (
          <Pressable key={c.userId} onPress={() => navigation.navigate("AdminUtilisateurs")}>
            <Card style={{ marginBottom: 8 }}>
              <View style={styles.clientRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.clientName}>{c.name}</Text>
                  <Text style={styles.sub}>{c.count} demande(s) · {c.daysLate} j de retard</Text>
                </View>
                <View style={[styles.levelChip, { backgroundColor: LEVEL_COLORS[c.level] || colors.inkSoft }]}>
                  <Text style={styles.levelText}>{c.level}</Text>
                </View>
              </View>
              <Text style={styles.amount}>{money(c.overdueAmount)} FCFA en retard</Text>
            </Card>
          </Pressable>
        ))
      )}
    </ScrollView>
  );
}

function Kpi({ label, value, danger }) {
  return (
    <View style={styles.kpi}>
      <Text style={styles.kpiLabel}>{label}</Text>
      <Text style={[styles.kpiValue, danger && { color: colors.danger }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 20, paddingBottom: 40 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.paper },
  kpis: { flexDirection: "row", gap: 8, marginBottom: 12 },
  kpi: { flex: 1, backgroundColor: colors.white, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 10 },
  kpiLabel: { fontSize: 10, color: colors.inkSoft, fontWeight: "700", textTransform: "uppercase" },
  kpiValue: { fontSize: 14, fontWeight: "800", color: colors.ink, marginTop: 4 },
  barRow: { flexDirection: "row", alignItems: "center", marginTop: 10, gap: 8 },
  barLabel: { width: 84, fontSize: 12, color: colors.inkSoft },
  barTrack: { flex: 1, height: 10, borderRadius: 5, backgroundColor: colors.paper2, overflow: "hidden" },
  barFill: { height: 10, borderRadius: 5, backgroundColor: colors.gold },
  barValue: { width: 90, fontSize: 11.5, color: colors.ink, textAlign: "right" },
  empty: { fontSize: 13, color: colors.inkSoft, marginTop: 6 },
  clientRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  clientName: { fontSize: 14, fontWeight: "700", color: colors.ink },
  sub: { fontSize: 12, color: colors.inkSoft, marginTop: 2 },
  levelChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill },
  levelText: { color: colors.white, fontSize: 11.5, fontWeight: "800" },
  amount: { fontSize: 13, fontWeight: "700", color: colors.danger, marginTop: 8 },
});
