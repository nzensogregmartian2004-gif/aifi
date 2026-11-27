import React, { useCallback, useState } from "react";
import { View, Text, TextInput, StyleSheet, Pressable, Alert, ScrollView, ActivityIndicator } from "react-native";
import { useTranslation } from "react-i18next";
import { useFocusEffect } from "@react-navigation/native";
import * as Clipboard from "expo-clipboard";
import { api, apiErrorMessage } from "../../api/client";
import { Card, ScreenTitle } from "../../components/ui";
import { colors } from "../../theme";
import { useAuth } from "../../context/AuthContext";

function generatePassword() {
  // 8 caractères, lisibles à l'oral pour être communiqués par téléphone/SMS
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 8; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

function Btn({ label, onPress, disabled, danger }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} style={[styles.btn, danger && styles.btnDanger, disabled && { opacity: 0.5 }]}>
      <Text style={[styles.btnText, danger && { color: colors.danger }]}>{label}</Text>
    </Pressable>
  );
}

function Badge({ text, color }) {
  return (
    <View style={[styles.badge, { backgroundColor: color }]}>
      <Text style={styles.badgeText}>{text}</Text>
    </View>
  );
}

export default function AdminManageAdminsScreen() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const isSuper = !!user?.isSuperAdmin;
  const [admins, setAdmins] = useState([]);
  const [audit, setAudit] = useState([]);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState(generatePassword());
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  const load = useCallback(async () => {
    try {
      const { data } = await api.get("/admin/admins");
      setAdmins(data);
      if (isSuper) {
        const res = await api.get("/admin/admins/audit");
        setAudit(res.data);
      }
      setError("");
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  }, [isSuper]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  function confirm(title, body, onYes) {
    Alert.alert(title, body, [
      { text: t("admins.cancel"), style: "cancel" },
      { text: t("admins.confirm"), onPress: onYes },
    ]);
  }

  async function mutate(id, request) {
    setBusyId(id);
    try {
      await request();
      await load();
    } catch (err) {
      Alert.alert(t("admins.errorTitle"), apiErrorMessage(err));
    } finally {
      setBusyId("");
    }
  }

  function toggleSuper(admin) {
    const next = !admin.isSuperAdmin;
    confirm(
      t(next ? "admins.grantTitle" : "admins.revokeTitle", { name: admin.name }),
      t(next ? "admins.grantBody" : "admins.revokeBody"),
      () => mutate(admin.id, () => api.patch(`/admin/admins/${admin.id}/super`, { isSuperAdmin: next }))
    );
  }

  function toggleStatus(admin) {
    const next = admin.status === "SUSPENDED" ? "ACTIVE" : "SUSPENDED";
    confirm(
      t(next === "SUSPENDED" ? "admins.suspendTitle" : "admins.reactivateTitle", { name: admin.name }),
      t(next === "SUSPENDED" ? "admins.suspendBody" : "admins.reactivateBody", { name: admin.name }),
      () => mutate(admin.id, () => api.patch(`/admin/admins/${admin.id}/status`, { status: next }))
    );
  }

  function resetPassword(admin) {
    const newPassword = generatePassword();
    confirm(t("admins.resetTitle", { name: admin.name }), t("admins.resetBody"), () =>
      mutate(admin.id, async () => {
        await api.post(`/admin/admins/${admin.id}/reset-password`, { newPassword });
        Alert.alert(
          t("admins.resetDoneTitle"),
          t("admins.resetDoneBody", { name: admin.name, phone: admin.phone, password: newPassword }),
          [
            {
              text: t("admins.copy"),
              onPress: () => Clipboard.setStringAsync(`${t("admins.phone")} : ${admin.phone}\n${t("admins.password")} : ${newPassword}`),
            },
            { text: "OK" },
          ]
        );
      })
    );
  }

  async function submit() {
    setFormError("");
    if (!name.trim() || !phone.trim()) return setFormError(t("admins.requiredFields"));
    if (password.length < 8) return setFormError(t("admins.passwordShort"));
    setSubmitting(true);
    try {
      await api.post("/admin/admins", { name, phone, password });
      Alert.alert(t("admins.createdTitle"), t("admins.createdBody", { name, phone, password }), [
        {
          text: t("admins.copy"),
          onPress: () => Clipboard.setStringAsync(`${t("admins.phone")} : ${phone}\n${t("admins.password")} : ${password}`),
        },
        { text: "OK" },
      ]);
      setName("");
      setPhone("");
      setPassword(generatePassword());
      load();
    } catch (err) {
      setFormError(apiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.paper }} contentContainerStyle={styles.content}>
      <ScreenTitle>{t("admins.title")}</ScreenTitle>
      {!!error && <Text style={styles.error}>{error}</Text>}

      {isSuper ? (
        <Card>
          <Text style={styles.sectionTitle}>{t("admins.createTitle")}</Text>
          <TextInput style={styles.input} placeholder={t("admins.name")} value={name} onChangeText={setName} />
          <TextInput style={styles.input} placeholder={t("admins.phone")} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
          <TextInput style={styles.input} placeholder={t("admins.password")} value={password} onChangeText={setPassword} autoCapitalize="none" />
          {!!formError && <Text style={styles.error}>{formError}</Text>}
          <Btn label={submitting ? "…" : t("admins.create")} onPress={submit} disabled={submitting} />
        </Card>
      ) : (
        <Card>
          <Text style={styles.muted}>{t("admins.readOnly")}</Text>
        </Card>
      )}

      <Card>
        <Text style={styles.sectionTitle}>{t("admins.listTitle")}</Text>
        {admins.length === 0 ? (
          <Text style={styles.muted}>{t("admins.empty")}</Text>
        ) : (
          admins.map((admin) => {
            const isMe = admin.id === user?.id;
            const busy = busyId === admin.id;
            return (
              <View key={admin.id} style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{admin.name}{isMe ? ` · ${t("admins.badgeYou")}` : ""}</Text>
                  <Text style={styles.muted}>{admin.phone}</Text>
                  <View style={styles.badges}>
                    {admin.isSuperAdmin && <Badge text={t("admins.badgeSuper")} color={colors.gold} />}
                    {admin.status === "SUSPENDED" && <Badge text={t("admins.badgeSuspended")} color={colors.danger} />}
                  </View>
                  {isSuper && !isMe && (
                    <View style={styles.actions}>
                      <Btn label={admin.isSuperAdmin ? t("admins.actionRevoke") : t("admins.actionGrant")} onPress={() => toggleSuper(admin)} disabled={busy} />
                      <Btn
                        label={admin.status === "SUSPENDED" ? t("admins.actionReactivate") : t("admins.actionSuspend")}
                        onPress={() => toggleStatus(admin)}
                        disabled={busy}
                        danger={admin.status !== "SUSPENDED"}
                      />
                      <Btn label={t("admins.actionReset")} onPress={() => resetPassword(admin)} disabled={busy} />
                    </View>
                  )}
                </View>
                {busy && <ActivityIndicator color={colors.gold} />}
              </View>
            );
          })
        )}
      </Card>

      {isSuper && (
        <Card>
          <Text style={styles.sectionTitle}>{t("admins.auditTitle")}</Text>
          {audit.length === 0 ? (
            <Text style={styles.muted}>{t("admins.auditEmpty")}</Text>
          ) : (
            audit.map((entry) => (
              <View key={entry.id} style={styles.auditRow}>
                <Text style={styles.name}>{t(`admins.audit.${entry.action}`)}</Text>
                <Text style={styles.muted}>
                  {t("admins.auditLine", {
                    by: entry.admin?.name ?? "—",
                    target: entry.after?.name ?? "—",
                    date: new Date(entry.createdAt).toLocaleString(),
                  })}
                </Text>
              </View>
            ))
          )}
        </Card>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 40, gap: 12 },
  sectionTitle: { fontSize: 15, fontWeight: "800", color: colors.ink, marginBottom: 10 },
  input: { borderWidth: 1, borderColor: colors.line, borderRadius: 10, padding: 12, marginBottom: 10, backgroundColor: colors.white, color: colors.ink },
  error: { color: colors.danger, fontSize: 13, marginBottom: 8 },
  muted: { fontSize: 12.5, color: colors.inkSoft },
  row: { flexDirection: "row", alignItems: "flex-start", gap: 10, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
  name: { fontSize: 14, fontWeight: "700", color: colors.ink },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  badgeText: { color: colors.white, fontSize: 11, fontWeight: "700" },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
  btn: { borderWidth: 1, borderColor: colors.ink, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 7 },
  btnDanger: { borderColor: colors.danger },
  btnText: { fontSize: 12, fontWeight: "700", color: colors.ink },
  auditRow: { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line },
});
