import { useTranslation } from "react-i18next";
import React, { useCallback, useState } from "react";
import { View, Text, FlatList, TextInput, StyleSheet, RefreshControl, Alert, TouchableOpacity } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { api, apiErrorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { Card, ScreenTitle, PrimaryButton, EmptyState } from "../components/ui";
import { OperatorLogos } from "../components/OperatorLogos";
import { colors, money } from "../theme";

const REASON_LABELS = {
  referral_bonus: "wallet.reason.referralBonus",
  referral_commission: "wallet.reason.referralCommission",
  withdrawal_approved: "wallet.reason.withdrawalApproved",
  cadeau_admin: "wallet.reason.gift",
};

const OPERATORS = [
  { code: "AIRTEL_MONEY", label: "Airtel Money" },
  { code: "MOOV_MONEY", label: "Moov Money" },
];

export default function WalletScreen() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [wallet, setWallet] = useState(null);
  const [minWithdrawal, setMinWithdrawal] = useState(null);
  const [amount, setAmount] = useState("");
  const [operator, setOperator] = useState("AIRTEL_MONEY");
  const [receivingPhone, setReceivingPhone] = useState(user?.phone || "");
  const [receivingName, setReceivingName] = useState(user?.name || "");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get("/client/wallet");
      setWallet(data);
    } catch (err) {
      setError(apiErrorMessage(err));
    }
    api.get("/client/settings").then(({ data }) => setMinWithdrawal(data.minWithdrawal)).catch(() => {});
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function onRefresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  async function withdraw() {
    setError("");
    if (!amount || Number(amount) <= 0) {
      return setError(t("wallet.invalidAmount"));
    }
    if (!receivingPhone.trim() || !receivingName.trim()) {
      return setError(t("wallet.receiveInfoRequired"));
    }
    setLoading(true);
    try {
      await api.post("/client/wallet/withdraw", {
        amount: Number(amount),
        receivingOperator: operator,
        receivingPhone: receivingPhone.trim(),
        receivingName: receivingName.trim(),
      });
      Alert.alert(t("wallet.sentTitle"), t("wallet.sentText"));
      setAmount("");
      load();
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper, paddingTop: 60 }}>
      <View style={{ paddingHorizontal: 20 }}>
        <ScreenTitle subtitle={t("wallet.subtitle")}>{t("wallet.title")}</ScreenTitle>

        <Card>
          <Text style={styles.label}>{t("wallet.availableBalance")}</Text>
          <Text style={styles.balance}>{money(wallet?.balance)} FCFA</Text>
        </Card>

        {!!error && <Card><Text style={{ color: colors.danger }}>{error}</Text></Card>}

        <Card>
          <Text style={styles.label}>
            {t("wallet.requestWithdrawal")}{minWithdrawal ? t("wallet.minimum", { amount: money(minWithdrawal) }) : ""}
          </Text>
          <TextInput
            style={styles.input}
            value={amount}
            onChangeText={setAmount}
            keyboardType="numeric"
            placeholder={t("wallet.amountPlaceholder")}
            placeholderTextColor={colors.inkSoft}
          />

          <Text style={[styles.label, { marginTop: 14 }]}>{t("wallet.whereReceive")}</Text>
          <View style={{ flexDirection: "row", gap: 8, marginTop: 6, marginBottom: 4 }}>
            {OPERATORS.map((op) => (
              <TouchableOpacity
                key={op.code}
                onPress={() => setOperator(op.code)}
                style={[styles.chip, styles.chipRow, operator === op.code && styles.chipActive]}
              >
                <OperatorLogos code={op.code} />
                <Text style={[styles.chipText, operator === op.code && styles.chipTextActive]}>{op.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>{t("wallet.numberLabel")} {operator === "AIRTEL_MONEY" ? "Airtel Money" : "Moov Money"}</Text>
          <TextInput
            style={styles.input}
            value={receivingPhone}
            onChangeText={setReceivingPhone}
            keyboardType="phone-pad"
            placeholder="ex : 077000000"
            placeholderTextColor={colors.inkSoft}
          />

          <Text style={styles.label}>{t("wallet.accountName")}</Text>
          <TextInput
            style={styles.input}
            value={receivingName}
            onChangeText={setReceivingName}
            placeholder={t("wallet.namePlaceholder")}
            placeholderTextColor={colors.inkSoft}
          />

          <PrimaryButton title={t("wallet.submit")} onPress={withdraw} loading={loading} style={{ marginTop: 14 }} />
        </Card>

        <Text style={[styles.label, { marginTop: 6 }]}>{t("wallet.history")}</Text>
      </View>

      <FlatList
        data={wallet?.entries || []}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40, paddingTop: 8 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.gold} />}
        ListEmptyComponent={<EmptyState text={t("wallet.empty")} />}
        renderItem={({ item }) => (
          <Card style={{ marginBottom: 8, paddingVertical: 12 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text style={{ fontSize: 13.5, color: colors.ink }}>{t(REASON_LABELS[item.reason] || item.reason)}</Text>
              <Text style={{ fontSize: 13.5, fontWeight: "700", color: item.amount < 0 ? colors.danger : colors.success }}>
                {item.amount > 0 ? "+" : ""}{money(item.amount)} FCFA
              </Text>
            </View>
            <Text style={{ fontSize: 11.5, color: colors.inkSoft, marginTop: 4 }}>
              {new Date(item.createdAt).toLocaleDateString("fr-FR")}
            </Text>
          </Card>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 11.5, fontWeight: "700", color: colors.inkSoft, textTransform: "uppercase", letterSpacing: 0.4, marginBottom: 6 },
  balance: { fontSize: 26, fontWeight: "700", color: colors.gold },
  input: {
    borderWidth: 1, borderColor: colors.line, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 11,
    fontSize: 15, backgroundColor: "#fff", color: colors.ink,
  },
  chip: {
    paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20, backgroundColor: "#fff",
    borderWidth: 1, borderColor: colors.line,
  },
  chipRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  chipActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { fontSize: 13, fontWeight: "600", color: colors.ink },
  chipTextActive: { color: "#fff" },
});
