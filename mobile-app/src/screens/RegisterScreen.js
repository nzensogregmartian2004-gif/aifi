import { useTranslation } from "react-i18next";
import React, { useRef, useState } from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Pressable,
  Animated,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../context/AuthContext";
import { PrimaryButton } from "../components/ui";
import { colors, fonts } from "../theme";
import { apiErrorMessage } from "../api/client";

function Field({ label, children }) {
  return (
    <View style={{ marginTop: 16 }}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.fieldBox}>{children}</View>
    </View>
  );
}

function PasswordRule({ met, text }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", marginTop: 6 }}>
      <Ionicons
        name={met ? "checkmark-circle" : "ellipse-outline"}
        size={16}
        color={met ? colors.success : colors.inkSoft}
        style={{ marginRight: 8 }}
      />
      <Text
        style={{ fontSize: 12.5, color: met ? colors.success : colors.inkSoft }}
      >
        {text}
      </Text>
    </View>
  );
}

export default function RegisterScreen({ navigation, route }) {
  const { t } = useTranslation();
  const { register, login } = useAuth();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [referralCode, setReferralCode] = useState(
    route?.params?.referralCode || "",
  );
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const fade = useRef(new Animated.Value(0)).current;
  React.useEffect(() => {
    Animated.timing(fade, {
      toValue: 1,
      duration: 380,
      useNativeDriver: true,
    }).start();
  }, []);

  const hasMinLength = password.length >= 8;
  const hasLetterAndNumber =
    /[a-zA-Z]/.test(password) && /[0-9]/.test(password);

  async function handleRegister() {
    setError("");
    if (!firstName.trim() || !lastName.trim() || !phone.trim()) {
      return setError(t("auth.register.missingFields"));
    }
    if (!hasMinLength) {
      return setError(t("auth.register.passwordShort"));
    }
    if (!acceptTerms) {
      return setError(
        t("auth.register.termsRequired"),
      );
    }
    setLoading(true);
    try {
      const fullName = `${firstName.trim()} ${lastName.trim()}`;
      await register(fullName, phone.trim(), password, referralCode);
      // Connexion automatique juste après l'inscription : le client arrive
      // directement sur son tableau de bord (en mode restreint tant que son
      // compte n'est pas validé par un administrateur), plutôt que d'être
      // renvoyé sur l'écran de connexion.
      await login(phone.trim(), password);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.paper }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <Animated.View
          style={{ opacity: fade, width: "100%", alignItems: "center" }}
        >
          <Text style={styles.wordmark}>AIFI</Text>

          <View style={styles.card}>
            <Text style={styles.title}>{t("auth.register.title")}</Text>
            <Text style={styles.subtitle}>
              Parle-nous un peu de toi{" "}
              <Text style={styles.subtitleItalic}>
                (les infos de ta pièce d'identité)
              </Text>
              .
            </Text>

            {!!error && <Text style={styles.error}>{error}</Text>}

            <Field label={t("auth.register.firstName")}>
              <TextInput
                style={styles.input}
                value={firstName}
                onChangeText={setFirstName}
                placeholder={t("auth.register.firstPlaceholder")}
                placeholderTextColor="#A3AEC2"
              />
            </Field>

            <Field label={t("auth.register.lastName")}>
              <TextInput
                style={styles.input}
                value={lastName}
                onChangeText={setLastName}
                placeholder={t("auth.register.lastPlaceholder")}
                placeholderTextColor="#A3AEC2"
              />
            </Field>

            <Field label={t("auth.register.phone")}>
              <TextInput
                style={styles.input}
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
                placeholder={t("auth.register.phonePlaceholder")}
                placeholderTextColor="#A3AEC2"
              />
            </Field>

            <Field label={t("auth.register.password")}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                placeholder="••••••••"
                placeholderTextColor="#A3AEC2"
              />
              <Pressable
                onPress={() => setShowPassword((v) => !v)}
                hitSlop={10}
                style={{ paddingHorizontal: 4 }}
              >
                <Ionicons
                  name={showPassword ? "eye-off-outline" : "eye-outline"}
                  size={20}
                  color={colors.inkSoft}
                />
              </Pressable>
            </Field>
            <View style={{ marginTop: 6 }}>
              <PasswordRule met={hasMinLength} text={t("auth.register.ruleLength")} />
              <PasswordRule
                met={hasLetterAndNumber}
                text={t("auth.register.ruleMix")}
              />
            </View>

            <Field label={t("auth.register.referral")}>
              <TextInput
                style={styles.input}
                value={referralCode}
                onChangeText={setReferralCode}
                autoCapitalize="characters"
                placeholder={t("auth.register.referralPlaceholder")}
                placeholderTextColor="#A3AEC2"
              />
            </Field>

            <Pressable
              style={styles.termsRow}
              onPress={() => setAcceptTerms((v) => !v)}
              hitSlop={6}
            >
              <View
                style={[styles.checkbox, acceptTerms && styles.checkboxChecked]}
              >
                {acceptTerms && (
                  <Ionicons name="checkmark" size={14} color="#fff" />
                )}
              </View>
              <Text style={styles.termsText}>
                J'accepte les{" "}
                <Text style={styles.termsLink}>{t("auth.register.terms")}</Text>
              </Text>
            </Pressable>

            <PrimaryButton
              title={t("auth.register.submit")}
              onPress={handleRegister}
              loading={loading}
              style={{ marginTop: 22 }}
            />
          </View>

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>{t("auth.register.haveAccount")} </Text>
            <Pressable onPress={() => navigation.navigate("Login")}>
              <Text style={styles.footerLink}>{t("auth.register.login")}</Text>
            </Pressable>
          </View>
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    alignItems: "center",
    padding: 22,
    paddingTop: 64,
    paddingBottom: 40,
  },
  wordmark: {
    fontFamily: fonts.display,
    fontSize: 18,
    fontWeight: "800",
    color: colors.ink,
    letterSpacing: 5,
    marginBottom: 22,
  },
  card: {
    width: "100%",
    backgroundColor: colors.card,
    borderRadius: 26,
    padding: 24,
    shadowColor: colors.ink,
    shadowOpacity: 0.08,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 3,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 22,
    fontWeight: "800",
    color: colors.ink,
  },
  subtitle: {
    color: colors.inkSoft,
    fontSize: 13.5,
    marginTop: 6,
    lineHeight: 18,
  },
  subtitleItalic: { fontStyle: "italic" },
  label: {
    fontSize: 11.5,
    fontWeight: "700",
    color: colors.inkSoft,
    textTransform: "uppercase",
    letterSpacing: 0.4,
    marginBottom: 6,
  },
  fieldBox: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: colors.line,
    borderRadius: 14,
    backgroundColor: colors.paper,
    paddingHorizontal: 14,
  },
  input: { flex: 1, paddingVertical: 13, fontSize: 15, color: colors.ink },
  termsRow: { flexDirection: "row", alignItems: "center", marginTop: 18 },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  checkboxChecked: { backgroundColor: colors.gold, borderColor: colors.gold },
  termsText: { fontSize: 13, color: colors.inkSoft, flex: 1 },
  termsLink: { color: colors.gold, fontWeight: "700" },
  footerRow: { flexDirection: "row", justifyContent: "center", marginTop: 22 },
  footerText: { color: colors.inkSoft, fontSize: 14 },
  footerLink: { color: colors.gold, fontSize: 14, fontWeight: "700" },
  error: {
    color: colors.danger,
    backgroundColor: colors.dangerSoft,
    padding: 10,
    borderRadius: 10,
    marginTop: 14,
    fontSize: 13,
  },
});
