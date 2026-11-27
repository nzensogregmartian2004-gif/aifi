import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { AppState } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { api, setOnUnauthorized } from "../api/client";
import { getToken, setToken as saveToken, removeToken } from "../storage/tokenStorage";
import { registerPushTokenWithServer } from "../push";
import i18n from "../i18n";

const AuthContext = createContext(null);
const USER_KEY = "aifi_client_user";

export function AuthProvider({ children }) {
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);

  // Relit le statut sur le serveur : après une validation de compte par l'administrateur,
  // l'app se met à jour sans attendre une reconnexion. Hors ligne, on garde le cache.
  const refreshUser = useCallback(async () => {
    try {
      const { data } = await api.get("/account/me");
      if (!data?.user) return;
      setUser(data.user);
      await AsyncStorage.setItem(USER_KEY, JSON.stringify(data.user));
    } catch {
      // Hors ligne ou erreur serveur : on garde les informations en cache.
    }
  }, []);

  useEffect(() => {
    Promise.all([getToken(), AsyncStorage.getItem(USER_KEY)]).then(([t, u]) => {
      setToken(t);
      setUser(u ? JSON.parse(u) : null);
      setBooting(false);
      if (t) {
        // Déjà connecté au démarrage de l'app : (ré)enregistre le token push et relit le statut
        registerPushTokenWithServer();
        refreshUser();
      }
    });
  }, [refreshUser]);

  // Le token push peut changer (réinstallation, mise à jour) : on le renvoie au serveur
  // à chaque retour de l'app au premier plan, pour que les rappels arrivent toujours.
  useEffect(() => {
    if (!token) return;
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        registerPushTokenWithServer();
        refreshUser();
      }
    });
    return () => sub.remove();
  }, [token, refreshUser]);

  // Compte en attente de validation : on relit le statut toutes les 20 secondes,
  // quel que soit l'écran affiché. Dès que l'administrateur valide le compte, le
  // client le voit immédiatement, sans se déconnecter ni relancer l'app.
  useEffect(() => {
    if (!token || user?.status !== "PENDING") return;
    const id = setInterval(refreshUser, 20000);
    return () => clearInterval(id);
  }, [token, user?.status, refreshUser]);

  // Présence : signale au serveur que l'app est ouverte, toutes les 2 minutes.
  useEffect(() => {
    if (!token) return;
    const ping = () =>
      api.post("/account/heartbeat", { language: (i18n.language || "fr").split("-")[0] }).catch(() => {});
    ping();
    const id = setInterval(ping, 2 * 60 * 1000);
    return () => clearInterval(id);
  }, [token]);

  const login = useCallback(async (phone, password) => {
    const { data } = await api.post("/auth/login", { phone, password });
    // Sauvegarde dans le stockage sécurisé (et non le setter d'état React, qui portait le même nom)
    await saveToken(data.token);
    await AsyncStorage.setItem(USER_KEY, JSON.stringify(data.user));
    setToken(data.token);
    setUser(data.user);
    registerPushTokenWithServer();
  }, []);

  const register = useCallback(async (name, phone, password, referralCode) => {
    const { data } = await api.post("/auth/register", {
      name, phone, password,
      referralCode: referralCode || undefined,
    });
    return data; // { id, referralCode }
  }, []);

  const logout = useCallback(async () => {
    // Révoque la session côté serveur avant d'effacer le token local. Best effort :
    // hors ligne ou token déjà expiré, on déconnecte quand même.
    await api.post("/auth/logout", null, { timeout: 5000 }).catch(() => {});
    await removeToken();
    await AsyncStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
  }, []);

  // Token expiré ou invalide côté serveur : déconnexion propre
  useEffect(() => {
    setOnUnauthorized(logout);
  }, [logout]);

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        isAuthenticated: !!token,
        isAdmin: user?.role === "ADMIN",
        booting,
        login,
        register,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}