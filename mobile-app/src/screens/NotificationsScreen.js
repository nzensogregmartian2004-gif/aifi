import i18n from "../i18n";
import { useTranslation } from "react-i18next";
import React, { useCallback, useEffect, useState } from "react";
import { View, Text, FlatList, StyleSheet, RefreshControl, TouchableOpacity } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { api, apiErrorMessage } from "../api/client";
import { Card, ScreenTitle, PrimaryButton, EmptyState } from "../components/ui";
import { colors } from "../theme";

// Texte d'une notification dans la langue de l'app (repli : texte stocké)
function notifText(item) {
  const key = `notif.${item.type}`;
  if (!i18n.exists(key)) return item.message;
  const params = {};
  for (const [k, v] of Object.entries(item.params || {})) {
    params[k] = /date$/i.test(k) && v ? new Date(v).toLocaleDateString(i18n.language) : v;
  }
  return i18n.t(key, { ...params, defaultValue: item.message });
}

function timeAgo(dateStr) {
  const diffMs = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return i18n.t("notifications.justNow");
  if (mins < 60) return i18n.t("notifications.minAgo", { n: mins });
  const hours = Math.floor(mins / 60);
  if (hours < 24) return i18n.t("notifications.hoursAgo", { n: hours });
  const days = Math.floor(hours / 24);
  return i18n.t("notifications.daysAgo", { n: days });
}

export default function NotificationsScreen() {
  const { t } = useTranslation();
  const [items, setItems] = useState([]);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get("/notifications");
      setItems(data);
      setError("");
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  // Temps réel : liste rafraîchie toutes les 15 secondes tant que l'écran est ouvert.
  useEffect(() => {
    const id = setInterval(load, 15000);
    return () => clearInterval(id);
  }, [load]);

  async function onRefresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  async function markRead(id) {
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    try {
      await api.post(`/notifications/${id}/read`);
    } catch {
      // silencieux
    }
  }

  async function markAllRead() {
    try {
      await api.post("/notifications/read-all");
      load();
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper, paddingTop: 60 }}>
      <View style={{ paddingHorizontal: 20 }}>
        <ScreenTitle subtitle={t("notifications.subtitle")}>{t("notifications.title")}</ScreenTitle>
        {!!error && <Card><Text style={{ color: colors.danger }}>{error}</Text></Card>}
        <PrimaryButton title={t("notifications.markAllRead")} variant="outline" onPress={markAllRead} style={{ marginBottom: 14 }} />
      </View>

      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.gold} />}
        ListEmptyComponent={<EmptyState text={t("notifications.empty")} />}
        renderItem={({ item }) => (
          <TouchableOpacity disabled={item.read} onPress={() => markRead(item.id)} activeOpacity={0.7}>
            <Card style={!item.read ? styles.unreadCard : undefined}>
              <View style={{ flexDirection: "row", alignItems: "flex-start" }}>
                {!item.read && <View style={styles.dot} />}
                <Text style={[styles.message, item.read && { opacity: 0.6 }]}>{notifText(item)}</Text>
              </View>
              <Text style={styles.time}>{timeAgo(item.sentAt)}</Text>
            </Card>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  unreadCard: { borderColor: colors.gold },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.gold, marginTop: 6, marginRight: 8 },
  message: { fontSize: 14.5, color: colors.ink, flex: 1, lineHeight: 20 },
  time: { fontSize: 11.5, color: colors.inkSoft, marginTop: 8 },
});
