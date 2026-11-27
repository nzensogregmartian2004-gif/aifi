import { useTranslation } from "react-i18next";
import React, { useCallback, useState } from "react";
import { View, Text, TextInput, StyleSheet, Alert, ScrollView, Pressable } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { api, apiErrorMessage } from "../api/client";
import { Card, ScreenTitle, PrimaryButton, HelpButton } from "../components/ui";
import HelpDocModal from "../components/HelpDocModal";
import LanguagePicker from "../components/LanguagePicker";
import { colors } from "../theme";
import { useAuth } from "../context/AuthContext";

export default function ProfileScreen({ navigation }) {
  const { t, i18n } = useTranslation();
  const { logout, isAdmin } = useAuth();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [helpVisible, setHelpVisible] = useState(false);
  const [premium, setPremium] = useState(null); // { isPremium, premiumExpiresAt } depuis /client/dashboard

  useFocusEffect(
    useCallback(() => {
      if (isAdmin) return;
      api.get("/client/dashboard")
        .then(({ data }) => setPremium({ isPremium: data.isPremium, premiumExpiresAt: data.premiumExpiresAt }))
        .catch(() => {});
    }, [isAdmin])
  );

  async function submit() {
    setError("");
    if (newPassword.length < 8) {
      setError(t("profile.errShort"));
      return;
    }
    if (newPassword !== confirm) {
      setError(t("profile.errMismatch"));
      return;
    }
    setLoading(true);
    try {
      await api.post("/account/change-password", { currentPassword, newPassword });
      setCurrentPassword("");
      setNewPassword("");
      setConfirm("");
      Alert.alert(t("profile.okTitle"), t("profile.okBody"));
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.paper }}
      contentContainerStyle={{ padding: 20, paddingTop: 60, paddingBottom: 40 }}
    >
      <ScreenTitle subtitle={t("profile.securityTitle")} right={<HelpButton onPress={() => setHelpVisible(true)} />}>
        Mon profil
      </ScreenTitle>

      {!isAdmin && <LanguagePicker />}

      <Pressable onPress={() => navigation.navigate("NotificationSettings")} style={styles.verifyRow}>
        <Ionicons name="notifications-outline" size={20} color={colors.ink} />
        <Text style={styles.verifyText}>{t("notificationSettings.openSettings")}</Text>
        <Ionicons name="chevron-forward" size={18} color={colors.inkSoft} />
      </Pressable>

      {!isAdmin && (
        <Pressable onPress={() => navigation.navigate("Verification")} style={styles.verifyRow}>
          <Ionicons name="id-card-outline" size={20} color={colors.ink} />
          <Text style={styles.verifyText}>{t("profile.verification")}</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.inkSoft} />
        </Pressable>
      )}

      {!isAdmin && (
        <Pressable onPress={() => navigation.navigate("Premium")}>
          <View style={[styles.premiumCard, premium?.isPremium && { backgroundColor: colors.premium }]}>
            <View style={styles.premiumIconWrap}>
              <Ionicons name="sparkles" size={20} color={premium?.isPremium ? "#fff" : colors.premium} />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={[styles.premiumTitle, premium?.isPremium && { color: "#fff" }]}>
                {premium?.isPremium ? t("profile.activePlus") : t("profile.becomePlus")}
              </Text>
              <Text style={[styles.premiumSubtitle, premium?.isPremium && { color: "rgba(255,255,255,0.9)" }]}>
                {premium?.isPremium
                  ? premium.premiumExpiresAt
                    ? t("profile.validUntil", { date: new Date(premium.premiumExpiresAt).toLocaleDateString(i18n.language, { day: "2-digit", month: "short", year: "numeric" }) })
                    : t("profile.lifetime")
                  : t("profile.plusPerks")}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={premium?.isPremium ? "#fff" : colors.premium} />
          </View>
        </Pressable>
      )}

      {isAdmin && (
        <Card>
          <Text style={styles.cardTitle}>{t("profile.admin.settings")}</Text>
          <Text style={styles.sectionText}>
            {t("profile.admin.settingsText")}
          </Text>
          <PrimaryButton
            title={t("profile.admin.openSettings")}
            variant="outline"
            onPress={() => navigation.navigate("AdminSettings")}
            style={{ marginTop: 12 }}
          />
        </Card>
      )}

      {isAdmin && (
        <Card>
          <Text style={styles.cardTitle}>{t("profile.admin.analytics")}</Text>
          <Text style={styles.sectionText}>
            {t("profile.admin.analyticsText")}
          </Text>
          <PrimaryButton
            title={t("profile.admin.viewStats")}
            variant="outline"
            onPress={() => navigation.navigate("AdminAnalytics")}
            style={{ marginTop: 12 }}
          />
        </Card>
      )}

      {isAdmin && (
        <Card>
          <Text style={styles.cardTitle}>{t("profile.admin.admins")}</Text>
          <Text style={styles.sectionText}>
            {t("profile.admin.adminsText")}
          </Text>
          <PrimaryButton
            title={t("profile.admin.manageAdmins")}
            variant="outline"
            onPress={() => navigation.navigate("AdminManageAdmins")}
            style={{ marginTop: 12 }}
          />
        </Card>
      )}

      <Card>
        <Text style={styles.cardTitle}>{t("profile.changePassword")}</Text>

        {!!error && <Text style={{ color: colors.danger, marginBottom: 10 }}>{error}</Text>}

        <Text style={styles.label}>{t("profile.currentPassword")}</Text>
        <TextInput
          style={styles.input}
          value={currentPassword}
          onChangeText={setCurrentPassword}
          secureTextEntry
          placeholder="••••••••"
          placeholderTextColor={colors.inkSoft}
        />

        <Text style={styles.label}>{t("profile.newPassword")}</Text>
        <TextInput
          style={styles.input}
          value={newPassword}
          onChangeText={setNewPassword}
          secureTextEntry
          placeholder={t("profile.atLeast8")}
          placeholderTextColor={colors.inkSoft}
        />

        <Text style={styles.label}>{t("profile.confirmPassword")}</Text>
        <TextInput
          style={styles.input}
          value={confirm}
          onChangeText={setConfirm}
          secureTextEntry
          placeholder="••••••••"
          placeholderTextColor={colors.inkSoft}
        />

        <PrimaryButton title={t("profile.update")} onPress={submit} loading={loading} style={{ marginTop: 16 }} />
      </Card>

      <Text style={styles.hint}>
        {t("profile.forgotPassword")}</Text>

      <PrimaryButton title={t("profile.logout")} onPress={logout} variant="outline" style={{ marginTop: 24 }} />

      <HelpDocModal visible={helpVisible} onClose={() => setHelpVisible(false)} navigation={navigation} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  cardTitle: { fontSize: 15, fontWeight: "700", color: colors.ink, marginBottom: 12 },
  sectionText: { fontSize: 13, color: colors.inkSoft, lineHeight: 18 },
  label: { fontSize: 11.5, fontWeight: "700", color: colors.inkSoft, textTransform: "uppercase", letterSpacing: 0.4, marginBottom: 6, marginTop: 10 },
  input: {
    borderWidth: 1, borderColor: colors.line, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 12,
    fontSize: 15, backgroundColor: "#fff", color: colors.ink,
  },
  hint: { fontSize: 12.5, color: colors.inkSoft, marginTop: 16, lineHeight: 18 },
  premiumCard: {
    flexDirection: "row", alignItems: "center", backgroundColor: colors.premiumSoft,
    borderRadius: 16, padding: 16, marginBottom: 14,
  },
  premiumIconWrap: {
    width: 38, height: 38, borderRadius: 19, backgroundColor: "rgba(255,255,255,0.5)",
    alignItems: "center", justifyContent: "center",
  },
  premiumTitle: { fontSize: 14.5, fontWeight: "800", color: colors.premiumInk },
  verifyRow: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 16, marginBottom: 12 },
  verifyText: { flex: 1, fontSize: 14, fontWeight: "700", color: colors.ink },
  premiumSubtitle: { fontSize: 12, color: colors.premiumInk, marginTop: 2 },
});
