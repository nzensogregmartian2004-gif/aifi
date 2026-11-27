import React, { useEffect, useState } from "react";
import { View, Text, Switch, StyleSheet } from "react-native";
import { useTranslation } from "react-i18next";
import { Ionicons } from "@expo/vector-icons";
import { Alert } from "react-native";
import { api, apiErrorMessage } from "../api/client";
import { enablePushNotifications } from "../push";
import { Card } from "./ui";
import { colors } from "../theme";

// Activation / désactivation des alertes push. Utilisé sur le tableau de bord client
// et admin. L'historique reste dans la boîte AIFI, même quand les push sont coupées.
export default function PushSettingsCard() {
  const { t } = useTranslation();
  const [enabled, setEnabled] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get("/account/notification-settings")
      .then(({ data }) => setEnabled(data.pushEnabled))
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  async function toggle(value) {
    const previous = enabled;
    setBusy(true);
    setError("");
    try {
      if (value) {
        const result = await enablePushNotifications();
        if (!result.ok) {
          if (result.reason === "permission") {
            Alert.alert(t("notificationSettings.permissionTitle"), t("notificationSettings.permissionBody"));
          } else {
            setError(result.error?.response ? apiErrorMessage(result.error) : t("notificationSettings.serverUnreachable"));
          }
          return;
        }
      }
      setEnabled(value);
      await api.put("/account/notification-settings", { pushEnabled: value });
    } catch (err) {
      setEnabled(previous);
      setError(err?.response ? apiErrorMessage(err) : t("notificationSettings.serverUnreachable"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <View style={styles.iconWrap}>
          <Ionicons name="notifications" size={18} color={colors.gold} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{t("notifications.pushTitle")}</Text>
          <Text style={styles.hint}>
            {enabled ? t("notifications.pushHintOn") : t("notifications.pushHintOff")}
          </Text>
        </View>
        <Switch
          value={enabled}
          onValueChange={toggle}
          disabled={!loaded || busy}
          trackColor={{ true: colors.gold, false: colors.line }}
        />
      </View>
      {!!error && <Text style={styles.error}>{error}</Text>}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 14 },
  row: { flexDirection: "row", alignItems: "center" },
  iconWrap: {
    width: 34, height: 34, borderRadius: 12, backgroundColor: colors.goldSoft,
    alignItems: "center", justifyContent: "center", marginRight: 12,
  },
  title: { fontSize: 14.5, fontWeight: "700", color: colors.ink },
  hint: { fontSize: 12.5, color: colors.inkSoft, marginTop: 2, lineHeight: 17 },
  error: { color: colors.danger, fontSize: 12.5, marginTop: 8 },
});
