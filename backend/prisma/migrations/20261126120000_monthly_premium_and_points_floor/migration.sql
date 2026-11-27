-- AIFI+ devient un abonnement MENSUEL (30 jours).
ALTER TABLE "AppSettings" ALTER COLUMN "premiumDurationDays" SET DEFAULT 30;
UPDATE "AppSettings" SET "premiumDurationDays" = 30;

-- Anciens accès « à vie » (aucune échéance) : on donne 30 jours, puis l'abonnement
-- s'arrêtera comme les autres. Plus aucun avantage perpétuel (frais réduits,
-- commission de parrainage, paliers AIFI+).
UPDATE "User"
SET "premiumExpiresAt" = now() + interval '30 days'
WHERE "isPremium" = true AND "premiumExpiresAt" IS NULL;

-- Le plancher de 10 points de confiance est appliqué automatiquement au démarrage
-- du serveur (normalizeTrustPointsFloor), qui recalcule aussi tous les plafonds.