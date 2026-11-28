"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getAppRelease = getAppRelease;
exports.compareVersions = compareVersions;
function getAppRelease() {
    const env = process.env;
    const latestVersion = (env.APP_LATEST_VERSION ?? env.APP_MIN_VERSION ?? "1.0.0").trim();
    return {
        minVersion: (env.APP_MIN_VERSION ?? latestVersion).trim(),
        latestVersion,
        apkUrl: (env.APP_APK_URL ?? "").trim(),
        playStoreUrl: (env.APP_PLAY_STORE_URL ?? "").trim(),
        message: (env.APP_UPDATE_MESSAGE ??
            "Une nouvelle version de AIFI est disponible. Installe-la pour continuer à utiliser l'application.").trim(),
    };
}
/** Compare deux versions "1.2.3" : négatif si a < b, 0 si égales, positif si a > b. */
function compareVersions(a, b) {
    const parse = (v) => String(v || "0").split(".").map((p) => parseInt(p, 10) || 0);
    const left = parse(a);
    const right = parse(b);
    const length = Math.max(left.length, right.length);
    for (let i = 0; i < length; i++) {
        const diff = (left[i] ?? 0) - (right[i] ?? 0);
        if (diff !== 0)
            return diff;
    }
    return 0;
}
