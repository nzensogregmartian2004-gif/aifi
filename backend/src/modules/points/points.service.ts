import { prisma } from "../../db/client";
import { computeCeiling, recomputeAllCeilings } from "../ceilings/ceiling.service";
import { TRUST_POINTS_FLOOR, isPremiumActive } from "../finance/trust";

/**
 * Crédite ou retire des points. Les points ne descendent jamais sous zéro ; le plancher de
 * confiance (10) est garanti par pointsToRemove pour les pénalités de retard.
 */
export async function addPoints(userId: string, delta: number, reason: string, db: any = prisma) {
  const user = await db.user.update({
    where: { id: userId },
    data: { points: { increment: delta } },
  });

  const clampedPoints = Math.max(0, user.points);
  if (clampedPoints !== user.points) {
    await db.user.update({ where: { id: userId }, data: { points: clampedPoints } });
  }

  const newCeiling = await computeCeiling(clampedPoints, isPremiumActive(user, new Date()), db);
  if (newCeiling !== user.ceiling) {
    await db.user.update({ where: { id: userId }, data: { ceiling: newCeiling } });
  }

  return { points: clampedPoints, ceiling: newCeiling, reason };
}

/**
 * Recalcule immédiatement le plafond, sans changement de points — utilisé quand le statut
 * AIFI+ change (activation, expiration).
 */
export async function recomputeCeilingForUser(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  const ceiling = await computeCeiling(user.points, isPremiumActive(user, new Date()));
  if (ceiling !== user.ceiling) {
    await prisma.user.update({ where: { id: userId }, data: { ceiling } });
  }
  return ceiling;
}

/**
 * Compte validé et actif sous le plancher (ex. réactivation d'un compte suspendu) : remonté à 10.
 * Un compte en attente de validation n'est JAMAIS remonté : il reçoit ses 10 points à la validation.
 */
export async function normalizeUserTrustFloor(userId: string, db: any = prisma) {
  const user = await db.user.findUnique({ where: { id: userId }, select: { status: true, points: true } });
  if (!user || user.status !== "ACTIVE" || user.points >= TRUST_POINTS_FLOOR) return { raised: false };
  await db.user.update({ where: { id: userId }, data: { points: TRUST_POINTS_FLOOR } });
  await recomputeCeilingForUser(userId);
  return { raised: true };
}

/**
 * Au démarrage : ramène à 10 les comptes ACTIFS sous le plancher, puis recalcule les plafonds.
 * Idempotent. Les comptes en attente de validation sont exclus.
 */
export async function normalizeTrustPointsFloor() {
  const { count } = await prisma.user.updateMany({
    where: { status: "ACTIVE", points: { lt: TRUST_POINTS_FLOOR } },
    data: { points: TRUST_POINTS_FLOOR },
  });
  if (count > 0) await recomputeAllCeilings();
  return { raised: count };
}
