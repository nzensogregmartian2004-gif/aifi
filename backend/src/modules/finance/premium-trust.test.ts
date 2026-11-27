import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { displayedTrust, effectivePoints } from "./rules";

describe("AIFI+ : niveau de confiance affiché et plafond", () => {
  test("au niveau 10, AIFI+ affiche 30", () => {
    assert.equal(displayedTrust(10, true), 30);
    assert.equal(effectivePoints(10, true, 150), 30);
  });
  test("sans AIFI+, rien n'est ajouté et le plafond reste plafonné", () => {
    assert.equal(displayedTrust(10, false), 10);
    assert.equal(effectivePoints(200, false, 150), 150);
  });
});
