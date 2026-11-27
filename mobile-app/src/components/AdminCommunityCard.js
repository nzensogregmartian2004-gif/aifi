import React, { useEffect, useState } from "react";
import { View, Text, TextInput, StyleSheet, Alert, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { api, apiErrorMessage } from "../api/client";
import { Card, PrimaryButton } from "./ui";
import { colors } from "../theme";

const MAX_LINKS = 10;
const HTTPS_RE = /^https:\/\/\S+$/;

// Édition de la section communauté (dans Paramètres admin)
export default function AdminCommunityCard() {
  const [message, setMessage] = useState("");
  const [shareText, setShareText] = useState("");
  const [links, setLinks] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .get("/admin/settings")
      .then(({ data }) => {
        setMessage(data.communityMessage || "");
        setShareText(data.communityShareText || "");
        setLinks(Array.isArray(data.communityLinks) ? data.communityLinks : []);
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  function updateLink(i, patch) {
    setLinks((prev) => prev.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));
  }

  function removeLink(i) {
    setLinks((prev) => prev.filter((_, idx) => idx !== i));
  }

  function addLink() {
    if (links.length >= MAX_LINKS) return;
    setLinks((prev) => [...prev, { label: "", url: "" }]);
  }

  async function save() {
    const cleaned = links
      .map((l) => ({ label: (l.label || "").trim(), url: (l.url || "").trim() }))
      .filter((l) => l.label || l.url);
    const incomplete = cleaned.find((l) => !l.label || !HTTPS_RE.test(l.url));
    if (incomplete) {
      Alert.alert("Lien incomplet", "Chaque lien doit avoir un nom et une adresse qui commence par https://");
      return;
    }
    setSaving(true);
    try {
      const { data } = await api.patch("/admin/settings", {
        communityMessage: message.trim(),
        communityShareText: shareText.trim(),
        communityLinks: cleaned,
      });
      setLinks(Array.isArray(data.communityLinks) ? data.communityLinks : cleaned);
      Alert.alert("Enregistré", "La section communauté est à jour.");
    } catch (err) {
      Alert.alert("Erreur", apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  if (!loaded) return null;

  return (
    <Card style={{ marginBottom: 14 }}>
      <Text style={styles.title}>Communauté (tableau de bord client)</Text>
      <Text style={styles.hint}>Affichée en bas du tableau de bord. Laisse tout vide pour la masquer.</Text>

      <Text style={styles.label}>Message d'accueil</Text>
      <TextInput
        value={message}
        onChangeText={setMessage}
        multiline
        maxLength={1000}
        placeholder="Rejoins le groupe pour poser tes questions…"
        style={[styles.input, styles.multiline]}
      />

      <Text style={styles.label}>Message de partage WhatsApp (pré-rempli)</Text>
      <TextInput
        value={shareText}
        onChangeText={setShareText}
        multiline
        maxLength={1000}
        placeholder="Je t'invite à découvrir AIFI…"
        style={[styles.input, styles.multiline]}
      />

      <Text style={styles.label}>Liens (groupe WhatsApp, Facebook…)</Text>
      {links.map((l, i) => (
        <View key={i} style={styles.linkRow}>
          <View style={{ flex: 1 }}>
            <TextInput
              value={l.label}
              onChangeText={(v) => updateLink(i, { label: v })}
              maxLength={40}
              placeholder="Nom (ex : Groupe WhatsApp)"
              style={styles.input}
            />
            <TextInput
              value={l.url}
              onChangeText={(v) => updateLink(i, { url: v })}
              maxLength={500}
              autoCapitalize="none"
              keyboardType="url"
              placeholder="https://..."
              style={styles.input}
            />
          </View>
          <TouchableOpacity onPress={() => removeLink(i)} style={styles.trash} hitSlop={8}>
            <Ionicons name="trash-outline" size={22} color={colors.danger} />
          </TouchableOpacity>
        </View>
      ))}

      {links.length < MAX_LINKS && (
        <PrimaryButton title="+ Ajouter un lien" variant="outline" onPress={addLink} style={{ marginTop: 4 }} />
      )}
      <PrimaryButton title="Enregistrer la communauté" onPress={save} loading={saving} style={{ marginTop: 12 }} />
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 16, fontWeight: "700", color: colors.ink },
  hint: { fontSize: 12, color: colors.inkSoft, marginTop: 4, marginBottom: 8 },
  label: { fontSize: 13, fontWeight: "600", color: colors.ink, marginTop: 10, marginBottom: 4 },
  input: {
    borderWidth: 1, borderColor: colors.line, borderRadius: 10, padding: 10, fontSize: 14,
    backgroundColor: colors.paper, marginBottom: 6, color: colors.ink,
  },
  multiline: { minHeight: 60, textAlignVertical: "top" },
  linkRow: { flexDirection: "row", alignItems: "flex-start", gap: 8, marginTop: 6 },
  trash: { paddingTop: 12 },
});
