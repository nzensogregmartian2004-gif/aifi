import React, { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator, Alert } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { api, apiErrorMessage } from "../../api/client";
import { Card, ScreenTitle, EmptyState } from "../../components/ui";
import { colors, radius } from "../../theme";

const FILTERS = [
  { key: "PENDING", label: "En attente" },
  { key: "APPROVED", label: "Validés" },
  { key: "REJECTED", label: "Refusés" },
];

const DOC_LABELS = {
  CNI: "Carte d'identité",
  PASSPORT: "Passeport",
  RECEPISSE: "Récépissé",
  CNAMGS: "CNAMGS",
  PERMIS: "Permis",
  OTHER: "Autre",
};

export default function AdminVerificationsScreen({ navigation }) {
  const [filter, setFilter] = useState("PENDING");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/admin/verifications", { params: { status: filter } });
      setItems(data);
    } catch (err) {
      Alert.alert("Erreur", apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <ScreenTitle subtitle="Dossiers d'identité des clients">Vérifications</ScreenTitle>

      <View style={styles.filters}>
        {FILTERS.map((f) => (
          <Pressable key={f.key} onPress={() => setFilter(f.key)} style={[styles.filter, filter === f.key && styles.filterActive]}>
            <Text style={[styles.filterText, filter === f.key && styles.filterTextActive]}>{f.label}</Text>
          </Pressable>
        ))}
      </View>

      {loading ? (
        <ActivityIndicator color={colors.gold} style={{ marginTop: 30 }} />
      ) : items.length === 0 ? (
        <EmptyState text="Aucun dossier dans cette catégorie." />
      ) : (
        items.map((v) => (
          <Pressable key={v.id} onPress={() => navigation.navigate("AdminVerificationDetail", { userId: v.userId })}>
            <Card style={styles.item}>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{v.user.name}</Text>
                <Text style={styles.sub}>
                  {v.user.phone} · {DOC_LABELS[v.documentType] || v.documentType}
                </Text>
                <Text style={styles.sub}>Déposé le {new Date(v.createdAt).toLocaleDateString("fr-FR")}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.inkSoft} />
            </Card>
          </Pressable>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 20, paddingBottom: 40 },
  filters: { flexDirection: "row", gap: 8, marginBottom: 16 },
  filter: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  filterActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  filterText: { fontSize: 12.5, fontWeight: "600", color: colors.inkSoft },
  filterTextActive: { color: colors.white },
  item: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 10 },
  name: { fontSize: 15, fontWeight: "700", color: colors.ink },
  sub: { fontSize: 12.5, color: colors.inkSoft, marginTop: 2 },
});
