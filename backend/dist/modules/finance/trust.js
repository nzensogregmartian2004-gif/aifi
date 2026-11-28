"use strict";
/**
 * Points de confiance : plancher, pénalités et avantages AIFI+.
 * Règles pures, sans accès à la base.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.TRUST_POINTS_FLOOR = void 0;
exports.pointsToRemove = pointsToRemove;
exports.isPremiumActive = isPremiumActive;
exports.remainingDue = remainingDue;
exports.premiumGiftFor = premiumGiftFor;
/** Plancher des points de confiance : un retard ne fait jamais descendre sous 10 points. */
exports.TRUST_POINTS_FLOOR = 10;
/**
 * Points réellement retirés par une pénalité, sans jamais passer sous le plancher.
 * 20 points, pénalité 10 -> 10 retirés ; 15 points -> 5 retirés ; 10 points -> 0.
 */
function pointsToRemove(points, penalty) {
    if (!Number.isFinite(points) || !Number.isFinite(penalty) || penalty <= 0)
        return 0;
    if (points <= exports.TRUST_POINTS_FLOOR)
        return 0;
    return Math.min(penalty, points - exports.TRUST_POINTS_FLOOR);
}
/**
 * Vrai si l'abonnement AIFI+ est actif à cet instant. Une échéance est obligatoire :
 * un abonnement sans date de fin n'ouvre plus aucun avantage (plus d'accès à vie).
 */
function isPremiumActive(user, now = new Date()) {
    if (!user?.isPremium || !user.premiumExpiresAt)
        return false;
    return new Date(user.premiumExpiresAt).getTime() > now.getTime();
}
/** Montant restant réellement dû sur un prêt : jamais négatif. */
function remainingDue(amountDue, totalRepaid) {
    return Math.max(0, amountDue - totalRepaid);
}
/**
 * Points offerts à l'activation d'AIFI+ : une seule fois par compte, sur le premier abonnement.
 * Ce cadeau est définitivement acquis : il n'est pas retiré à l'expiration.
 */
function premiumGiftFor(user, giftSetting) {
    return user.premiumBonusGranted ? 0 : giftSetting;
}
