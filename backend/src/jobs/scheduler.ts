import { sendPremiumExpiryReminders } from "./premium-reminder.job";
import { purgeOldLoginAttempts } from "../modules/users/auth.controller";
import cron from "node-cron";
import { applyLateSurcharges } from "./late-surcharge.job";
import { sendRepaymentReminders } from "./repayment-reminder.job";
import { flagStalePayments } from "./stale-payment.job";
import { expirePremiumSubscriptions } from "./expire-premium.job";
import { normalizeTrustPointsFloor } from "../modules/points/points.service";
import { recomputeAllCeilings } from "../modules/ceilings/ceiling.service";
import { getSecret } from "../modules/payments/mypvit.client";
import { isMypvitConfigured, configuredOperators } from "../config/env";

/**
 * Exécute une tâche planifiée sans jamais laisser remonter son erreur : une
 * tâche qui échoue est journalisée, et les suivantes s'exécutent quand même.
 */
async function runSafely<T>(label: string, job: () => Promise<T>): Promise<T | null> {
  try {
    return await job();
  } catch (err) {
    console.error(`[scheduler] ${label} : échec`, err);
    return null;
  }
}

export function startScheduler() {
  // Recalcul des plafonds au démarrage : le +20 AIFI+ et la nouvelle règle s'appliquent aux comptes existants.
  recomputeAllCeilings().catch((err) => console.error("[plafonds] recalcul au démarrage :", err));
  // Plancher de points : tout client sous 10 points est remonté à 10 (une seule
  // fois au démarrage, opération idempotente), puis son plafond est recalculé.
  void runSafely("plancher de points de confiance", () => normalizeTrustPointsFloor());

  // tous les jours à 6h, heure de Libreville (Gabon, UTC+1)
  cron.schedule("0 6 * * *", async () => {
    // Retards : jour de grâce (message) puis majoration quotidienne. Pas de blocage de compte.
    const surchargeResult = await runSafely("majoration des retards", () => applyLateSurcharges());
    const reminderResult = await runSafely("rappels d'échéance", () => sendRepaymentReminders());
    const premiumResult = await runSafely("expiration AIFI+", () => expirePremiumSubscriptions());
    const premiumRemindResult = await runSafely("rappels AIFI+", () => sendPremiumExpiryReminders());
    await runSafely("purge des tentatives de connexion", () => purgeOldLoginAttempts());
    console.log("[scheduler]", surchargeResult, reminderResult, premiumResult, premiumRemindResult);
  }, { timezone: "Africa/Libreville" });

  // AIFI+ est mensuel : les avantages doivent s'arrêter dès la fin du mois, sans
  // attendre le passage de 6h. On vérifie les échéances toutes les heures.
  cron.schedule("5 * * * *", async () => {
    const result = await runSafely("expiration AIFI+ (horaire)", () => expirePremiumSubscriptions());
    if (result && result.expired > 0) console.log("[scheduler] abonnements AIFI+ expirés :", result.expired);
  }, { timezone: "Africa/Libreville" });

  // La clé secrète MyPVit expire au bout d'1h : renouvellement toutes les 45 min,
  // séparément pour chaque compte configuré (un secret ne vaut que pour son compte).
  if (isMypvitConfigured()) {
    cron.schedule("*/45 * * * *", async () => {
      for (const operator of configuredOperators()) {
        await runSafely(`renouvellement de clé MyPVit (${operator})`, async () => {
          await getSecret(operator, true);
          console.log(`[scheduler] clé MyPVit renouvelée (${operator})`);
        });
      }
    });

    // Filet de secours : rattrape les paiements restés PENDING trop longtemps
    cron.schedule("*/5 * * * *", async () => {
      const result = await runSafely("paiements incertains", () => flagStalePayments());
      if (result && result.flagged > 0) {
        console.log("[scheduler] paiements incertains signalés:", result.flagged);
      }
    });
  }
}