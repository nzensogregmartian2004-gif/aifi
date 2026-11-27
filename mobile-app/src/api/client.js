import axios from "axios";
import i18next from "i18next";
import { getToken } from "../storage/tokenStorage";
import { API_URL } from "../config";

export const TOKEN_KEY = "aifi_client_token";

export const api = axios.create({ baseURL: API_URL });

// Appelé quand le serveur répond 401 (token expiré ou invalide) : l'AuthContext
// déconnecte l'utilisateur au lieu de le laisser bloqué sur un écran en erreur.
let onUnauthorized = null;
export function setOnUnauthorized(fn) {
  onUnauthorized = fn;
}

api.interceptors.request.use(async (config) => {
  const token = await getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  async (err) => {
    const url = err?.config?.url || "";
    // Un mauvais mot de passe au login renvoie aussi 401 : on ne déconnecte pas pour ça
    if (err?.response?.status === 401 && !url.startsWith("/auth/") && onUnauthorized) {
      await onUnauthorized();
    }
    return Promise.reject(err);
  }
);

// Message affiché : traduit à partir du code d'erreur du serveur (errors.<CODE>).
// Pour une validation, le champ est traduit (errorFields.<champ>). Repli sur le
// message du serveur, puis sur un message générique.
export function apiErrorMessage(err) {
  const data = err?.response?.data;
  if (data?.code) {
    if (data.code === "VALIDATION") {
      const field = data.params?.field ?? "";
      const key = `errorFields.${field}`;
      const label = i18next.exists(key) ? i18next.t(key) : field;
      return i18next.t("errors.VALIDATION", { field: label });
    }
    const key = `errors.${data.code}`;
    if (i18next.exists(key)) return i18next.t(key, data.params || {});
  }
  const generic = i18next.t("errors.generic");
  // Erreur sans message du serveur (ex. 404 HTML) : on affiche la méthode, l'adresse et le code,
  // pour savoir quelle route pose problème.
  const status = err?.response?.status;
  if (status >= 500) {
    return `${generic} (HTTP ${status}${data?.error ? " : " + data.error : ""})`;
  }
  if (!data?.error && status) {
    const method = err?.config?.method?.toUpperCase();
    return `${generic} (${method} ${err?.config?.url} → HTTP ${status})`;
  }
  return data?.error || generic;
}

// Upload d'une image (justificatif ou pièce jointe de message) sélectionnée via
// expo-image-picker. `asset` est le résultat d'ImagePicker (avec .uri). Renvoie
// l'URL relative ("/uploads/xxx.jpg") à stocker/transmettre dans les autres appels.
export async function uploadImage(asset) {
  const form = new FormData();
  const filename = asset.uri.split("/").pop();
  const match = /\.(\w+)$/.exec(filename || "");
  const ext = match ? match[1] : "jpg";
  form.append("file", {
    uri: asset.uri,
    name: filename || `photo.${ext}`,
    type: `image/${ext}`,
  });
  const { data } = await api.post("/uploads", form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data.url;
}
