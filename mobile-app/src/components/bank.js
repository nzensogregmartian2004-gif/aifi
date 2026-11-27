import i18n from "../i18n";
import React from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius } from "../theme";

/** Bandeau d'accueil : même structure que le tableau de bord client. */
export function DashHeader({ name, role = i18n.t("admin.dashboard.role"), onBell, onAvatar, onSettings, unread = 0 }) {
  return (
    <View style={styles.topRow}>
      <Pressable style={styles.avatarRow} onPress={onAvatar}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{(name || "?").slice(0, 2).toUpperCase()}</Text>
        </View>
        <View style={{ marginLeft: 10 }}>
          <Text style={styles.greetingSmall}>{role}</Text>
          <Text style={styles.greetingName}>{name || "..."}</Text>
        </View>
      </Pressable>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Pressable style={styles.bellButton} onPress={onSettings}>
          <Ionicons name="settings-outline" size={19} color={colors.ink} />
        </Pressable>
        <Pressable style={styles.bellButton} onPress={onBell}>
          <Ionicons name="notifications-outline" size={20} color={colors.ink} />
          {unread > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{unread > 9 ? "9+" : unread}</Text>
            </View>
          )}
        </Pressable>
      </View>
    </View>
  );
}

/** Tuile KPI : même langage que StatTile, avec une icône et un sous-texte. */
export function KpiTile({ label, value, sub, icon = "stats-chart-outline", accent, danger }) {
  return (
    <View style={styles.kpi}>
      <View style={[styles.kpiIcon, danger && { backgroundColor: colors.dangerSoft }]}>
        <Ionicons name={icon} size={16} color={danger ? colors.danger : colors.gold} />
      </View>
      <Text style={styles.kpiLabel}>{label}</Text>
      <Text style={[styles.kpiValue, accent && { color: colors.gold }, danger && { color: colors.danger }]}>{value}</Text>
      {!!sub && <Text style={styles.kpiSub}>{sub}</Text>}
    </View>
  );
}

export function SectionHeader({ title, action, onAction }) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {!!action && (
        <Pressable onPress={onAction} hitSlop={8}>
          <Text style={styles.sectionAction}>{action}</Text>
        </Pressable>
      )}
    </View>
  );
}

/** Ligne de file de travail : compteur, icône, action. */
export function QueueRow({ icon, label, count, onPress, urgent }) {
  return (
    <Pressable onPress={onPress} style={styles.queueRow}>
      <View style={[styles.queueIcon, urgent && count > 0 && { backgroundColor: colors.dangerSoft }]}>
        <Ionicons name={icon} size={18} color={urgent && count > 0 ? colors.danger : colors.gold} />
      </View>
      <Text style={styles.queueLabel}>{label}</Text>
      <View style={[styles.queueCount, count > 0 && (urgent ? styles.queueCountUrgent : styles.queueCountOn)]}>
        <Text style={[styles.queueCountText, count > 0 && (urgent ? { color: colors.danger } : { color: colors.gold })]}>{count}</Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color={colors.inkSoft} />
    </Pressable>
  );
}

/** Case d'action rapide, en grille 3 colonnes. */
export function ActionTile({ icon, label, onPress }) {
  return (
    <Pressable onPress={onPress} style={styles.actionTile}>
      <View style={styles.actionIcon}>
        <Ionicons name={icon} size={18} color={colors.gold} />
      </View>
      <Text style={styles.actionLabel} numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 18 },
  avatarRow: { flexDirection: "row", alignItems: "center" },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" },
  avatarText: { color: colors.white, fontWeight: "800", fontSize: 15 },
  greetingSmall: { fontSize: 12, color: colors.inkSoft },
  greetingName: { fontSize: 15.5, fontWeight: "700", color: colors.ink },
  bellButton: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.white, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.line },
  badge: { position: "absolute", top: 4, right: 4, minWidth: 16, height: 16, borderRadius: 8, backgroundColor: colors.danger, alignItems: "center", justifyContent: "center", paddingHorizontal: 3 },
  badgeText: { color: colors.white, fontSize: 9.5, fontWeight: "800" },
  kpi: { width: "48%", backgroundColor: colors.white, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 14, marginBottom: 12 },
  kpiIcon: { width: 30, height: 30, borderRadius: 10, backgroundColor: colors.goldSoft, alignItems: "center", justifyContent: "center", marginBottom: 10 },
  kpiLabel: { fontSize: 10.5, color: colors.inkSoft, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.3 },
  kpiValue: { fontSize: 17, fontWeight: "800", color: colors.ink, marginTop: 4 },
  kpiSub: { fontSize: 11, color: colors.inkSoft, marginTop: 3 },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 22, marginBottom: 10 },
  sectionTitle: { fontSize: 15, fontWeight: "800", color: colors.ink },
  sectionAction: { fontSize: 12.5, fontWeight: "700", color: colors.gold },
  queueRow: { flexDirection: "row", alignItems: "center", backgroundColor: colors.white, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 12, marginBottom: 8, gap: 10 },
  queueIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: colors.goldSoft, alignItems: "center", justifyContent: "center" },
  queueLabel: { flex: 1, fontSize: 13.5, fontWeight: "600", color: colors.ink },
  queueCount: { minWidth: 30, paddingHorizontal: 8, height: 26, borderRadius: 13, backgroundColor: colors.paper2, alignItems: "center", justifyContent: "center" },
  queueCountOn: { backgroundColor: colors.goldSoft },
  queueCountUrgent: { backgroundColor: colors.dangerSoft },
  queueCountText: { fontSize: 12.5, fontWeight: "800", color: colors.inkSoft },
  actionTile: { width: "31%", backgroundColor: colors.white, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 12, marginBottom: 10, alignItems: "center", gap: 8 },
  actionIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: colors.goldSoft, alignItems: "center", justifyContent: "center" },
  actionLabel: { fontSize: 11.5, fontWeight: "600", color: colors.ink, textAlign: "center" },
});
