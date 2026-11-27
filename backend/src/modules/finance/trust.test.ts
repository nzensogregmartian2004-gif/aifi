import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { isPremiumActive, remainingDue, pointsToRemove } from "./trust";

describe("AIFI+ expiry and financial bounds", () => {
  test("AIFI+ benefits stop exactly at expiry, regardless of stale isPremium flag", () => {
    const now = new Date("2026-11-26T12:00:00.000Z");
    assert.equal(isPremiumActive({ isPremium: true, premiumExpiresAt: new Date("2026-11-26T12:00:01.000Z") }, now), true);
    assert.equal(isPremiumActive({ isPremium: true, premiumExpiresAt: now }, now), false);
    assert.equal(isPremiumActive({ isPremium: true, premiumExpiresAt: null }, now), false);
  });

  test("remaining debt never becomes negative after overpayment", () => {
    assert.equal(remainingDue(1000, 1200), 0);
    assert.equal(remainingDue(1000, 400), 600);
  });

  test("late trust penalty respects the 10-point floor", () => {
    assert.equal(pointsToRemove(15, 10), 5);
    assert.equal(pointsToRemove(20, 10), 10);
    assert.equal(pointsToRemove(10, 10), 0);
    assert.equal(pointsToRemove(0, 10), 0);
  });
});
