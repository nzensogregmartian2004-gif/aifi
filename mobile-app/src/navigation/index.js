import i18n from "../i18n";
import React, { useEffect, useState } from "react";
import { View, ActivityIndicator, Pressable, StyleSheet, StatusBar } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { NavigationContainer } from "@react-navigation/native";
import { navigationRef } from "../navigationRef";
import { initPushNavigation, flushPendingNavigation } from "../pushNavigation";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../context/AuthContext";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors } from "../theme";

import OnboardingScreen, { ONBOARDING_SEEN_KEY } from "../screens/OnboardingScreen";
import LoginScreen from "../screens/LoginScreen";
import RegisterScreen from "../screens/RegisterScreen";
import DashboardScreen from "../screens/DashboardScreen";
import AidRequestsScreen from "../screens/AidRequestsScreen";
import NewAidRequestScreen from "../screens/NewAidRequestScreen";
import WalletScreen from "../screens/WalletScreen";
import ReferralsScreen from "../screens/ReferralsScreen";
import NotificationsScreen from "../screens/NotificationsScreen";
import NotificationSettingsScreen from "../screens/NotificationSettingsScreen";
import ProfileScreen from "../screens/ProfileScreen";
import MessagesScreen from "../screens/MessagesScreen";
import PremiumScreen from "../screens/PremiumScreen";

import AdminDashboardScreen from "../screens/admin/AdminDashboardScreen";
import AdminAidRequestsScreen from "../screens/admin/AdminAidRequestsScreen";
import AdminRepaymentDeclarationsScreen from "../screens/admin/AdminRepaymentDeclarationsScreen";
import AdminWithdrawalsScreen from "../screens/admin/AdminWithdrawalsScreen";
import AdminQuickDepositScreen from "../screens/admin/AdminQuickDepositScreen";
import AdminUsersScreen from "../screens/admin/AdminUsersScreen";
import AdminUserDetailScreen from "../screens/admin/AdminUserDetailScreen";
import AdminConversationsScreen from "../screens/admin/AdminConversationsScreen";
import AdminChatScreen from "../screens/admin/AdminChatScreen";
import AdminAuditLogScreen from "../screens/admin/AdminAuditLogScreen";
import AdminManageAdminsScreen from "../screens/admin/AdminManageAdminsScreen";
import AdminSettingsScreen from "../screens/admin/AdminSettingsScreen";
import AdminAnalyticsScreen from "../screens/admin/AdminAnalyticsScreen";
import AdminVerificationsScreen from "../screens/admin/AdminVerificationsScreen";
import AdminVerificationDetailScreen from "../screens/admin/AdminVerificationDetailScreen";
import VerificationScreen from "../screens/VerificationScreen";
import AdminGiftsScreen from "../screens/admin/AdminGiftsScreen";
import AdminBlacklistScreen from "../screens/admin/AdminBlacklistScreen";
import AdminRiskScreen from "../screens/admin/AdminRiskScreen";
import AdminPendingPaymentsScreen from "../screens/admin/AdminPendingPaymentsScreen";

const RootStack = createNativeStackNavigator();
const AidStack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();
const AdminUsersStack = createNativeStackNavigator();
const AdminMessagesStack = createNativeStackNavigator();
const AdminHomeStack = createNativeStackNavigator();
const AdminTab = createBottomTabNavigator();
const AdminStack = createNativeStackNavigator();

const ADMIN_TAB_ICONS = {
  AdminAccueil: "home-outline",
  AdminAides: "cash-outline",
  AdminDepot: "arrow-down-circle-outline",
  AdminRetraits: "arrow-up-circle-outline",
  AdminUtilisateurs: "people-outline",
  AdminMessages: "chatbubbles-outline",
  AdminProfil: "person-circle-outline",
};

const CLIENT_TAB_ICONS = {
  Accueil: "home-outline",
  Portefeuille: "wallet-outline",
  Parrainage: "people-outline",
  Profil: "person-circle-outline",
};

function makeTabBarIcon(iconName) {
  return ({ color, size }) => <Ionicons name={iconName} size={size} color={color} />;
}

// Bouton central surélevé pour l'onglet Messages — c'est ici que se joue la
// relation admin/client, donc on le distingue visuellement du reste de la
// barre plutôt que d'en faire un simple onglet parmi d'autres.
function CenterMessagesButton({ children, onPress, accessibilityState }) {
  const focused = accessibilityState?.selected;
  return (
    <Pressable onPress={onPress} style={centerStyles.wrap}>
      <View style={[centerStyles.bubble, focused && centerStyles.bubbleFocused]}>{children}</View>
    </Pressable>
  );
}

const centerStyles = StyleSheet.create({
  wrap: { top: -18, alignItems: "center", justifyContent: "center" },
  bubble: {
    width: 56, height: 56, borderRadius: 28, backgroundColor: colors.gold,
    alignItems: "center", justifyContent: "center",
    shadowColor: colors.gold, shadowOpacity: 0.4, shadowRadius: 10, shadowOffset: { width: 0, height: 6 }, elevation: 6,
    borderWidth: 4, borderColor: colors.paper,
  },
  bubbleFocused: { backgroundColor: colors.ink, borderColor: colors.paper },
});

function AidNavigator() {
  return (
    <AidStack.Navigator screenOptions={{ headerShown: false }}>
      <AidStack.Screen name="AidRequestsList" component={AidRequestsScreen} />
      <AidStack.Screen name="NewAidRequest" component={NewAidRequestScreen} />
    </AidStack.Navigator>
  );
}

function AdminUsersNavigator() {
  return (
    <AdminUsersStack.Navigator screenOptions={{ headerShown: false }}>
      <AdminUsersStack.Screen name="AdminUsersList" component={AdminUsersScreen} />
      <AdminUsersStack.Screen name="AdminUserDetail" component={AdminUserDetailScreen} />
      <AdminUsersStack.Screen name="AdminChat" component={AdminChatScreen} />
    </AdminUsersStack.Navigator>
  );
}

function AdminMessagesNavigator() {
  return (
    <AdminMessagesStack.Navigator screenOptions={{ headerShown: false }}>
      <AdminMessagesStack.Screen name="AdminConversationsList" component={AdminConversationsScreen} />
      <AdminMessagesStack.Screen name="AdminChat" component={AdminChatScreen} />
    </AdminMessagesStack.Navigator>
  );
}

function AdminHomeNavigator() {
  return (
    <AdminHomeStack.Navigator screenOptions={{ headerShown: false }}>
      <AdminHomeStack.Screen name="AdminDashboardHome" component={AdminDashboardScreen} />
      <AdminHomeStack.Screen name="AdminDeclarations" component={AdminRepaymentDeclarationsScreen} />
      <AdminHomeStack.Screen name="AdminArchives" component={AdminAuditLogScreen} />
    </AdminHomeStack.Navigator>
  );
}

// Espace admin : une seule pile, sans barre du bas. Tout se pilote depuis le tableau de
// bord (tuiles, cloche, photo de profil). Chaque écran secondaire a un bouton retour.
const ADMIN_SCREEN_OPTIONS = {
  headerShown: true,
  headerTitle: "",
  headerBackTitleVisible: false,
  headerTintColor: colors.ink,
  headerStyle: { backgroundColor: colors.paper },
  headerShadowVisible: false,
};

function AdminRoot() {
  return (
    <AdminStack.Navigator initialRouteName="AdminDashboardHome" screenOptions={ADMIN_SCREEN_OPTIONS}>
      <AdminStack.Screen name="AdminDashboardHome" component={AdminDashboardScreen} options={{ headerShown: false }} />
      <AdminStack.Screen name="AdminDeclarations" component={AdminRepaymentDeclarationsScreen} />
      <AdminStack.Screen name="AdminArchives" component={AdminAuditLogScreen} />
      <AdminStack.Screen name="AdminAides" component={AdminAidRequestsScreen} />
      <AdminStack.Screen name="AdminDepot" component={AdminQuickDepositScreen} />
      <AdminStack.Screen name="AdminRetraits" component={AdminWithdrawalsScreen} />
      <AdminStack.Screen name="AdminUtilisateurs" component={AdminUsersScreen} />
      <AdminStack.Screen name="AdminUserDetail" component={AdminUserDetailScreen} />
      <AdminStack.Screen name="AdminChat" component={AdminChatScreen} />
      <AdminStack.Screen name="AdminConversationsList" component={AdminConversationsScreen} />
      <AdminStack.Screen name="AdminProfil" component={ProfileScreen} />
      <AdminStack.Screen name="Notifications" component={NotificationsScreen} />
      <AdminStack.Screen name="NotificationSettings" component={NotificationSettingsScreen} />
      <AdminStack.Screen name="AdminManageAdmins" component={AdminManageAdminsScreen} />
      <AdminStack.Screen name="AdminSettings" component={AdminSettingsScreen} />
      <AdminStack.Screen name="AdminAnalytics" component={AdminAnalyticsScreen} />
      <AdminStack.Screen name="AdminVerifications" component={AdminVerificationsScreen} />
      <AdminStack.Screen name="AdminVerificationDetail" component={AdminVerificationDetailScreen} />
      <AdminStack.Screen name="AdminGifts" component={AdminGiftsScreen} />
      <AdminStack.Screen name="AdminBlacklist" component={AdminBlacklistScreen} />
      <AdminStack.Screen name="AdminRisk" component={AdminRiskScreen} />
      <AdminStack.Screen name="AdminPendingPayments" component={AdminPendingPaymentsScreen} />
    </AdminStack.Navigator>
  );
}

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.gold,
        tabBarInactiveTintColor: colors.inkSoft,
        tabBarStyle: {
          backgroundColor: "#fff", borderTopWidth: 1, borderTopColor: colors.line,
          height: 64, paddingBottom: 10, paddingTop: 8,
          shadowColor: colors.ink, shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: -2 }, elevation: 8,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
      }}
    >
      <Tab.Screen name="Accueil" component={DashboardScreen} options={{ tabBarLabel: i18n.t("nav.home"), tabBarIcon: makeTabBarIcon(CLIENT_TAB_ICONS.Accueil) }} />
      <Tab.Screen name="Portefeuille" component={WalletScreen} options={{ tabBarLabel: i18n.t("nav.wallet"), tabBarIcon: makeTabBarIcon(CLIENT_TAB_ICONS.Portefeuille) }} />
      {/* Bouton central, seul vrai "5ème" logique de la barre — la demande
          d'aide se fait déjà depuis le tableau de bord, donc "Aides" n'a plus
          besoin d'être un onglet séparé ici (elle reste accessible via les
          boutons du dashboard, voir RootStack ci-dessous). */}
      <Tab.Screen
        name="Messages"
        component={MessagesScreen}
        options={{
          tabBarLabel: "",
          tabBarIcon: () => <Ionicons name="chatbubble-ellipses" size={24} color={colors.white} />,
          tabBarButton: (props) => <CenterMessagesButton {...props} />,
        }}
      />
      <Tab.Screen name="Parrainage" component={ReferralsScreen} options={{ tabBarLabel: i18n.t("nav.referral"), tabBarIcon: makeTabBarIcon(CLIENT_TAB_ICONS.Parrainage) }} />
      <Tab.Screen name="Profil" component={ProfileScreen} options={{ tabBarLabel: i18n.t("nav.profile"), tabBarIcon: makeTabBarIcon(CLIENT_TAB_ICONS.Profil) }} />
    </Tab.Navigator>
  );
}

export default function RootNavigator() {
  const { isAuthenticated, isAdmin, booting } = useAuth();
  const insets = useSafeAreaInsets();
  const [checkingOnboarding, setCheckingOnboarding] = useState(true);
  const [onboardingSeen, setOnboardingSeen] = useState(true);

  useEffect(() => {
    AsyncStorage.getItem(ONBOARDING_SEEN_KEY).then((value) => {
      setOnboardingSeen(!!value);
      setCheckingOnboarding(false);
    });
  }, []);

  // Écran de démarrage à fond sombre : texte de la barre d'état en clair pendant son affichage
  const startingUp = booting || checkingOnboarding;
  useEffect(() => {
    if (!startingUp) return undefined;
    StatusBar.setBarStyle("light-content", true);
    return () => StatusBar.setBarStyle("dark-content", true);
  }, [startingUp]);

  // Tap sur une notification : ouvre le bon écran (messages, demandes, notifications).
  useEffect(() => initPushNavigation(), []);

  if (booting || checkingOnboarding) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.ink }}>
        <ActivityIndicator color={colors.gold} size="large" />
      </View>
    );
  }

  return (
    <NavigationContainer ref={navigationRef} onReady={flushPendingNavigation}>
      <RootStack.Navigator
        screenOptions={{
          headerShown: false,
          // Encoche / horloge : contenu sous la zone système, fond clair entre les deux
          contentStyle: { paddingTop: insets.top, backgroundColor: colors.paper },
        }}
      >
        {isAuthenticated ? (
          isAdmin ? (
            <>
              <RootStack.Screen name="Main" component={AdminRoot} options={{ contentStyle: { paddingTop: 0 } }} />
            </>
          ) : (
            <>
              <RootStack.Screen name="Main" component={MainTabs} />
              <RootStack.Screen name="Onboarding" component={OnboardingScreen} />
              <RootStack.Screen name="Notifications" component={NotificationsScreen} />
              <RootStack.Screen name="NotificationSettings" component={NotificationSettingsScreen} />
              <RootStack.Screen name="Aides" component={AidNavigator} />
              <RootStack.Screen name="Premium" component={PremiumScreen} />
              <RootStack.Screen name="Verification" component={VerificationScreen} />
            </>
          )
        ) : (
          <>
            {!onboardingSeen && <RootStack.Screen name="Onboarding" component={OnboardingScreen} />}
            <RootStack.Screen name="Login" component={LoginScreen} />
            <RootStack.Screen name="Register" component={RegisterScreen} />
          </>
        )}
      </RootStack.Navigator>
    </NavigationContainer>
  );
}
