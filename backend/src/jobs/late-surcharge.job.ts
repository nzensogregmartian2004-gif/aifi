import { prisma } from "../db/client";
import { notifyUser } from "../modules/notifications/notification.service";
import { lateState, dailyInterest, sameLocalDay, formatAmount, roundToFranc } from "../modules/finance/rules";
import { applyLateSurchargeInTransaction } from "../modules/finance/late-surcharge.service";
import { addPoints } from "../modules/points/points.service";
import { withSerializationRetry } from "../db/retry";
import "../notifications/extra-templates";

/**
 * Job quotidien des retards (06:00, Africa/Libreville).
 * Les majorations sont calculées par le service commun aussi bien ici qu'avant
 * un remboursement confirmé ; le job n'est donc plus l'unique point d'application.
 */
export async function applyLateSurcharges(now: Date = new Date()) {
  const open = await prisma.aidRequest.findMany({
    where: {
      // Une demande acceptée ou en cours d'envoi n'est pas encore une dette.
      status: { in: ["DISBURSED", "LATE"] },
      dueDate: { lt: now },
    },
    include: { user: { select: { status: true } } },
  });

  let surcharged = 0;
  let notified = 0;

  for (const request of open) {
    if (request.user.status !== "ACTIVE" || !request.dueDate) continue;

    const state = lateState(request.dueDate, now, request.graceDays);
    if (state.phase === "ON_TIME") continue;

    if (state.phase === "GRACE") {
      if (sameLocalDay(request.lateNotifiedAt, now)) continue;
      const agg = await prisma.repayment.aggregate({
        where: { aidRequestId: request.id },
        _sum: { amount: true },
      });
      const repaid = agg._sum.amount ?? 0;
      const remaining = Math.max(0, request.amountDue - repaid);
      const base = Math.max(1, request.baseAmountDue ?? request.amountDue);
      const share = Math.min(1, remaining / base);
      const daily = roundToFranc(dailyInterest(request.interestAmount, request.gridDurationDays) * share);

      await notifyUser(
        request.userId,
        state.daysAfterDue === 1 ? "late_grace_start" : "late_grace_reminder",
        { days: state.graceDaysLeft, daily: formatAmount(daily) },
        request.id
      );
      await prisma.aidRequest.update({ where: { id: request.id }, data: { lateNotifiedAt: now } });
      notified += 1;
      continue;
    }

    const applied = await withSerializationRetry(() =>
      prisma.$transaction(
        (tx) => applyLateSurchargeInTransaction(tx, request.id, now, { addPoints }),
        { isolationLevel: "Serializable" }
      )
    );
    if (!applied?.shouldNotify) continue;

    await notifyUser(
      request.userId,
      applied.penaltyApplied ? "late_start" : "late_reminder",
      {
        total: formatAmount(applied.totalRemaining),
        added: formatAmount(applied.added),
        daily: formatAmount(applied.daily),
        days: applied.days,
        points: applied.pointsLost,
      },
      request.id
    );
    surcharged += 1;
    notified += 1;
  }

  return { surcharged, notified };
}
