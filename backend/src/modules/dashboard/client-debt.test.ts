import test from "node:test";
import assert from "node:assert/strict";
import { buildClientDebtSummary } from "./client-debt";

const date = new Date("2026-11-28T00:00:00.000Z");

test("la dette additionne les soldes des prêts décaissés et en retard", () => {
  const summary = buildClientDebtSummary([
    {
      id: "loan-disbursed",
      amount: 1_000,
      // Frais de service déjà compris dans amountDue.
      amountDue: 1_300,
      status: "DISBURSED",
      dueDate: date,
      repayments: [{ amount: 100 }, { amount: 200 }],
    },
    {
      id: "loan-late",
      amount: 1_000,
      // amountDue inclut déjà la majoration de 200 FCFA.
      amountDue: 1_500,
      lateSurchargeAmount: 200,
      status: "LATE",
      repayments: [{ amount: 400 }],
    },
  ], new Set(["loan-late"]));

  assert.equal(summary.totalDebt, 2_100);
  assert.deepEqual(summary.loans.map((loan) => loan.remaining), [1_000, 1_100]);
  assert.equal(summary.loans[1].isLate, true);
});

test("les prêts acceptés, en cours de décaissement ou non décaissés ne sont pas une dette", () => {
  const summary = buildClientDebtSummary([
    { id: "accepted", amount: 10_000, amountDue: 13_000, status: "ACCEPTED", repayments: [] },
    { id: "disbursing", amount: 20_000, amountDue: 26_000, status: "DISBURSING", repayments: [] },
    { id: "pending", amount: 30_000, amountDue: 39_000, status: "PENDING", repayments: [] },
    { id: "rejected", amount: 40_000, amountDue: 52_000, status: "REJECTED", repayments: [] },
  ]);

  assert.equal(summary.totalDebt, 0);
  assert.equal(summary.loans.length, 0);
});

test("un prêt intégralement remboursé ne produit pas de dette négative", () => {
  const summary = buildClientDebtSummary([
    {
      id: "overpaid-record",
      amount: 1_000,
      amountDue: 1_300,
      status: "DISBURSED",
      repayments: [{ amount: 1_400 }],
    },
  ]);

  assert.equal(summary.totalDebt, 0);
  assert.equal(summary.loans[0].remaining, 0);
});

test("la majoration enregistrée n'est pas ajoutée deux fois", () => {
  const summary = buildClientDebtSummary([
    {
      id: "late",
      amount: 1_000,
      amountDue: 1_500,
      lateSurchargeAmount: 200,
      status: "LATE",
      repayments: [],
    },
  ], new Set(["late"]));

  assert.equal(summary.totalDebt, 1_500);
  assert.equal(summary.loans[0].lateSurchargeAmount, 200);
});


test("un prêt LATE sans preuve de décaissement rend le total indisponible", () => {
  const summary = buildClientDebtSummary([
    { id: "verified-late", amount: 1_000, amountDue: 1_500, status: "LATE", repayments: [] },
    { id: "legacy-ambiguous-late", amount: 2_000, amountDue: 2_600, status: "LATE", repayments: [] },
  ], new Set(["verified-late"]));

  assert.equal(summary.totalDebt, null);
  assert.equal(summary.unverifiedLateCount, 1);
  assert.deepEqual(summary.loans.map((loan) => loan.id), ["verified-late"]);
});
