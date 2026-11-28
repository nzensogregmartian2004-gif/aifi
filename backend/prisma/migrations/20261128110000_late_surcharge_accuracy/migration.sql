-- Suivi indépendant de la pénalité de confiance : le compteur des jours facturés
-- ne doit pas servir de marqueur pour savoir si les points ont déjà été retirés.
ALTER TABLE "AidRequest"
  ADD COLUMN "lateTrustPenaltyAppliedAt" TIMESTAMP(3);

-- Les prêts déjà passés à LATE ou ayant déjà une majoration ont traversé l'ancien
-- traitement du retard. On les marque comme pénalisés pour éviter une seconde
-- déduction de points après cette migration.
UPDATE "AidRequest"
SET "lateTrustPenaltyAppliedAt" = COALESCE("lateNotifiedAt", "dueDate", "createdAt")
WHERE "status" = 'LATE'
   OR "lateSurchargeAmount" > 0
   OR "lateDaysCharged" > 0;
