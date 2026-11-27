import * as Notifications from "expo-notifications";
import { navigationRef } from "./navigationRef";

/** Écran à ouvrir selon le type de notification reçue. */
function targetFor(data) {
  const type = data?.type;
  if (type === "admin_message") return { name: "Messages" };
  if (data?.aidRequestId) return { name: "AidRequestsList" };
  return { name: "Notifications" };
}

let pending = null;

function openTarget(target) {
  if (navigationRef.isReady()) {
    navigationRef.navigate(target.name, target.params);
    pending = null;
  } else {
    pending = target; // l'app n'est pas encore prête : on ouvrira dès que la navigation l'est
  }
}

/** À appeler quand la navigation est prête (onReady). */
export function flushPendingNavigation() {
  if (pending) openTarget(pending);
}

/**
 * Écoute les taps sur les notifications, y compris quand l'app était fermée
 * (dernière réponse mémorisée par le système). Renvoie la fonction de nettoyage.
 */
export function initPushNavigation() {
  const sub = Notifications.addNotificationResponseReceivedListener((response) => {
    openTarget(targetFor(response?.notification?.request?.content?.data));
  });
  Notifications.getLastNotificationResponseAsync()
    .then((response) => {
      if (response) openTarget(targetFor(response?.notification?.request?.content?.data));
    })
    .catch(() => {});
  return () => sub.remove();
}
