import React, { useCallback, useEffect, useRef, useState } from "react";
import { AppState, View, Text, StyleSheet, TouchableOpacity, StatusBar } from "react-native";
import * as LocalAuthentication from "expo-local-authentication";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { useAuth } from "../context/AuthContext";
import { PrimaryButton } from "./ui";
import { colors } from "../theme";

// Délai en arrière-plan avant de re-verrouiller. Assez court pour la sécurité,
// assez long pour ne pas redemander l'identité après un passage rapide par
// l'appareil photo ou la galerie (justificatifs).
const LOCK_AFTER_MS = 30 * 1000;

export default function AppLockGate({ children }) {
  const { isAuthenticated, booting, logout } = useAuth();
  const { t } = useTranslation();
  const [locked, setLocked] = useState(true); // verrouillé au démarrage
  const [busy, setBusy] = useState(false);
  const backgroundedAt = useRef(null);
  const promptRunning = useRef(false);

  // Pas de session (écran de connexion) : rien à protéger. Ça évite aussi de
  // verrouiller juste après une connexion.
  useEffect(() => {
    if (!booting && !isAuthenticated) setLocked(false);
  }, [booting, isAuthenticated]);

  // Re-verrouillage après un long passage en arrière-plan
  useEffect(() => {
    if (!isAuthenticated) return;
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "background" || state === "inactive") {
        if (backgroundedAt.current === null) backgroundedAt.current = Date.now();
      } else if (state === "active") {
        const since = backgroundedAt.current;
        backgroundedAt.current = null;
        if (since !== null && Date.now() - since > LOCK_AFTER_MS) setLocked(true);
      }
    });
    return () => sub.remove();
  }, [isAuthenticated]);

  const unlock = useCallback(async () => {
    if (promptRunning.current) return;
    promptRunning.current = true;
    setBusy(true);
    try {
      // getEnrolledLevelAsync couvre empreinte, visage ET code/schéma/mot de passe
      // du téléphone (isEnrolledAsync ignore les téléphones sans biométrie).
      const level = await LocalAuthentication.getEnrolledLevelAsync();
      if (level === LocalAuthentication.SecurityLevel.NONE) {
        // Téléphone sans aucun verrou : on ne peut rien demander, on laisse entrer.
        setLocked(false);
        return;
      }
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: t("lock.prompt"),
        cancelLabel: t("lock.cancel"),
        fallbackLabel: t("lock.fallback"),
        disableDeviceFallback: false,
      });
      if (result.success) setLocked(false);
    } catch {
      // Erreur système : on reste verrouillé, le bouton permet de réessayer
    } finally {
      promptRunning.current = false;
      setBusy(false);
    }
  }, [t]);

  // Demande automatique dès que l'app se verrouille (démarrage ou retour)
  useEffect(() => {
    if (!booting && isAuthenticated && locked) unlock();
  }, [booting, isAuthenticated, locked, unlock]);

  const showLock = !booting && isAuthenticated && locked;

  // Écran de verrouillage à fond sombre : texte de la barre d'état en clair pendant qu'il est affiché
  useEffect(() => {
    if (!showLock) return undefined;
    StatusBar.setBarStyle("light-content", true);
    return () => StatusBar.setBarStyle("dark-content", true);
  }, [showLock]);

  return (
    <View style={{ flex: 1 }}>
      {children}
      {showLock && (
        <View style={styles.overlay}>
          <Ionicons name="lock-closed" size={56} color={colors.gold} />
          <Text style={styles.title}>{t("lock.title")}</Text>
          <Text style={styles.text}>
            {t("lock.text")}
          </Text>
          <PrimaryButton title={t("lock.button")} onPress={unlock} loading={busy} style={styles.button} />
          <TouchableOpacity onPress={logout} style={styles.linkBtn}>
            <Text style={styles.link}>{t("lock.logout")}</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.ink,
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
    zIndex: 999,
    elevation: 999,
  },
  title: { color: colors.white, fontSize: 20, fontWeight: "700", marginTop: 16 },
  text: { color: "#B8C4D9", fontSize: 14, textAlign: "center", marginTop: 8, lineHeight: 20 },
  button: { alignSelf: "stretch", marginTop: 28 },
  linkBtn: { marginTop: 18, padding: 8 },
  link: { color: colors.accent2, fontSize: 14, fontWeight: "600" },
});
