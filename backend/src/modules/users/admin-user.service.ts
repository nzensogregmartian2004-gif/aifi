import { TRUST_POINTS_FLOOR } from "../finance/trust";
import { recomputeCeilingForUser } from "../points/points.service";
import { AppError } from "../../errors";
import { prisma } from "../../db/client";
import { notifyUser } from "../notifications/notification.service";
import { logAction } from "../audit/audit.service";
import crypto from "crypto";
import { assertPhoneAvailable } from "./phone-owner";
import { purgeIdentityFiles } from "./identity-purge";

interface UserUpdate {
  name?: string;
  phone?: string;
  points?: number;
  ceiling?: number;
}

export async function suspendUser(id: string, adminId: string, reason?: string) {
  const user = await prisma.user.update({ where: { id }, data: { status: "SUSPENDED" } });
  await logAction({ adminId, action: "user_suspend", entityType: "User", entityId: id, note: reason });
  await notifyUser(user.id, reason ? "account_suspended_reason" : "account_suspended", { reason: reason ?? "" });
  return user;
}

export async function reactivateUser(id: string, adminId: string) {
  const user = await prisma.user.update({ where: { id }, data: { status: "ACTIVE" } });
  await logAction({ adminId, action: "user_reactivate", entityType: "User", entityId: id });
  await notifyUser(user.id, "account_reactivated", {});
  return user;
}

export async function updateUserInfo(id: string, data: UserUpdate, adminId: string) {
  const before = await prisma.user.findUniqueOrThrow({
    where: { id },
    select: { name: true, phone: true, points: true, ceiling: true, status: true },
  });
  // Plancher de confiance : un compte actif ne peut jamais être ramené sous 10 points.
  // Un compte en attente reste à 0 jusqu'à sa validation (il ne peut pas emprunter).
  if (data.points !== undefined && before.status === "ACTIVE" && data.points < TRUST_POINTS_FLOOR) {
    throw new AppError(
      "POINTS_BELOW_FLOOR",
      `Les points de confiance d'un compte actif ne peuvent pas descendre sous ${TRUST_POINTS_FLOOR}.`
    );
  }
  if (data.phone !== undefined) {
    await assertPhoneAvailable(prisma, data.phone, { exceptUserId: id, revealOwner: true });
  }
  const user = await prisma.user.update({ where: { id }, data });
  // Points modifiés sans plafond explicite : le plafond suit les nouveaux points.
  if (data.points !== undefined && data.ceiling === undefined) {
    await recomputeCeilingForUser(id);
  }
  await logAction({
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
export async function anonymizeUser(id: string, adminId: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id } });

  if (user.anonymizedAt) {
    throw new AppError("ALREADY_ANONYMIZED", "Ce compte est déjà anonymisé");
  }

  const suffix = crypto.randomBytes(6).toString("hex");
  const randomPasswordHash = crypto.randomBytes(32).toString("hex"); // non utilisable, ne matchera jamais un mot de passe réel

  const updated = await prisma.user.update({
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

  await logAction({
    adminId,
    action: "user_anonymize",
    entityType: "User",
    entityId: id,
    before: { name: user.name, phone: user.phone },
    note: "Anonymisation irréversible",
  });

  // Les pièces d'identité ne doivent pas survivre à l'anonymisation.
  const deletedFiles = await purgeIdentityFiles(id);
  await logAction({
    adminId,
    action: "user_identity_files_purged",
    entityType: "User",
    entityId: id,
    note: `${deletedFiles} fichier(s) d'identité supprimé(s)`,
  });

  return updated;
}