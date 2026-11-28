import { useTranslation } from "react-i18next";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { View, Text, ScrollView, StyleSheet, RefreshControl, Pressable, Linking } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { api, apiErrorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { Card, StatTile, Seal, PrimaryButton } from "../components/ui";
import PremiumAdModal from "../components/PremiumAdModal";
import CommunityCard from "../components/CommunityCard";
import PointsGridCard from "../components/PointsGridCard";
import { colors, money } from "../theme";
import { getNotificationDisplayStatus } from "../push";

const PREMIUM_AD_STATE_KEY = "aifi_premium_ad_state";
const PREMIUM_AD_MAX_PER_DAY = 2;

export default function DashboardScreen({ navigation }) {
  const { t, i18n } = useTranslation();
  const { user, refreshUser } = useAuth();
  const [data, setData] = useState(null);
  const [debtRows, setDebtRows] = useState(null);
  const [settings, setSettings] = useState(null);
  const [ceilingTiers, setCeilingTiers] = useState([]);
  const [durationTiers, setDurationTiers] = useState([]);
  const [unread, setUnread] = useState(0);
  const [pushStatus, setPushStatus] = useState(null);
  const [messagesUnread, setMessagesUnread] = useState(0);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [adVisible, setAdVisible] = useState(false);
  const adEvaluatedRef = useRef(false);

  const isPending = user?.status === "PENDING";

  // Dette : mêmes demandes et même calcul que l'écran Remboursement (reste dû par demande).
  const loadDebt = useCallback(() => {
    api.get("/client/aid-requests")
      .then(({ data: list }) => {
        const DEBT_STATUSES = ["ACCEPTED", "DISBURSING", "DISBURSED", "LATE"];
        setDebtRows(
          (list || [])
            .filter((r) => DEBT_STATUSES.includes(r.status))
            .map((r) => ({
              id: r.id,
              dueDate: r.dueDate,
              isLate: r.status === "LATE",
              remaining: Math.max(0, r.amountDue - (r.repayments || []).reduce((s, x) => s + x.amount, 0)),
            }))
        );
      })
      .catch(() => setDebtRows(null));
  }, []);

  const load = useCallback(async () => {
    loadDebt();
    refreshUser(); // statut du compte à jour (bouton « Demander une aide » et bannière)
    try {
      const { data } = await api.get("/client/dashboard");
      setData(data);
      setError("");
    } catch (err) {
      setError(apiErrorMessage(err));
    }
    api.get("/client/settings").then(({ data }) => setSettings(data)).catch(() => {});
    api.get("/client/ceiling-tiers").then(({ data }) => setCeilingTiers(data)).catch(() => {});
    api.get("/client/duration-tiers").then(({ data }) => setDurationTiers(data)).catch(() => {});
    api.get("/notifications/unread-count").then(({ data }) => setUnread(data.count)).catch(() => {});
    api.get("/client/messages/unread-count").then(({ data }) => setMessagesUnread(data.count)).catch(() => {});
    getNotificationDisplayStatus().then(setPushStatus).catch(() => {});
  }, [refreshUser]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  // Temps réel : notifications et messages de l'administration rafraîchis toutes
  // les 15 secondes, pour que le point rouge apparaisse dès la réception.
  useEffect(() => {
    const id = setInterval(() => {
      api.get("/notifications/unread-count").then(({ data }) => setUnread(data.count)).catch(() => {});
      api.get("/client/messages/unread-count").then(({ data }) => setMessagesUnread(data.count)).catch(() => {});
      api.get("/client/dashboard").then(({ data }) => setData(data)).catch(() => {});
      loadDebt();
    }, 15000);
    return () => clearInterval(id);
  }, []);

  // Pub AIFI+ plein écran : au plus 2 fois par jour, seulement pour les
  // clients qui ne sont pas déjà membres, et une seule fois par ouverture de
  // l'app (le ref évite un nouveau tirage à chaque retour sur l'onglet).
  useEffect(() => {
    if (!data || adEvaluatedRef.current) return;
    adEvaluatedRef.current = true;
    if (data.isPremium) return;

    (async () => {
      try {
        const today = new Date().toISOString().slice(0, 10);
        const raw = await AsyncStorage.getItem(PREMIUM_AD_STATE_KEY);
        const state = raw ? JSON.parse(raw) : { date: today, count: 0 };
        const count = state.date === today ? state.count : 0;
        if (count >= PREMIUM_AD_MAX_PER_DAY) return;
        await AsyncStorage.setItem(PREMIUM_AD_STATE_KEY, JSON.stringify({ date: today, count: count + 1 }));
        setAdVisible(true);
      } catch {
        // pas grave si le compteur échoue à se lire/écrire, on ne bloque rien
      }
    })();
  }, [data]);

  async function onRefresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  // Prêts en cours avec un reste à payer : même source que le total (serveur).
  // Source unique : le total et les prêts viennent de la réponse du tableau de bord (serveur).
  const loans = (data?.loans || []).filter((l) => l.remaining > 0);
  const debtTotal = typeof data?.totalDebt === "number" ? data.totalDebt : null;
  // Une ancienne API peut répondre sans totalDebt : ne jamais présenter cette
  // absence comme une dette réelle de 0 FCFA.
  const hasDebtValue = debtTotal !== null;

  return (
    <>
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.paper }}
      contentContainerStyle={{ padding: 20, paddingTop: 56 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.gold} />}
    >
      <View style={styles.topRow}>
        <Pressable style={styles.avatarRow} onPress={() => navigation.navigate("Profil")}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{(data?.name || "?").slice(0, 2).toUpperCase()}</Text>
          </View>
          <View style={{ marginLeft: 10 }}>
            <Text style={styles.greetingSmall}>{t("dashboard.greeting")}</Text>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <Text style={styles.greetingName}>{data?.name || "..."}</Text>
              {data?.isPremium && (
                <View style={styles.premiumBadge}>
                  <Ionicons name="sparkles" size={10} color="#fff" />
                  <Text style={styles.premiumBadgeText}>AIFI+</Text>
                </View>
              )}
            </View>
          </View>
        </Pressable>

        <Pressable style={styles.bellButton} onPress={() => navigation.navigate("Notifications")}>
          <Ionicons name="notifications-outline" size={20} color={colors.ink} />
          {messagesUnread > 0 && <View style={styles.msgDot} />}
          {unread > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{unread > 9 ? "9+" : unread}</Text>
            </View>
          )}
        </Pressable>
      </View>

      {data && (
        <View style={styles.trustRow}>
          <Seal points={data.points} size={48} />
          <View style={{ marginLeft: 14, flex: 1 }}>
            <Text style={styles.trustLabel}>{t("dashboard.trustLevel")}</Text>
            <Text style={styles.trustValue}>{data.trustLevel}</Text>
          </View>
        </View>
      )}

      {isPending && (
        <View style={styles.pendingBanner}>
          <Ionicons name="time-outline" size={20} color="#8a6100" style={{ marginRight: 8 }} />
          <Text style={styles.pendingText}>
            {t("dashboard.pendingNotice")}
          </Text>
        </View>
      )}

      {pushStatus?.supported && !pushStatus.ok && (
        <Pressable style={styles.pendingBanner} onPress={() => Linking.openSettings()}>
          <Ionicons name="notifications-off-outline" size={20} color="#8a6100" style={{ marginRight: 8 }} />
          <View style={{ flex: 1 }}>
            <Text style={styles.pendingText}>{t("push.bannerOffTitle")}</Text>
            <Text style={[styles.pendingText, { fontWeight: "400", marginTop: 2 }]}>{t("push.bannerOffBody")}</Text>
            <Text style={[styles.pendingText, { fontWeight: "700", marginTop: 6 }]}>{t("push.openSettings")} →</Text>
          </View>
        </Pressable>
      )}

      {!!error && (
        <Card><Text style={{ color: colors.danger }}>{error}</Text></Card>
      )}

      <Card>
            <Text style={styles.debtLabel}>{t("dashboard.totalDebt", "Dette totale")}</Text>
            <Text style={[styles.debtValue, hasDebtValue && debtTotal > 0 && { color: colors.danger }]}>
              {hasDebtValue ? `${money(debtTotal)} FCFA` : "—"}
            </Text>
            {!hasDebtValue && (
              <Text style={[styles.loanEmpty, { color: colors.danger }]}>
                {data?.debtNeedsReviewCount > 0
                  ? t("dashboard.debtNeedsReview", "Certaines demandes en retard doivent être vérifiées avant de calculer le total.")
                  : t("dashboard.debtUnavailable", "Dette indisponible : actualise l'application ou réessaie plus tard.")}
              </Text>
            )}

            {loans.length === 0 ? (
              data?.debtNeedsReviewCount > 0 ? null : (
                <Text style={styles.loanEmpty}>{t("dashboard.noDebt", "Aucun prêt en cours.")}</Text>
              )
            ) : (
              loans.map((loan) => (
                <Pressable
                  key={loan.id}
                  style={styles.loanRow}
                  onPress={() => navigation.navigate("Aides", { screen: "AidRequestsList" })}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.loanTitle}>
                      {money(loan.remaining)} FCFA
                      {loan.isLate ? <Text style={styles.loanLate}>{"  · "}{t("dashboard.late", "en retard")}</Text> : null}
                    </Text>
                    <Text style={styles.loanMeta}>
                      {loan.dueDate
                        ? `${t("dashboard.dueOn", "Échéance")} ${new Date(loan.dueDate).toLocaleDateString(i18n.language, { day: "2-digit", month: "short", year: "numeric" })}`
                        : t("dashboard.noDueDate", "Échéance non fixée")}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={colors.inkSoft} />
                </Pressable>
              ))
            )}
          </Card>

      {data && (
        <>
          {/* Dette totale réelle : montant dû (majorations comprises) moins les
              remboursements et avances. Jamais négative. */}

          <View style={{ flexDirection: "row", gap: 10, marginBottom: 10 }}>
            <StatTile label={t("dashboard.ceilingTitle")} value={`${money(data.ceilingAllowed)} FCFA`} />
            <StatTile label={t("dashboard.availableSum")} value={`${money(data.ceilingAvailable)} FCFA`} accent />
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" }}>
            <StatTile label={t("dashboard.referrals")} value={data.referralsCount} />
            <StatTile label={t("dashboard.wallet")} value={`${money(data.walletBalance)} FCFA`} accent />
          </View>

          {data.isPremium ? (
            <Pressable style={styles.premiumStatusCard} onPress={() => navigation.navigate("Premium")}>
              <Ionicons name="sparkles" size={18} color="#fff" />
              <Text style={styles.premiumStatusText}>
                {data.premiumExpiresAt
                  ? t("dashboard.premiumUntil", { date: new Date(data.premiumExpiresAt).toLocaleDateString(i18n.language, { day: "2-digit", month: "short", year: "numeric" }) })
                  : t("dashboard.premiumLifetime")}
              </Text>
              <Ionicons name="chevron-forward" size={16} color="#fff" />
            </Pressable>
          ) : (
            <Pressable style={styles.premiumCta} onPress={() => navigation.navigate("Premium")}>
              <View style={styles.premiumCtaGlow1} />
              <View style={styles.premiumCtaGlow2} />
              <Ionicons name="sparkles" size={20} color="#fff" />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={styles.premiumCtaTitle}>{t("dashboard.premiumCtaTitle")}</Text>
                <Text style={styles.premiumCtaSubtitle}>{t("dashboard.premiumCtaSub")}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#fff" />
            </Pressable>
          )}

          <View style={{ flexDirection: "row", gap: 10, marginTop: 6, marginBottom: 20 }}>
            <PrimaryButton
              title={isPending ? t("dashboard.accountPending") : t("dashboard.askAid")}
              disabled={isPending}
              onPress={() => navigation.navigate("Aides", { screen: "NewAidRequest" })}
              style={{ flex: 1, opacity: isPending ? 0.5 : 1 }}
            />
            {data.aidRequestsCount > 0 && (
              <PrimaryButton
                title={t("dashboard.repay")}
                variant="outline"
                onPress={() => navigation.navigate("Aides", { screen: "AidRequestsList" })}
                style={{ flex: 1 }}
              />
            )}
          </View>
        </>
      )}
    <PointsGridCard
      points={data?.points}
      ceilingPoints={data?.ceilingPoints}
      freePointsCap={data?.freePointsCap}
      isPremium={data?.isPremium}
      ceilingTiers={ceilingTiers}
      durationTiers={durationTiers}
    />
      <CommunityCard settings={settings} />
    </ScrollView>

      <PremiumAdModal
        visible={adVisible}
        settings={settings}
        onClose={() => setAdVisible(false)}
        onDiscover={() => { setAdVisible(false); navigation.navigate("Premium"); }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  avatarRow: { flexDirection: "row", alignItems: "center" },
  avatar: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: colors.gold,
    alignItems: "center", justifyContent: "center",
  },
  avatarText: { color: colors.white, fontWeight: "800", fontSize: 15 },
  greetingSmall: { fontSize: 12, color: colors.inkSoft },
  greetingName: { fontSize: 15.5, fontWeight: "700", color: colors.ink },
  bellButton: {
    width: 42, height: 42, borderRadius: 21, backgroundColor: "#fff",
    alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.line,
  },
  badge: {
    position: "absolute", top: -3, right: -3, backgroundColor: colors.danger,
    borderRadius: 9, minWidth: 18, height: 18, alignItems: "center", justifyContent: "center", paddingHorizontal: 3,
  },
  msgDot: { position: "absolute", top: 4, left: 4, width: 9, height: 9, borderRadius: 5, backgroundColor: colors.danger, borderWidth: 1.5, borderColor: colors.white },
  badgeText: { color: "#fff", fontSize: 10, fontWeight: "800" },
  trustRow: { flexDirection: "row", alignItems: "center", marginTop: 24, marginBottom: 20 },
  trustLabel: { fontSize: 12, color: colors.inkSoft, fontWeight: "600", textTransform: "uppercase" },
  trustValue: { fontSize: 19, fontWeight: "700", color: colors.ink },
  pointsPill: { backgroundColor: "#fff", borderRadius: 100, paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1, borderColor: colors.line },
  pointsPillText: { fontSize: 12, fontWeight: "800", color: colors.ink },
  pendingBanner: {
    flexDirection: "row", alignItems: "flex-start", backgroundColor: "#fff3d6",
    borderRadius: 10, padding: 12, marginBottom: 16, borderWidth: 1, borderColor: "#f0d99a",
  },
  pendingText: { flex: 1, fontSize: 12.5, color: "#6b4c00", lineHeight: 18 },
  debtLabel: { fontSize: 11, fontWeight: "700", color: colors.inkSoft, textTransform: "uppercase", letterSpacing: 0.4 },
  debtValue: { fontSize: 24, fontWeight: "800", color: colors.ink, marginTop: 4 },
  loanRow: {
    flexDirection: "row", alignItems: "center", paddingVertical: 11, marginTop: 8,
    borderTopWidth: 1, borderTopColor: colors.line,
  },
  loanTitle: { fontSize: 14.5, fontWeight: "700", color: colors.ink },
  loanLate: { fontSize: 12, fontWeight: "700", color: colors.danger },
  loanMeta: { fontSize: 11.5, color: colors.inkSoft, marginTop: 2 },
  loanEmpty: { fontSize: 12.5, color: colors.inkSoft, marginTop: 10, fontStyle: "italic" },
  premiumBadge: {
    flexDirection: "row", alignItems: "center", backgroundColor: colors.premium,
    borderRadius: 100, paddingHorizontal: 7, paddingVertical: 2, marginLeft: 6, gap: 3,
  },
  premiumBadgeText: { color: "#fff", fontSize: 9.5, fontWeight: "800", letterSpacing: 0.3 },
  premiumStatusCard: {
    flexDirection: "row", alignItems: "center", backgroundColor: colors.premium,
    borderRadius: 14, paddingVertical: 12, paddingHorizontal: 16, marginBottom: 14, gap: 10,
  },
  premiumStatusText: { color: "#fff", fontSize: 13, fontWeight: "700", flex: 1 },
  premiumCta: {
    flexDirection: "row", alignItems: "center", backgroundColor: colors.premium,
    borderRadius: 16, paddingVertical: 14, paddingHorizontal: 16, marginBottom: 14,
    overflow: "hidden",
    shadowColor: colors.premium, shadowOpacity: 0.35, shadowRadius: 10, shadowOffset: { width: 0, height: 5 }, elevation: 5,
  },
  premiumCtaGlow1: {
    position: "absolute", width: 90, height: 90, borderRadius: 45,
    backgroundColor: "rgba(255,255,255,0.12)", top: -30, right: -20,
  },
  premiumCtaGlow2: {
    position: "absolute", width: 60, height: 60, borderRadius: 30,
    backgroundColor: "rgba(255,255,255,0.1)", bottom: -25, left: 40,
  },
  premiumCtaTitle: { color: "#fff", fontSize: 15, fontWeight: "800" },
  premiumCtaSubtitle: { color: "rgba(255,255,255,0.9)", fontSize: 11.5, marginTop: 2 },
});