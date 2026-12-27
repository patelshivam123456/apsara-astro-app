import { createAppStyles, night } from "@/hooks/useAppStyles";
import Constants from "expo-constants";
import { useTranslation } from "@/context/LanguageContext";
import { themeModes, useThemeStore } from "@/store/theme.store";
import { useRef, useState } from "react";
import { Alert, Image, Linking, Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { MaterialCommunityIcons as Icon } from "@expo/vector-icons";
import { Button, Text, useTheme } from "react-native-paper";
import { useQueryClient } from "@tanstack/react-query";

import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { HomePageHeader } from "@/components/HomePageHeader";
import { usePageRefresh } from "@/hooks/usePageRefresh";
import { colors, homePalette } from "@/constants/theme";
import { useDrawerTranslation } from "@/context/useDrawerTranslation";
import { useHomeBack } from "@/hooks/useHomeBack";
import { getApiErrorMessage } from "@/services/apiClient";
import { ASTROLOGER_ROLE } from "@/services/auth.service";
import { deleteAccount } from "@/services/profile.service";
import { clearSecureTokens } from "@/services/storage";
import { useAuthStore } from "@/store/auth.store";
import { getUserDisplayName, getUserPublicId } from "@/utils/user";

const supportEmail = "support@apsraastro.com";

const faq = [
  ["How do I edit my profile?", "Sign in and tap Edit Profile at the top of Settings. Update your details and save your changes."],
  ["How do I change my password?", "Sign in and choose Change password under Account settings."],
  ["How does the system theme work?", "System follows the light or dark appearance selected on your device."]
] as const;


const links = [
  ["About Us", "information-outline", "/(drawer)/about-us"],
  ["Privacy Policy", "shield-lock-outline", "/(drawer)/privacy-policy"],
  ["Terms & Conditions", "file-document-outline", "/(drawer)/terms-and-conditions"]
] as const;

export default function Settings() {
  const refresh = usePageRefresh();
  const { dark } = useTheme();
  const palette = dark ? night : homePalette;
  const styles = useStyles();
  const { mode, setMode } = useThemeStore();
  const { options, language, setLanguage } = useTranslation();
  const { account } = useLocalSearchParams<{ account?: string }>();
  const [accountOpen, setAccountOpen] = useState(account === "1");
  const [expanded, setExpanded] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);
  const goHome = useHomeBack();
  const { t } = useDrawerTranslation();
  const cache = useQueryClient();
  const { user, roles, isLoggedIn, accessToken } = useAuthStore();
  const role = roles.includes(ASTROLOGER_ROLE) ? "astrologer" : roles.includes("ROLE_CLIENT") ? "client" : null;
  const id = String(user?.publicId || getUserPublicId(user, accessToken)).trim();
  const name = getUserDisplayName(user) || user?.email || t("My account");
  const accountKey = JSON.stringify([role, id]);
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const confirming = confirmation === accountKey && isLoggedIn;
  const canDelete = !!(role && id && accessToken && isLoggedIn);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);

  async function logout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await useAuthStore.getState().signOut();
    } catch {
      Alert.alert(t("Unable to clear saved credentials. Please clear the app data on this device."));
    } finally {
      cache.clear();
      router.replace(role === "astrologer" ? { pathname: "/(auth)/login", params: { mode: "astrologer" } } : "/(auth)/login");
      setLoggingOut(false);
    }
  }

  async function confirmDeletion() {
    if (!confirming || pending.current || !role || !id || !accessToken || !isLoggedIn) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      await deleteAccount(role, id);
    } catch (err) {
      setError(getApiErrorMessage(err, t("Unable to delete account. Please try again.")));
      pending.current = false;
      setBusy(false);
      return;
    }
    // The deleted account can no longer authenticate logout or presence requests.
    cache.clear();
    try {
      await clearSecureTokens();
    } catch {
      Alert.alert(t("Account deleted"), t("Unable to clear saved credentials. Please clear the app data on this device."));
    } finally {
      useAuthStore.setState({ isLoggedIn: false, accessToken: null, user: null, roles: [], statusPending: false });
      router.replace("/(auth)/login");
    }
  }

  return (
    <SafeAreaView style={styles.root}>
      <HomePageHeader title={t("Settings")} onBack={goHome} />
      <ScrollView {...refresh} contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
        {isLoggedIn && (
          <LinearGradient colors={dark ? night.banner : ["#F6D605", "#FAE244", "#FCE865"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.5 }} style={styles.banner}>
            <Image accessible={false} source={require("@/assets/home-banner-zodiac.png")} style={styles.zodiac} />
            <View style={styles.avatar}><Icon name="account-outline" size={30} color={homePalette.ink} /></View>
            <View style={styles.copy}>
              <Text style={styles.name} numberOfLines={2}>{name}</Text>
              <Text style={styles.role}>{t(role === "astrologer" ? "Astrologer" : role ? "Client" : "Account")}</Text>
            </View>
          </LinearGradient>
        )}
        <View style={styles.card}>
          <Pressable accessibilityRole="button" onPress={() => {
            if (!isLoggedIn) return router.push({ pathname: "/(auth)/login", params: { next: "edit" } });
            router.push({ pathname: role === "astrologer" ? "/astrologer/profile-me" : "/client-profile", params: { edit: "1" } });
          }} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
            <View style={styles.tile}><Icon name="account-edit-outline" size={23} color={palette.green} /></View>
            <Text style={styles.rowTitle}>{t("Edit Profile")}</Text>
            <Icon name="chevron-right" size={21} color={palette.muted} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: accountOpen }}
            onPress={() => setAccountOpen(!accountOpen)}
            style={({ pressed }) => [styles.row, styles.divider, pressed && styles.pressed]}>
            <View style={styles.tile}><Icon name="account-cog-outline" size={23} color={palette.green} /></View>
            <Text style={styles.rowTitle}>{t("Account Settings")}</Text>
            <Icon name={accountOpen ? "chevron-up" : "chevron-down"} size={21} color={palette.muted} />
          </Pressable>
          {accountOpen && (isLoggedIn ? (
            <>
              <Pressable accessibilityRole="button" onPress={() => router.push("/change-password")}
                style={({ pressed }) => [styles.row, styles.divider, pressed && styles.pressed]}>
                <View style={styles.tile}><Icon name="lock-outline" size={21} color={palette.green} /></View>
                <Text style={styles.rowTitle}>{t("Change password")}</Text>
                <Icon name="chevron-right" size={21} color={palette.muted} />
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => { setError(""); setConfirmation(accountKey); }}
                style={({ pressed }) => [styles.row, styles.divider, pressed && styles.pressed]}>
                <View style={[styles.tile, styles.redTile]}><Icon name="trash-can-outline" size={21} color={colors.danger} /></View>
                <Text style={[styles.rowTitle, styles.danger]}>{t("Delete account")}</Text>
                <Icon name="chevron-right" size={21} color={dark ? night.danger : colors.danger} />
              </Pressable>
            </>
          ) : (
            <Button onPress={() => router.push({ pathname: "/(auth)/login", params: { next: "settings" } })}>
              {t("Sign in to manage your account")}
            </Button>
          ))}
        </View>
        <View style={styles.card}>
          <View style={styles.preference}>
            <View style={styles.heading}>
              <Icon name="translate" size={21} color={palette.green} />
              <Text style={styles.rowTitle}>{t("Display language")}</Text>
            </View>
            <View style={styles.choices}>
              {options.map(({ code, nativeLabel }) => (
                <Pressable key={code} accessibilityRole="radio" accessibilityState={{ checked: language === code }}
                  onPress={() => setLanguage(code)} style={[styles.choice, language === code && styles.selected]}>
                  <Text style={[styles.choiceText, language === code && styles.activeText]}>{nativeLabel}</Text>
                </Pressable>
              ))}
            </View>
          </View>
          <View style={[styles.preference, styles.divider]}>
            <View style={styles.heading}>
              <Icon name="theme-light-dark" size={21} color={palette.green} />
              <Text style={styles.rowTitle}>{t("Theme")}</Text>
            </View>
            <View style={styles.choices}>
              {themeModes.map((item) => (
                <Pressable key={item} accessibilityRole="radio" accessibilityState={{ checked: mode === item }}
                  onPress={() => setMode(item)} style={[styles.choice, mode === item && styles.selected]}>
                  <Text style={[styles.choiceText, mode === item && styles.activeText]}>{t(item)}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>
        <View style={styles.section}>
          <Text accessibilityRole="header" style={styles.label}>{t("About & legal")}</Text>
          <View style={styles.card}>
            {links.map(([title, icon, route], index) => (
              <Pressable key={route} accessibilityRole="button" onPress={() => router.push(route)}
                style={({ pressed }) => [styles.row, index > 0 && styles.divider, pressed && styles.pressed]}>
                <View style={styles.tile}><Icon name={icon} size={21} color={palette.green} /></View>
                <Text style={styles.rowTitle}>{t(title)}</Text>
                <Icon name="chevron-right" size={21} color={palette.muted} />
              </Pressable>
            ))}
          </View>
        </View>
        <View style={styles.section}>
          <Text accessibilityRole="header" style={styles.label}>{t("Help & FAQ")}</Text>
          <View style={styles.card}>
            {faq.map(([question, answer], index) => (
              <Pressable key={question} accessibilityRole="button" accessibilityState={{ expanded: expanded === question }}
                style={[styles.preference, index > 0 && styles.divider]}
                onPress={() => setExpanded(expanded === question ? "" : question)}>
                <View style={styles.heading}>
                  <Text style={styles.rowTitle}>{t(question)}</Text>
                  <Icon name={expanded === question ? "chevron-up" : "chevron-down"} color={palette.muted} size={21} />
                </View>
                {expanded === question && <Text style={styles.body}>{t(answer)}</Text>}
              </Pressable>
            ))}
            <View style={[styles.row, styles.divider]}>
              <View style={styles.tile}><Icon name="headset" size={21} color={palette.green} /></View>
              <Text style={styles.supportText}>{t("We are available 24x7 on chat support")}</Text>
            </View>
            <Pressable
              accessibilityRole="link"
              onPress={() => Linking.openURL(`mailto:${supportEmail}`).catch(() =>
                Alert.alert(t("Unable to open your email app"), supportEmail)
              )}
              style={({ pressed }) => [styles.row, styles.divider, pressed && styles.pressed]}
            >
              <View style={styles.tile}><Icon name="email-outline" size={21} color={palette.green} /></View>
              <View style={styles.copy}>
                <Text style={styles.emailLabel}>{t("Email")}</Text>
                <Text style={styles.email}>{supportEmail}</Text>
              </View>
            </Pressable>
          </View>
        </View>
        {isLoggedIn && (
          <Pressable accessibilityRole="button" disabled={loggingOut} onPress={logout} style={[styles.card, styles.logout]}>
            <Icon name="logout" size={21} color={palette.ink} />
            <Text style={styles.choiceText}>{t("Logout")}</Text>
          </Pressable>
        )}
        <View style={styles.footer}>
          <Text style={styles.body}>{t("Version")} {Constants.expoConfig?.version ?? require("../../../package.json").version}</Text>
          <Text style={styles.body}>© {new Date().getFullYear()} Apsara Astro. {t("All rights reserved.")}</Text>
        </View>
      </ScrollView>
      <Modal
        visible={confirming}
        transparent
        animationType="fade"
        onRequestClose={() => { if (!pending.current) setConfirmation(null); }}
      >
        <View style={styles.overlay}>
          <ScrollView style={styles.dialog} contentContainerStyle={styles.content} accessibilityViewIsModal>
            <View style={styles.warning}>
              <Icon name="trash-can-outline" size={30} color={colors.danger} />
            </View>
            <Text accessibilityRole="header" style={styles.question}>{t("Delete account?")}</Text>
            <Text style={styles.identity}>{name}</Text>
            <Text style={styles.body}>{t("You will lose access to this account and be signed out. This action cannot be undone.")}</Text>
            {(!canDelete || error) && (
              <Text accessibilityRole="alert" style={[styles.body, styles.danger]}>
                {error || t("We couldn't verify your account. Please sign in again.")}
              </Text>
            )}
            <Button mode="contained" buttonColor={colors.danger} textColor="#fff" loading={busy}
              disabled={busy || !canDelete} onPress={confirmDeletion} style={styles.confirm}>
              {t("Yes, delete account")}
            </Button>
            <Button mode="outlined" textColor={palette.ink} disabled={busy} onPress={() => setConfirmation(null)}>
              {t("Cancel")}
            </Button>
          </ScrollView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const useStyles = createAppStyles((dark) => {
  const palette = dark ? night : homePalette;
  return StyleSheet.create({
    preference: { padding: 16, gap: 12 },
    heading: { flexDirection: "row", alignItems: "center", gap: 10 },
    choices: { flexDirection: "row", gap: 8 },
    choice: { flex: 1, minHeight: 44, paddingVertical: 8, borderRadius: 12, justifyContent: "center", alignItems: "center", backgroundColor: palette.card },
    choiceText: { color: palette.ink, fontWeight: "500", textAlign: "center" },
    selected: { backgroundColor: "#F6D605" },
    activeText: { color: homePalette.ink, fontWeight: "700" },
    logout: { flexDirection: "row", alignItems: "center", justifyContent: "center", minHeight: 54, gap: 8 },
    footer: { alignItems: "center", gap: 2 },

    root: { flex: 1, backgroundColor: dark ? night.background[0] : palette.background[0] },
    page: { padding: 16, paddingBottom: 36, gap: 18, width: "100%", maxWidth: 760, alignSelf: "center" },
    banner: { flexDirection: "row", gap: 10, padding: 14, alignItems: "center", borderRadius: 20, overflow: "hidden" },
    zodiac: { position: "absolute", width: 300, height: 200, right: -94, top: -46, opacity: 0.2 },
    avatar: { width: 44, height: 44, borderRadius: 26, backgroundColor: homePalette.card, alignItems: "center", justifyContent: "center" },
    copy: { flex: 1, gap: 4 },
    name: { color: palette.ink, fontSize: 20, fontWeight: "600" },
    role: { color: dark ? night.gold : "#514617", fontSize: 14 },
    section: { gap: 9 },
    label: { color: palette.ink, fontWeight: "500", fontSize: 18, marginLeft: 4 },
    card: { borderRadius: 20, borderWidth: 1, borderColor: dark ? night.border : "#EFE8C9", backgroundColor: dark ? night.surface : "#fff", overflow: "hidden" },
    row: { minHeight: 66, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 15, paddingVertical: 12 },
    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: dark ? night.border : "#F0EDDF" },
    tile: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: dark ? night.positive : "#EAF7EB" },
    redTile: { backgroundColor: "#ffe9e5" },
    supportText: { flex: 1, fontSize: 15, lineHeight: 22, color: palette.ink },
    emailLabel: { fontSize: 13, color: palette.muted },
    email: { fontSize: 15, color: dark ? palette.green : "#17663D", textDecorationLine: "underline" },
    rowTitle: { flex: 1, fontSize: 15, fontWeight: "500", color: palette.ink },
    pressed: { backgroundColor: palette.card },
    danger: { color: dark ? night.danger : colors.danger },
    overlay: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24, backgroundColor: "rgba(25, 16, 6, 0.6)" },
    dialog: { width: "100%", maxWidth: 400, maxHeight: "85%", flexGrow: 0, borderRadius: 24, backgroundColor: dark ? night.surface : "#fff" },
    content: { padding: 24, gap: 10 },
    warning: { alignSelf: "center", padding: 14, borderRadius: 30, backgroundColor: "#ffe9e5" },
    question: { textAlign: "center", color: palette.ink, fontSize: 22, fontWeight: "800" },
    identity: { textAlign: "center", color: palette.muted, fontWeight: "700" },
    confirm: { marginTop: 10 },
    body: { textAlign: "center", lineHeight: 21, color: palette.muted }
  });
});
