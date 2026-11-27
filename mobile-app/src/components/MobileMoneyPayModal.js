import { useTranslation } from "react-i18next";
import React, { useEffect, useRef, useState } from "react";
import { View, Text, TextInput, Modal, TouchableOpacity, StyleSheet, ActivityIndicator } from "react-native";
import { api, apiErrorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { PrimaryButton } from "./ui";
import { OperatorLogos } from "./OperatorLogos";
import { colors, money } from "../theme";

const OPERATORS = [
  { code: "AIRTEL_MONEY", label: "Airtel Money" },
  { code: "MOOV_MONEY", label: "Moov Money" },
  { code: "VISA_MASTERCARD", label: "Carte Visa/Mastercard" },
];

const POLL_INTERVAL_MS = 4000;
const POLL_TIMEOUT_MS = 10 * 60 * 1000; // 10 minutes : la validation sur le téléphone peut arriver après 3 minutes

/**
 * `aidRequest` : l'aide à rembourser. `remaining` : montant restant dû (FCFA).
 * `mode` : "full" solde le reste dû en un clic (montant fixe, non modifiable).
 *          "partial" ("faire une avance") laisse le client choisir un montant,
 *          plafonné au reste dû et soumis au minimum de remboursement partiel.
 * `purpose` : "repayment" (défaut, comportement inchangé) ou "premium" — dans
 *          ce second cas la modale sert à payer l'abonnement AIFI+ : montant
 *          fixe (`fixedAmount`), pas de `aidRequest`, endpoint dédié.
 * `onDone(success)` est appelé à la fin (paiement confirmé, échoué, ou
 * abandonné) pour que l'écran parent recharge.
 */
export default function MobileMoneyPayModal({
  visible, aidRequest, remaining, mode = "full", minRepaymentAmount,
  purpose = "repayment", fixedAmount,
  onClose, onDone,
}) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [operator, setOperator] = useState("AIRTEL_MONEY");
  const [amount, setAmount] = useState("");
  const [payerPhone, setPayerPhone] = useState(user?.phone || "");
  const [payerName, setPayerName] = useState(user?.name || "");
  const [stage, setStage] = useState("form"); // form | pending | success | failed
  const [error, setError] = useState("");
  const [confirmedAt, setConfirmedAt] = useState(null);
  const pollRef = useRef(null);
  const timeoutRef = useRef(null);

  const isPremium = purpose === "premium";
  const isPartial = !isPremium && mode === "partial";
  const effectiveAmount = isPremium ? String(fixedAmount || "") : isPartial ? amount : String(remaining || "");

  useEffect(() => {
    if (visible) {
      setStage("form");
      setAmount("");
      setError("");
      setPayerPhone(user?.phone || "");
      setPayerName(user?.name || "");
    }
    return () => {
      clearInterval(pollRef.current);
      clearTimeout(timeoutRef.current);
    };
  }, [visible, mode]);

  async function submit() {
    const value = parseInt(effectiveAmount, 10);
    if (!value || value <= 0) return setError(t("payModal.amountInvalid"));
    if (!isPremium && remaining != null && value > remaining) {
      return setError(t("money.exceedsDue", { amount: money(remaining) }));
    }
    const isFinalPayment = !isPremium && remaining != null && value === remaining;
    if (isPartial && !isFinalPayment && minRepaymentAmount && value < minRepaymentAmount) {
      return setError(`Le montant minimum d'une avance est de ${money(minRepaymentAmount)} FCFA.`);
    }
    if (operator !== "VISA_MASTERCARD" && !payerPhone.trim()) {
      return setError(t("payModal.phoneRequired"));
    }
    if (!payerName.trim()) {
      return setError(t("payModal.nameRequired"));
    }
    setError("");
    setStage("pending");
    try {
      const payUrl = isPremium ? "/client/premium/subscribe" : `/client/aid-requests/${aidRequest.id}/repayments/pay`;
      const payload = isPremium
        ? { operatorCode: operator, phone: payerPhone.trim(), name: payerName.trim() }
        : { amount: value, operatorCode: operator, phone: payerPhone.trim(), name: payerName.trim() };
      const { data } = await api.post(payUrl, payload);
      pollStatus(data.transactionId);
    } catch (err) {
      setError(apiErrorMessage(err));
      setStage("form");
    }
  }

  function pollStatus(transactionId) {
    pollRef.current = setInterval(async () => {
      try {
        const { data } = await api.get(`/client/payments/${transactionId}/status`);
        if (data.status === "SUCCESS") {
          clearInterval(pollRef.current);
          clearTimeout(timeoutRef.current);
          setConfirmedAt(new Date());
          setStage("success");
          onDone?.(true);
        } else if (data.status === "FAILED") {
          clearInterval(pollRef.current);
          clearTimeout(timeoutRef.current);
          setStage("failed");
        }
      } catch {
        // on continue de sonder, une erreur ponctuelle n'annule pas le paiement
      }
    }, POLL_INTERVAL_MS);

    timeoutRef.current = setTimeout(() => {
      clearInterval(pollRef.current);
      setStage((s) => (s === "pending" ? "timeout" : s));
    }, POLL_TIMEOUT_MS);
  }

  function close() {
    clearInterval(pollRef.current);
    clearTimeout(timeoutRef.current);
    onClose();
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          {stage === "form" && (
            <>
              <Text style={styles.title}>{isPremium ? t("payModal.titlePlus") : isPartial ? t("payModal.titleAdvance") : t("payModal.titleRepay")}</Text>

              {!isPremium && remaining != null && (
                <View style={styles.remainingBox}>
                  <Text style={styles.remainingLabel}>{t("payModal.remaining")}</Text>
                  <Text style={styles.remainingValue}>{money(remaining)} FCFA</Text>
                </View>
              )}

              <Text style={styles.subtitle}>
                {operator === "VISA_MASTERCARD"
                  ? t("payModal.cardInstructions")
                  : t("payModal.mobileInstructions", { op: operator === "AIRTEL_MONEY" ? "Airtel Money" : "Moov Money" })}
              </Text>

              <Text style={styles.label}>{t("payModal.operator")}</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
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

              {isPremium ? (
                <View style={[styles.fixedAmountBox, { backgroundColor: colors.premium }]}>
                  <Text style={styles.fixedAmountText}>{t("premium.quarterly")} : {money(fixedAmount)} FCFA</Text>
                </View>
              ) : isPartial ? (
                <>
                  <Text style={styles.label}>{t("payModal.advanceAmount")}</Text>
                  <TextInput
                    style={styles.input}
                    value={amount}
                    onChangeText={(v) => setAmount(v.replace(/[^0-9]/g, ""))}
                    placeholder={`Max ${remaining != null ? money(remaining) : ""} FCFA`}
                    keyboardType="numeric"
                  />
                  {!!minRepaymentAmount && (
                    <Text style={styles.hint}>{t("money.minHint", { amount: money(minRepaymentAmount) })}</Text>
                  )}
                </>
              ) : (
                <View style={styles.fixedAmountBox}>
                  <Text style={styles.fixedAmountText}>{t("money.amountDue", { amount: money(remaining) })}</Text>
                </View>
              )}

              {operator !== "VISA_MASTERCARD" && (
                <>
                  <Text style={styles.label}>{t("payModal.phoneLabel", { op: operator === "AIRTEL_MONEY" ? "Airtel Money" : "Moov Money" })}</Text>
                  <TextInput
                    style={styles.input}
                    value={payerPhone}
                    onChangeText={setPayerPhone}
                    keyboardType="phone-pad"
                    placeholder="ex : 077000000"
                  />
                </>
              )}

              <Text style={styles.label}>{t("payModal.accountName")}</Text>
              <TextInput
                style={styles.input}
                value={payerName}
                onChangeText={setPayerName}
                placeholder={t("payModal.namePlaceholder")}
              />

              {!!error && <Text style={{ color: colors.danger, marginTop: 10, marginBottom: 2 }}>{error}</Text>}

              <PrimaryButton
                title={isPremium ? t("payModal.subscribe") : isPartial ? t("payModal.sendAdvance") : t("payModal.repayAmount", { amount: remaining != null ? money(remaining) + " FCFA" : "" })}
                onPress={submit}
                style={{ marginTop: 14 }}
              />
              <TouchableOpacity onPress={close} style={{ marginTop: 12, alignItems: "center" }}>
                <Text style={{ color: colors.inkSoft }}>{t("payModal.cancel")}</Text>
              </TouchableOpacity>
            </>
          )}

          {stage === "pending" && (
            <View style={{ alignItems: "center", paddingVertical: 10 }}>
              <ActivityIndicator color={isPremium ? colors.premium : colors.gold} size="large" />
              <Text style={[styles.title, { marginTop: 16, textAlign: "center" }]}>
                {operator === "VISA_MASTERCARD" ? t("payModal.cardHint") : t("payModal.mobileHint")}
              </Text>
              <Text style={[styles.subtitle, { textAlign: "center" }]}>
                {t("money.requestSent", { amount: money(effectiveAmount) })}{" "}
                {operator === "VISA_MASTERCARD"
                  ? t("payModal.cardConfirm")
                  : t("payModal.mobileConfirm")}
              </Text>
            </View>
          )}

          {stage === "success" && (
            <View style={{ alignItems: "center", paddingVertical: 10 }}>
              <View style={[styles.successBadge, isPremium && { backgroundColor: colors.premium }]}>
                <Text style={{ fontSize: 34, color: "#fff" }}>{isPremium ? "👑" : "✓"}</Text>
              </View>
              <Text style={[styles.title, { textAlign: "center", color: isPremium ? colors.premium : colors.success, marginTop: 14 }]}>
                {isPremium ? t("money.welcomePremium") : isPartial ? t("money.advanceConfirmed") : t("money.repaymentConfirmed")}
              </Text>
              <Text style={[styles.subtitle, { textAlign: "center", marginBottom: 4 }]}>
                {isPremium
                  ? t("money.premiumActive")
                  : isPartial
                  ? t("money.advanceReceived")
                  : t("money.settled")}
              </Text>

              <View style={styles.receiptBox}>
                <View style={styles.receiptRow}>
                  <Text style={styles.receiptLabel}>{t("money.amount")}</Text>
                  <Text style={styles.receiptValue}>{money(effectiveAmount)} FCFA</Text>
                </View>
                <View style={styles.receiptRow}>
                  <Text style={styles.receiptLabel}>{t("payModal.operator")}</Text>
                  <Text style={styles.receiptValue}>{OPERATORS.find((o) => o.code === operator)?.label}</Text>
                </View>
                <View style={styles.receiptRow}>
                  <Text style={styles.receiptLabel}>{t("money.account")}</Text>
                  <Text style={styles.receiptValue}>{operator === "VISA_MASTERCARD" ? payerName : payerPhone}</Text>
                </View>
                <View style={styles.receiptRow}>
                  <Text style={styles.receiptLabel}>{t("money.date")}</Text>
                  <Text style={styles.receiptValue}>
                    {confirmedAt?.toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" })} {t("money.at")}{" "}
                    {confirmedAt?.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
                  </Text>
                </View>
                {!isPremium && remaining != null && (
                  <View style={[styles.receiptRow, { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10, marginTop: 4 }]}>
                    <Text style={styles.receiptLabel}>{t("money.remainingAfter")}</Text>
                    <Text style={[styles.receiptValue, { fontWeight: "800" }]}>
                      {money(Math.max(0, remaining - Number(effectiveAmount || 0)))} FCFA
                    </Text>
                  </View>
                )}
              </View>

              <PrimaryButton
                title={t("money.close")}
                onPress={close}
                style={{ marginTop: 18, width: "100%", backgroundColor: isPremium ? colors.premium : colors.gold }}
              />
            </View>
          )}

          {(stage === "failed" || stage === "timeout") && (
            <View style={{ alignItems: "center", paddingVertical: 10 }}>
              <Text style={{ fontSize: 40 }}>✕</Text>
              <Text style={[styles.title, { textAlign: "center", color: colors.danger }]}>
                {stage === "failed" ? t("money.failed") : t("money.pending")}
              </Text>
              <Text style={[styles.subtitle, { textAlign: "center" }]}>
                {stage === "failed"
                  ? t("money.failedText")
                  : t("money.pendingText")}
              </Text>
              <View style={{ flexDirection: "row", gap: 10, marginTop: 16, width: "100%" }}>
                <PrimaryButton title={t("money.retry")} onPress={() => setStage("form")} style={{ flex: 1 }} />
              </View>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  card: { backgroundColor: colors.card, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 22, paddingBottom: 34 },
  title: { fontSize: 17, fontWeight: "800", color: colors.ink },
  subtitle: { fontSize: 13, color: colors.inkSoft, marginTop: 6, marginBottom: 14, lineHeight: 18 },
  remainingBox: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    backgroundColor: colors.paper, borderRadius: 10, padding: 12, marginTop: 12, marginBottom: 4,
  },
  remainingLabel: { fontSize: 11.5, fontWeight: "700", color: colors.inkSoft, textTransform: "uppercase" },
  remainingValue: { fontSize: 16, fontWeight: "800", color: colors.ink },
  label: { fontSize: 12, fontWeight: "700", color: colors.inkSoft, textTransform: "uppercase", marginBottom: 6 },
  hint: { fontSize: 11.5, color: colors.inkSoft, marginTop: 6 },
  fixedAmountBox: {
    backgroundColor: colors.ink, borderRadius: 10, padding: 14, alignItems: "center", marginBottom: 4,
  },
  fixedAmountText: { color: colors.white, fontSize: 16, fontWeight: "700" },
  chip: {
    paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20, backgroundColor: colors.paper,
    borderWidth: 1, borderColor: colors.line,
  },
  chipRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  chipActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { fontSize: 13, fontWeight: "600", color: colors.ink },
  chipTextActive: { color: colors.white },
  input: {
    borderWidth: 1, borderColor: colors.line, borderRadius: 10, padding: 12, fontSize: 15,
    backgroundColor: colors.paper, marginBottom: 4,
  },
  successBadge: {
    width: 64, height: 64, borderRadius: 32, backgroundColor: colors.success,
    alignItems: "center", justifyContent: "center",
  },
  receiptBox: {
    width: "100%", backgroundColor: colors.paper, borderRadius: 12, padding: 14, marginTop: 16,
  },
  receiptRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 6 },
  receiptLabel: { fontSize: 12.5, color: colors.inkSoft },
  receiptValue: { fontSize: 13, color: colors.ink, fontWeight: "600", textAlign: "right", flexShrink: 1, marginLeft: 10 },
});
