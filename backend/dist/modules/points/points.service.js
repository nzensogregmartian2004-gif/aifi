"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.addPoints = addPoints;
exports.recomputeCeilingForUser = recomputeCeilingForUser;
exports.normalizeUserTrustFloor = normalizeUserTrustFloor;
exports.normalizeTrustPointsFloor = normalizeTrustPointsFloor;
const client_1 = require("../../db/client");
const ceiling_service_1 = require("../ceilings/ceiling.service");
const trust_1 = require("../finance/trust");
/**
 * Crédite ou retire des points. Les points ne descendent jamais sous zéro ; le plancher de
 * confiance (10) est garanti par pointsToRemove pour les pénalités de retard.
 */
async function addPoints(userId, delta, reason, db = client_1.prisma) {
    const user = await db.user.update({
        where: { id: userId },
        data: { points: { increment: delta } },
    });
    const clampedPoints = Math.max(0, user.points);
    if (clampedPoints !== user.points) {
        await db.user.update({ where: { id: userId }, data: { points: clampedPoints } });
    }
    const newCeiling = await (0, ceiling_service_1.computeCeiling)(clampedPoints, (0, trust_1.isPremiumActive)(user, new Date()), db);
    if (newCeiling !== user.ceiling) {
        await db.user.update({ where: { id: userId }, data: { ceiling: newCeiling } });
    }
    return { points: clampedPoints, ceiling: newCeiling, reason };
}
/**
 * Recalcule immédiatement le plafond, sans changement de points — utilisé quand le statut
 * AIFI+ change (activation, expiration).
 */
async function recomputeCeilingForUser(userId) {
    const user = await client_1.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const ceiling = await (0, ceiling_service_1.computeCeiling)(user.points, (0, trust_1.isPremiumActive)(user, new Date()));
    if (ceiling !== user.ceiling) {
        await client_1.prisma.user.update({ where: { id: userId }, data: { ceiling } });
    }
    return ceiling;
}
/**
 * Compte validé et actif sous le plancher (ex. réactivation d'un compte suspendu) : remonté à 10.
 * Un compte en attente de validation n'est JAMAIS remonté : il reçoit ses 10 points à la validation.
 */
async function normalizeUserTrustFloor(userId, db = client_1.prisma) {
    const user = await db.user.findUnique({ where: { id: userId }, select: { status: true, points: true } });
    if (!user || user.status !== "ACTIVE" || user.points >= trust_1.TRUST_POINTS_FLOOR)
        return { raised: false };
    await db.user.update({ where: { id: userId }, data: { points: trust_1.TRUST_POINTS_FLOOR } });
    await recomputeCeilingForUser(userId);
    return { raised: true };
}
/**
 * Au démarrage : ramène à 10 les comptes ACTIFS sous le plancher, puis recalcule les plafonds.
 * Idempotent. Les comptes en attente de validation sont exclus.
 */
async function normalizeTrustPointsFloor() {
    const { count } = await client_1.prisma.user.updateMany({
        where: { status: "ACTIVE", points: { lt: trust_1.TRUST_POINTS_FLOOR } },
        data: { points: trust_1.TRUST_POINTS_FLOOR },
    });
    if (count > 0)
        await (0, ceiling_service_1.recomputeAllCeilings)();
    return { raised: count };
}
