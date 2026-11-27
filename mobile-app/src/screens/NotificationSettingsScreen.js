import React, { useCallback, useState } from "react";
import { View, Text, Switch, StyleSheet, Alert, ActivityIndicator } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import * as Notifications from "expo-notifications";
import { api, apiErrorMessage } from "../api/client";
import { enablePushNotifications } from "../push";
import { Card, ScreenTitle } from "../components/ui";
import { colors } from "../theme";

export default function NotificationSettingsScreen() {
  const { t } = useTranslation();
  const [enabled, setEnabled] = useState(true);
  const [deviceRegistered, setDeviceRegistered] = useState(false);
  const [permissionGranted, setPermissionGranted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const { data } = await api.get("/account/notification-settings");
      setEnabled(!!data.pushEnabled);
      setDeviceRegistered(!!data.deviceRegistered);
      const permission = await Notifications.getPermissionsAsync();
      setPermissionGranted(permission.granted || permission.status === "granted");
      setError("");
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  // Message clair : une réponse du serveur est traduite, sinon on indique que le serveur est injoignable.
  function describeError(err) {
    return err?.response ? apiErrorMessage(err) : t("notificationSettings.serverUnreachable");
  }

  async function changeEnabled(next) {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      if (next) {
        const result = await enablePushNotifications();
        if (!result.ok) {
          if (result.reason === "permission") {
            Alert.alert(t("notificationSettings.permissionTitle"), t("notificationSettings.permissionBody"));
          } else {
            setError(describeError(result.error));
          }
          return;
        }
        setDeviceRegistered(true);
        setPermissionGranted(true);
      }
      const { data } = await api.put("/account/notification-settings", { pushEnabled: next });
      setEnabled(!!data.pushEnabled);
    } catch (err) {
      setError(describeError(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={styles.screen}>
      <View style={styles.content}>
        <ScreenTitle subtitle={t("notificationSettings.subtitle")}>{t("notificationSettings.title")}</ScreenTitle>
        {!!error && <Text style={styles.error}>{error}</Text>}
        {loading && <ActivityIndicator color={colors.gold} style={{ marginBottom: 12 }} />}
        <Card>
          <View style={styles.row}>
            <View style={{ flex: 1, marginRight: 14 }}>
              <Text style={styles.label}>{t("notificationSettings.pushTitle")}</Text>
              <Text style={styles.description}>{t("notificationSettings.pushDescription")}</Text>
            </View>
            {saving ? <ActivityIndicator color={colors.gold} /> : (
              <Switch
                value={enabled}
                onValueChange={changeEnabled}
                disabled={loading || saving}
                accessibilityRole="switch"
                accessibilityLabel={t("notificationSettings.pushTitle")}
                trackColor={{ false: colors.line, true: colors.gold }}
              />
            )}
          </View>
          <View style={styles.statusRow}>
            <View style={[styles.dot, { backgroundColor: deviceRegistered ? colors.success : colors.danger }]} />
            <Text style={styles.status}>
              {!permissionGranted ? t("notificationSettings.permissionOff") : deviceRegistered ? t("notificationSettings.deviceReady") : t("notificationSettings.deviceNotReady")}
            </Text>
          </View>
        </Card>
        <Card>
          <Text style={styles.infoTitle}>{t("notificationSettings.inboxTitle")}</Text>
          <Text style={styles.description}>{t("notificationSettings.inboxDescription")}</Text>
        </Card>
        <Text style={styles.note}>{t("notificationSettings.systemNote")}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 20, paddingTop: 24 },
  row: { flexDirection: "row", alignItems: "center" },
  label: { color: colors.ink, fontSize: 16, fontWeight: "800", marginBottom: 6 },
  description: { color: colors.inkSoft, fontSize: 13, lineHeight: 19 },
  statusRow: { flexDirection: "row", alignItems: "center", marginTop: 16, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.line },
  dot: { width: 8, height: 8, borderRadius: 4, marginRight: 8 },
  status: { color: colors.inkSoft, fontSize: 12 },
  infoTitle: { color: colors.ink, fontSize: 15, fontWeight: "800", marginBottom: 6 },
  note: { color: colors.inkSoft, fontSize: 12, lineHeight: 18, marginTop: 2 },
  error: { color: colors.danger, marginBottom: 12 },
});
