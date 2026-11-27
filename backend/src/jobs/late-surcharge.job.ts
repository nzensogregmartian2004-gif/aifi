import { prisma } from "../db/client";
import { notifyUser } from "../modules/notifications/notification.service";
import { addPoints } from "../modules/points/points.service";
import { pointsToRemove } from "../modules/finance/trust";
import { lateState, surchargeFor, dailyInterest, sameLocalDay, formatAmount, roundToFranc } from "../modules/finance/rules";
// Textes des deux nouveaux types de notification (début de retard / rappel quotidien).
import "../notifications/extra-templates";

/**
 * Gestion automatique des retards, exécutée chaque jour à 6h (heure de Libreville) :
 *  - le jour de l'échéance : aucune action (le rappel existe déjà) ;
 *  - pendant le jour de grâce (1 jour clients simples, 3 jours AIFI+) : un message par jour,
 *    sans aucune pénalité ;
 *  - après le sursis, pour chaque jour de retard :
 *      · le montant dû augmente de l'intérêt journalier de la grille (calcul exact, total arrondi
 *        au franc le plus proche, recalculé à partir du montant de base : jamais cumulé) ;
 *      · une pénalité de confiance UNIQUE est retirée au premier jour de retard, sans jamais
 *        faire descendre le client sous 10 points (15 -> 10, 20 -> 10, 10 -> 10 sans perte) ;
 *      · une notification par jour de retard, avec le montant exact enregistré ;
 *  - un jour de retard n'est jamais facturé deux fois (lateDaysCharged, verrou en base).
 * Il n'y a aucun blocage de compte.
 */
export async function applyLateSurcharges(now: Date = new Date()) {
  const settings = await prisma.appSettings.findUniqueOrThrow({ where: { id: "singleton" } });
  const open = await prisma.aidRequest.findMany({
    where: {
      status: { in: ["ACCEPTED", "DISBURSED", "LATE"] },
      dueDate: { lt: now },
    },
    include: { user: { select: { status: true } } },
  });

  let surcharged = 0;
  let notified = 0;

  for (const request of open) {
    // Un compte suspendu par un admin ne reçoit rien automatiquement : l'admin tranche.
    if (request.user.status !== "ACTIVE" || !request.dueDate) continue;

    const state = lateState(request.dueDate, now, request.graceDays);
    if (state.phase === "ON_TIME") continue;

    if (state.phase === "GRACE") {
      if (sameLocalDay(request.lateNotifiedAt, now)) continue;
      const daily = dailyInterest(request.interestAmount, request.gridDurationDays);
      await notifyUser(
        request.userId,
        state.daysAfterDue === 1 ? "late_grace_start" : "late_grace_reminder",
        { days: state.graceDaysLeft, daily: formatAmount(daily) },
        request.id
      );
      await prisma.aidRequest.update({ where: { id: request.id }, data: { lateNotifiedAt: now } });
      notified++;
      continue;
    }

    // Phase LATE : seulement pour les jours de retard pas encore facturés.
    if (state.lateDays <= request.lateDaysCharged) continue;

    const base = request.baseAmountDue ?? request.amountDue;
    const newAmountDue = Math.max(
      request.amountDue,
      roundToFranc(base + surchargeFor(request.interestAmount, request.gridDurationDays, state.lateDays))
    );
    const surcharge = newAmountDue - base;
    const added = Math.max(0, newAmountDue - request.amountDue);
    const firstLateDay = request.lateDaysCharged === 0;

    // Verrou anti double facturation : un seul traitement peut réclamer ce jour de retard,
    // même si deux exécutions du job se chevauchent.
    // Réclamer le jour facturé et appliquer la pénalité de confiance dans
    // une même transaction : un crash ne peut pas marquer le jour comme traité
    // tout en laissant la pénalité de points non appliquée.
    const applied = await prisma.$transaction(async (tx: any) => {
      const claimed = await tx.aidRequest.updateMany({
        where: { id: request.id, lateDaysCharged: { lt: state.lateDays } },
        data: {
          status: "LATE",
          amountDue: newAmountDue,
          lateDaysCharged: state.lateDays,
          lateSurchargeAmount: surcharge,
          lateNotifiedAt: now,
        },
      });
      if (claimed.count !== 1) return { claimed: false, pointsLost: 0 };

      if (firstLateDay) {
        await tx.user.update({ where: { id: request.userId }, data: { onTimeStreak: 0 } });
      }

      let pointsLost = 0;
      if (firstLateDay) {
        const before = await tx.user.findUniqueOrThrow({
          where: { id: request.userId },
          select: { points: true },
        });
        const toRemove = pointsToRemove(before.points, settings.latePenaltyPoints);
        if (toRemove > 0) {
          const after = await addPoints(request.userId, -toRemove, "penalite_retard_unique", tx);
          pointsLost = Math.max(0, before.points - after.points);
        } else if (before.points < 10) {
          // Répare un ancien compte sous le plancher dès son prochain retard,
          // sans présenter cette normalisation comme une perte de points.
          await addPoints(request.userId, 10 - before.points, "normalisation_plancher_confiance", tx);
        }
      }
      return { claimed: true, pointsLost };
    }, { isolationLevel: "Serializable" });
    if (!applied.claimed) continue;
    const pointsLost = applied.pointsLost;

    await notifyUser(
      request.userId,
      firstLateDay ? "late_start" : "late_reminder",
      {
        total: formatAmount(newAmountDue),
        added: formatAmount(added),
        daily: formatAmount(dailyInterest(request.interestAmount, request.gridDurationDays)),
        days: state.lateDays,
        points: pointsLost,
      },
      request.id
    );
    surcharged++;
    notified++;
  }

  return { surcharged, notified };
}