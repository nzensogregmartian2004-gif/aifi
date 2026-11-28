"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.suspendUser = suspendUser;
exports.reactivateUser = reactivateUser;
exports.updateUserInfo = updateUserInfo;
exports.anonymizeUser = anonymizeUser;
const trust_1 = require("../finance/trust");
const points_service_1 = require("../points/points.service");
const errors_1 = require("../../errors");
const client_1 = require("../../db/client");
const notification_service_1 = require("../notifications/notification.service");
const audit_service_1 = require("../audit/audit.service");
const crypto_1 = __importDefault(require("crypto"));
const phone_owner_1 = require("./phone-owner");
const identity_purge_1 = require("./identity-purge");
async function suspendUser(id, adminId, reason) {
    const user = await client_1.prisma.user.update({ where: { id }, data: { status: "SUSPENDED" } });
    await (0, audit_service_1.logAction)({ adminId, action: "user_suspend", entityType: "User", entityId: id, note: reason });
    await (0, notification_service_1.notifyUser)(user.id, reason ? "account_suspended_reason" : "account_suspended", { reason: reason ?? "" });
    return user;
}
async function reactivateUser(id, adminId) {
    const user = await client_1.prisma.user.update({ where: { id }, data: { status: "ACTIVE" } });
    await (0, audit_service_1.logAction)({ adminId, action: "user_reactivate", entityType: "User", entityId: id });
    await (0, notification_service_1.notifyUser)(user.id, "account_reactivated", {});
    return user;
}
async function updateUserInfo(id, data, adminId) {
    const before = await client_1.prisma.user.findUniqueOrThrow({
        where: { id },
        select: { name: true, phone: true, points: true, ceiling: true, status: true },
    });
    // Plancher de confiance : un compte actif ne peut jamais être ramené sous 10 points.
    // Un compte en attente reste à 0 jusqu'à sa validation (il ne peut pas emprunter).
    if (data.points !== undefined && before.status === "ACTIVE" && data.points < trust_1.TRUST_POINTS_FLOOR) {
        throw new errors_1.AppError("POINTS_BELOW_FLOOR", `Les points de confiance d'un compte actif ne peuvent pas descendre sous ${trust_1.TRUST_POINTS_FLOOR}.`);
    }
    if (data.phone !== undefined) {
        await (0, phone_owner_1.assertPhoneAvailable)(client_1.prisma, data.phone, { exceptUserId: id, revealOwner: true });
    }
    const user = await client_1.prisma.user.update({ where: { id }, data });
    // Points modifiés sans plafond explicite : le plafond suit les nouveaux points.
    if (data.points !== undefined && data.ceiling === undefined) {
        await (0, points_service_1.recomputeCeilingForUser)(id);
    }
    await (0, audit_service_1.logAction)({
        adminId,
        action: "user_update_info",
        entityType: "User",
        entityId: id,
        before,
        after: { name: user.name, phone: user.phone, points: user.points, ceiling: user.ceiling },
    });
    return user;
}
/**
 * "Suppression" d'un compte = anonymisation, pas de suppression réelle en base.
 * L'historique financier (demandes d'aide, remboursements, retraits, parrainages)
 * est conservé pour l'intégrité comptable, mais les données personnelles
 * (nom, téléphone) sont effacées et remplacées. Le compte devient inutilisable
 * (mot de passe aléatoire, téléphone remplacé) et ne peut plus se connecter.
 * Action irréversible.
 */
async function anonymizeUser(id, adminId) {
    const user = await client_1.prisma.user.findUniqueOrThrow({ where: { id } });
    if (user.anonymizedAt) {
        throw new errors_1.AppError("ALREADY_ANONYMIZED", "Ce compte est déjà anonymisé");
    }
    const suffix = crypto_1.default.randomBytes(6).toString("hex");
    const randomPasswordHash = crypto_1.default.randomBytes(32).toString("hex"); // non utilisable, ne matchera jamais un mot de passe réel
    const updated = await client_1.prisma.user.update({
        where: { id },
        data: {
            name: "Utilisateur supprimé",
            phone: `supprime_${suffix}`,
            referralCode: `DEL_${suffix.toUpperCase()}`,
            passwordHash: randomPasswordHash,
            status: "SUSPENDED",
            anonymizedAt: new Date(),
        },
    });
    await (0, audit_service_1.logAction)({
        adminId,
        action: "user_anonymize",
        entityType: "User",
        entityId: id,
        before: { name: user.name, phone: user.phone },
        note: "Anonymisation irréversible",
    });
    // Les pièces d'identité ne doivent pas survivre à l'anonymisation.
    const deletedFiles = await (0, identity_purge_1.purgeIdentityFiles)(id);
    await (0, audit_service_1.logAction)({
        adminId,
        action: "user_identity_files_purged",
        entityType: "User",
        entityId: id,
        note: `${deletedFiles} fichier(s) d'identité supprimé(s)`,
    });
    return updated;
}
