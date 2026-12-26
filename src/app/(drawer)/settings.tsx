import { useRef, useState } from "react";
import { Alert, Linking, Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { MaterialCommunityIcons as Icon } from "@expo/vector-icons";
import { Button, Text } from "react-native-paper";
import { useQueryClient } from "@tanstack/react-query";

import { LanguageSelector } from "@/components/LanguageSelector";
import { Screen } from "@/components/Screen";
import { colors } from "@/constants/theme";
import { useDrawerTranslation } from "@/context/useDrawerTranslation";
import { useHomeBack } from "@/hooks/useHomeBack";
import { getApiErrorMessage } from "@/services/apiClient";
import { ASTROLOGER_ROLE } from "@/services/auth.service";
import { deleteAccount } from "@/services/profile.service";
import { clearSecureTokens } from "@/services/storage";
import { useAuthStore } from "@/store/auth.store";
import { getUserDisplayName, getUserPublicId } from "@/utils/user";

const supportEmail = "support@apsraastro.com";

const links = [
  ["About Us", "information-outline", "/(drawer)/about-us"],
  ["Privacy Policy", "shield-lock-outline", "/(drawer)/privacy-policy"],
  ["Terms & Conditions", "file-document-outline", "/(drawer)/terms-and-conditions"]
] as const;

export default function Settings() {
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
    <Screen>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel={t("Back")} onPress={goHome} style={styles.back}>
          <Icon name="arrow-left" size={23} color={colors.ink} />
        </Pressable>
        <Text style={styles.title}>{t("Settings")}</Text>
        <LanguageSelector compact />
      </View>
      {isLoggedIn && (
        <View style={styles.banner}>
          <View style={styles.avatar}><Icon name="account-outline" size={30} color="#ffe1a0" /></View>
          <View style={styles.copy}>
            <Text style={styles.name} numberOfLines={2}>{name}</Text>
            <Text style={styles.role}>{t(role === "astrologer" ? "Astrologer" : role ? "Client" : "Account")}</Text>
          </View>
          <Icon name="star-four-points-outline" color="#dfbb72" size={32} />
        </View>
      )}
      <View style={styles.section}>
        <Text style={styles.label}>{t("About & legal")}</Text>
        <View style={styles.card}>
          {links.map(([title, icon, route], index) => (
            <Pressable key={route} accessibilityRole="button" onPress={() => router.push(route)}
              style={({ pressed }) => [styles.row, index > 0 && styles.divider, pressed && styles.pressed]}>
              <View style={styles.tile}><Icon name={icon} size={21} color={colors.amber} /></View>
              <Text style={styles.rowTitle}>{t(title)}</Text>
              <Icon name="chevron-right" size={21} color={colors.cocoa} />
            </Pressable>
          ))}
        </View>
      </View>
      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.label}>{t("Contact us")}</Text>
        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.tile}><Icon name="headset" size={21} color={colors.amber} /></View>
            <Text style={styles.supportText}>{t("We are available 24x7 on chat support")}</Text>
          </View>
          <Pressable
            accessibilityRole="link"
            onPress={() => Linking.openURL(`mailto:${supportEmail}`).catch(() =>
              Alert.alert(t("Unable to open your email app"), supportEmail)
            )}
            style={({ pressed }) => [styles.row, styles.divider, pressed && styles.pressed]}
          >
            <View style={styles.tile}><Icon name="email-outline" size={21} color={colors.amber} /></View>
            <View style={styles.copy}>
              <Text style={styles.emailLabel}>{t("Email")}</Text>
              <Text style={styles.email}>{supportEmail}</Text>
            </View>
          </Pressable>
        </View>
      </View>
      {isLoggedIn && (
        <View style={styles.section}>
          <Text style={styles.label}>{t("Account security")}</Text>
          <View style={styles.card}>
            <Pressable accessibilityRole="button" onPress={() => router.push("/change-password")}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
              <View style={styles.tile}><Icon name="lock-outline" size={21} color={colors.amber} /></View>
              <Text style={styles.rowTitle}>{t("Change password")}</Text>
              <Icon name="chevron-right" size={21} color={colors.cocoa} />
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => { setError(""); setConfirmation(accountKey); }}
              style={({ pressed }) => [styles.row, styles.divider, pressed && styles.pressed]}>
              <View style={[styles.tile, styles.redTile]}><Icon name="trash-can-outline" size={21} color={colors.danger} /></View>
              <Text style={[styles.rowTitle, styles.danger]}>{t("Delete account")}</Text>
              <Icon name="chevron-right" size={21} color={colors.danger} />
            </Pressable>
          </View>
        </View>
      )}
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
            <Button mode="outlined" textColor={colors.ink} disabled={busy} onPress={() => setConfirmation(null)}>
              {t("Cancel")}
            </Button>
          </ScrollView>
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { zIndex: 2, flexDirection: "row", alignItems: "center", gap: 14 },
  back: { width: 44, height: 44, alignItems: "center", justifyContent: "center", borderRadius: 22, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  title: { flex: 1, fontSize: 26, fontWeight: "800", color: colors.ink },
  banner: { flexDirection: "row", gap: 14, padding: 20, alignItems: "center", borderRadius: 20, backgroundColor: "#392812" },
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: "#604622", alignItems: "center", justifyContent: "center" },
  copy: { flex: 1, gap: 4 },
  name: { color: colors.surface, fontSize: 19, fontWeight: "700" },
  role: { color: "#ffe1a0", fontSize: 14 },
  section: { gap: 10, marginTop: 6 },
  label: { color: colors.cocoa, fontWeight: "700", fontSize: 14, marginLeft: 4 },
  card: { borderRadius: 18, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, overflow: "hidden" },
  row: { minHeight: 66, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 15, paddingVertical: 12 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  tile: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: "#fff1cc" },
  redTile: { backgroundColor: "#ffe9e5" },
  supportText: { flex: 1, fontSize: 15, lineHeight: 22, color: colors.ink },
  emailLabel: { fontSize: 13, color: colors.cocoa },
  email: { fontSize: 15, color: colors.amber, textDecorationLine: "underline" },
  rowTitle: { flex: 1, fontSize: 15, fontWeight: "600", color: colors.ink },
  pressed: { backgroundColor: colors.cream },
  danger: { color: colors.danger },
  overlay: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24, backgroundColor: "rgba(25, 16, 6, 0.6)" },
  dialog: { width: "100%", maxWidth: 400, maxHeight: "85%", flexGrow: 0, borderRadius: 24, backgroundColor: colors.surface },
  content: { padding: 24, gap: 10 },
  warning: { alignSelf: "center", padding: 14, borderRadius: 30, backgroundColor: "#ffe9e5" },
  question: { textAlign: "center", color: colors.ink, fontSize: 22, fontWeight: "800" },
  identity: { textAlign: "center", color: colors.cocoa, fontWeight: "700" },
  confirm: { marginTop: 10 },
  body: { textAlign: "center", lineHeight: 21, color: colors.cocoa }
});
