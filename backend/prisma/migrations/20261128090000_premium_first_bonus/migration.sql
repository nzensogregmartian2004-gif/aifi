-- Bonus de niveau AIFI+ : valeur réglable dans l'admin (20 par défaut).
ALTER TABLE "AppSettings" ADD COLUMN IF NOT EXISTS "premiumTrustBonus" INTEGER NOT NULL DEFAULT 20;

-- Suivi du premier abonnement : le bonus n'est accordé qu'une seule fois.
ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "premiumBonusGranted" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "premiumBonusCurrent" BOOLEAN NOT NULL DEFAULT false;

-- Les abonnés existants ont déjà eu leur premier abonnement : pas de second bonus.
UPDATE "User" SET "premiumBonusGranted" = true WHERE "premiumSince" IS NOT NULL;
-- Un abonnement encore en cours garde le bonus jusqu'à son échéance.
UPDATE "User" SET "premiumBonusCurrent" = true
WHERE "isPremium" = true AND "premiumExpiresAt" IS NOT NULL AND "premiumExpiresAt" > NOW();
