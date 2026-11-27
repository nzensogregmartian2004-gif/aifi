import React, { useCallback, useState } from "react";
import { View, Text, TextInput, StyleSheet, ScrollView, Alert } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { api, apiErrorMessage } from "../../api/client";
import { Card, ScreenTitle, SectionLabel, PrimaryButton } from "../../components/ui";
import { colors, radius } from "../../theme";

const SOURCE_LABELS = { AUTO_BLOCK: "Blocage automatique", ADMIN: "Ajout manuel" };

export default function AdminBlacklistScreen() {
  const [entries, setEntries] = useState([]);
  const [phone, setPhone] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get("/admin/blacklist");
      setEntries(data);
    } catch (err) {
      Alert.alert("Erreur", apiErrorMessage(err));
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function add() {
    if (phone.replace(/\D/g, "").length < 6) return Alert.alert("Numéro", "Saisis un numéro valide.");
    if (reason.trim().length < 3) return Alert.alert("Motif", "Indique le motif de l'ajout.");
    setBusy(true);
    try {
      await api.post("/admin/blacklist", { phone, reason: reason.trim() });
      setPhone("");
      setReason("");
      load();
    } catch (err) {
      Alert.alert("Ajout impossible", apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function remove(entry) {
    Alert.alert("Retirer de la liste noire", `Retirer ${entry.phone || "cette entrée"} ? Le motif est enregistré.`, [
      { text: "Annuler", style: "cancel" },
      {
        text: "Retirer",
        style: "destructive",
        onPress: async () => {
          try {
            await api.post(`/admin/blacklist/${entry.id}/remove`, { reason: "Retrait décidé par l'administrateur" });
            load();
          } catch (err) {
            Alert.alert("Retrait impossible", apiErrorMessage(err));
          }
        },
      },
    ]);
  }

  const active = entries.filter((e) => !e.removedAt);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <ScreenTitle subtitle="Numéros et pièces bloqués">Liste noire</ScreenTitle>

      <Card>
        <SectionLabel>Ajouter un numéro</SectionLabel>
        <TextInput value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="Numéro" placeholderTextColor={colors.inkSoft} style={styles.input} />
        <TextInput value={reason} onChangeText={setReason} placeholder="Motif" placeholderTextColor={colors.inkSoft} style={styles.input} />
        <PrimaryButton title="Ajouter à la liste noire" onPress={add} loading={busy} style={{ marginTop: 10 }} />
      </Card>

      <SectionLabel>Entrées actives ({active.length})</SectionLabel>
      {active.length === 0 ? (
        <Text style={styles.empty}>Aucune entrée.</Text>
      ) : (
        active.map((e) => (
          <Card key={e.id} style={{ marginBottom: 8 }}>
            <Text style={styles.phone}>{e.phone || "Sans numéro"}</Text>
            <Text style={styles.sub}>{SOURCE_LABELS[e.source] || e.source} · {new Date(e.createdAt).toLocaleDateString("fr-FR")}</Text>
            <Text style={styles.sub}>{e.reason}</Text>
            {e.documentHashes?.length > 0 && <Text style={styles.sub}>{e.documentHashes.length} pièce(s) conservée(s)</Text>}
            <PrimaryButton title="Retirer de la liste" variant="outline" onPress={() => remove(e)} style={{ marginTop: 10 }} />
          </Card>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 20, paddingBottom: 40 },
  input: { backgroundColor: colors.paper, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 12, fontSize: 14, color: colors.ink, marginTop: 10 },
  empty: { fontSize: 13, color: colors.inkSoft, marginTop: 6 },
  phone: { fontSize: 15, fontWeight: "800", color: colors.ink },
  sub: { fontSize: 12.5, color: colors.inkSoft, marginTop: 3 },
});
