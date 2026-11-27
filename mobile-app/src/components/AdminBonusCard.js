import React, { useState } from "react";
import { View, Text, TextInput, Pressable, StyleSheet, Alert } from "react-native";
import { api, apiErrorMessage } from "../api/client";
import { Card, SectionLabel, PrimaryButton } from "./ui";
import { colors, radius } from "../theme";

const PRESETS = ["Bon remboursement", "Remboursement en avance", "Fidélité", "Fêtes de fin d'année"];

/** Bonus de points de confiance : l'admin écrit le motif, le client reçoit une notification. */
export default function AdminBonusCard({ userId, onDone }) {
  const [points, setPoints] = useState("10");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function send() {
    const value = Number(points);
    if (!Number.isInteger(value) || value < 1 || value > 100) {
      return Alert.alert("Points invalides", "Choisis un nombre entre 1 et 100.");
    }
    if (message.trim().length < 3) {
      return Alert.alert("Message trop court", "Écris le motif du bonus pour le client.");
    }
    setBusy(true);
    try {
      const { data } = await api.post(`/admin/users/${userId}/bonus`, { points: value, message: message.trim() });
      Alert.alert("Bonus envoyé", `Le client reçoit ${value} points. Total : ${data.points} points.`);
      setMessage("");
      onDone?.();
    } catch (err) {
      Alert.alert("Envoi impossible", apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <SectionLabel>Bonus de confiance</SectionLabel>
      <Text style={styles.hint}>Récompense un bon client. Il reçoit une notification avec ton message et les points ajoutés.</Text>

      <View style={styles.presets}>
        {PRESETS.map((p) => (
          <Pressable key={p} onPress={() => setMessage(p)} style={styles.preset}>
            <Text style={styles.presetText}>{p}</Text>
          </Pressable>
        ))}
      </View>

      <TextInput
        value={points}
        onChangeText={(t) => setPoints(t.replace(/[^0-9]/g, ""))}
        keyboardType="number-pad"
        placeholder="Points (1 à 100)"
        placeholderTextColor={colors.inkSoft}
        style={styles.input}
      />
      <TextInput
        value={message}
        onChangeText={setMessage}
        placeholder="Message pour le client, ex. « Tu rembourses toujours avant l'échéance, bravo ! »"
        placeholderTextColor={colors.inkSoft}
        multiline
        maxLength={280}
        style={[styles.input, { minHeight: 72, textAlignVertical: "top" }]}
      />

      <PrimaryButton
        title="Envoyer le bonus"
        onPress={send}
        loading={busy}
        disabled={!points || !message.trim()}
        style={{ marginTop: 10 }}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  hint: { fontSize: 12.5, color: colors.inkSoft, marginBottom: 10, lineHeight: 18 },
  presets: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 10 },
  preset: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.goldSoft },
  presetText: { fontSize: 12, color: colors.gold, fontWeight: "600" },
  input: {
    backgroundColor: colors.paper,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
    fontSize: 14,
    color: colors.ink,
    marginTop: 8,
  },
});
