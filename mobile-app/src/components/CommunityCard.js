import { useTranslation } from "react-i18next";
import React from "react";
import { View, Text, StyleSheet, Linking, TouchableOpacity, Alert } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Card } from "./ui";
import { colors } from "../theme";

function iconFor(url) {
  const u = url.toLowerCase();
  if (u.includes("whatsapp") || u.includes("wa.me")) return "logo-whatsapp";
  if (u.includes("facebook") || u.includes("fb.")) return "logo-facebook";
  if (u.includes("instagram")) return "logo-instagram";
  if (u.includes("tiktok")) return "logo-tiktok";
  return "link-outline";
}

async function open(url) {
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert(t("community.linkUnavailableTitle"), t("community.linkUnavailableBody"));
  }
}

// Carte communauté en bas du tableau de bord. Masquée tant que l'admin n'a
// renseigné ni message ni lien.
export default function CommunityCard({ settings }) {
  const { t, i18n } = useTranslation();
  if (!settings) return null;
  const links = Array.isArray(settings.communityLinks)
    ? settings.communityLinks.filter((l) => l && l.label && l.url)
    : [];
  const message = (settings.communityMessage || "").trim();
  const shareText = (settings.communityShareText || "").trim();
  if (!links.length && !message) return null;

  const shareUrl = shareText ? `https://wa.me/?text=${encodeURIComponent(shareText)}` : null;

  return (
    <Card style={styles.card}>
      <Text style={styles.title}>{t("community.title")}</Text>
      {!!message && <Text style={styles.message}>{message}</Text>}

      {links.map((l, i) => (
        <TouchableOpacity key={`${l.url}-${i}`} style={styles.linkBtn} onPress={() => open(l.url)} activeOpacity={0.8}>
          <Ionicons name={iconFor(l.url)} size={20} color={colors.gold} />
          <Text style={styles.linkText}>{l.label}</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.inkSoft} />
        </TouchableOpacity>
      ))}

      {shareUrl && (
        <TouchableOpacity style={styles.linkBtn} onPress={() => open(shareUrl)} activeOpacity={0.8}>
          <Ionicons name="share-social-outline" size={20} color={colors.success} />
          <Text style={styles.linkText}>{t("community.shareWhatsapp")}</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.inkSoft} />
        </TouchableOpacity>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 14 },
  title: { fontSize: 16, fontWeight: "700", color: colors.ink, marginBottom: 6 },
  message: { fontSize: 14, color: colors.inkSoft, lineHeight: 20, marginBottom: 10 },
  linkBtn: {
    flexDirection: "row", alignItems: "center", gap: 10,
    paddingVertical: 12, paddingHorizontal: 12, borderRadius: 10,
    backgroundColor: colors.paper, marginTop: 8,
  },
  linkText: { flex: 1, fontSize: 14, fontWeight: "600", color: colors.ink },
});
