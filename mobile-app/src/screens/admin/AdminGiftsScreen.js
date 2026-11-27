import React, { useCallback, useState } from "react";
import { View, Text, TextInput, Pressable, StyleSheet, Alert, ScrollView } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { api, apiErrorMessage } from "../../api/client";
import { Card, ScreenTitle, SectionLabel, PrimaryButton } from "../../components/ui";
import { colors, radius, money } from "../../theme";

const PRESETS = ["Joyeux Noël !", "Merci pour ta fidélité", "Bon remboursement, bravo !", "Bonne année !"];

export default function AdminGiftsScreen() {
  const [target, setTarget] = useState("USER"); // USER | ALL
  const [phone, setPhone] = useState("");
  const [type, setType] = useState("POINTS"); // POINTS | WALLET
  const [amount, setAmount] = useState("10");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState([]);

  const loadHistory = useCallback(async () => {
    try {
      const { data } = await api.get("/admin/gifts");
      setHistory(data);
    } catch (err) {
      Alert.alert("Erreur", apiErrorMessage(err));
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadHistory();
    }, [loadHistory])
  );

  function validate() {
    if (target === "USER" && phone.replace(/\D/g, "").length < 6) return "Saisis le numéro du client.";
    const value = Number(amount);
    if (type === "POINTS" && (!Number.isInteger(value) || value < 1 || value > 100)) return "Points : un nombre entre 1 et 100.";
    if (type === "WALLET" && (!Number.isInteger(value) || value < 100 || value > 50000)) return "Crédit : entre 100 et 50 000 FCFA.";
    if (message.trim().length < 3) return "Écris le message pour le client.";
    return null;
  }

  async function send() {
    const error = validate();
    if (error) return Alert.alert("Vérifie le cadeau", error);

    const what = type === "POINTS" ? `${amount} points de confiance` : `${money(Number(amount))} FCFA sur le portefeuille`;
    const who = target === "ALL" ? "à TOUS les clients actifs" : `au client ${phone}`;
    Alert.alert("Confirmer le cadeau", `Offrir ${what} ${who} ?`, [
      { text: "Annuler", style: "cancel" },
      { text: "Envoyer", onPress: doSend },
    ]);
  }

  async function doSend() {
    setBusy(true);
    try {
      const { data } = await api.post("/admin/gifts", {
        target,
        phone: target === "USER" ? phone : undefined,
        type,
        amount: Number(amount),
        message: message.trim(),
      });
      Alert.alert("Cadeau envoyé", `${data.recipients} client(s) ont reçu le cadeau.`);
      setMessage("");
      loadHistory();
    } catch (err) {
      Alert.alert("Envoi impossible", apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <ScreenTitle subtitle="Récompenser un client ou toute la communauté">Cadeaux</ScreenTitle>

      <Card>
        <SectionLabel>Destinataire</SectionLabel>
        <View style={styles.toggle}>
          <Choice label="Un client" active={target === "USER"} onPress={() => setTarget("USER")} />
          <Choice label="Tous les clients actifs" active={target === "ALL"} onPress={() => setTarget("ALL")} />
        </View>
        {target === "USER" && (
          <TextInput
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            placeholder="Numéro du client, ex. 074069443"
            placeholderTextColor={colors.inkSoft}
            style={styles.input}
          />
        )}
      </Card>

      <Card style={{ marginTop: 12 }}>
        <SectionLabel>Cadeau</SectionLabel>
        <View style={styles.toggle}>
          <Choice label="Points de confiance" active={type === "POINTS"} onPress={() => setType("POINTS")} />
          <Choice label="Crédit FCFA" active={type === "WALLET"} onPress={() => setType("WALLET")} />
        </View>
        <TextInput
          value={amount}
          onChangeText={(t) => setAmount(t.replace(/[^0-9]/g, ""))}
          keyboardType="number-pad"
          placeholder={type === "POINTS" ? "Points (1 à 100)" : "Montant FCFA (100 à 50 000)"}
          placeholderTextColor={colors.inkSoft}
          style={styles.input}
        />
        <View style={styles.presets}>
          {PRESETS.map((p) => (
            <Pressable key={p} onPress={() => setMessage(p)} style={styles.preset}>
              <Text style={styles.presetText}>{p}</Text>
            </Pressable>
          ))}
        </View>
        <TextInput
          value={message}
          onChangeText={setMessage}
          multiline
          maxLength={280}
          placeholder="Message affiché au client dans sa notification"
          placeholderTextColor={colors.inkSoft}
          style={[styles.input, { minHeight: 72, textAlignVertical: "top" }]}
        />
        <PrimaryButton title="Envoyer le cadeau" onPress={send} loading={busy} style={{ marginTop: 12 }} />
      </Card>

      <SectionLabel>Derniers cadeaux</SectionLabel>
      {history.length === 0 ? (
        <Text style={styles.empty}>Aucun cadeau envoyé pour l'instant.</Text>
      ) : (
        history.map((g) => (
          <Card key={g.id} style={{ marginBottom: 8 }}>
            <Text style={styles.histTitle}>
              {g.type === "POINTS" ? `${g.amount} points` : `${money(g.amount)} FCFA`} · {g.target === "ALL" ? `${g.recipients} clients` : "1 client"}
            </Text>
            <Text style={styles.histMsg}>{g.message}</Text>
            <Text style={styles.histDate}>{new Date(g.createdAt).toLocaleString("fr-FR")}</Text>
          </Card>
        ))
      )}
    </ScrollView>
  );
}

function Choice({ label, active, onPress }) {
  return (
    <Pressable onPress={onPress} style={[styles.choice, active && styles.choiceActive]}>
      <Text style={[styles.choiceText, active && { color: colors.white }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 20, paddingBottom: 40 },
  toggle: { flexDirection: "row", gap: 8, marginTop: 6 },
  choice: { flex: 1, paddingVertical: 10, borderRadius: radius.pill, backgroundColor: colors.paper2, alignItems: "center" },
  choiceActive: { backgroundColor: colors.ink },
  choiceText: { fontSize: 12.5, fontWeight: "700", color: colors.inkSoft },
  input: {
    backgroundColor: colors.paper,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
    fontSize: 14,
    color: colors.ink,
    marginTop: 10,
  },
  presets: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
  preset: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.goldSoft },
  presetText: { fontSize: 12, color: colors.gold, fontWeight: "600" },
  empty: { fontSize: 13, color: colors.inkSoft, marginTop: 6 },
  histTitle: { fontSize: 14, fontWeight: "800", color: colors.ink },
  histMsg: { fontSize: 13, color: colors.inkSoft, marginTop: 4 },
  histDate: { fontSize: 11.5, color: colors.inkSoft, marginTop: 6 },
});
