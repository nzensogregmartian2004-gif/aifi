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

test("seuls DISBURSED et LATE comptent, comme dans l'écran Rembourser", () => {
  const summary = buildClientDebtSummary([
    { id: "accepted", amount: 1000, amountDue: 1300, status: "ACCEPTED", repayments: [] },
    { id: "disbursed", amount: 1000, amountDue: 1300, status: "DISBURSED", repayments: [] },
    { id: "disbursing", amount: 1000, amountDue: 1300, status: "DISBURSING", repayments: [] },
    { id: "pending", amount: 1000, amountDue: 1300, status: "PENDING", repayments: [] },
  ]);
  assert.equal(summary.totalDebt, 1300);
  assert.deepEqual(summary.loans.map((loan) => loan.id), ["disbursed"]);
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


test("un prêt LATE sans preuve reste compté et est signalé séparément", () => {
  const summary = buildClientDebtSummary([
    { id: "verified-late", amount: 1_000, amountDue: 1_500, status: "LATE", repayments: [] },
    { id: "legacy-ambiguous-late", amount: 2_000, amountDue: 2_600, status: "LATE", repayments: [] },
  ], new Set(["verified-late"]));

  assert.equal(summary.totalDebt, 4_100);
  assert.equal(summary.unverifiedLateCount, 1);
  assert.deepEqual(summary.loans.map((loan) => loan.id), ["verified-late", "legacy-ambiguous-late"]);
});
