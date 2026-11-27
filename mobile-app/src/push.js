import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import Constants from "expo-constants";
import { Platform } from "react-native";
import { api } from "./api/client";

// Affiche les notifications reçues même quand l'app est ouverte au premier plan
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/**
 * Demande la permission et récupère un token de notification push Expo.
 * Retourne null si refusé, sur simulateur/émulateur, ou si le projet Expo
 * n'est pas encore configuré (EAS projectId) — l'app continue de fonctionner
 * normalement sans push dans ce cas, seules les notifications en-app restent actives.
 */
export async function registerForPushNotificationsAsync() {
  try {
    if (!Device.isDevice) {
      return null; // pas de push sur simulateur/émulateur
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== "granted") {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    if (finalStatus !== "granted") {
      return null;
    }

    if (Platform.OS === "android") {
      // Importance MAX : la notification s'affiche en bandeau par-dessus les autres
      // applications (comme WhatsApp), et sur l'écran verrouillé si le téléphone
      // l'autorise. Le nom « default » est celui utilisé par le serveur (channelId).
      await Notifications.setNotificationChannelAsync("aifi-alerts", {
        name: "AIFI",
        importance: Notifications.AndroidImportance.MAX,
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#0144B2",
        enableVibrate: true,
        sound: "default",
        bypassDnd: false,
        showBadge: true,
      });
    }

    const projectId = Constants.expoConfig?.extra?.eas?.projectId;
    const tokenResponse = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined
    );
    return tokenResponse.data; // ex: "ExponentPushToken[xxxxxxxx]"
  } catch (err) {
    console.warn("Notifications push non disponibles :", err);
    return null;
  }
}

/**
 * État d'affichage des notifications : autorisation accordée, et sur Android canal « default »
 * en importance haute (bandeau par-dessus les autres applications). Sert à alerter le client
 * quand le téléphone masque les notifications en bandeau.
 */
export async function getNotificationDisplayStatus() {
  try {
    if (!Device.isDevice) return { supported: false };
    const { status } = await Notifications.getPermissionsAsync();
    if (status !== "granted") return { supported: true, ok: false, reason: "permission" };
    if (Platform.OS === "android") {
      const channel = await Notifications.getNotificationChannelAsync("aifi-alerts");
      const importance = channel?.importance ?? 0;
      if (!channel || importance < Notifications.AndroidImportance.HIGH) {
        return { supported: true, ok: false, reason: "channel" };
      }
    }
    return { supported: true, ok: true };
  } catch {
    return { supported: false };
  }
}

/**
 * Active les push : demande l'autorisation, récupère le token et l'envoie au serveur.
 * Renvoie { ok: true } ou { ok: false, reason: "permission" | "server", error }.
 */
export async function enablePushNotifications() {
  const token = await registerForPushNotificationsAsync();
  if (!token) return { ok: false, reason: "permission" };
  try {
    await api.post("/account/push-token", { token });
    return { ok: true };
  } catch (error) {
    return { ok: false, reason: "server", error };
  }
}

/**
 * À appeler après connexion (et au démarrage si déjà connecté) : enregistre le token
 * sans rien afficher. Le résultat est renvoyé pour qui en a besoin.
 */
export async function registerPushTokenWithServer() {
  return enablePushNotifications();
}