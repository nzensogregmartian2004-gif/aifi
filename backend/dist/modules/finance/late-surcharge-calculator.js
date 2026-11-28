"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.eligibleLateDaysAt = eligibleLateDaysAt;
exports.lateChargeAt = lateChargeAt;
exports.calculateLateSurcharge = calculateLateSurcharge;
const rules_1 = require("./rules");
const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const LIBREVILLE_UTC_OFFSET_MS = HOUR_MS;
const DAILY_CHARGE_HOUR = 6;
/**
 * À Libreville, le jour de majoration est acquis au passage du job quotidien,
 * à 06:00. Un remboursement enregistré avant 06:00 n'anticipe donc pas la
 * majoration du jour courant.
 */
function eligibleLateDaysAt(dueDate, now, graceDays) {
    const state = (0, rules_1.lateState)(dueDate, now, graceDays);
    let target = state.lateDays;
    if (target <= 0)
        return 0;
    const todayAtSix = localDateAtHour((0, rules_1.localDayIndex)(now), DAILY_CHARGE_HOUR);
    if (now.getTime() < todayAtSix.getTime())
        target -= 1;
    return Math.max(0, target);
}
/** Instant de traitement du N-ième jour facturable, à 06:00 heure de Libreville. */
function lateChargeAt(dueDate, graceDays, lateDayNumber) {
    const dayIndex = (0, rules_1.localDayIndex)(dueDate) + graceDays + lateDayNumber;
    return localDateAtHour(dayIndex, DAILY_CHARGE_HOUR);
}
function localDateAtHour(dayIndex, hour) {
    return new Date(dayIndex * DAY_MS - LIBREVILLE_UTC_OFFSET_MS + hour * HOUR_MS);
}
/**
 * Rejoue chronologiquement les jours non encore facturés et les remboursements
 * intervenus depuis le dernier jour facturé.
 *
 * Le solde de départ est reconstruit depuis le montant dû courant et les
 * remboursements connus. Chaque remboursement réduit le solde à son instant ;
 * chaque majoration est ensuite calculée sur le solde réellement restant à 06:00.
 * Les montants sont arrondis au franc chaque jour, comme lors d'une exécution
 * quotidienne normale, afin qu'un rattrapage de plusieurs jours donne le même
 * résultat que plusieurs passages journaliers.
 */
function calculateLateSurcharge(input) {
    const { dueDate, now, graceDays, amountDue, baseAmountDue, interestAmount, gridDurationDays, lateDaysCharged, } = input;
    const repayments = input.repayments
        .filter((repayment) => repayment.createdAt.getTime() <= now.getTime())
        .slice()
        .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    const totalRepaid = repayments.reduce((sum, repayment) => sum + repayment.amount, 0);
    const targetLateDays = eligibleLateDaysAt(dueDate, now, graceDays);
    const daysProcessed = Math.max(0, targetLateDays - lateDaysCharged);
    const remainingNow = Math.max(0, amountDue - totalRepaid);
    if (daysProcessed === 0) {
        return {
            targetLateDays,
            daysProcessed,
            added: 0,
            lastDailyAmount: 0,
            totalRepaid,
            remainingAfter: remainingNow,
            hadOutstandingAtCharge: false,
        };
    }
    const previousChargeAt = lateChargeAt(dueDate, graceDays, lateDaysCharged);
    const paymentsInWindow = repayments.filter((repayment) => repayment.createdAt.getTime() > previousChargeAt.getTime());
    // Réintroduire les remboursements postérieurs au dernier jour facturé permet
    // de retrouver le solde à cet instant, puis de rejouer les événements dans l'ordre.
    let simulatedBalance = Math.max(0, amountDue - totalRepaid + paymentsInWindow.reduce((sum, repayment) => sum + repayment.amount, 0));
    const events = paymentsInWindow.map((repayment) => ({
        at: repayment.createdAt,
        kind: "REPAYMENT",
        amount: repayment.amount,
    }));
    for (let day = lateDaysCharged + 1; day <= targetLateDays; day += 1) {
        events.push({ at: lateChargeAt(dueDate, graceDays, day), kind: "SURCHARGE", day });
    }
    // À timestamp identique, le remboursement est pris en compte avant la charge.
    events.sort((a, b) => {
        const byTime = a.at.getTime() - b.at.getTime();
        if (byTime !== 0)
            return byTime;
        if (a.kind === b.kind)
            return 0;
        return a.kind === "REPAYMENT" ? -1 : 1;
    });
    const base = Math.max(1, baseAmountDue ?? amountDue);
    const dailyFull = (0, rules_1.dailyInterest)(interestAmount, gridDurationDays);
    let added = 0;
    let lastDailyAmount = 0;
    let hadOutstandingAtCharge = false;
    for (const event of events) {
        if (event.kind === "REPAYMENT") {
            simulatedBalance = Math.max(0, simulatedBalance - event.amount);
            continue;
        }
        if (simulatedBalance <= 0)
            continue;
        hadOutstandingAtCharge = true;
        const share = Math.min(1, simulatedBalance / base);
        const dailyAmount = (0, rules_1.roundToFranc)(dailyFull * share);
        lastDailyAmount = dailyAmount;
        simulatedBalance += dailyAmount;
        added += dailyAmount;
    }
    return {
        targetLateDays,
        daysProcessed,
        added,
        lastDailyAmount,
        totalRepaid,
        remainingAfter: Math.max(0, amountDue + added - totalRepaid),
        hadOutstandingAtCharge,
    };
}
