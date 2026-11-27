import { describe, test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import path from "path";

// Prêt partiellement remboursé : la majoration doit suivre ce qui RESTE, sans repartir du montant de base.
const state: any = { settings: {}, requests: [], user: {}, notifs: [], repaid: 0 };
const fake: any = {
  appSettings: { findUniqueOrThrow: async () => state.settings },
  aidRequest: {
    findMany: async ({ where }: any) =>
      state.requests
        .filter((r: any) => where.status.in.includes(r.status) && r.dueDate < where.dueDate.lt)
        .map((r: any) => ({ ...r, user: { status: state.user.status } })),
    update: async ({ where, data }: any) => {
      const r = state.requests.find((x: any) => x.id === where.id);
      Object.assign(r, data);
      return r;
    },
  },
  repayment: { aggregate: async () => ({ _sum: { amount: state.repaid } }) },
  user: {
    findUniqueOrThrow: async () => ({ points: state.user.points, isPremium: false, ceiling: 0 }),
    findUnique: async () => ({ pushToken: null, language: "fr", pushEnabled: true }),
    update: async ({ data }: any) => {
      if (data.points?.increment !== undefined) state.user.points += data.points.increment;
      if (typeof data.points === "number") state.user.points = data.points;
      return { points: state.user.points, isPremium: false, ceiling: 0 };
    },
  },
  ceilingTier: { findMany: async () => [] },
  notification: { create: async ({ data }: any) => { state.notifs.push(data); return data; } },
};
// Transaction simulée et écriture gardée sur lateDaysCharged (comme en base).
fake.$transaction = async (fn: any) => fn(fake);
fake.aidRequest.updateMany = async ({ where, data }: any) => {
  const r = state.requests.find((x: any) => x.id === where.id && x.lateDaysCharged < where.lateDaysCharged.lt);
  if (!r) return { count: 0 };
  Object.assign(r, data);
  return { count: 1 };
};
const clientPath = require.resolve(path.resolve("src/db/client.ts"));
(require as any).cache[clientPath] = { id: clientPath, filename: clientPath, loaded: true, exports: { prisma: fake } };

const DAY = 86400000;
const DUE = new Date("2026-11-01T00:00:00Z");
const at = (days: number) => new Date(DUE.getTime() + days * DAY);

describe("retard après remboursement partiel", () => {
  beforeEach(() => {
    // Prêt : base 1300 (1000 + 300 d'intérêts sur 30 jours), grâce 1 jour.
    state.requests = [{
      id: "a1", userId: "u1", status: "DISBURSED", dueDate: DUE, graceDays: 1,
      amount: 1000, interestAmount: 300, amountDue: 1300, baseAmountDue: 1300,
      gridDurationDays: 30, lateDaysCharged: 0, lateSurchargeAmount: 0, lateNotifiedAt: null,
    }];
    state.user = { status: "ACTIVE", points: 25 };
    state.settings = { latePenaltyPoints: 10 };
    state.notifs = [];
    state.repaid = 800; // 800 déjà remboursés : il reste 500
  });

  test("la majoration suit le reste à payer et s'ajoute au montant courant", async () => {
    const rules: any = await import(path.resolve("src/modules/finance/rules.ts"));
    const job: any = await import(path.resolve("src/jobs/late-surcharge.job.ts"));
    await (job.applyLateSurcharges ?? job.default.applyLateSurcharges)(at(3));
    const lateDays = rules.lateState(DUE, at(3), 1).lateDays;
    const share = 500 / 1300;
    const added = rules.roundToFranc((300 / 30) * share * lateDays);
    const r = state.requests[0];
    assert.equal(r.amountDue, 1300 + added, "montant courant + majoration proportionnelle au reste");
    assert.ok(r.amountDue < 1300 + (300 / 30) * lateDays, "pas de retour au montant de base");
    assert.equal(r.amountDue - state.repaid, 500 + added, "reste à payer = 500 + majoration");
  });
});
