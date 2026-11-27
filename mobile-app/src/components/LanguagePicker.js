import React, { useState } from "react";
import { View, Text, Pressable, StyleSheet, Alert } from "react-native";
import { useTranslation } from "react-i18next";
import { LANGUAGES, setAppLanguage } from "../i18n";
import { colors, radius } from "../theme";

/** Choix de la langue de l'application (affiché dans le profil). */
export default function LanguagePicker() {
  const { t, i18n } = useTranslation();
  const [busy, setBusy] = useState(false);

  async function choose(code) {
    if (code === i18n.language || busy) return;
    setBusy(true);
    try {
      const { restartNeeded } = await setAppLanguage(code);
      Alert.alert(t("language.title"), restartNeeded ? t("language.rtlRestart") : t("language.changed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.box}>
      <Text style={styles.title}>{t("language.title")}</Text>
      <Text style={styles.hint}>{t("language.hint")}</Text>
      <View style={styles.row}>
        {LANGUAGES.map((l) => {
          const active = i18n.language === l.code;
          return (
            <Pressable key={l.code} onPress={() => choose(l.code)} style={[styles.chip, active && styles.chipActive]}>
              <Text style={[styles.chipText, active && { color: colors.white }]}>{l.name}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 16, marginBottom: 12 },
  title: { fontSize: 14, fontWeight: "700", color: colors.ink },
  hint: { fontSize: 12, color: colors.inkSoft, marginTop: 2, marginBottom: 10 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.paper2, borderWidth: 1, borderColor: colors.line },
  chipActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { fontSize: 12.5, fontWeight: "600", color: colors.inkSoft },
});
