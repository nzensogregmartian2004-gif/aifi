import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import * as Localization from "expo-localization";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { I18nManager } from "react-native";
import fr from "./locales/fr.json";
import en from "./locales/en.json";
import pt from "./locales/pt.json";
import es from "./locales/es.json";
import ar from "./locales/ar.json";

export const LANGUAGES = [
  { code: "fr", name: "Français" },
  { code: "en", name: "English" },
  { code: "ar", name: "العربية", rtl: true },
  { code: "pt", name: "Português" },
  { code: "es", name: "Español" },
];

const STORAGE_KEY = "aifi_lang";
const SUPPORTED = LANGUAGES.map((l) => l.code);

function phoneLanguage() {
  try {
    const code = Localization.getLocales()[0]?.languageCode;
    return SUPPORTED.includes(code) ? code : "fr";
  } catch {
    return "fr";
  }
}

i18n.use(initReactI18next).init({
  resources: { fr: { translation: fr }, en: { translation: en }, ar: { translation: ar }, pt: { translation: pt }, es: { translation: es } },
  lng: "fr", // français par défaut, puis choix du téléphone ou de l'utilisateur
  fallbackLng: "fr",
  interpolation: { escapeValue: false },
  returnNull: false,
});

// Langue enregistrée par l'utilisateur, sinon langue du téléphone.
(async () => {
  try {
    const saved = await AsyncStorage.getItem(STORAGE_KEY);
    await i18n.changeLanguage(SUPPORTED.includes(saved) ? saved : phoneLanguage());
  } catch {
    await i18n.changeLanguage("fr");
  }
})();

/** Applique le choix de langue : texte et sens de lecture. Le sens change au redémarrage. */
export async function setAppLanguage(code) {
  await AsyncStorage.setItem(STORAGE_KEY, code);
  await i18n.changeLanguage(code);
  const rtl = !!LANGUAGES.find((l) => l.code === code)?.rtl;
  if (I18nManager.isRTL !== rtl) {
    I18nManager.allowRTL(rtl);
    I18nManager.forceRTL(rtl);
    return { restartNeeded: true };
  }
  return { restartNeeded: false };
}

export default i18n;
