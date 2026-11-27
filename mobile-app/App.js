import "./src/i18n";
import React, { useEffect } from "react";
import { View, StyleSheet, AppState } from "react-native";
import * as Updates from "expo-updates";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { usePreventScreenCapture } from "expo-screen-capture";
import { AuthProvider } from "./src/context/AuthContext";
import AppLockGate from "./src/components/AppLockGate";
import AppUpdateGate from "./src/components/AppUpdateGate";
import RootNavigator from "./src/navigation";
import { colors } from "./src/theme";

// Mises à jour OTA : l'app vérifie au lancement et à chaque retour au premier plan, télécharge
// la mise à jour en silence, et la applique au prochain lancement (pas de coupure en cours d'usage).
// Désactivé en développement et quand expo-updates n'est pas actif (Expo Go).
function useOtaUpdates() {
  useEffect(() => {
    if (__DEV__ || !Updates.isEnabled) return undefined;
    let cancelled = false;
    async function check() {
      try {
        const result = await Updates.checkForUpdateAsync();
        if (result.isAvailable && !cancelled) {
          await Updates.fetchUpdateAsync();
        }
      } catch {
        // Hors ligne ou serveur indisponible : l'app continue avec la version actuelle.
      }
    }
    check();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") check();
    });
    return () => {
      cancelled = true;
      sub.remove();
    };
  }, []);
}

export default function App() {
  useOtaUpdates();
  // Empêche captures d'écran et aperçu non masqué des applications récentes
  // (documents KYC et soldes visibles). Actif pour toute la durée de l'app.
  usePreventScreenCapture();

  return (
    <SafeAreaProvider>
      <AuthProvider>
        {/* Texte sombre par défaut : la plupart des écrans ont un fond clair */}
        <StatusBar style="dark" />
        {/* Mise à jour obligatoire : bloque l'app tant que la version minimale
            demandée par le serveur n'est pas installée. */}
        <AppUpdateGate>
          <AppLockGate>
            {/* Tablette : contenu limité à 720 px et centré. Téléphone : pleine largeur. */}
            <View style={styles.outer}>
              <View style={styles.column}>
                <RootNavigator />
              </View>
            </View>
          </AppLockGate>
        </AppUpdateGate>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  outer: { flex: 1, backgroundColor: colors.paper, alignItems: "center" },
  column: { flex: 1, width: "100%", maxWidth: 720 },
});