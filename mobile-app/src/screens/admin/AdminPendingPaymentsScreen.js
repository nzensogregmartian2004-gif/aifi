import React, { useCallback, useState } from "react";
import { View, Text, TextInput, StyleSheet, Pressable, Alert, ScrollView, RefreshControl } from "react-native";
import { useTranslation } from "react-i18next";
import { useFocusEffect } from "@react-navigation/native";
import { api, apiErrorMessage } from "../../api/client";
import { Card, ScreenTitle } from "../../components/ui";
import { colors, money } from "../../theme";

/**
 * Paiements Mobile Money restés en attente : l'administrateur vérifie la transaction chez MyPVit,
 * puis la confirme avec sa référence (le remboursement est enregistré une seule fois) ou la rejette.
 */
export default function AdminPendingPaymentsScreen() {
  const { t } = useTranslation();
  const [items, setItems] = useState([]);
  const [refs, setRefs] = useState({});
  const [busyId, setBusyId] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const { data } = await api.get("/admin/payments/pending");
      setItems(data);
      setError("");
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  function confirm(item) {
    const reference = (refs[item.id] || "").trim();
    if (reference.length < 3) {
      Alert.alert(t("admin.payments.errorTitle"), t("admin.payments.refRequired"));
      return;
    }
    Alert.alert(
      t("admin.payments.confirmTitle"),
      t("admin.payments.confirmBody", { amount: money(item.amount), name: item.user?.name ?? "" }),
      [
        { text: t("admin.payments.cancel"), style: "cancel" },
        {
          text: t("admin.payments.confirm"),
          onPress: async () => {
            setBusyId(item.id);
            try {
              await api.post(`/admin/payments/${item.id}/confirm`, { providerReference: reference });
              await load();
              Alert.alert(t("admin.payments.doneTitle"));
            } catch (err) {
              Alert.alert(t("admin.payments.errorTitle"), apiErrorMessage(err));
            } finally {
              setBusyId("");
            }
          },
        },
      ]
    );
  }

  function reject(item) {
    Alert.alert(t("admin.payments.rejectTitle"), t("admin.payments.rejectBody"), [
      { text: t("admin.payments.cancel"), style: "cancel" },
      {
        text: t("admin.payments.reject"),
        onPress: async () => {
          setBusyId(item.id);
          try {
            await api.post(`/admin/payments/${item.id}/reject`, {});
            await load();
          } catch (err) {
            Alert.alert(t("admin.payments.errorTitle"), apiErrorMessage(err));
          } finally {
            setBusyId("");
          }
        },
      },
    ]);
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.paper }}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
    >
      <ScreenTitle>{t("admin.payments.title")}</ScreenTitle>
      <Text style={styles.hint}>{t("admin.payments.hint")}</Text>
      {!!error && <Text style={styles.error}>{error}</Text>}
      {items.length === 0 ? (
        <Card>
          <Text style={styles.muted}>{t("admin.payments.empty")}</Text>
        </Card>
      ) : (
        items.map((item) => (
          <Card key={item.id}>
            <Text style={styles.name}>{item.user?.name} · {item.user?.phone}</Text>
            <Text style={styles.muted}>
              {money(item.amount)} FCFA · {item.operator} · {t(item.purpose === "PREMIUM_SUBSCRIPTION" ? "admin.payments.purposePremium" : "admin.payments.purposeRepayment")}
            </Text>
            <Text style={styles.muted}>{t("admin.payments.reference")} : {item.reference}</Text>
            <Text style={styles.muted}>{t("admin.payments.providerRef")} : {item.providerTransactionId ?? "—"}</Text>
            <Text style={styles.muted}>{new Date(item.createdAt).toLocaleString()}</Text>
            <TextInput
              style={styles.input}
              placeholder={t("admin.payments.refPlaceholder")}
              value={refs[item.id] || ""}
              onChangeText={(v) => setRefs({ ...refs, [item.id]: v })}
              autoCapitalize="characters"
            />
            <View style={styles.actions}>
              <Pressable onPress={() => confirm(item)} disabled={busyId === item.id} style={[styles.btnPrimary, busyId === item.id && { opacity: 0.5 }]}>
                <Text style={styles.btnPrimaryText}>{t("admin.payments.confirm")}</Text>
              </Pressable>
              <Pressable onPress={() => reject(item)} disabled={busyId === item.id} style={[styles.btn, busyId === item.id && { opacity: 0.5 }]}>
                <Text style={styles.btnText}>{t("admin.payments.reject")}</Text>
              </Pressable>
            </View>
          </Card>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 40, gap: 12 },
  hint: { fontSize: 12.5, color: colors.inkSoft, marginBottom: 4 },
  error: { color: colors.danger, fontSize: 13 },
  muted: { fontSize: 12.5, color: colors.inkSoft, marginTop: 2 },
  name: { fontSize: 14, fontWeight: "700", color: colors.ink },
  input: { borderWidth: 1, borderColor: colors.line, borderRadius: 10, padding: 12, marginTop: 10, backgroundColor: colors.white, color: colors.ink },
  actions: { flexDirection: "row", gap: 10, marginTop: 10 },
  btnPrimary: { flex: 1, backgroundColor: colors.ink, borderRadius: 8, paddingVertical: 10, alignItems: "center" },
  btnPrimaryText: { color: colors.white, fontSize: 13, fontWeight: "700" },
  btn: { flex: 1, borderWidth: 1, borderColor: colors.danger, borderRadius: 8, paddingVertical: 10, alignItems: "center" },
  btnText: { color: colors.danger, fontSize: 13, fontWeight: "700" },
});
