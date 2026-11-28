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
 * - `totalDebt` reprend le calcul de l'écran Rembourser : DISBURSED et LATE,
 *   amountDue (frais et majorations inclus) moins les remboursements enregistrés.
 * - Les prêts LATE sans preuve de décaissement restent comptabilisés et sont
 *   signalés séparément via debtNeedsReviewCount dans la réponse backend.
 * - `ceilingAvailable` ne peut jamais être négatif.
 */
export async function getClientDashboard(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  const settings = await prisma.appSettings.findUniqueOrThrow({ where: { id: "singleton" } });

  // Source unique de la dette : mêmes statuts que l'écran Rembourser.
  // Les prêts LATE sans preuve sont comptés, mais remontés séparément pour contrôle ultérieur.
  const debtRequests = await prisma.aidRequest.findMany({
    where: { userId, status: { in: ["DISBURSED", "LATE"] } },
    include: {
      repayments: { select: { amount: true } },
      paymentTransactions: { where: { status: "SUCCESS" }, select: { id: true } },
    },
    orderBy: { dueDate: "asc" },
  });
  const lateIds = debtRequests.filter((r) => r.status === "LATE").map((r) => r.id);
  const manualDisbursements = lateIds.length
    ? await prisma.auditLog.findMany({
        where: {
          entityType: "AidRequest",
          entityId: { in: lateIds },
          action: "aid_request_disburse_manual",
        },
        select: { entityId: true },
      })
    : [];
  const confirmedLateIds = new Set<string>([
    ...debtRequests.filter((r) => r.status === "LATE" && r.paymentTransactions.length > 0).map((r) => r.id),
    ...manualDisbursements.map((entry) => entry.entityId).filter((id): id is string => Boolean(id)),
  ]);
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
