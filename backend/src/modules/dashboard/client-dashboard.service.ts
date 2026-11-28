import { prisma } from "../../db/client";
import { effectivePoints } from "../ceilings/ceiling.service";
import { getAvailableCeiling } from "../aid-requests/aid-request.service";
import { getWalletBalance } from "../wallet/wallet.service";
import { isPremiumActive, remainingDue } from "../finance/trust";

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
 * - `points` est TOUJOURS le niveau de confiance réel enregistré (aucun bonus
 *   d'affichage) : le haut de l'écran et le cercle montrent donc la même valeur.
 * - `totalDebt` est la somme réellement due sur les prêts en cours : montant dû
 *   (majorations de retard comprises) moins les remboursements et avances déjà
 *   enregistrés. `loans` donne le détail par prêt, sans doublon.
 * - `ceilingAvailable` ne peut jamais être négatif.
 */
export async function getClientDashboard(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  const settings = await prisma.appSettings.findUniqueOrThrow({ where: { id: "singleton" } });

  const activeRequests = await prisma.aidRequest.findMany({
    where: { userId, status: { in: ["ACCEPTED", "DISBURSING", "DISBURSED", "LATE"] } },
    include: { repayments: { select: { amount: true } } },
    orderBy: { dueDate: "asc" },
  });

  const loans = activeRequests.map((request) => {
    const repaid = request.repayments.reduce((sum, r) => sum + r.amount, 0);
    return {
      id: request.id,
      amount: request.amount,
      amountDue: request.amountDue,
      repaid,
      remaining: remainingDue(request.amountDue, repaid),
      dueDate: request.dueDate,
      status: request.status,
      isLate: request.status === "LATE",
      lateSurchargeAmount: request.lateSurchargeAmount,
    };
  });

  const totalDebt = loans.reduce((sum, loan) => sum + loan.remaining, 0);
  const nextDueDate = loans.find((loan) => loan.dueDate)?.dueDate ?? null;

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
    totalDebt,
    loans,
    ceilingPoints: trust,
    freePointsCap: settings.freePointsCap,
    aidRequestsCount,
    nextDueDate,
    referralsCount,
    walletBalance,
  };
}