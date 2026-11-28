import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { applyLateSurchargeInTransaction } from "./late-surcharge.service";
import { lateChargeAt } from "./late-surcharge-calculator";

const dueDate = new Date("2026-11-01T00:00:00.000Z");
const firstCharge = lateChargeAt(dueDate, 1, 1);

function fixture(repayments: { amount: number; createdAt: Date }[] = []) {
  const state: any = {
    request: {
      id: "aid-1",
      userId: "client-1",
      status: "DISBURSED",
      dueDate,
      graceDays: 1,
      amount: 1000,
      amountDue: 1300,
      baseAmountDue: 1300,
      interestAmount: 300,
      gridDurationDays: 30,
      lateDaysCharged: 0,
      lateTrustPenaltyAppliedAt: null,
      lateSurchargeAmount: 0,
      lateNotifiedAt: null,
    },
    user: { status: "ACTIVE", points: 25, onTimeStreak: 3 },
    settings: { latePenaltyPoints: 10 },
    repayments,
  };

  const tx: any = {
    aidRequest: {
      findUnique: async () => ({ ...state.request, user: { status: state.user.status } }),
      updateMany: async ({ where, data }: any) => {
        if (
          state.request.id !== where.id ||
          state.request.lateDaysCharged !== where.lateDaysCharged ||
          state.request.lateTrustPenaltyAppliedAt !== where.lateTrustPenaltyAppliedAt
        ) return { count: 0 };
        Object.assign(state.request, data);
        return { count: 1 };
      },
    },
    repayment: {
      findMany: async () => state.repayments,
    },
    user: {
      update: async ({ data }: any) => {
        if (data.onTimeStreak !== undefined) state.user.onTimeStreak = data.onTimeStreak;
        return state.user;
      },
      findUniqueOrThrow: async () => ({ points: state.user.points }),
    },
    appSettings: {
      findUniqueOrThrow: async () => state.settings,
    },
  };

  const addPoints = async (_userId: string, delta: number) => {
    state.user.points += delta;
    return { points: state.user.points, ceiling: 0, reason: "test" };
  };

  return { state, tx, addPoints };
}

describe("application transactionnelle des majorations", () => {
  test("un rattrapage ajoute les jours acquis et retire les points une seule fois", async () => {
    const { state, tx, addPoints } = fixture();
    const now = new Date(firstCharge.getTime() + 10 * 60 * 1000);

    const first = await applyLateSurchargeInTransaction(tx, "aid-1", now, { addPoints });
    assert.equal(first?.added, 10);
    assert.equal(state.request.amountDue, 1310);
    assert.equal(state.request.lateDaysCharged, 1);
    assert.ok(state.request.lateTrustPenaltyAppliedAt instanceof Date);
    assert.equal(state.user.points, 15);
    assert.equal(state.user.onTimeStreak, 0);

    const second = await applyLateSurchargeInTransaction(tx, "aid-1", now, { addPoints });
    assert.equal(second, null);
    assert.equal(state.request.amountDue, 1310);
    assert.equal(state.user.points, 15);
  });

  test("un remboursement terminé avant 06:00 évite la majoration et la pénalité", async () => {
    const { state, tx, addPoints } = fixture([
      { amount: 1300, createdAt: new Date(firstCharge.getTime() - 1000) },
    ]);
    const now = new Date(firstCharge.getTime() + 10 * 60 * 1000);

    const result = await applyLateSurchargeInTransaction(tx, "aid-1", now, { addPoints });
    assert.equal(result?.added, 0);
    assert.equal(state.request.lateDaysCharged, 1);
    assert.equal(state.request.lateTrustPenaltyAppliedAt, null);
    assert.equal(state.user.points, 25);
  });

  test("avant 06:00, le jour courant n'est pas encore facturable", async () => {
    const { state, tx, addPoints } = fixture();
    const now = new Date(firstCharge.getTime() - 1000);

    const result = await applyLateSurchargeInTransaction(tx, "aid-1", now, { addPoints });
    assert.equal(result, null);
    assert.equal(state.request.lateDaysCharged, 0);
    assert.equal(state.request.amountDue, 1300);
    assert.equal(state.user.points, 25);
  });
});
