import { pointsToRemove } from "./trust";
import { lateState } from "./rules";
import { calculateLateSurcharge, lateChargeAt, type LateSurchargeCalculation } from "./late-surcharge-calculator";

export interface LateSurchargeApplication {
  daysProcessed: number;
  days: number;
  added: number;
  daily: number;
  totalRemaining: number;
  pointsLost: number;
  penaltyApplied: boolean;
  shouldNotify: boolean;
}

type AddPoints = (userId: string, delta: number, reason: string, db?: any) => Promise<{ points: number; ceiling: number; reason: string }>;

/**
 * Applique les majorations échues dans la transaction fournie.
 * Cette fonction est appelée par le job quotidien ET avant tout enregistrement
 * de remboursement : un remboursement ne peut donc pas solder un prêt en
 * contournant les jours de majoration déjà acquis.
 */
export async function applyLateSurchargeInTransaction(
  tx: any,
  aidRequestId: string,
  now: Date = new Date(),
  deps: { addPoints: AddPoints }
): Promise<LateSurchargeApplication | null> {
  const request = await tx.aidRequest.findUnique({
    where: { id: aidRequestId },
    include: { user: { select: { status: true } } },
  });

  if (!request || !request.dueDate || !["DISBURSED", "LATE"].includes(request.status)) return null;
  if (request.user.status !== "ACTIVE") return null;

  const state = lateState(request.dueDate, now, request.graceDays);
  if (state.phase !== "LATE") return null;

  const repayments = await tx.repayment.findMany({
    where: { aidRequestId, createdAt: { lte: now } },
    select: { amount: true, createdAt: true },
    orderBy: { createdAt: "asc" },
  });

  const calculation: LateSurchargeCalculation = calculateLateSurcharge({
    dueDate: request.dueDate,
    now,
    graceDays: request.graceDays,
    amountDue: request.amountDue,
    baseAmountDue: request.baseAmountDue,
    interestAmount: request.interestAmount,
    gridDurationDays: request.gridDurationDays,
    lateDaysCharged: request.lateDaysCharged,
    repayments,
  });

  // Rattrapage sûr pour un dossier ancien dont le compteur journalier existe
  // mais dont le marqueur de pénalité de confiance serait encore vide.
  const firstLateCutoff = lateChargeAt(request.dueDate, request.graceDays, 1);
  const repaidBeforeFirstLateCutoff = repayments
    .filter((repayment: { amount: number; createdAt: Date }) => repayment.createdAt.getTime() <= firstLateCutoff.getTime())
    .reduce((sum: number, repayment: { amount: number }) => sum + repayment.amount, 0);
  const historicalOutstandingAtFirstLateDay = request.amountDue > repaidBeforeFirstLateCutoff;

  const shouldApplyPenalty =
    !request.lateTrustPenaltyAppliedAt &&
    (calculation.hadOutstandingAtCharge ||
      (request.lateDaysCharged > 0 && historicalOutstandingAtFirstLateDay));

  if (calculation.daysProcessed === 0 && !shouldApplyPenalty) return null;

  const data: Record<string, unknown> = {};
  if (calculation.daysProcessed > 0) {
    data.status = "LATE";
    data.amountDue = request.amountDue + calculation.added;
    data.lateDaysCharged = calculation.targetLateDays;
    data.lateSurchargeAmount = (request.lateSurchargeAmount ?? 0) + calculation.added;
    data.lateNotifiedAt = now;
  }
  if (shouldApplyPenalty) data.lateTrustPenaltyAppliedAt = now;

  // Verrou compare-and-set : une exécution concurrente ne peut ni refacturer
  // les mêmes journées ni appliquer une seconde fois la pénalité de confiance.
  const claimed = await tx.aidRequest.updateMany({
    where: {
      id: aidRequestId,
      lateDaysCharged: request.lateDaysCharged,
      lateTrustPenaltyAppliedAt: request.lateTrustPenaltyAppliedAt,
    },
    data,
  });
  if (claimed.count !== 1) return null;

  let pointsLost = 0;
  if (shouldApplyPenalty) {
    await tx.user.update({ where: { id: request.userId }, data: { onTimeStreak: 0 } });
    const before = await tx.user.findUniqueOrThrow({
      where: { id: request.userId },
      select: { points: true },
    });
    const penalty = await tx.appSettings.findUniqueOrThrow({ where: { id: "singleton" } });
    const toRemove = pointsToRemove(before.points, penalty.latePenaltyPoints);
    const updatePoints = deps.addPoints;

    if (toRemove > 0) {
      const after = await updatePoints(request.userId, -toRemove, "penalite_retard_unique", tx);
      pointsLost = Math.max(0, before.points - after.points);
    } else if (before.points < 10) {
      // Le plancher historique reste garanti, sans transformer cette réparation en pénalité.
      await updatePoints(request.userId, 10 - before.points, "normalisation_plancher_confiance", tx);
    }
  }

  return {
    daysProcessed: calculation.daysProcessed,
    days: calculation.targetLateDays,
    added: calculation.added,
    daily: calculation.lastDailyAmount,
    totalRemaining: calculation.remainingAfter,
    pointsLost,
    penaltyApplied: shouldApplyPenalty,
    shouldNotify: calculation.daysProcessed > 0,
  };
}
