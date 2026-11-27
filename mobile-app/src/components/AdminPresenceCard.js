import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { Card, SectionLabel } from "./ui";
import { colors } from "../theme";

const ONLINE_WINDOW_MS = 5 * 60 * 1000;

function describe(lastSeenAt) {
  if (!lastSeenAt) return { online: false, text: "Jamais connecté" };
  const diff = Date.now() - new Date(lastSeenAt).getTime();
  if (diff < ONLINE_WINDOW_MS) return { online: true, text: "En ligne" };
  const min = Math.floor(diff / 60000);
  if (min < 60) return { online: false, text: `Vu il y a ${min} min` };
  const h = Math.floor(min / 60);
  if (h < 24) return { online: false, text: `Vu il y a ${h} h` };
  const d = Math.floor(h / 24);
  return { online: false, text: `Vu il y a ${d} j` };
}

/** Présence du client : en ligne, ou dernière activité. */
export default function AdminPresenceCard({ lastSeenAt }) {
  const { online, text } = describe(lastSeenAt);
  return (
    <Card>
      <SectionLabel>Présence</SectionLabel>
      <View style={styles.row}>
        <View style={[styles.dot, { backgroundColor: online ? colors.success : colors.inkSoft }]} />
        <Text style={[styles.text, online && { color: colors.success }]}>{text}</Text>
      </View>
      <Text style={styles.hint}>Mise à jour à chaque ouverture de l'application (au plus toutes les 2 minutes).</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", marginTop: 4 },
  dot: { width: 10, height: 10, borderRadius: 5, marginRight: 8 },
  text: { fontSize: 14, fontWeight: "700", color: colors.ink },
  hint: { fontSize: 11.5, color: colors.inkSoft, marginTop: 8 },
});
