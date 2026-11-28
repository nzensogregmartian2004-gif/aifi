"use strict";
/**
 * Calcul du solde réellement dû par un client.
 *
 * Seuls les prêts effectivement décaissés (DISBURSED) ou en retard (LATE)
 * constituent une dette. ACCEPTED et DISBURSING ne prouvent pas encore que les
 * fonds ont été reçus par le client.
 *
 * `amountDue` est le montant dû de référence : il contient déjà les frais de
 * service/intérêts fixés à la création et les majorations ajoutées par le job
 * de retard. `lateSurchargeAmount` est informatif et ne doit PAS être ajouté une
 * seconde fois. Les remboursements ne sont déduits qu'après leur enregistrement
 * dans Repayment (les déclarations encore en attente ne sont pas des paiements
 * confirmés).
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildClientDebtSummary = buildClientDebtSummary;
/** Construit le détail des prêts dus et leur total, sans double comptage. */
function buildClientDebtSummary(requests, confirmedLateIds = new Set()) {
    const unverifiedLateCount = requests.filter((request) => request.status === "LATE" && !confirmedLateIds.has(request.id)).length;
    const loans = requests
        .filter((request) => request.status === "DISBURSED" || (request.status === "LATE" && confirmedLateIds.has(request.id)))
        .map((request) => {
        const repaid = request.repayments.reduce((sum, repayment) => sum + repayment.amount, 0);
        return {
            id: request.id,
            amount: request.amount,
            amountDue: request.amountDue,
            repaid,
            remaining: Math.max(0, request.amountDue - repaid),
            dueDate: request.dueDate ?? null,
            status: request.status,
            isLate: request.status === "LATE",
            lateSurchargeAmount: request.lateSurchargeAmount ?? 0,
        };
    });
    return {
        totalDebt: unverifiedLateCount > 0 ? null : loans.reduce((sum, loan) => sum + loan.remaining, 0),
        unverifiedLateCount,
        loans,
    };
}
