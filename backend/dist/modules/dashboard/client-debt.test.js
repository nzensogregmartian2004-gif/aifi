"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const node_test_1 = __importDefault(require("node:test"));
const strict_1 = __importDefault(require("node:assert/strict"));
const client_debt_1 = require("./client-debt");
const date = new Date("2026-11-28T00:00:00.000Z");
(0, node_test_1.default)("la dette additionne les soldes des prêts décaissés et en retard", () => {
    const summary = (0, client_debt_1.buildClientDebtSummary)([
        {
            id: "loan-disbursed",
            amount: 1000,
            // Frais de service déjà compris dans amountDue.
            amountDue: 1300,
            status: "DISBURSED",
            dueDate: date,
            repayments: [{ amount: 100 }, { amount: 200 }],
        },
        {
            id: "loan-late",
            amount: 1000,
            // amountDue inclut déjà la majoration de 200 FCFA.
            amountDue: 1500,
            lateSurchargeAmount: 200,
            status: "LATE",
            repayments: [{ amount: 400 }],
        },
    ], new Set(["loan-late"]));
    strict_1.default.equal(summary.totalDebt, 2100);
    strict_1.default.deepEqual(summary.loans.map((loan) => loan.remaining), [1000, 1100]);
    strict_1.default.equal(summary.loans[1].isLate, true);
});
(0, node_test_1.default)("les prêts acceptés, en cours de décaissement ou non décaissés ne sont pas une dette", () => {
    const summary = (0, client_debt_1.buildClientDebtSummary)([
        { id: "accepted", amount: 10000, amountDue: 13000, status: "ACCEPTED", repayments: [] },
        { id: "disbursing", amount: 20000, amountDue: 26000, status: "DISBURSING", repayments: [] },
        { id: "pending", amount: 30000, amountDue: 39000, status: "PENDING", repayments: [] },
        { id: "rejected", amount: 40000, amountDue: 52000, status: "REJECTED", repayments: [] },
    ]);
    strict_1.default.equal(summary.totalDebt, 0);
    strict_1.default.equal(summary.loans.length, 0);
});
(0, node_test_1.default)("un prêt intégralement remboursé ne produit pas de dette négative", () => {
    const summary = (0, client_debt_1.buildClientDebtSummary)([
        {
            id: "overpaid-record",
            amount: 1000,
            amountDue: 1300,
            status: "DISBURSED",
            repayments: [{ amount: 1400 }],
        },
    ]);
    strict_1.default.equal(summary.totalDebt, 0);
    strict_1.default.equal(summary.loans[0].remaining, 0);
});
(0, node_test_1.default)("la majoration enregistrée n'est pas ajoutée deux fois", () => {
    const summary = (0, client_debt_1.buildClientDebtSummary)([
        {
            id: "late",
            amount: 1000,
            amountDue: 1500,
            lateSurchargeAmount: 200,
            status: "LATE",
            repayments: [],
        },
    ], new Set(["late"]));
    strict_1.default.equal(summary.totalDebt, 1500);
    strict_1.default.equal(summary.loans[0].lateSurchargeAmount, 200);
});
(0, node_test_1.default)("un prêt LATE sans preuve de décaissement rend le total indisponible", () => {
    const summary = (0, client_debt_1.buildClientDebtSummary)([
        { id: "verified-late", amount: 1000, amountDue: 1500, status: "LATE", repayments: [] },
        { id: "legacy-ambiguous-late", amount: 2000, amountDue: 2600, status: "LATE", repayments: [] },
    ], new Set(["verified-late"]));
    strict_1.default.equal(summary.totalDebt, null);
    strict_1.default.equal(summary.unverifiedLateCount, 1);
    strict_1.default.deepEqual(summary.loans.map((loan) => loan.id), ["verified-late"]);
});
