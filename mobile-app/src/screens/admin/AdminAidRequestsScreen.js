import { useTranslation } from "react-i18next";
import React, { useCallback, useState } from "react";
import { View, Text, FlatList, StyleSheet, RefreshControl, Modal, TextInput, TouchableOpacity } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { api, apiErrorMessage } from "../../api/client";
import { Card, ScreenTitle, Badge, PrimaryButton, EmptyState } from "../../components/ui";
import ImageAttach from "../../components/ImageAttach";
import { colors, money } from "../../theme";

const FILTERS = [
  { key: "PENDING", label: "admin.aids.filterPending" },
  { key: "ACCEPTED", label: "admin.aids.filterAccepted" },
  { key: "DISBURSING", label: "Envoi incertain" },
  { key: "DISBURSED", label: "admin.aids.filterDisbursed" },
  { key: "LATE", label: "admin.aids.filterLate" },
  { key: "", label: "admin.aids.filterAll" },
];

const OPERATOR_LABELS = { AIRTEL_MONEY: "Airtel Money", MOOV_MONEY: "Moov Money" };

export default function AdminAidRequestsScreen({ navigation }) {
  const { t } = useTranslation();
  const [filter, setFilter] = useState("PENDING");
  const [requests, setRequests] = useState([]);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [acceptTarget, setAcceptTarget] = useState(null);
  const [depositTarget, setDepositTarget] = useState(null);
  const [depositAmount, setDepositAmount] = useState("");
  const [depositProof, setDepositProof] = useState(null);
  const [disburseTarget, setDisburseTarget] = useState(null);
  const [disburseNote, setDisburseNote] = useState("");
  const [mypvitAvailable, setMypvitAvailable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [resolveTarget, setResolveTarget] = useState(null);
  const [resolveNote, setResolveNote] = useState("");
  const [resolveError, setResolveError] = useState("");
  const [formError, setFormError] = useState("");

  const load = useCallback(async () => {
    try {
      const { data } = await api.get("/admin/aid-requests", { params: filter ? { status: filter } : {} });
      setRequests(data);
      setError("");
    } catch (err) {
      setError(apiErrorMessage(err));
    }
    api.get("/admin/payments/config").then(({ data }) => setMypvitAvailable(data.available)).catch(() => setMypvitAvailable(false));
  }, [filter]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function onRefresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  async function accept() {
    setBusy(true);
    setFormError("");
    try {
      await api.post(`/admin/aid-requests/${acceptTarget.id}/accept`);
      setAcceptTarget(null);
      load();
    } catch (err) {
      setFormError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function reject(item) {
    setBusy(true);
    try {
      await api.post(`/admin/aid-requests/${item.id}/reject`);
      load();
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function openDisburse(item) {
    setDisburseTarget(item);
    setDisburseNote("");
    setFormError("");
  }

  function openResolve(item, outcome) {
    setResolveTarget({ item, outcome });
    setResolveNote("");
    setResolveError("");
  }

  async function confirmResolve() {
    if (resolveNote.trim().length < 3) return setResolveError("Écris une justification (au moins 3 caractères).");
    setBusy(true);
    setResolveError("");
    try {
      await api.post(`/admin/aid-requests/${resolveTarget.item.id}/resolve`, {
        outcome: resolveTarget.outcome,
        note: resolveNote.trim(),
      });
      setResolveTarget(null);
      setResolveNote("");
      load();
    } catch (err) {
      setResolveError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function disburseAuto() {
    setBusy(true);
    setFormError("");
    try {
      await api.post(`/admin/aid-requests/${disburseTarget.id}/disburse-mypvit`);
      setDisburseTarget(null);
      load();
    } catch (err) {
      setFormError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function disburseManual() {
    setBusy(true);
    setFormError("");
    try {
      await api.post(`/admin/aid-requests/${disburseTarget.id}/disburse`, { note: disburseNote || undefined });
      setDisburseTarget(null);
      load();
    } catch (err) {
      setFormError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function openDeposit(item) {
    setDepositTarget(item);
    setDepositAmount("");
    setDepositProof(null);
    setFormError("");
  }

  async function submitDeposit() {
    const value = parseInt(depositAmount, 10);
    if (!value || value <= 0) return setFormError(t("admin.aids.invalidAmount"));
    if (!depositProof?.url) return setFormError(t("admin.aids.proofRequired"));
    setBusy(true);
    setFormError("");
    try {
      await api.post(`/admin/aid-requests/${depositTarget.id}/repayments`, {
        amount: value,
        proofImageUrl: depositProof.url,
      });
      setDepositTarget(null);
      load();
    } catch (err) {
      setFormError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper, paddingTop: 60 }}>
      <View style={{ paddingHorizontal: 20 }}>
        <ScreenTitle subtitle={t("admin.aids.subtitle")}>{t("admin.aids.title")}</ScreenTitle>
      </View>

      <FlatList
        horizontal
        data={FILTERS}
        keyExtractor={(f) => f.key || "ALL"}
        style={{ flexGrow: 0, paddingLeft: 20, marginBottom: 8 }}
        showsHorizontalScrollIndicator={false}
        renderItem={({ item: f }) => (
          <TouchableOpacity
            onPress={() => setFilter(f.key)}
            style={[styles.chip, filter === f.key && styles.chipActive]}
          >
            <Text style={[styles.chipText, filter === f.key && styles.chipTextActive]}>{t(f.label)}</Text>
          </TouchableOpacity>
        )}
      />

      <FlatList
        data={requests}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 20, paddingTop: 4 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.gold} />}
        ListEmptyComponent={<EmptyState text={t("admin.aids.empty")} />}
        renderItem={({ item }) => {
          const repaid = item.repayments.reduce((s, r) => s + r.amount, 0);
          const remaining = item.amountDue - repaid;
          return (
            <Card>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: "row", alignItems: "center" }}>
                    <Text style={{ fontWeight: "700", fontSize: 15 }}>{item.user.name}</Text>
                    {item.user.isPremium && (
                      <View style={styles.vipBadge}>
                        <Ionicons name="sparkles" size={9} color="#fff" />
                        <Text style={styles.vipBadgeText}>{t("admin.aids.vip")}</Text>
                      </View>
                    )}
                  </View>
                  <Text style={{ color: colors.inkSoft, fontSize: 12.5 }}>{item.user.phone}</Text>
                </View>
                <Badge status={item.status} />
              </View>

              <Text style={{ fontSize: 20, fontWeight: "800", marginTop: 8 }}>{money(item.amount)} FCFA</Text>
              {item.amountDue !== item.amount && (
                <Text style={{ color: colors.inkSoft, fontSize: 12.5, marginTop: 2 }}>
                  Total à rembourser : {money(item.amountDue)} FCFA
                </Text>
              )}
              {item.durationTierAmount != null && (
                <Text style={{ color: colors.inkSoft, fontSize: 12.5, marginTop: 2 }}>
                  Palier : {money(item.durationTierAmount)} FCFA → {item.durationDays} jours
                </Text>
              )}
              <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 2 }}>
                <Text style={{ color: colors.inkSoft, fontSize: 12.5 }}>
                  Demandée le {new Date(item.createdAt).toLocaleDateString("fr-FR")}
                </Text>
                {item.dueDate && (
                  <Text style={{ color: colors.inkSoft, fontSize: 12.5 }}>
                    Échéance : {new Date(item.dueDate).toLocaleDateString("fr-FR")}
                  </Text>
                )}
              </View>

              {item.receivingOperator && (
                <View style={styles.receivingBox}>
                  <Text style={styles.receivingTitle}>{t("admin.aids.receivingChosen")}</Text>
                  <Text style={styles.receivingLine}>
                    {OPERATOR_LABELS[item.receivingOperator] || item.receivingOperator} · {item.receivingPhone}
                  </Text>
                  <Text style={styles.receivingLine}>Nom sur le compte : {item.receivingName}</Text>
                </View>
              )}

              {repaid > 0 && (
                <Text style={{ color: colors.success, fontSize: 12.5, marginTop: 8 }}>
                  Déjà remboursé : {money(repaid)} FCFA — reste dû : {money(remaining)} FCFA
                </Text>
              )}

              {item.status === "DISBURSING" && (
                <View style={styles.uncertainBox}>
                  <Text style={styles.uncertainTitle}>Envoi incertain : à vérifier</Text>
                  <Text style={styles.uncertainLine}>
                    Vérifie la référence {item.payoutReference} dans MyPVit. Ne relance pas l'envoi depuis l'app.
                  </Text>
                </View>
              )}
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
                {item.status === "DISBURSING" && (
                  <>
                    <PrimaryButton title="Il est bien parti" variant="success" onPress={() => openResolve(item, "PAID")} style={styles.smallBtn} />
                    <PrimaryButton title="Rien n'est parti" variant="outline" onPress={() => openResolve(item, "NOT_PAID")} style={styles.smallBtn} />
                  </>
                )}
                {item.status === "PENDING" && (
                  <>
                    <PrimaryButton
                      title={t("admin.aids.accept")}
                      onPress={() => { setAcceptTarget(item); setFormError(""); }}
                      style={styles.smallBtn}
                    />
                    <PrimaryButton title={t("admin.aids.reject")} variant="outline" onPress={() => reject(item)} style={styles.smallBtn} />
                  </>
                )}
                {item.status === "ACCEPTED" && (
                  <PrimaryButton title={t("admin.aids.sendFunds")} onPress={() => openDisburse(item)} style={styles.smallBtn} />
                )}
                {["DISBURSED", "LATE"].includes(item.status) && (
                  <PrimaryButton title={t("admin.aids.deposit")} onPress={() => openDeposit(item)} style={styles.smallBtn} />
                )}
                <PrimaryButton
                  title={t("admin.aids.clientInfo")}
                  variant="outline"
                  onPress={() => navigation.navigate("AdminUtilisateurs", { screen: "AdminUserDetail", params: { userId: item.user.id } })}
                  style={styles.smallBtn}
                />
              </View>
            </Card>
          );
        }}
      />

      {/* Modal acceptation — la durée est déjà figée depuis la demande, rien à choisir */}
      <Modal visible={!!acceptTarget} transparent animationType="fade" onRequestClose={() => setAcceptTarget(null)}>
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{t("admin.aids.acceptTitle")}</Text>
            <Text style={{ color: colors.inkSoft, marginTop: 6, marginBottom: 4 }}>
              {acceptTarget?.user?.name} — {money(acceptTarget?.amount)} FCFA
            </Text>
            <Text style={{ color: colors.inkSoft, fontSize: 12.5, marginBottom: 14 }}>
              À rembourser : {money(acceptTarget?.amountDue)} FCFA avant le{" "}
              {acceptTarget?.dueDate && new Date(acceptTarget.dueDate).toLocaleDateString("fr-FR")}
            </Text>
            {!!formError && <Text style={{ color: colors.danger, marginBottom: 10 }}>{formError}</Text>}
            <View style={{ flexDirection: "row", gap: 10 }}>
              <PrimaryButton title={t("admin.aids.cancel")} variant="outline" onPress={() => setAcceptTarget(null)} style={{ flex: 1 }} />
              <PrimaryButton title={t("admin.aids.confirm")} onPress={accept} loading={busy} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal dépôt facilité */}
      <Modal visible={!!depositTarget} transparent animationType="fade" onRequestClose={() => setDepositTarget(null)}>
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{t("admin.aids.deposit")}</Text>
            <Text style={{ color: colors.inkSoft, marginBottom: 10 }}>
              Pour {depositTarget?.user?.name} — {depositTarget?.user?.phone}
            </Text>
            <TextInput
              style={styles.input}
              value={depositAmount}
              onChangeText={setDepositAmount}
              placeholder={t("admin.aids.amountReceived")}
              keyboardType="numeric"
            />
            <ImageAttach
              value={depositProof}
              onChange={(url, previewUri) => setDepositProof({ url, previewUri })}
              label={t("admin.aids.proofLabel")}
            />
            {!!formError && <Text style={{ color: colors.danger, marginTop: 10 }}>{formError}</Text>}
            <View style={{ flexDirection: "row", gap: 10, marginTop: 16 }}>
              <PrimaryButton title={t("admin.aids.cancel")} variant="outline" onPress={() => setDepositTarget(null)} style={{ flex: 1 }} />
              <PrimaryButton title={t("admin.aids.save")} onPress={submitDeposit} loading={busy} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal envoi des fonds : vers le compte choisi PAR LE CLIENT — l'admin ne choisit jamais l'opérateur */}
      <Modal visible={!!resolveTarget} transparent animationType="fade" onRequestClose={() => setResolveTarget(null)}>
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {resolveTarget?.outcome === "PAID" ? "Confirmer : l'argent est bien parti" : "Confirmer : rien n'est parti"}
            </Text>
            <Text style={{ color: colors.inkSoft, marginBottom: 6 }}>
              {resolveTarget?.item?.user?.name} — {money(resolveTarget?.item?.amount)} FCFA
            </Text>
            <Text style={{ color: colors.inkSoft, marginBottom: 14, fontSize: 12.5 }}>
              Référence MyPVit : {resolveTarget?.item?.payoutReference}
            </Text>
            {resolveTarget?.outcome === "NOT_PAID" && (
              <Text style={{ color: colors.inkSoft, fontSize: 12.5, marginBottom: 12 }}>
                La demande repassera en « Acceptée » : tu pourras l'envoyer à nouveau.
              </Text>
            )}
            <Text style={styles.fieldLabel}>Justification (tracée dans le journal)</Text>
            <TextInput
              value={resolveNote}
              onChangeText={setResolveNote}
              placeholder="Ex. : vu dans le back-office MyPVit"
              multiline
              style={styles.noteInput}
            />
            {!!resolveError && <Text style={{ color: colors.danger, marginTop: 10 }}>{resolveError}</Text>}
            <PrimaryButton
              title="Confirmer"
              variant={resolveTarget?.outcome === "PAID" ? "success" : "danger"}
              onPress={confirmResolve}
              loading={busy}
              style={{ marginTop: 14 }}
            />
            <PrimaryButton title="Annuler" variant="outline" onPress={() => setResolveTarget(null)} style={{ marginTop: 10 }} />
          </View>
        </View>
      </Modal>

      <Modal visible={!!disburseTarget} transparent animationType="fade" onRequestClose={() => setDisburseTarget(null)}>
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{t("admin.aids.sendTitle")}</Text>
            <Text style={{ color: colors.inkSoft, marginTop: 6, marginBottom: 14 }}>
              {disburseTarget?.user?.name} — {money(disburseTarget?.amount)} FCFA
            </Text>

            <View style={styles.receivingBox}>
              <Text style={styles.receivingTitle}>{t("admin.aids.destination")}</Text>
              <Text style={styles.receivingLine}>
                {OPERATOR_LABELS[disburseTarget?.receivingOperator] || "—"} · {disburseTarget?.receivingPhone || "—"}
              </Text>
              <Text style={styles.receivingLine}>Nom sur le compte : {disburseTarget?.receivingName || "—"}</Text>
            </View>

            {mypvitAvailable && disburseTarget?.receivingOperator && (
              <>
                {!!formError && <Text style={{ color: colors.danger, marginTop: 10 }}>{formError}</Text>}
                <PrimaryButton title={t("admin.aids.autoSend")} onPress={disburseAuto} loading={busy} style={{ marginTop: 14 }} />
                <Text style={styles.orDivider}>{t("admin.aids.or")}</Text>
              </>
            )}

            <Text style={styles.fieldLabel}>{t("admin.aids.manualSection")}</Text>
            <TextInput
              style={styles.input}
              value={disburseNote}
              onChangeText={setDisburseNote}
              placeholder={t("admin.aids.notePlaceholder")}
            />
            {(!mypvitAvailable || !disburseTarget?.receivingOperator) && !!formError && (
              <Text style={{ color: colors.danger, marginTop: 4, marginBottom: 6 }}>{formError}</Text>
            )}
            <PrimaryButton title={t("admin.aids.manualDone")} variant="outline" onPress={disburseManual} loading={busy} />

            <PrimaryButton title={t("admin.aids.cancel")} variant="outline" onPress={() => setDisburseTarget(null)} style={{ marginTop: 10 }} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: colors.card,
    borderWidth: 1, borderColor: colors.line, marginRight: 8,
  },
  chipActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { fontSize: 13, fontWeight: "600", color: colors.ink },
  chipTextActive: { color: colors.white },
  smallBtn: { paddingVertical: 9, paddingHorizontal: 14, flexGrow: 0 },
  modalBg: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "center", padding: 24 },
  modalCard: { backgroundColor: colors.card, borderRadius: 18, padding: 20 },
  modalTitle: { fontSize: 17, fontWeight: "800", marginBottom: 4 },
  fieldLabel: { fontSize: 11.5, fontWeight: "700", color: colors.inkSoft, textTransform: "uppercase", marginBottom: 8, marginTop: 4 },
  orDivider: { textAlign: "center", color: colors.inkSoft, fontSize: 12, marginVertical: 12 },
  input: {
    borderWidth: 1, borderColor: colors.line, borderRadius: 10, padding: 12, fontSize: 15,
    marginBottom: 10, backgroundColor: colors.paper,
  },
  receivingBox: { backgroundColor: colors.paper, borderRadius: 10, padding: 10, marginTop: 8 },
  receivingTitle: { fontSize: 10.5, fontWeight: "700", color: colors.inkSoft, textTransform: "uppercase", marginBottom: 4 },
  receivingLine: { fontSize: 12.5, color: colors.ink, fontWeight: "600" },
  vipBadge: {
    flexDirection: "row", alignItems: "center", backgroundColor: colors.premium,
    borderRadius: 100, paddingHorizontal: 6, paddingVertical: 2, marginLeft: 6, gap: 3,
  },
  vipBadgeText: { color: "#fff", fontSize: 9, fontWeight: "800" },
  uncertainBox: { backgroundColor: colors.dangerSoft, borderRadius: 10, padding: 10, marginTop: 12 },
  uncertainTitle: { fontSize: 12.5, fontWeight: "800", color: colors.danger, marginBottom: 4 },
  uncertainLine: { fontSize: 12, color: colors.ink },
  noteInput: { backgroundColor: colors.paper, borderRadius: 10, padding: 10, minHeight: 64, textAlignVertical: "top", color: colors.ink },
});
