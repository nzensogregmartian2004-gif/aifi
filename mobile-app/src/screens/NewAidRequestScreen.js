import { useTranslation } from "react-i18next";
import React, { useCallback, useEffect, useState } from "react";
import { View, Text, TextInput, StyleSheet, Alert, ScrollView, KeyboardAvoidingView, Platform, TouchableOpacity, Image, Pressable } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { api, apiErrorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { Card, PrimaryButton } from "../components/ui";
import { OperatorLogos } from "../components/OperatorLogos";
import { colors, money, fonts } from "../theme";

const OPERATORS = [
  { code: "AIRTEL_MONEY", label: "Airtel Money" },
  { code: "MOOV_MONEY", label: "Moov Money" },
];

export default function NewAidRequestScreen({ navigation }) {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const [available, setAvailable] = useState(null);
  const [feePercent, setFeePercent] = useState(null);
  const [tiers, setTiers] = useState([]); // grille montant -> durée
  const [amount, setAmount] = useState("");
  const [operator, setOperator] = useState("AIRTEL_MONEY");
  const [receivingPhone, setReceivingPhone] = useState(user?.phone || "");
  const [receivingName, setReceivingName] = useState(user?.name || "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [unread, setUnread] = useState(0);
  // Date de remboursement choisie (étape de confiance requise). Vide = durée de la grille.
  const [customDays, setCustomDays] = useState("");
  // Devis calculé par le serveur : mêmes montants que ceux enregistrés à la confirmation.
  const [quote, setQuote] = useState(null);
  const [quoteError, setQuoteError] = useState("");

  // Toujours relu à l'ouverture de l'écran — si l'admin change le taux ou la
  // grille des paliers dans Paramètres, le client voit la nouvelle valeur
  // immédiatement.
  useFocusEffect(
    useCallback(() => {
      api.get("/client/dashboard").then(({ data }) => setAvailable(data.ceilingAvailable)).catch(() => {});
      api.get("/client/settings").then(({ data }) => setFeePercent(data.serviceFeePercent)).catch(() => {});
      api.get("/client/duration-tiers").then(({ data }) => setTiers(data)).catch(() => {});
      api.get("/notifications/unread-count").then(({ data }) => setUnread(data.count)).catch(() => {});
    }, [])
  );

  const amountNum = Number(amount) || 0;

  // Le montant demandé est rattaché au palier immédiatement inférieur (le
  // plus grand minAmount <= montant demandé) — même logique que côté serveur.
  const matchedTier =
    amountNum > 0
      ? [...tiers].filter((t) => t.minAmount <= amountNum).sort((a, b) => b.minAmount - a.minAmount)[0] || null
      : null;
  const smallestTier = tiers.length ? [...tiers].sort((a, b) => a.minAmount - b.minAmount)[0] : null;
  const belowMinimum = amountNum > 0 && smallestTier && amountNum < smallestTier.minAmount;

  const amountDue =
    feePercent != null && amountNum > 0 ? Math.round(amountNum * (1 + feePercent / 100)) : null;

  const dueDate =
    matchedTier != null
      ? new Date(Date.now() + matchedTier.durationDays * 24 * 60 * 60 * 1000)
      : null;

  const daysNum = customDays.trim() ? Number(customDays) : null;

  // Devis serveur, relu quand le montant ou la durée choisie change (court délai pour ne pas spammer l'API)
  useEffect(() => {
    if (!(amountNum > 0) || belowMinimum) {
      setQuote(null);
      setQuoteError("");
      return undefined;
    }
    // Un devis n'est valable que pour la durée qu'il décrit : à chaque nouvelle saisie on repart d'un état propre
    setQuoteError("");
    let active = true;
    const timer = setTimeout(() => {
      const params = { amount: amountNum };
      if (daysNum !== null) params.requestedDurationDays = daysNum;
      api
        .get("/client/aid-requests/quote", { params })
        .then(({ data }) => {
          if (active) {
            setQuote(data);
            setQuoteError("");
          }
        })
        .catch((err) => {
          if (active) setQuoteError(apiErrorMessage(err));
        });
    }, 400);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [amountNum, daysNum, belowMinimum]);

  // Ce qui est affiché : le devis serveur si disponible, sinon le calcul local de la grille
  const validQuote = quoteError ? null : quote;
  const shownAmountDue = validQuote ? validQuote.amountDue : amountDue;
  const shownDueDate = validQuote ? new Date(validQuote.dueDate) : dueDate;
  const shownDays = validQuote ? validQuote.chosenDurationDays : matchedTier ? matchedTier.durationDays : null;

  async function submit() {
    setError("");
    if (!amount || amountNum <= 0) {
      return setError(t("newAid.invalidAmount"));
    }
    if (belowMinimum) {
      return setError(t("newAid.minAmountError", { amount: money(smallestTier.minAmount) }));
    }
    if (!receivingPhone.trim() || !receivingName.trim()) {
      return setError(t("newAid.missingAccount"));
    }
    if (quoteError) {
      return setError(quoteError);
    }
    const sendDays = quote && quote.canChooseDueDate && daysNum !== null ? daysNum : undefined;
    setLoading(true);
    try {
      await api.post("/client/aid-requests", {
        amount: amountNum,
        receivingOperator: operator,
        receivingPhone: receivingPhone.trim(),
        receivingName: receivingName.trim(),
        ...(sendDays !== undefined ? { requestedDurationDays: sendDays } : {}),
      });
      Alert.alert(t("newAid.sentTitle"), t("newAid.sentBody"), [
        { text: "OK", onPress: () => navigation.navigate("AidRequestsList") },
      ]);
      setAmount("");
      setCustomDays("");
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.paper }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={styles.hero}>
          <Image source={require("../../assets/onboarding/onb_3_avance.png")} style={styles.heroImage} resizeMode="cover" />
          <View style={styles.heroTopRow}>
            <Pressable style={styles.heroIconBtn} onPress={() => navigation.goBack()} hitSlop={8}>
              <Ionicons name="arrow-back" size={20} color="#fff" />
            </Pressable>
            <Pressable style={styles.heroIconBtn} onPress={() => navigation.navigate("Notifications")} hitSlop={8}>
              <Ionicons name="notifications-outline" size={20} color="#fff" />
              {unread > 0 && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{unread > 9 ? "9+" : unread}</Text>
                </View>
              )}
            </Pressable>
          </View>
          <View style={styles.heroTextBox}>
            <Text style={styles.heroTitle}>{t("newAid.heroTitle")}</Text>
            <Text style={styles.heroSubtitle}>{t("newAid.heroSubtitle")}</Text>
          </View>
        </View>

        <View style={{ paddingHorizontal: 20, paddingTop: 20 }}>
        {available !== null && (
          <Card>
            <Text style={styles.label}>{t("newAid.available")}</Text>
            <Text style={styles.available}>{money(available)} FCFA</Text>
          </Card>
        )}

        {!!error && <Card><Text style={{ color: colors.danger }}>{error}</Text></Card>}

        <Text style={styles.label}>{t("newAid.amountLabel")}</Text>
        <TextInput
          style={styles.input}
          value={amount}
          onChangeText={setAmount}
          keyboardType="numeric"
          placeholder={t("newAid.amountPlaceholder")}
          placeholderTextColor={colors.inkSoft}
        />
        {belowMinimum && (
          <Text style={styles.warnText}>{t("newAid.minAmountWarn", { amount: money(smallestTier.minAmount) })}</Text>
        )}
        {!!quoteError && !belowMinimum && <Text style={styles.warnText}>{quoteError}</Text>}

        {quote && quote.canChooseDueDate && (
          <>
            <Text style={[styles.label, { marginTop: 18 }]}>
              {t("newAid.customDaysLabel")}
            </Text>
            <TextInput
              style={styles.input}
              value={customDays}
              onChangeText={setCustomDays}
              keyboardType="number-pad"
              placeholder={`${quote.gridDurationDays} (${t("newAid.customDaysGrid")})`}
              placeholderTextColor={colors.inkSoft}
            />
            <Text style={styles.fieldHint}>
              {t("newAid.customDaysHint", { points: quote.minPoints, min: quote.minDays, max: quote.maxDays })}
            </Text>
            <Text style={styles.fieldHint}>{t("newAid.shorterHint")}</Text>
          </>
        )}
        {quote && !quote.canChooseDueDate && (
          <Text style={styles.fieldHint}>
            {t("newAid.customDaysLocked", { points: quote.minPoints })}
          </Text>
        )}

        {/* Conditions affichées clairement AVANT que le client ne confirme */}
        <View style={styles.conditionsBox}>
          <Text style={styles.conditionsTitle}>{t("newAid.conditionsTitle")}</Text>
          <View style={styles.conditionRow}>
            <Text style={styles.conditionLabel}>{t("newAid.receive")}</Text>
            <Text style={styles.conditionValue}>{amountNum > 0 ? `${money(amountNum)} FCFA` : "—"}</Text>
          </View>
          {matchedTier && (
            <View style={styles.conditionRow}>
              <Text style={styles.conditionLabel}>{t("newAid.tier")}</Text>
              <Text style={styles.conditionValue}>{money(matchedTier.minAmount)} FCFA</Text>
            </View>
          )}
          <View style={styles.conditionRow}>
            <Text style={styles.conditionLabel}>{t("newAid.totalRepay")}</Text>
            <Text style={[styles.conditionValue, styles.conditionValueStrong]}>
              {shownAmountDue !== null ? `${money(shownAmountDue)} FCFA` : "—"}
            </Text>
          </View>
          <View style={styles.conditionRow}>
            <Text style={styles.conditionLabel}>{t("newAid.delay")}</Text>
            <Text style={styles.conditionValue}>{shownDays != null ? `${shownDays} jours` : "—"}</Text>
          </View>
          <View style={styles.conditionRow}>
            <Text style={styles.conditionLabel}>{t("newAid.deadline")}</Text>
            <Text style={styles.conditionValue}>
              {shownDueDate
                ? shownDueDate.toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" })
                : "—"}
            </Text>
          </View>
          {validQuote && (
            <>
              <View style={styles.conditionRow}>
                <Text style={styles.conditionLabel}>{t("newAid.graceLabel")}</Text>
                <Text style={styles.conditionValue}>
                  {t("newAid.graceValue", { days: validQuote.graceDays })}
                </Text>
              </View>
              <View style={styles.conditionRow}>
                <Text style={styles.conditionLabel}>{t("newAid.surchargeLabel")}</Text>
                <Text style={styles.conditionValue}>
                  {t("newAid.surchargeValue", { amount: money(validQuote.interestPerDay) })}
                </Text>
              </View>
            </>
          )}
          {feePercent != null && (
            <Text style={styles.conditionsHint}>{t("newAid.feesIncluded", { percent: feePercent })}</Text>
          )}
        </View>

        {/* Où recevoir l'argent — choisi par le client, jamais par l'admin */}
        <Text style={[styles.label, { marginTop: 22 }]}>{t("newAid.whereReceive")}</Text>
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

        <Text style={styles.label}>{t("newAid.phoneNumber", { operator: operator === "AIRTEL_MONEY" ? "Airtel Money" : "Moov Money" })}</Text>
        <TextInput
          style={styles.input}
          value={receivingPhone}
          onChangeText={setReceivingPhone}
          keyboardType="phone-pad"
          placeholder={t("newAid.phonePlaceholder")}
          placeholderTextColor={colors.inkSoft}
        />

        <Text style={styles.label}>{t("newAid.accountName")}</Text>
        <TextInput
          style={styles.input}
          value={receivingName}
          onChangeText={setReceivingName}
          placeholder={t("newAid.namePlaceholder")}
          placeholderTextColor={colors.inkSoft}
        />
        <Text style={styles.fieldHint}>{t("newAid.nameMatchHint")}</Text>

        <PrimaryButton title={t("newAid.send")} onPress={submit} loading={loading} style={{ marginTop: 20 }} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  hero: { height: 190, backgroundColor: colors.ink },
  heroImage: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, width: "100%", height: "100%" },
  heroTopRow: {
    flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 20,
    paddingTop: 54,
  },
  heroIconBtn: {
    width: 38, height: 38, borderRadius: 19, backgroundColor: "rgba(15,27,51,0.45)",
    alignItems: "center", justifyContent: "center",
  },
  badge: {
    position: "absolute", top: -3, right: -3, backgroundColor: colors.danger,
    borderRadius: 9, minWidth: 18, height: 18, alignItems: "center", justifyContent: "center", paddingHorizontal: 3,
  },
  badgeText: { color: "#fff", fontSize: 10, fontWeight: "800" },
  heroTextBox: { position: "absolute", left: 20, right: 20, bottom: 18 },
  heroTitle: { fontFamily: fonts.display, fontSize: 22, fontWeight: "800", color: "#fff" },
  heroSubtitle: { fontSize: 12.5, color: "#dbe4f5", marginTop: 4, lineHeight: 17 },
  label: { fontSize: 11.5, fontWeight: "700", color: colors.inkSoft, textTransform: "uppercase", letterSpacing: 0.4, marginBottom: 6, marginTop: 12 },
  available: { fontSize: 22, fontWeight: "700", color: colors.gold },
  input: {
    borderWidth: 1, borderColor: colors.line, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 12,
    fontSize: 16, backgroundColor: "#fff", color: colors.ink,
  },
  warnText: { color: colors.danger, fontSize: 12, marginTop: 6 },
  fieldHint: { fontSize: 11, color: colors.inkSoft, marginTop: 6 },
  conditionsBox: { backgroundColor: colors.ink, borderRadius: 12, padding: 16, marginTop: 18 },
  conditionsTitle: { color: "#fff", fontSize: 13, fontWeight: "800", marginBottom: 10, textTransform: "uppercase", letterSpacing: 0.4 },
  conditionRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 6 },
  conditionLabel: { color: "#8895ac", fontSize: 13 },
  conditionValue: { color: "#fff", fontSize: 14, fontWeight: "600" },
  conditionValueStrong: { color: colors.gold, fontSize: 16, fontWeight: "800" },
  conditionsHint: { color: "#8895ac", fontSize: 11, marginTop: 8 },
  chip: {
    paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20, backgroundColor: "#fff",
    borderWidth: 1, borderColor: colors.line,
  },
  chipRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  chipActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { fontSize: 13, fontWeight: "600", color: colors.ink },
  chipTextActive: { color: "#fff" },
});
