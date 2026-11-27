import { prisma } from "../db/client";
import { notifyUser } from "../modules/notifications/notification.service";
import { addPoints } from "../modules/points/points.service";
import { pointsToRemove } from "../modules/finance/trust";
import { lateState, dailyInterest, sameLocalDay, formatAmount, roundToFranc } from "../modules/finance/rules";
// Textes des deux types de notification de retard (début de retard / rappel quotidien).
import "../notifications/extra-templates";

/**
 * Gestion automatique des retards, exécutée chaque jour à 6h (heure de Libreville) :
 *  - le jour de l'échéance : aucune action ;
 *  - pendant le jour de grâce : un message par jour, sans aucune pénalité ;
 *  - après le sursis, pour chaque jour de retard :
 *      · la majoration est PROPORTIONNELLE à ce qui reste à payer :
 *        intérêt journalier de la grille x (reste à payer / montant de base), arrondi au franc ;
 *      · elle s'ajoute au montant dû courant : les remboursements déjà faits ne sont jamais annulés ;
 *      · une pénalité de confiance UNIQUE au premier jour de retard, sans descendre sous 10 points ;
 *      · une notification par jour, qui annonce le reste à payer réel ;
 *  - un jour de retard n'est jamais facturé deux fois (lateDaysCharged, verrou en base) ;
 *  - un prêt entièrement remboursé n'est plus traité.
 */

/** Total déjà remboursé, reste à payer, et part restante du prêt (entre 0 et 1). */
async function remainingShare(request: { id: string; amountDue: number; baseAmountDue: number | null }) {
  const agg = await prisma.repayment.aggregate({ where: { aidRequestId: request.id }, _sum: { amount: true } });
  const repaid = agg._sum.amount ?? 0;
  const remaining = Math.max(0, request.amountDue - repaid);
  const base = Math.max(1, request.baseAmountDue ?? request.amountDue);
  const share = Math.min(1, remaining / base);
  return { repaid, remaining, share };
}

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
      const { share } = await remainingShare(request);
      const daily = roundToFranc(dailyInterest(request.interestAmount, request.gridDurationDays) * share);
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

    const { repaid, remaining, share } = await remainingShare(request);
    if (remaining <= 0) continue; // entièrement remboursé : rien à majorer

    const newDays = state.lateDays - request.lateDaysCharged;
    const dailyFull = dailyInterest(request.interestAmount, request.gridDurationDays);
    const added = roundToFranc(dailyFull * share * newDays);
    const newAmountDue = request.amountDue + added;
    const remainingAfter = newAmountDue - repaid;
    const firstLateDay = request.lateDaysCharged === 0;

    // Verrou anti double facturation + pénalité de confiance dans une même transaction.
    const applied = await prisma.$transaction(async (tx: any) => {
      const claimed = await tx.aidRequest.updateMany({
        where: { id: request.id, lateDaysCharged: { lt: state.lateDays } },
        data: {
          status: "LATE",
          amountDue: newAmountDue,
          lateDaysCharged: state.lateDays,
          lateSurchargeAmount: (request.lateSurchargeAmount ?? 0) + added,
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
          // Répare un ancien compte sous le plancher dès son prochain retard.
          await addPoints(request.userId, 10 - before.points, "normalisation_plancher_confiance", tx);
        }
      }
      return { claimed: true, pointsLost };
    }, { isolationLevel: "Serializable" });
    if (!applied.claimed) continue;

    await notifyUser(
      request.userId,
      firstLateDay ? "late_start" : "late_reminder",
      {
        total: formatAmount(remainingAfter), // reste à payer réel, remboursements déduits
        added: formatAmount(added),
        daily: formatAmount(roundToFranc(dailyFull * share)),
        days: state.lateDays,
        points: applied.pointsLost,
      },
      request.id
    );
    surcharged++;
    notified++;
  }

  return { surcharged, notified };
}
