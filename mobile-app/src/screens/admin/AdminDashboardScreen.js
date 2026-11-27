import React, { useCallback, useState } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../../context/AuthContext";
import { View, Text, ScrollView, RefreshControl, ActivityIndicator, StyleSheet, Alert } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { api, apiErrorMessage } from "../../api/client";
import i18n from "../../i18n";
import { Card } from "../../components/ui";
import { AreaChart, Donut, Gauge } from "../../components/charts";
import { DashHeader, KpiTile, SectionHeader, QueueRow, ActionTile } from "../../components/bank";
import { colors, money } from "../../theme";

function compact(n) {
  const v = Number(n) || 0;
  if (Math.abs(v) >= 1e9) return `${(v / 1e9).toFixed(1)} Md`;
  if (Math.abs(v) >= 1e6) return `${(v / 1e6).toFixed(1)} M`;
  if (Math.abs(v) >= 1e3) return `${(v / 1e3).toFixed(0)} k`;
  return String(Math.round(v));
}

// Libellé de mois dans la langue choisie (ex. "2026-10" -> "oct." / "Oct" / "أكت").
function monthLabel(m) {
  const [y, mo] = String(m).split("-");
  const idx = Number(mo) - 1;
  if (idx < 0 || idx > 11) return m;
  return new Date(Number(y), idx, 1).toLocaleDateString(i18n.language, { month: "short" });
}

export default function AdminDashboardScreen({ navigation }) {
  const [unread, setUnread] = useState(0);
  const insets = useSafeAreaInsets();
  const { user: authUser } = useAuth();
  const isSuper = !!authUser?.isSuperAdmin;
  const { t } = useTranslation();
  const [dash, setDash] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [pendingVerifications, setPendingVerifications] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [me] = useState({ name: "" });

  const load = useCallback(async () => {
    try {
      const [d, a, v] = await Promise.all([
        api.get("/admin/dashboard"),
        api.get("/admin/analytics"),
        api.get("/admin/verifications", { params: { status: "PENDING" } }).catch(() => ({ data: [] })),
      ]);
      setDash(d.data);
      setAnalytics(a.data);
      setPendingVerifications(Array.isArray(v.data) ? v.data.length : 0);
    } catch (err) {
      Alert.alert(t("admin.dashboard.errorTitle"), apiErrorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [t]);

  useFocusEffect(
    useCallback(() => {
      load();
      api.get("/notifications/unread-count").then(({ data }) => setUnread(data.count)).catch(() => {});
    }, [load])
  );

  if (loading && !dash) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.gold} />
      </View>
    );
  }

  const k = analytics?.kpis || {};
  const monthly = analytics?.monthly || {};
  const disbursed = monthly.amountDisbursed || [];
  const repaid = monthly.amountRepaid || [];

  const totalClients = k.totalClients ?? dash?.totalUsers ?? 0;
  const activeClients = k.activeClients ?? 0;
  const pendingAccounts = dash?.pendingAccounts ?? 0;
  const suspended = Math.max(0, totalClients - activeClients - pendingAccounts);

  const lateRate = Number(k.lateRatePercent) || 0;
  const netExposure = k.totalOutstanding || 0;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 12 }]}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            load();
          }}
          tintColor={colors.gold}
        />
      }
    >
      <DashHeader
        role={t("admin.dashboard.role")}
        name={me.name || t("admin.dashboard.adminName")}
        onBell={() => navigation.navigate("Notifications")}
        onSettings={() => navigation.navigate("NotificationSettings")}
        unread={unread}
        onAvatar={() => navigation.navigate("AdminProfil")}
      />

      <Card style={styles.hero}>
        <Text style={styles.heroLabel}>{t("admin.dashboard.exposure")}</Text>
        <Text style={styles.heroValue}>{money(netExposure)} FCFA</Text>
        <Text style={styles.heroSub}>
          {t("admin.dashboard.disbursedLabel")} {money(k.totalDisbursedAllTime)} · {t("admin.dashboard.repaidLabel")} {money(k.totalRepaidAllTime)}
        </Text>
        <View style={styles.heroRow}>
          <View style={styles.heroCell}>
            <Text style={styles.heroCellLabel}>{t("admin.dashboard.atRisk")}</Text>
            <Text style={[styles.heroCellValue, { color: colors.danger }]}>{money(k.totalAtRisk)} FCFA</Text>
          </View>
          <View style={styles.heroCell}>
            <Text style={styles.heroCellLabel}>{t("admin.dashboard.lossPerLoan")}</Text>
            <Text style={styles.heroCellValue}>{money(k.averageLossPerLateLoan)} FCFA</Text>
          </View>
        </View>
      </Card>

      <SectionHeader title={t("admin.dashboard.kpiTitle")} />
      <View style={styles.kpiGrid}>
        <KpiTile label={t("admin.dashboard.kClients")} value={totalClients} sub={t("admin.dashboard.kActive", { n: activeClients })} icon="people-outline" />
        <KpiTile label={t("admin.dashboard.kPlus")} value={k.premiumClients ?? 0} sub={t("admin.dashboard.kSubscribers")} icon="sparkles-outline" accent />
        <KpiTile label={t("admin.dashboard.kActiveAids")} value={dash?.activeAidRequests ?? 0} sub={t("admin.dashboard.kLate", { n: dash?.lateAidRequests ?? 0 })} icon="layers-outline" />
        <KpiTile label={t("admin.dashboard.kLateRate")} value={`${lateRate.toFixed(1)}%`} sub={t("admin.dashboard.kLateSub")} icon="warning-outline" danger={lateRate > 10} />
        <KpiTile label={t("admin.dashboard.kFunds")} value={`${compact(dash?.totalFundsDistributed)} F`} sub={t("admin.dashboard.kFundsSub")} icon="cash-outline" />
        <KpiTile label={t("admin.dashboard.kCommissions")} value={`${compact(dash?.totalReferralCommissions)} F`} sub={t("admin.dashboard.kCommissionsSub")} icon="gift-outline" />
      </View>

      <SectionHeader title={t("admin.dashboard.flowTitle")} action={t("admin.dashboard.analytics")} onAction={() => navigation.navigate("AdminAnalytics")} />
      <Card>
        <Text style={styles.chartTitle}>{t("admin.dashboard.chartTitle")}</Text>
        <View style={styles.legendInline}>
          <Text style={[styles.legendItem, { color: colors.gold }]}>● {t("admin.dashboard.disbursedLabel")}</Text>
          <Text style={[styles.legendItem, { color: colors.success }]}>● {t("admin.dashboard.repaidLabel")}</Text>
        </View>
        {disbursed.length ? (
          <AreaChart
            data={disbursed.map((r) => ({ label: monthLabel(r.month), value: r.value }))}
            secondary={repaid.map((r) => ({ label: monthLabel(r.month), value: r.value }))}
            formatValue={compact}
          />
        ) : (
          <Text style={styles.empty}>{t("admin.dashboard.noData")}</Text>
        )}
      </Card>

      <SectionHeader title={t("admin.dashboard.riskSection")} />
      <View style={styles.row2}>
        <Card style={styles.half}>
          <Text style={styles.chartTitle}>{t("admin.dashboard.kLateRate")}</Text>
          <Gauge value={lateRate} label={t("admin.dashboard.goal")} low={5} high={10} />
        </Card>
        <Card style={styles.half}>
          <Text style={styles.chartTitle}>{t("admin.dashboard.clientsSplit")}</Text>
          <Donut
            segments={[
              { label: t("admin.dashboard.segActive"), value: activeClients, color: colors.success },
              { label: t("admin.dashboard.segPending"), value: pendingAccounts, color: colors.warn },
              { label: t("admin.dashboard.segSuspended"), value: suspended, color: colors.danger },
            ]}
            size={120}
            thickness={14}
            centerValue={totalClients}
            centerLabel={t("admin.dashboard.clientsUnit")}
          />
        </Card>
      </View>

      <SectionHeader title={t("admin.dashboard.todo")} />
      <QueueRow icon="id-card-outline" label={t("admin.dashboard.qVerif")} count={pendingVerifications} urgent onPress={() => navigation.navigate("AdminVerifications")} />
      <QueueRow icon="person-add-outline" label={t("admin.dashboard.qAccounts")} count={pendingAccounts} urgent onPress={() => navigation.navigate("AdminUtilisateurs")} />
      <QueueRow icon="document-text-outline" label={t("admin.dashboard.qAids")} count={dash?.pendingAidRequests ?? 0} onPress={() => navigation.navigate("AdminAides")} />
      <QueueRow icon="receipt-outline" label={t("admin.dashboard.qDecl")} count={dash?.pendingRepaymentDeclarations ?? 0} onPress={() => navigation.navigate("AdminDeclarations")} />
      <QueueRow icon="wallet-outline" label={t("admin.dashboard.qWithdraw")} count={dash?.pendingWithdrawals ?? 0} onPress={() => navigation.navigate("AdminRetraits")} />

      <SectionHeader title={t("admin.dashboard.quick")} />
      <View style={styles.actionGrid}>
        <ActionTile icon="card-outline" label={t("admin.dashboard.tPayments")} onPress={() => navigation.navigate("AdminPendingPayments")} />
        <ActionTile icon="id-card-outline" label={t("admin.dashboard.tVerif")} onPress={() => navigation.navigate("AdminVerifications")} />
        <ActionTile icon="people-outline" label={t("admin.dashboard.tUsers")} onPress={() => navigation.navigate("AdminUtilisateurs")} />
        <ActionTile icon="chatbubbles-outline" label={t("admin.dashboard.tChat")} onPress={() => navigation.navigate("AdminConversationsList")} />
        <ActionTile icon="analytics-outline" label={t("admin.dashboard.tAnalytics")} onPress={() => navigation.navigate("AdminAnalytics")} />
        <ActionTile icon="archive-outline" label={t("admin.dashboard.tArchives")} onPress={() => navigation.navigate("AdminArchives")} />
        {isSuper && <ActionTile icon="gift-outline" label={t("admin.dashboard.tGifts")} onPress={() => navigation.navigate("AdminGifts")} />}
        <ActionTile icon="shield-outline" label={t("admin.dashboard.tBlacklist")} onPress={() => navigation.navigate("AdminBlacklist")} />
        <ActionTile icon="pie-chart-outline" label={t("admin.dashboard.tRisk")} onPress={() => navigation.navigate("AdminRisk")} />
        <ActionTile icon="settings-outline" label={t("admin.dashboard.tSettings")} onPress={() => navigation.navigate("AdminSettings")} />
            <ActionTile icon="person-circle-outline" label={t("admin.dashboard.tProfile")} onPress={() => navigation.navigate("AdminProfil")} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 20, paddingBottom: 40 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.paper },
  hero: { backgroundColor: colors.ink, borderWidth: 0, padding: 20 },
  heroLabel: { fontSize: 11, color: "rgba(255,255,255,0.7)", fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5 },
  heroValue: { fontSize: 28, fontWeight: "800", color: colors.white, marginTop: 6 },
  heroSub: { fontSize: 12, color: "rgba(255,255,255,0.7)", marginTop: 4 },
  heroRow: { flexDirection: "row", marginTop: 16, gap: 12 },
  heroCell: { flex: 1, backgroundColor: "rgba(255,255,255,0.08)", borderRadius: 12, padding: 12 },
  heroCellLabel: { fontSize: 10.5, color: "rgba(255,255,255,0.7)", fontWeight: "600" },
  heroCellValue: { fontSize: 15, fontWeight: "800", color: colors.white, marginTop: 4 },
  kpiGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" },
  chartTitle: { fontSize: 12.5, fontWeight: "700", color: colors.ink, marginBottom: 6 },
  legendInline: { flexDirection: "row", gap: 14, marginBottom: 10 },
  legendItem: { fontSize: 11.5, fontWeight: "700" },
  empty: { fontSize: 12.5, color: colors.inkSoft, paddingVertical: 20, textAlign: "center" },
  row2: { flexDirection: "row", gap: 12 },
  half: { flex: 1, alignItems: "center" },
  actionGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" },
});
