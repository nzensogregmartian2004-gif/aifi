import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Image, ActivityIndicator, Alert, TextInput } from "react-native";
import { useRoute, useNavigation } from "@react-navigation/native";
import { api, apiErrorMessage } from "../../api/client";
import { getToken } from "../../storage/tokenStorage";
import { Card, ScreenTitle, PrimaryButton, Badge } from "../../components/ui";
import { colors, radius } from "../../theme";

// Les fichiers sont servis à la racine du serveur (/uploads/...), sans le suffixe /api.
function originOf(base) {
  return (base || "").replace(/\/api\/?$/, "");
}

function DocImage({ label, url, token }) {
  return (
    <View style={styles.docBox}>
      <Text style={styles.docLabel}>{label}</Text>
      {url ? (
        <Image
          source={{ uri: `${originOf(api.defaults.baseURL)}${url}`, headers: { Authorization: `Bearer ${token}` } }}
          style={styles.docImg}
          resizeMode="contain"
        />
      ) : (
        <Text style={styles.sub}>Non fourni</Text>
      )}
    </View>
  );
}

export default function AdminVerificationDetailScreen() {
  const route = useRoute();
  const navigation = useNavigation();
  const userId = route.params?.userId;
  const [data, setData] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [{ data: detail }, t] = await Promise.all([api.get(`/admin/verifications/${userId}`), getToken()]);
        setData(detail);
        setToken(t);
      } catch (err) {
        Alert.alert("Erreur", apiErrorMessage(err));
      } finally {
        setLoading(false);
      }
    })();
  }, [userId]);

  async function decide(decision) {
    if (decision === "REJECT" && !note.trim()) {
      return Alert.alert("Motif requis", "Écris la raison du refus : le client la verra.");
    }
    setBusy(true);
    try {
      await api.post(`/admin/verifications/${userId}/decision`, {
        decision,
        note: note.trim() || undefined,
      });
      Alert.alert(
        "Enregistré",
        decision === "APPROVE" ? "Dossier validé. Le client est notifié." : "Dossier refusé. Le client est notifié.",
        [{ text: "OK", onPress: () => navigation.goBack() }]
      );
    } catch (err) {
      Alert.alert("Action impossible", apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.gold} />
      </View>
    );
  }
  if (!data) {
    return (
      <View style={styles.center}>
        <Text style={styles.sub}>Dossier introuvable.</Text>
      </View>
    );
  }

  const pending = data.status === "PENDING";

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <ScreenTitle subtitle={data.user.phone}>{data.user.name}</ScreenTitle>

      <Card>
        <Text style={styles.sub}>Type de document : {data.documentType}</Text>
        <View style={styles.badgeRow}>
          <Text style={styles.sub}>Statut du dossier</Text>
          <Badge status={data.status} />
        </View>
        <View style={styles.badgeRow}>
          <Text style={styles.sub}>Statut du compte</Text>
          <Badge status={data.user.status} />
        </View>
        {!!data.reviewNote && <Text style={styles.sub}>Dernier motif : {data.reviewNote}</Text>}
        {!!data.riskFlags?.length && (
          <Text style={[styles.sub, { color: colors.danger, fontWeight: "700" }]}>
            Signalements : {data.riskFlags.join(", ")}
          </Text>
        )}
      </Card>

      <DocImage label="Recto" url={data.frontUrl} token={token} />
      <DocImage label="Verso" url={data.backUrl} token={token} />
          <DocImage label="Selfie avec la pièce" url={data.selfieUrl} token={token} />
      {(data.extraUrls || []).map((u, i) => (
        <DocImage key={u} label={`Document supplémentaire ${i + 1}`} url={u} token={token} />
      ))}

      {pending && (
        <>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Motif (obligatoire en cas de refus)"
            placeholderTextColor={colors.inkSoft}
            multiline
            style={styles.input}
          />
          <PrimaryButton title="Valider le dossier" onPress={() => decide("APPROVE")} loading={busy} style={{ marginTop: 14 }} />
          <PrimaryButton
            title="Refuser le dossier"
            variant="outline"
            onPress={() => decide("REJECT")}
            disabled={busy}
            style={{ marginTop: 10 }}
          />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 20, paddingBottom: 40 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.paper },
  sub: { fontSize: 13, color: colors.inkSoft, marginTop: 4 },
  badgeRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 8 },
  docBox: { marginTop: 16, backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 12 },
  docLabel: { fontSize: 11.5, fontWeight: "700", color: colors.inkSoft, textTransform: "uppercase", letterSpacing: 0.4, marginBottom: 8 },
  docImg: { width: "100%", height: 220, borderRadius: 8, backgroundColor: colors.paper2 },
  input: {
    marginTop: 18,
    minHeight: 80,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
    fontSize: 14,
    color: colors.ink,
    textAlignVertical: "top",
  },
});
