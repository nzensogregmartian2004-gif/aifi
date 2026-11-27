import React, { useCallback, useEffect, useState } from "react";
import { View, Text, StyleSheet, Platform, Linking, ActivityIndicator } from "react-native";
import Constants from "expo-constants";
import * as FileSystem from "expo-file-system";
import * as IntentLauncher from "expo-intent-launcher";
import { Ionicons } from "@expo/vector-icons";
import { fetchAppRelease, isUpdateRequired } from "../api/appVersion";
import { PrimaryButton } from "./ui";
import { colors } from "../theme";

const CURRENT_VERSION = Constants.expoConfig?.version ?? "1.0.0";

/**
 * Mise à jour obligatoire : au démarrage, l'app demande au serveur la version
 * minimale acceptée. Si la version installée est plus ancienne, tout l'écran est
 * remplacé par un blocage qui propose « Installer la mise à jour » :
 * téléchargement de l'APK puis ouverture directe de l'installeur Android.
 *
 * Hors ligne, l'app s'ouvre normalement : on ne bloque jamais sans confirmation
 * du serveur.
 */
export default function AppUpdateGate({ children }) {
  const [release, setRelease] = useState(null);
  const [checking, setChecking] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");

  const check = useCallback(async () => {
    try {
      const data = await fetchAppRelease();
      setRelease(data);
    } catch {
      setRelease(null); // hors ligne : on ne bloque pas
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    check();
  }, [check]);

  const required = !!release && isUpdateRequired(release.minVersion, CURRENT_VERSION);

  if (checking) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.gold} />
      </View>
    );
  }

  if (!required) return children;

  async function install() {
    setError("");
    const apkUrl = release.apkUrl;
    const storeUrl = release.playStoreUrl;

    if (!apkUrl && !storeUrl) {
      setError("Aucun lien de mise à jour n'est configuré. Contacte l'administrateur.");
      return;
    }

    // Play Store (ou iOS) : la boutique gère elle-même l'installation.
    if (!apkUrl || Platform.OS !== "android") {
      Linking.openURL(apkUrl || storeUrl).catch(() =>
        setError("Impossible d'ouvrir le lien de mise à jour.")
      );
      return;
    }

    try {
      setDownloading(true);
      const target = `${FileSystem.cacheDirectory}aifi-update.apk`;
      const { uri } = await FileSystem.downloadAsync(apkUrl, target);
      const contentUri = await FileSystem.getContentUriAsync(uri);
      await IntentLauncher.startActivityAsync("android.intent.action.VIEW", {
        data: contentUri,
        flags: 1, // FLAG_GRANT_READ_URI_PERMISSION
        type: "application/vnd.android.package-archive",
      });
      setError("Confirme l'installation dans la fenêtre Android, puis rouvre AIFI.");
    } catch {
      setError("Téléchargement impossible. Vérifie ta connexion puis réessaie.");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.badge}>
        <Ionicons name="cloud-download-outline" size={30} color="#fff" />
      </View>
      <Text style={styles.title}>Mise à jour obligatoire</Text>
      <Text style={styles.message}>{release.message}</Text>
      <Text style={styles.version}>
        Version installée : {CURRENT_VERSION} · version requise : {release.minVersion}
      </Text>

      {!!error && <Text style={styles.error}>{error}</Text>}

      <PrimaryButton
        title={downloading ? "Téléchargement…" : "Installer la mise à jour"}
        onPress={install}
        loading={downloading}
        style={{ width: "100%", marginTop: 18 }}
      />
      <Text style={styles.hint} onPress={check}>
        Vérifier à nouveau
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.paper },
  container: {
    flex: 1,
    backgroundColor: colors.paper,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
  },
  badge: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.gold,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 22,
  },
  title: { fontSize: 21, fontWeight: "800", color: colors.ink, textAlign: "center" },
  message: {
    fontSize: 14,
    color: colors.inkSoft,
    textAlign: "center",
    lineHeight: 21,
    marginTop: 12,
  },
  version: { fontSize: 11.5, color: colors.inkSoft, marginTop: 14 },
  error: { color: colors.danger, fontSize: 12.5, textAlign: "center", marginTop: 16 },
  hint: { color: colors.inkSoft, fontSize: 12.5, marginTop: 18, textDecorationLine: "underline" },
});