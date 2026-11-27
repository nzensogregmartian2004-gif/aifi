import { api } from "./client";

/**
 * Version minimale de l'application, publiée par le serveur (route publique).
 * Renvoie { minVersion, latestVersion, apkUrl, playStoreUrl, message }.
 */
export async function fetchAppRelease() {
  const { data } = await api.get("/app-version");
  return data;
}

/** Compare deux versions "1.2.3" : négatif si a < b. */
export function compareVersions(a, b) {
  const parse = (v) => String(v || "0").split(".").map((p) => parseInt(p, 10) || 0);
  const left = parse(a);
  const right = parse(b);
  const length = Math.max(left.length, right.length);
  for (let i = 0; i < length; i++) {
    const diff = (left[i] ?? 0) - (right[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/** Vrai si la version installée est trop ancienne pour continuer. */
export function isUpdateRequired(minVersion, currentVersion) {
  if (!minVersion || !currentVersion) return false;
  return compareVersions(currentVersion, minVersion) < 0;
}