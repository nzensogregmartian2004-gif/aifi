import { prisma } from "../../db/client";
import { effectivePoints } from "../ceilings/ceiling.service";
import { getAvailableCeiling } from "../aid-requests/aid-request.service";
import { getWalletBalance } from "../wallet/wallet.service";
import { isPremiumActive } from "../finance/trust";
import { buildClientDebtSummary } from "./client-debt";

const TRUST_LEVELS = [
  { minPoints: 240, label: "Excellent" },
  { minPoints: 150, label: "Très fiable" },
  { minPoints: 100, label: "Fiable" },
  { minPoints: 50,  label: "Bon" },
  { minPoints: 20,  label: "Correct" },
  { minPoints: 10,  label: "Débutant" },
  { minPoints: 0,   label: "Nouveau" },
] as const;

function getTrustLevel(points: number): string {
  return TRUST_LEVELS.find(t => points >= t.minPoints)?.label ?? "Nouveau";
}

/**
 * Tableau de bord client.
 *
 * - `totalDebt` est le solde des seuls prêts effectivement décaissés :
 *   amountDue (frais de service et majorations déjà inclus) moins les
 *   remboursements enregistrés. Les déclarations non confirmées ne réduisent
 *   pas la dette.
 * - `loans` contient le détail de ces prêts, sans double comptage.
 * - `ceilingAvailable` ne peut jamais être négatif.
 */
export async function getClientDashboard(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  const settings = await prisma.appSettings.findUniqueOrThrow({ where: { id: "singleton" } });

  // ACCEPTED = autorisé mais fonds pas nécessairement envoyés.
  // DISBURSING = envoi en cours / résultat encore incertain.
  // La dette ne commence qu'après confirmation du décaissement (DISBURSED/LATE).
  const debtRequests = await prisma.aidRequest.findMany({
    where: { userId, status: { in: ["DISBURSED", "LATE"] } },
    include: { repayments: { select: { amount: true } } },
    orderBy: { dueDate: "asc" },
  });

  // Un prêt ancien peut avoir été marqué LATE par une version précédente du
  // job alors qu'il était encore ACCEPTED. Pour ces dossiers, LATE seul n'est
  // pas une preuve de décaissement : on exige un journal de sortie confirmé.
  const lateIds = debtRequests.filter((request) => request.status === "LATE").map((request) => request.id);
  const confirmedLateIds = new Set<string>();
  if (lateIds.length > 0) {
    const [disbursementLogs, successfulPayouts] = await Promise.all([
      prisma.auditLog.findMany({
        where: {
          entityType: "AidRequest",
          entityId: { in: lateIds },
          action: { in: ["aid_request_disburse_manual", "aid_request_disburse_auto", "aid_resolve_paid"] },
        },
        select: { entityId: true },
      }),
      prisma.paymentTransaction.findMany({
        where: { aidRequestId: { in: lateIds }, purpose: "DISBURSEMENT", status: "SUCCESS" },
        select: { aidRequestId: true },
      }),
    ]);
    for (const log of disbursementLogs) if (log.entityId) confirmedLateIds.add(log.entityId);
    for (const payout of successfulPayouts) if (payout.aidRequestId) confirmedLateIds.add(payout.aidRequestId);
  }

  const debt = buildClientDebtSummary(debtRequests, confirmedLateIds);
  const nextDueDate = debt.loans.find((loan) => loan.dueDate)?.dueDate ?? null;

  const referralsCount = await prisma.user.count({ where: { referredById: userId } });
  const aidRequestsCount = await prisma.aidRequest.count({ where: { userId } });
  const walletBalance = await getWalletBalance(userId);
  const ceilingAvailable = Math.max(0, await getAvailableCeiling(userId));
  // Source unique du niveau de confiance : affiché en haut, dans le cercle, et utilisé pour le palier.
  const trust = effectivePoints(user.points, isPremiumActive(user, new Date()), settings.freePointsCap);

  return {
    name: user.name,
    referralCode: user.referralCode,
    trustLevel: getTrustLevel(trust),
    // Niveau affiché = points réels + bonus AIFI+ : même valeur que le plafond.
    points: trust,
    realPoints: user.points,
    isPremium: isPremiumActive(user),
    premiumExpiresAt: user.premiumExpiresAt,
    ceilingAllowed: user.ceiling,
    ceilingAvailable,
    totalDebt: debt.totalDebt,
    debtNeedsReviewCount: debt.unverifiedLateCount,
    loans: debt.loans,
    ceilingPoints: trust,
    freePointsCap: settings.freePointsCap,
    aidRequestsCount,
    nextDueDate,
    referralsCount,
    walletBalance,
  };
}
