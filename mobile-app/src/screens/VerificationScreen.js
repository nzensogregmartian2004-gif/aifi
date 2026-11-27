import React, { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { View, Text, StyleSheet, ScrollView, Pressable, Alert, ActivityIndicator, Image } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";
import { api, apiErrorMessage, uploadImage } from "../api/client";
import { ScreenTitle, PrimaryButton } from "../components/ui";
import { colors, radius } from "../theme";

const DOCUMENT_KEYS = ["CNI", "PASSPORT", "RECEPISSE", "CNAMGS", "PERMIS", "STUDENT_CARD"];

const MAX_EXTRA = 5;

const STATUS_STYLE = {
  PENDING: { key: "verification.statusPending", color: colors.warn, bg: colors.warnSoft },
  APPROVED: { key: "verification.statusApproved", color: colors.success, bg: colors.successSoft },
  REJECTED: { key: "verification.statusRejected", color: colors.danger, bg: colors.dangerSoft },
};

export default function VerificationScreen() {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(null); // "front" | "back" | "extra" | null
  const [verification, setVerification] = useState(null);
  const [documentType, setDocumentType] = useState("CNI");
  const [front, setFront] = useState(null); // { url, uri? }
  const [back, setBack] = useState(null);
  const [extras, setExtras] = useState([]);
  const [selfie, setSelfie] = useState(null); // photo de la personne, pièce en main à côté du visage

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        try {
          const { data } = await api.get("/client/verification");
          if (!active || !data) return;
          setVerification(data);
          setDocumentType(data.documentType);
          setFront({ url: data.frontUrl });
          setBack(data.backUrl ? { url: data.backUrl } : null);
          setExtras((data.extraUrls || []).map((url) => ({ url })));
          setSelfie(data.selfieUrl ? { url: data.selfieUrl } : null);
        } catch (err) {
          if (active) Alert.alert("Erreur", apiErrorMessage(err));
        } finally {
          if (active) setLoading(false);
        }
      })();
      return () => {
        active = false;
      };
    }, [])
  );

  const locked = verification?.status === "APPROVED";
  const statusStyle = verification ? STATUS_STYLE[verification.status] : null;

  // La vérification ne se fait qu'avec la caméra : pas de photos importées depuis la galerie.
  async function capture(slot) {
    if (locked) return;
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(t("common.error"), t("verification.cameraPermission"));
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ quality: 0.7 });
    if (result.canceled || !result.assets?.length) return;
    const asset = result.assets[0];

    setUploading(slot);
    try {
      const url = await uploadImage(asset);
      if (slot === "front") setFront({ url, uri: asset.uri });
      else if (slot === "back") setBack({ url, uri: asset.uri });
      else if (slot === "selfie") setSelfie({ url, uri: asset.uri });
    } catch (err) {
      Alert.alert(t("verification.sendFailed"), apiErrorMessage(err));
    } finally {
      setUploading(null);
    }
  }

  async function submit() {
    if (!front) return Alert.alert(t("verification.front"), t("verification.missingFront"));
    if (documentType !== "PASSPORT" && !back) {
      return Alert.alert(t("verification.back"), t("verification.missingBack"));
    }
    if (!selfie) {
      return Alert.alert(t("verification.selfie"), t("verification.missingSelfie"));
    }
    setSaving(true);
    try {
      const { data } = await api.put("/client/verification", {
        documentType,
        frontUrl: front.url,
        backUrl: back?.url,
        selfieUrl: selfie.url,
      });
      setVerification(data);
      Alert.alert(t("verification.sentTitle"), t("verification.sentBody"));
    } catch (err) {
      Alert.alert(t("verification.sendFailed"), apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.gold} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <ScreenTitle subtitle={t("verification.subtitle")}>{t("verification.title")}</ScreenTitle>

      {statusStyle && (
        <View style={[styles.banner, { backgroundColor: statusStyle.bg }]}>
          <Text style={[styles.bannerText, { color: statusStyle.color }]}>{t(statusStyle.key)}</Text>
        </View>
      )}

      <Text style={styles.description}>
        {t("verification.description")}
      </Text>

      <Text style={styles.label}>{t("verification.documentType")}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.typeBar} contentContainerStyle={styles.typeBarContent}>
        {DOCUMENT_KEYS.map((key) => {
          const selected = documentType === key;
          return (
            <Pressable
              key={key}
              disabled={locked}
              onPress={() => setDocumentType(key)}
              style={[styles.chip, selected && styles.chipSelected]}
            >
              <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{t(`docTypes.${key}`)}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.row}>
        <CaptureCard label={t("verification.front")} item={front} busy={uploading === "front"} disabled={locked} onPress={() => capture("front")} />
        <CaptureCard label={t("verification.back")} item={back} busy={uploading === "back"} disabled={locked} onPress={() => capture("back")} />
      </View>

      <Text style={styles.label}>{t("verification.selfie")}</Text>
      <Text style={styles.selfieHint}>{t("verification.selfieHint")}</Text>
      <View style={styles.row}>
        <CaptureCard label={t("verification.selfie")} item={selfie} busy={uploading === "selfie"} disabled={locked} onPress={() => capture("selfie")} />
      </View>

      {!locked && (
        <PrimaryButton
          title={t("verification.submit")}
          onPress={submit}
          loading={saving}
          disabled={!front || !selfie || uploading !== null}
          style={{ marginTop: 24 }}
        />
      )}
    </ScrollView>
  );
}

function CaptureCard({ label, item, busy, disabled, onPress }) {
  const { t } = useTranslation();
  return (
    <Pressable disabled={disabled || busy} onPress={onPress} style={[styles.captureCard, disabled && { opacity: 0.6 }]}>
      {busy ? (
        <ActivityIndicator color={colors.gold} />
      ) : item?.uri ? (
        <Image source={{ uri: item.uri }} style={styles.captureImg} resizeMode="cover" />
      ) : (
        <Ionicons name={item ? "checkmark-circle" : "card-outline"} size={44} color={item ? colors.success : colors.gold} />
      )}
      <Text style={styles.captureLabel}>{item ? `${label} · ${t("verification.retake")}` : label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 20, paddingBottom: 40 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.paper },
  banner: { borderRadius: radius.md, padding: 12, marginBottom: 14 },
  bannerText: { fontSize: 13, fontWeight: "700", textAlign: "center" },
  description: { fontSize: 13, color: colors.inkSoft, lineHeight: 19, marginBottom: 18 },
  selfieHint: { fontSize: 12.5, color: colors.inkSoft, lineHeight: 18, marginBottom: 12 },
  label: { fontSize: 11.5, fontWeight: "700", color: colors.inkSoft, textTransform: "uppercase", letterSpacing: 0.4, marginBottom: 8 },
  typeBar: { marginBottom: 18, flexGrow: 0 },
  typeBarContent: { gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: radius.pill, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  chipSelected: { backgroundColor: colors.goldSoft, borderColor: colors.gold },
  chipText: { fontSize: 13, color: colors.inkSoft, fontWeight: "600" },
  chipTextSelected: { color: colors.gold },
  row: { flexDirection: "row", gap: 12 },
  captureCard: {
    flex: 1,
    height: 150,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
    padding: 8,
    gap: 8,
  },
  captureImg: { width: "100%", height: 100, borderRadius: 8 },
  captureLabel: { fontSize: 12, color: colors.inkSoft, fontWeight: "700", letterSpacing: 0.4 },
  extrasGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 12 },
  extraThumb: { width: 80, height: 80, borderRadius: 10, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  thumbImg: { width: "100%", height: "100%" },
  addCard: { marginTop: 14, height: 96, borderRadius: radius.md, backgroundColor: colors.warnSoft, alignItems: "center", justifyContent: "center", gap: 6 },
  addText: { fontSize: 12, color: colors.inkSoft, fontWeight: "700", letterSpacing: 0.4 },
});
