"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getClientDashboard = getClientDashboard;
const client_1 = require("../../db/client");
const ceiling_service_1 = require("../ceilings/ceiling.service");
const aid_request_service_1 = require("../aid-requests/aid-request.service");
const wallet_service_1 = require("../wallet/wallet.service");
const trust_1 = require("../finance/trust");
const client_debt_1 = require("./client-debt");
const TRUST_LEVELS = [
    { minPoints: 240, label: "Excellent" },
    { minPoints: 150, label: "Très fiable" },
    { minPoints: 100, label: "Fiable" },
    { minPoints: 50, label: "Bon" },
    { minPoints: 20, label: "Correct" },
    { minPoints: 10, label: "Débutant" },
    { minPoints: 0, label: "Nouveau" },
];
function getTrustLevel(points) {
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
async function getClientDashboard(userId) {
    const user = await client_1.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const settings = await client_1.prisma.appSettings.findUniqueOrThrow({ where: { id: "singleton" } });
    // Dette = prêts décaissés (DISBURSED) et en retard (LATE) : exactement les prêts que
    // l'écran Remboursement permet de payer. Aucune preuve de décaissement n'est exigée ici.
    const debtRequests = await client_1.prisma.aidRequest.findMany({
        where: { userId, status: { in: ["DISBURSED", "LATE"] } },
        include: { repayments: { select: { amount: true } } },
        orderBy: { dueDate: "asc" },
    });
    const lateIds = new Set(debtRequests.filter((r) => r.status === "LATE").map((r) => r.id));
    const debt = (0, client_debt_1.buildClientDebtSummary)(debtRequests, lateIds);
    const nextDueDate = debt.loans.find((loan) => loan.dueDate)?.dueDate ?? null;
    const referralsCount = await client_1.prisma.user.count({ where: { referredById: userId } });
    const aidRequestsCount = await client_1.prisma.aidRequest.count({ where: { userId } });
    const walletBalance = await (0, wallet_service_1.getWalletBalance)(userId);
    const ceilingAvailable = Math.max(0, await (0, aid_request_service_1.getAvailableCeiling)(userId));
    // Source unique du niveau de confiance : affiché en haut, dans le cercle, et utilisé pour le palier.
    const trust = (0, ceiling_service_1.effectivePoints)(user.points, (0, trust_1.isPremiumActive)(user, new Date()), settings.freePointsCap);
    return {
        name: user.name,
        referralCode: user.referralCode,
        trustLevel: getTrustLevel(trust),
        // Niveau affiché = points réels + bonus AIFI+ : même valeur que le plafond.
        points: trust,
        realPoints: user.points,
        isPremium: (0, trust_1.isPremiumActive)(user),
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
