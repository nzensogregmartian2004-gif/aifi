/**
 * Version de l'application mobile publiée.
 *
 * Configurée par variables d'environnement côté serveur (Render > Environment),
 * donc sans migration ni redéploiement de l'app mobile :
 *   APP_MIN_VERSION      version minimale acceptée (ex. "1.0.3") — en dessous,
 *                        l'app se bloque et propose l'installation ;
 *   APP_LATEST_VERSION   dernière version disponible (optionnel) ;
 *   APP_APK_URL          lien direct du fichier .apk à installer ;
 *   APP_PLAY_STORE_URL   lien Play Store (si l'app y est publiée) ;
 *   APP_UPDATE_MESSAGE   message affiché (optionnel).
 */
export interface AppRelease {
  minVersion: string;
  latestVersion: string;
  apkUrl: string;
  playStoreUrl: string;
  message: string;
}

export function getAppRelease(): AppRelease {
  const env = process.env;
  const latestVersion = (env.APP_LATEST_VERSION ?? env.APP_MIN_VERSION ?? "1.0.0").trim();
  return {
    minVersion: (env.APP_MIN_VERSION ?? latestVersion).trim(),
    latestVersion,
    apkUrl: (env.APP_APK_URL ?? "").trim(),
    playStoreUrl: (env.APP_PLAY_STORE_URL ?? "").trim(),
    message: (
      env.APP_UPDATE_MESSAGE ??
      "Une nouvelle version de AIFI est disponible. Installe-la pour continuer à utiliser l'application."
    ).trim(),
  };
}

/** Compare deux versions "1.2.3" : négatif si a < b, 0 si égales, positif si a > b. */
export function compareVersions(a: string, b: string): number {
  const parse = (v: string) => String(v || "0").split(".").map((p) => parseInt(p, 10) || 0);
  const left = parse(a);
  const right = parse(b);
  const length = Math.max(left.length, right.length);
  for (let i = 0; i < length; i++) {
    const diff = (left[i] ?? 0) - (right[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}