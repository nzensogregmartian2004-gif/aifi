import React, { useCallback, useState } from "react";
import { View, Text, ScrollView, TextInput, StyleSheet, Alert } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { useTranslation } from "react-i18next";
import { api, apiErrorMessage } from "../../api/client";
import { Card, ScreenTitle, Badge, Seal, PrimaryButton, SectionLabel } from "../../components/ui";
import AdminBonusCard from "../../components/AdminBonusCard";
import AdminRiskCard from "../../components/AdminRiskCard";
import AdminPresenceCard from "../../components/AdminPresenceCard";
import { colors, money } from "../../theme";
import { useAuth } from "../../context/AuthContext";

// Mot de passe lisible à l'oral (8 caractères, sans caractères ambigus).
function generateClientPassword() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 8; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export default function AdminUserDetailScreen({ route, navigation }) {
  const { user: me } = useAuth();
  const isSuper = !!me?.isSuperAdmin;
  const [editPhone, setEditPhone] = useState("");
  const { t } = useTranslation();
  const { userId } = route.params;
  const [user, setUser] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [editPoints, setEditPoints] = useState("");
  const [editCeiling, setEditCeiling] = useState("");

  // Réinitialisation du mot de passe du client : un nouveau mot de passe est généré, affiché
  // une seule fois à l'administrateur, qui le communique au client.
  function resetClientPassword() {
    const newPassword = generateClientPassword();
    Alert.alert(t("admins.resetTitle", { name: user.name }), t("admins.resetBody"), [
      { text: t("common.cancel", "Annuler"), style: "cancel" },
      {
        text: t("admins.actionReset"),
        onPress: async () => {
          setBusy(true);
          try {
            await api.post(`/admin/users/${userId}/reset-password`, { newPassword });
            Alert.alert(
              t("admins.resetDoneTitle"),
              t("admins.resetDoneBody", { name: user.name, phone: user.phone, password: newPassword }),
              [
                {
                  text: t("admins.copy"),
                  onPress: () =>
                    Clipboard.setStringAsync(`${t("admins.phone")} : ${user.phone}\n${t("admins.password")} : ${newPassword}`),
                },
                { text: "OK" },
              ]
            );
          } catch (err) {
            Alert.alert(t("admins.errorTitle"), apiErrorMessage(err));
          } finally {
            setBusy(false);
          }
        },
      },
    ]);
  }

  const load = useCallback(async () => {
    try {
      const { data } = await api.get(`/admin/users/${userId}`);
      setUser(data);
      setEditPoints(String(data.points));
      setEditCeiling(String(data.ceiling));
      setError("");
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  }, [userId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function validate() {
    setBusy(true);
    try { await api.post(`/admin/users/${userId}/validate`); await load(); }
    catch (err) { setError(apiErrorMessage(err)); }
    finally { setBusy(false); }
  }

  async function toggleSuspend() {
    setBusy(true);
    try {
      await api.post(`/admin/users/${userId}/${user.status === "SUSPENDED" ? "reactivate" : "suspend"}`);
      await load();
    } catch (err) { setError(apiErrorMessage(err)); }
    finally { setBusy(false); }
  }

  function confirmSaveInfo() {
    Alert.alert(
      "Confirmer la modification",
      `Points : ${editPoints} — Plafond : ${editCeiling} FCFA. Cette action sera enregistrée dans l'historique.`,
      [
        { text: "Annuler", style: "cancel" },
        { text: "Confirmer", onPress: saveInfo },
      ]
    );
  }

  async function saveInfo() {
    setBusy(true);
    try {
      await api.patch(`/admin/users/${userId}`, {
        points: parseInt(editPoints, 10),
        ceiling: parseInt(editCeiling, 10),
      });
      await load();
    } catch (err) { setError(apiErrorMessage(err)); }
    finally { setBusy(false); }
  }

  async function savePhone() {
    if (!editPhone.trim()) return;
    setBusy(true);
    try {
      await api.patch(`/admin/users/${userId}`, { phone: editPhone.trim() });
      setEditPhone("");
      await load();
      Alert.alert(t("admin.userDetail.phoneSaved"));
    } catch (err) { setError(apiErrorMessage(err)); }
    finally { setBusy(false); }
  }

  function openChat() {
    navigation.navigate("AdminChat", { clientId: userId, name: user.name });
  }

  // AIFI+ est mensuel : 30 jours, plus aucune option trimestrielle.
  const PREMIUM_DURATIONS = [30];

  function confirmTogglePremium() {
    if (user.isPremium) {
      Alert.alert(t("admin.premium.removeTitle"), t("admin.premium.removeText"), [
        { text: t("admin.premium.cancel"), style: "cancel" },
        { text: t("admin.premium.confirm"), onPress: () => togglePremium() },
      ]);
      return;
    }
    Alert.alert(t("admin.premium.grantTitle"), t("admin.premium.grantText"), [
      ...PREMIUM_DURATIONS.map((days) => ({
        text: t("admin.premium.days", { days }),
        onPress: () => togglePremium(days),
      })),
      { text: t("admin.premium.cancel"), style: "cancel" },
    ]);
  }

  async function togglePremium(days) {
    setBusy(true);
    try {
      const body = user.isPremium ? { isPremium: false } : { isPremium: true, durationDays: days };
      await api.post(`/admin/users/${userId}/premium`, body);
      await load();
    } catch (err) { setError(apiErrorMessage(err)); }
    finally { setBusy(false); }
  }

  if (!user) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.paper, paddingTop: 80, paddingHorizontal: 20 }}>
        {!!error && <Text style={{ color: colors.danger }}>{error}</Text>}
      </View>
    );
  }

  const usedCeiling = user.aidRequests
    .filter((r) => ["ACCEPTED", "DISBURSED", "LATE"].includes(r.status))
    .reduce((sum, r) => sum + r.amount - r.repayments.reduce((s, p) => s + p.amount, 0), 0);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.paper }} contentContainerStyle={{ padding: 20, paddingTop: 60 }}>
      <ScreenTitle>
        {user.name}
        {user.isPremium && (
          <Text style={{ color: colors.premium, fontSize: 15, fontWeight: "800" }}> ✨ AIFI+</Text>
        )}
      </ScreenTitle>

      <Card style={{ flexDirection: "row", alignItems: "center" }}>
        <Seal points={user.points} size={54} />
        <View style={{ flex: 1, marginLeft: 14 }}>
          <Text style={{ fontSize: 14 }}>{user.phone}</Text>
          <Text style={{ color: colors.inkSoft, fontSize: 12.5 }}>Code parrainage : {user.referralCode}</Text>
        </View>
        <Badge status={user.status} />
      </Card>

      <View style={{ flexDirection: "row", gap: 8, marginBottom: 14 }}>
        {user.status === "PENDING" && <PrimaryButton title="Valider le compte" onPress={validate} loading={busy} style={{ flex: 1 }} />}
        {user.status !== "PENDING" && (
          <PrimaryButton
            title={user.status === "SUSPENDED" ? "Réactiver" : "Suspendre"}
            variant={user.status === "SUSPENDED" ? "success" : "danger"}
            onPress={toggleSuspend}
            loading={busy}
            style={{ flex: 1 }}
          />
        )}
        <PrimaryButton title="Message" variant="outline" onPress={openChat} style={{ flex: 1 }} />
        <PrimaryButton title={t("admins.actionReset")} variant="outline" onPress={resetClientPassword} loading={busy} style={{ flex: 1 }} />
      </View>

      <Card style={[styles.premiumCard, user.isPremium && { backgroundColor: colors.premiumSoft }]}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Ionicons name="sparkles" size={18} color={colors.premium} />
          <Text style={styles.premiumCardTitle}>AIFI+</Text>
        </View>
        <Text style={styles.premiumCardText}>
          {user.isPremium
            ? user.premiumExpiresAt
              ? `Abonnement mensuel, actif jusqu'au ${new Date(user.premiumExpiresAt).toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" })}.`
              : "Abonnement actif, échéance à définir (30 jours à l'activation)."
            : "Ce client n'est pas membre AIFI+."}
        </Text>
        <PrimaryButton
          title={user.isPremium ? t("admin.premium.removeButton") : t("admin.premium.grantButton")}
          variant={user.isPremium ? "outline" : undefined}
          onPress={confirmTogglePremium}
          loading={busy}
          style={[{ marginTop: 10 }, !user.isPremium && { backgroundColor: colors.premium }, user.isPremium && { borderColor: colors.premium }]}
        />
      </Card>

      <Card>
        <SectionLabel>Plafond</SectionLabel>
        <Text style={{ fontSize: 13.5 }}>Autorisé : {money(user.ceiling)} FCFA</Text>
        <Text style={{ fontSize: 13.5 }}>Utilisé : {money(usedCeiling)} FCFA</Text>
        <Text style={{ fontSize: 13.5, fontWeight: "700" }}>Disponible : {money(Math.max(0, user.ceiling - usedCeiling))} FCFA</Text>

        {isSuper && (<>
        <View style={{ marginTop: 14 }}>
          <SectionLabel>Modifier points / plafond</SectionLabel>
        </View>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <TextInput style={[styles.input, { flex: 1 }]} value={editPoints} onChangeText={setEditPoints} keyboardType="numeric" placeholder="Points" />
          <TextInput style={[styles.input, { flex: 1 }]} value={editCeiling} onChangeText={setEditCeiling} keyboardType="numeric" placeholder="Plafond" />
        </View>
        <PrimaryButton title="Enregistrer" onPress={confirmSaveInfo} loading={busy} style={{ marginTop: 10 }} />
        <View style={{ marginTop: 18 }}>
          <SectionLabel>{t("admin.userDetail.phoneTitle")}</SectionLabel>
          <Text style={{ fontSize: 12.5, color: colors.inkSoft, marginTop: 4 }}>{t("admin.userDetail.phoneHint")}</Text>
        </View>
        <TextInput style={[styles.input, { marginTop: 8 }]} value={editPhone} onChangeText={setEditPhone} keyboardType="phone-pad" placeholder={user.phone} />
        <PrimaryButton title={t("admin.userDetail.phoneSave")} onPress={savePhone} loading={busy} style={{ marginTop: 10 }} />
        </>)}
        {!isSuper && <Text style={{ marginTop: 14, color: colors.inkSoft }}>{t("admin.userDetail.superOnly")}</Text>}
      </Card>

      <Card>
        <SectionLabel>Aides ({user.aidRequests.length})</SectionLabel>
        {user.aidRequests.length === 0 && <Text style={{ color: colors.inkSoft, fontStyle: "italic" }}>Aucune aide.</Text>}
        {user.aidRequests.map((r) => (
          <View key={r.id} style={styles.row}>
            <Text style={{ flex: 1 }}>{money(r.amount)} FCFA</Text>
            <Badge status={r.status} />
          </View>
        ))}
      </Card>

      <Card>
        <SectionLabel>Portefeuille</SectionLabel>
        <Text style={{ fontSize: 18, fontWeight: "800" }}>
          {money(user.walletEntries.reduce((s, e) => s + e.amount, 0))} FCFA
        </Text>
        {user.walletEntries.slice(0, 5).map((e) => (
          <View key={e.id} style={styles.row}>
            <Text style={{ flex: 1, fontSize: 12.5, color: colors.inkSoft }}>{e.reason}</Text>
            <Text style={{ fontWeight: "700", color: e.amount < 0 ? colors.danger : colors.success }}>
              {e.amount > 0 ? "+" : ""}{money(e.amount)}
            </Text>
          </View>
        ))}
      </Card>

      {user.referrals?.length > 0 && (
        <Card>
          <SectionLabel>Filleuls ({user.referrals.length})</SectionLabel>
          {user.referrals.map((r) => (
            <View key={r.id} style={styles.row}>
              <Text style={{ flex: 1 }}>{r.name}</Text>
              <Badge status={r.status} />
            </View>
          ))}
        </Card>
      )}

      {!!error && <Text style={{ color: colors.danger }}>{error}</Text>}
      <AdminPresenceCard lastSeenAt={user.lastSeenAt} />
      <AdminRiskCard userId={userId} />
      <AdminBonusCard userId={userId} onDone={load} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  input: {
    borderWidth: 1, borderColor: colors.line, borderRadius: 10, padding: 10, fontSize: 14,
    backgroundColor: colors.paper,
  },
  row: {
    flexDirection: "row", alignItems: "center", paddingVertical: 8,
    borderTopWidth: 1, borderTopColor: colors.line,
  },
  premiumCard: { backgroundColor: colors.card },
  premiumCardTitle: { fontSize: 14.5, fontWeight: "800", color: colors.ink, marginLeft: 8 },
  premiumCardText: { fontSize: 12.5, color: colors.inkSoft, marginTop: 6, lineHeight: 17 },
});