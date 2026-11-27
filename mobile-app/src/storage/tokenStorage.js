import * as SecureStore from "expo-secure-store";
import AsyncStorage from "@react-native-async-storage/async-storage";

// Le token de session est stocké dans le coffre du système (Keystore Android),
// et non dans AsyncStorage qui est en clair. Clé inchangée pour la migration.
const KEY = "aifi_client_token";

/**
 * Lit le token. Si une version précédente l'a laissé dans AsyncStorage, il est
 * déplacé vers le stockage sécurisé puis supprimé de l'ancien emplacement.
 */
export async function getToken() {
  try {
    const stored = await SecureStore.getItemAsync(KEY);
    if (stored) return stored;
  } catch {
    // Stockage sécurisé indisponible sur cet appareil : repli sur l'ancien stockage
    return AsyncStorage.getItem(KEY);
  }

  const legacy = await AsyncStorage.getItem(KEY);
  if (legacy) {
    await setToken(legacy);
    await AsyncStorage.removeItem(KEY);
    return legacy;
  }
  return null;
}

export async function setToken(token) {
  try {
    await SecureStore.setItemAsync(KEY, token);
  } catch {
    await AsyncStorage.setItem(KEY, token);
  }
}

export async function removeToken() {
  await SecureStore.deleteItemAsync(KEY).catch(() => {});
  await AsyncStorage.removeItem(KEY);
}
