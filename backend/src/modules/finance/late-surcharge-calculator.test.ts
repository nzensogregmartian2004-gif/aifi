import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  calculateLateSurcharge,
  eligibleLateDaysAt,
  lateChargeAt,
} from "./late-surcharge-calculator";

const dueDate = new Date("2026-11-01T00:00:00.000Z"); // 01:00 à Libreville
const firstCharge = lateChargeAt(dueDate, 1, 1);
const secondCharge = lateChargeAt(dueDate, 1, 2);

function input(overrides: Record<string, unknown> = {}) {
  return {
    dueDate,
    now: new Date(secondCharge.getTime() + 60 * 60 * 1000),
    graceDays: 1,
    amountDue: 1300,
    baseAmountDue: 1300,
    interestAmount: 300,
    gridDurationDays: 30,
    lateDaysCharged: 0,
    repayments: [] as { amount: number; createdAt: Date }[],
    ...overrides,
  };
}

describe("calcul chronologique des majorations de retard", () => {
  test("une journée n'est acquise qu'à 06:00 heure de Libreville", () => {
    assert.equal(eligibleLateDaysAt(dueDate, new Date(firstCharge.getTime() - 1), 1), 0);
    assert.equal(eligibleLateDaysAt(dueDate, firstCharge, 1), 1);
  });

  test("un remboursement partiel antérieur au premier jour réduit les deux majorations", () => {
    const result = calculateLateSurcharge(input({
      repayments: [{ amount: 800, createdAt: new Date(dueDate.getTime() - 24 * 60 * 60 * 1000) }],
    }));
    assert.equal(result.daysProcessed, 2);
    assert.equal(result.added, 8, "4 FCFA par jour sur un solde de 500 FCFA environ");
    assert.equal(result.remainingAfter, 508);
  });

  test("un remboursement entre deux jours réduit seulement les jours suivants", () => {
    const result = calculateLateSurcharge(input({
      repayments: [{ amount: 650, createdAt: new Date(firstCharge.getTime() + 2 * 60 * 60 * 1000) }],
    }));
    assert.equal(result.daysProcessed, 2);
    assert.equal(result.added, 15, "10 FCFA le premier jour, puis 5 FCFA sur le solde réduit");
    assert.equal(result.remainingAfter, 665);
  });

  test("un remboursement après les deux heures de majoration ne les annule pas", () => {
    const result = calculateLateSurcharge(input({
      repayments: [{ amount: 650, createdAt: new Date(secondCharge.getTime() + 30 * 60 * 1000) }],
    }));
    assert.equal(result.added, 20);
    assert.equal(result.remainingAfter, 670);
  });

  test("les journées déjà facturées ne sont pas ajoutées une deuxième fois", () => {
    const result = calculateLateSurcharge(input({ lateDaysCharged: 2 }));
    assert.equal(result.daysProcessed, 0);
    assert.equal(result.added, 0);
  });
});
