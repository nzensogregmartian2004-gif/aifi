"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.applyLateSurcharges = applyLateSurcharges;
const client_1 = require("../db/client");
const notification_service_1 = require("../modules/notifications/notification.service");
const rules_1 = require("../modules/finance/rules");
const late_surcharge_service_1 = require("../modules/finance/late-surcharge.service");
const points_service_1 = require("../modules/points/points.service");
const retry_1 = require("../db/retry");
require("../notifications/extra-templates");
/**
 * Job quotidien des retards (06:00, Africa/Libreville).
 * Les majorations sont calculées par le service commun aussi bien ici qu'avant
 * un remboursement confirmé ; le job n'est donc plus l'unique point d'application.
 */
async function applyLateSurcharges(now = new Date()) {
    const open = await client_1.prisma.aidRequest.findMany({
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
        if (request.user.status !== "ACTIVE" || !request.dueDate)
            continue;
        const state = (0, rules_1.lateState)(request.dueDate, now, request.graceDays);
        if (state.phase === "ON_TIME")
            continue;
        if (state.phase === "GRACE") {
            if ((0, rules_1.sameLocalDay)(request.lateNotifiedAt, now))
                continue;
            const agg = await client_1.prisma.repayment.aggregate({
                where: { aidRequestId: request.id },
                _sum: { amount: true },
            });
            const repaid = agg._sum.amount ?? 0;
            const remaining = Math.max(0, request.amountDue - repaid);
            const base = Math.max(1, request.baseAmountDue ?? request.amountDue);
            const share = Math.min(1, remaining / base);
            const daily = (0, rules_1.roundToFranc)((0, rules_1.dailyInterest)(request.interestAmount, request.gridDurationDays) * share);
            await (0, notification_service_1.notifyUser)(request.userId, state.daysAfterDue === 1 ? "late_grace_start" : "late_grace_reminder", { days: state.graceDaysLeft, daily: (0, rules_1.formatAmount)(daily) }, request.id);
            await client_1.prisma.aidRequest.update({ where: { id: request.id }, data: { lateNotifiedAt: now } });
            notified += 1;
            continue;
        }
        const applied = await (0, retry_1.withSerializationRetry)(() => client_1.prisma.$transaction((tx) => (0, late_surcharge_service_1.applyLateSurchargeInTransaction)(tx, request.id, now, { addPoints: points_service_1.addPoints }), { isolationLevel: "Serializable" }));
        if (!applied?.shouldNotify)
            continue;
        await (0, notification_service_1.notifyUser)(request.userId, applied.penaltyApplied ? "late_start" : "late_reminder", {
            total: (0, rules_1.formatAmount)(applied.totalRemaining),
            added: (0, rules_1.formatAmount)(applied.added),
            daily: (0, rules_1.formatAmount)(applied.daily),
            days: applied.days,
            points: applied.pointsLost,
        }, request.id);
        surcharged += 1;
        notified += 1;
    }
    return { surcharged, notified };
}
