import { describe, test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import path from "path";
import { pathToFileURL } from "node:url";

// Base simulée pour le job de retard (même principe que late-penalty-once.test.ts).
const state: any = { settings: {}, requests: [], user: {}, notifs: [], repayments: [] };
const fake: any = {
  appSettings: { findUniqueOrThrow: async () => state.settings },
  $transaction: async (fn: any) => fn(fake),
  aidRequest: {
    findUnique: async ({ where }: any) => {
      const r = state.requests.find((x: any) => x.id === where.id);
      return r ? { ...r, user: { status: state.user.status } } : null;
    },
    updateMany: async ({ where, data }: any) => {
      const r = state.requests.find((x: any) => x.id === where.id && x.lateDaysCharged === where.lateDaysCharged && x.lateTrustPenaltyAppliedAt === where.lateTrustPenaltyAppliedAt);
      if (!r) return { count: 0 };
      Object.assign(r, data);
      return { count: 1 };
    },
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
  user: {
    findUniqueOrThrow: async () => ({ points: state.user.points, isPremium: false, premiumExpiresAt: null, ceiling: 0 }),
    findUnique: async () => ({ pushToken: null, language: "fr", pushEnabled: true }),
    update: async ({ data }: any) => {
      if (data.points?.increment !== undefined) state.user.points += data.points.increment;
      if (typeof data.points === "number") state.user.points = data.points;
      if (data.onTimeStreak !== undefined) state.user.onTimeStreak = data.onTimeStreak;
      if (data.ceiling !== undefined) state.user.ceiling = data.ceiling;
      return { points: state.user.points, isPremium: false, premiumExpiresAt: null, ceiling: state.user.ceiling ?? 0 };
    },
  },
  repayment: {
    aggregate: async () => ({ _sum: { amount: 0 } }),
    findMany: async ({ where }: any) => state.repayments.filter((r: any) => r.aidRequestId === where.aidRequestId),
  },
  ceilingTier: { findMany: async () => [] },
  notification: { create: async ({ data }: any) => { state.notifs.push(data); return data; } },
};
// Transaction simulée (exécution séquentielle) et écriture gardée sur lateDaysCharged.
fake.$transaction = async (fn: any) => fn(fake);
fake.aidRequest.updateMany = async ({ where, data }: any) => {
  const r = state.requests.find((x: any) => x.id === where.id && x.lateDaysCharged === where.lateDaysCharged && x.lateTrustPenaltyAppliedAt === where.lateTrustPenaltyAppliedAt);
  if (!r) return { count: 0 };
  Object.assign(r, data);
  return { count: 1 };
};
const clientPath = require.resolve(path.resolve("src/db/client.ts"));
(require as any).cache[clientPath] = { id: clientPath, filename: clientPath, loaded: true, exports: { prisma: fake } };

const DAY = 86400000;
const DUE = new Date("2026-11-01T00:00:00Z");
const at = (days: number) => new Date(DUE.getTime() + days * DAY + 7 * 60 * 60 * 1000);
// Prêt : 1 000 FCFA, intérêts 300 FCFA sur une grille de 30 jours, grâce de 1 jour.
const loan = (id: string, status = "DISBURSED", dueDate = DUE) => ({
  id, userId: "u1", status, dueDate, graceDays: 1, amount: 1000, interestAmount: 300,
  amountDue: 1300, baseAmountDue: 1300, gridDurationDays: 30,
  lateDaysCharged: 0, lateTrustPenaltyAppliedAt: null, lateSurchargeAmount: 0, lateNotifiedAt: null,
});

describe("retard sur plusieurs jours : montant et pénalité", () => {
  beforeEach(() => {
    state.requests = [loan("a1")];
    state.user = { status: "ACTIVE", points: 25 };
    state.settings = { latePenaltyPoints: 10, freePointsCap: 150 };
    state.notifs = [];
    state.repayments = [];
  });

  test("le montant dû augmente chaque jour de retard, selon la règle de calcul", async () => {
    const rules: any = await import(pathToFileURL(path.resolve("src/modules/finance/rules.ts")).href);
    const job: any = await import(pathToFileURL(path.resolve("src/jobs/late-surcharge.job.ts")).href);
    const run = job.applyLateSurcharges ?? job.default.applyLateSurcharges;
    const expected = (day: number) => {
      const s = rules.lateState(DUE, at(day), 1);
      return rules.roundToFranc(1300 + rules.surchargeFor(300, 30, s.lateDays));
    };
    const seen: number[] = [];
    for (const day of [2, 3, 4, 5]) {
      await run(at(day));
      seen.push(state.requests[0].amountDue);
      assert.equal(state.requests[0].amountDue, expected(day), `jour ${day}`);
    }
    assert.ok(seen[1] > seen[0] && seen[2] > seen[1] && seen[3] > seen[2], `hausse chaque jour : ${seen.join(" > ")}`);
  });

  test("relancer le job le même jour ne facture rien de plus", async () => {
    const job: any = await import(pathToFileURL(path.resolve("src/jobs/late-surcharge.job.ts")).href);
    const run = job.applyLateSurcharges ?? job.default.applyLateSurcharges;
    await run(at(3));
    const once = { amountDue: state.requests[0].amountDue, points: state.user.points };
    await run(at(3));
    await run(at(3));
    assert.deepEqual({ amountDue: state.requests[0].amountDue, points: state.user.points }, once);
  });

  test("pénalité de confiance : une seule fois par prêt, même après plusieurs jours", async () => {
    const job: any = await import(pathToFileURL(path.resolve("src/jobs/late-surcharge.job.ts")).href);
    const run = job.applyLateSurcharges ?? job.default.applyLateSurcharges;
    for (const day of [2, 3, 4, 5, 6]) await run(at(day));
    assert.equal(state.user.points, 15, "25 - 10 = 15, une seule déduction");
  });

  test("le plancher de 10 points est respecté pour tous les niveaux", async () => {
    const job: any = await import(pathToFileURL(path.resolve("src/jobs/late-surcharge.job.ts")).href);
    const run = job.applyLateSurcharges ?? job.default.applyLateSurcharges;
    for (const [starting, expected] of [[15, 10], [20, 10], [10, 10], [0, 10]]) {
      state.requests = [loan(`floor-${starting}`)];
      state.user = { status: "ACTIVE", points: starting };
      await run(at(2));
      assert.equal(state.user.points, expected, `départ ${starting}`);
    }
  });

  test("deux prêts en retard : une pénalité chacun ; rembourser l'un ne touche pas l'autre", async () => {
    state.requests = [loan("a1"), loan("a2", "DISBURSED", at(-2))];
    const job: any = await import(pathToFileURL(path.resolve("src/jobs/late-surcharge.job.ts")).href);
    const run = job.applyLateSurcharges ?? job.default.applyLateSurcharges;
    await run(at(3));
    assert.equal(state.user.points, 10, "deux prêts en retard : le plancher est 10");
    // Le prêt 1 est remboursé : il ne doit plus être touché.
    state.requests[0].status = "REPAID";
    const frozen = state.requests[0].amountDue;
    const before = state.requests[1].amountDue;
    for (const day of [4, 5]) await run(at(day));
    assert.equal(state.requests[0].amountDue, frozen, "le prêt remboursé garde son montant");
    assert.ok(state.requests[1].amountDue > before, "le prêt 2 continue à augmenter");
    assert.equal(state.user.points, 10, "aucune nouvelle pénalité");
  });
});
