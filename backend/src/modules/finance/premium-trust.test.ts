import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { premiumGiftFor } from "./trust";

describe("cadeau AIFI+ : une seule fois, définitivement acquis", () => {
  test("premier abonnement : le cadeau (20 par défaut) est offert", () => {
    assert.equal(premiumGiftFor({ premiumBonusGranted: false }, 20), 20);
  });
  test("cadeau réglable dans l'admin : 35 au lieu de 20", () => {
    assert.equal(premiumGiftFor({ premiumBonusGranted: false }, 35), 35);
  });
  test("renouvellement ou nouvel abonnement : plus de cadeau", () => {
    assert.equal(premiumGiftFor({ premiumBonusGranted: true }, 20), 0);
  });
  test("cadeau déjà reçu, même après expiration : aucun nouveau cadeau", () => {
    assert.equal(premiumGiftFor({ premiumBonusGranted: true }, 20), 0);
  });
});
