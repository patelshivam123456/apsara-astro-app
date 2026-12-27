import { createAppStyles, night } from "@/hooks/useAppStyles";
import { useMemo } from "react";
import { Alert, Image, Pressable, ScrollView, StyleSheet, Switch, View } from "react-native";
import { router, usePathname } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Text, useTheme } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors, homePalette as palette } from "@/constants/theme";
import { useTranslation } from "@/context/LanguageContext";
import { useDrawerTranslation } from "@/context/useDrawerTranslation";
import { useWalletAccess } from "@/hooks/useWalletBalance";
import { selectOnline, useAuthStore } from "@/store/auth.store";

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

type DrawerItem = [label: string, icon: IconName, enabled: boolean, action: () => void];

const drawerItems: DrawerItem[] = [
  ["Home", "home", true, () => router.replace("/astrologer")],
  ["Appointments", "calendar-clock", true, () => router.push("/voice-history")],
  ["Call History", "phone", true, () => router.push("/call-history")],
  ["My Horoscope", "zodiac-aries", true, () => router.push("/astrologer/my-horoscope")],
  ["Numerology", "numeric", true, () => router.push("/astrologer/numerology")],
  ["Tarot Reading", "cards", false, () => {}],
  ["Vastu Consultation", "home-city", false, () => {}],
  ["Consultation with Palmist", "hand-front-right", false, () => {}],
  ["Consultation with Graphologist", "pencil", false, () => {}],
  ["Gift Card", "gift", false, () => {}],
  ["Subscription", "crown-outline", true, () => router.push("/subscription-plan")],
  ["Wallet", "wallet-outline", true, () => router.push("/wallet")],
  ["Subscription & Wallet History", "history", true, () => router.push("/wallet-history")],
  ["Order History", "clipboard-list", false, () => {}],
  ["Remedy", "flower", false, () => {}],
  ["Store", "shopping", false, () => {}],
  ["Customer Care", "headset", false, () => {}]
];

const drawerSupportItems: DrawerItem[] = [
  ["About Us", "information", true, () => router.push("/(drawer)/about-us")],
  ["Privacy Policy", "shield-lock", true, () => router.push("/(drawer)/privacy-policy")],
  ["Terms & Conditions", "file-document-check", true, () => router.push("/(drawer)/terms-and-conditions")],
  ["Setting", "cog", true, () => router.push("/(drawer)/settings")]
];

export function AstrologerSideDrawer({ visible, onClose, name }: { visible: boolean; onClose: () => void; name: string }) {
  const styles = useStyles();
  const { dark } = useTheme();
  const user = useAuthStore((state) => state.user);
  const roles = useAuthStore((state) => state.roles);
  const isLoggedIn = useAuthStore((state) => state.isLoggedIn);
  const walletAccess = useWalletAccess();
  const online = useAuthStore(selectOnline);
  const statusPending = useAuthStore((state) => state.statusPending);
  const setOnline = useAuthStore((state) => state.setOnline);
  const signOut = useAuthStore((state) => state.signOut);
  const { t } = useDrawerTranslation();
  const mobile = useMemo(() => {
    const profile = user as { mobileNo?: string; mobileNumber?: string; phone?: string } | null;
    return profile?.mobileNo || profile?.mobileNumber || profile?.phone || "";
  }, [user]);
  const initial = name.trim().charAt(0).toUpperCase() || "A";
  const profileRoute = roles.includes("ROLE_ASTROLOGER") ? "/astrologer/profile-me" : "/client-profile";

  const openProfile = () => {
    onClose();
    router.push(profileRoute as never);
  };

  const handleLogout = async () => {
    onClose();
    await signOut();
    router.replace({ pathname: "/(auth)/login", params: { mode: "astrologer" } });
  };

  if (!visible) return null;

  return (
    <View style={styles.drawerLayer}>
      <Pressable style={styles.drawerDim} onPress={onClose} accessibilityRole="button" accessibilityLabel={t("Close menu")} />
      <View style={styles.drawerPanel} accessibilityViewIsModal onAccessibilityEscape={onClose}>
        <LinearGradient colors={dark ? night.background : palette.background} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.85 }} style={StyleSheet.absoluteFill} />
        <View style={styles.drawerHeader}>
          <View style={styles.drawerLogoFrame}>
            <Image source={require("@/assets/apsra-astro-logo.png")} resizeMode="contain" style={styles.drawerLogo} />
          </View>
          <Text style={styles.drawerBrand} numberOfLines={1}>Apsra Astro</Text>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={t("Close menu")} style={styles.closeBtn}>
            <MaterialCommunityIcons name="close" size={21} color={dark ? night.ink : palette.ink} />
          </Pressable>
        </View>

        <ScrollView style={styles.drawerScroll} contentContainerStyle={styles.drawerContent} showsVerticalScrollIndicator={false}>
          {isLoggedIn ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("Edit Profile")}
              onPress={openProfile}
              style={({ pressed }) => [styles.drawerHead, pressed && styles.drawerPressed]}
            >
              <View style={styles.drawerAvatar}>
                <Text style={styles.drawerAvatarText}>{initial}</Text>
              </View>
              <View style={styles.drawerTitle}>
                <Text style={styles.drawerName} numberOfLines={2}>{name}</Text>
                {mobile ? <Text style={styles.phoneText} numberOfLines={1}>{mobile.startsWith("+") ? mobile : `+91 ${mobile}`}</Text> : null}
              </View>
              <MaterialCommunityIcons name="pencil-outline" size={18} color={dark ? night.green : palette.green} />
            </Pressable>
          ) : null}

          {isLoggedIn && roles.includes("ROLE_ASTROLOGER") ? (
            <View style={styles.drawerHead}>
              <MaterialCommunityIcons name="circle" size={14} color={online ? palette.green : "#888888"} />
              <View style={styles.drawerTitle}>
                <Text style={styles.drawerName}>{t(online ? "Online" : "Offline")}</Text>
              </View>
              <Switch
                accessibilityLabel={t("Availability")}
                value={online === true}
                disabled={statusPending}
                trackColor={{ true: palette.green }}
                onValueChange={(status) => setOnline(status).catch(() => {
                  Alert.alert(t("Availability"), t("Could not update availability. Please try again."));
                })}
              />
            </View>
          ) : null}

          <DrawerGroup title="Explore" items={walletAccess ? drawerItems : drawerItems.filter(([label]) => label !== "Wallet" && label !== "Subscription & Wallet History")} onClose={onClose} />
          <DrawerGroup title="Support & Settings" items={drawerSupportItems} onClose={onClose} />
        </ScrollView>

        <View style={styles.drawerFooter}>
          <Pressable
            accessibilityRole="button"
            style={({ pressed }) => [styles.drawerAccountButton, pressed && styles.drawerPressed]}
            onPress={isLoggedIn ? handleLogout : () => { onClose(); router.push("/(auth)/login"); }}
          >
            <MaterialCommunityIcons name={isLoggedIn ? "logout" : "login"} size={20} color={dark ? night.green : palette.green} />
            <Text style={styles.drawerAccountText}>{t(isLoggedIn ? "Logout" : "Login")}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

function DrawerGroup({ title, items, onClose }: { title: string; items: DrawerItem[]; onClose: () => void }) {
  const styles = useStyles();
  const { t } = useDrawerTranslation();
  return (
    <View style={styles.drawerGroup}>
      <Text accessibilityRole="header" style={styles.drawerGroupTitle}>{t(title)}</Text>
      {items.map(([label, icon, enabled, action]) => {
        const selected = label === "Home";
        return (
          <Pressable
            key={label}
            accessibilityRole="button"
            accessibilityState={{ disabled: !enabled, selected }}
            disabled={!enabled}
            onPress={() => { onClose(); action(); }}
            style={({ pressed }) => [styles.drawerItem, selected && styles.drawerItemSelected, pressed && styles.drawerPressed]}
          >
            <View style={[styles.drawerIcon, selected && styles.drawerIconSelected, !enabled && styles.drawerIconDisabled]}>
              <MaterialCommunityIcons name={icon} size={18} color={enabled ? palette.green : palette.muted} />
            </View>
            <Text style={[styles.drawerText, selected && styles.drawerTextSelected, !enabled && styles.drawerTextDisabled]} numberOfLines={2}>
              {t(label)}
            </Text>
            {enabled ? <MaterialCommunityIcons name="chevron-right" size={16} color={selected ? palette.green : palette.muted} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

type BottomNavProps = {
  active?: "home" | "chat" | "call" | "remedy" | "profile" | null;
  respectSafeArea?: boolean;
  homeDesign?: boolean;
};

export function AstrologerBottomNav({ active = "home", respectSafeArea = false, homeDesign = false }: BottomNavProps) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const bottomInset = respectSafeArea ? insets.bottom : 0;
  const { t } = useTranslation();
  const roles = useAuthStore((state) => state.roles);
  const profileRoute = roles.includes("ROLE_ASTROLOGER") ? "/astrologer/profile-me" : "/client-profile";

  const pathname = usePathname();
  function openDirectory(mode: "chat" | "call") {
    if (pathname === "/astrologers") router.setParams({ mode });
    else router.navigate({ pathname: "/astrologers", params: { mode } });
  }

  const items = (
    <>
      <NavItem homeDesign={homeDesign} icon="home" label={t("Home")} active={active === "home"} onPress={() => router.replace("/astrologer")} />
      <NavItem homeDesign={homeDesign} icon={homeDesign ? "chat-outline" : "chat"} label={t("Chat")} active={active === "chat"} onPress={roles.includes("ROLE_ASTROLOGER") ? undefined : () => openDirectory("chat")} />
      <NavItem homeDesign={homeDesign} icon={homeDesign ? "phone-outline" : "phone"} label={t("Call")} active={active === "call"} onPress={() => roles.includes("ROLE_ASTROLOGER") ? router.push("/voice-history") : openDirectory("call")} />
      <NavItem homeDesign={homeDesign} icon={homeDesign ? "flower-outline" : "flower"} label={t("Remedy")} active={active === "remedy"} />
      <NavItem homeDesign={homeDesign} icon={homeDesign ? "account-outline" : "account"} label={t("Profile")} active={active === "profile"} onPress={active === "profile" ? undefined : () => router.navigate(profileRoute)} />
    </>
  );

  return homeDesign ? (
    <View pointerEvents="box-none" style={[styles.homeNavPosition, { bottom: 8 + bottomInset }]}>
      <View style={[styles.navRow, styles.homeNav]}>{items}</View>
    </View>
  ) : (
    <View style={[styles.navRow, styles.bottomNav, { height: 56 + bottomInset, paddingBottom: bottomInset }]}>{items}</View>
  );
}

function NavItem({ icon, label, active, onPress, homeDesign }: { homeDesign: boolean; icon: IconName; label: string; active?: boolean; onPress?: () => void }) {
  const styles = useStyles();
  const { dark } = useTheme();
  const color = dark
    ? (active ? night.gold : night.muted)
    : homeDesign ? (active ? "#008940" : "rgba(102,102,102,0.65)") : (active ? colors.amber : colors.cocoa);

  return (
    <Pressable accessibilityRole="tab" accessibilityState={{ selected: active, disabled: !onPress }} disabled={!onPress} onPress={onPress} style={styles.navItem}>
      <MaterialCommunityIcons name={icon} size={18} color={color} />
      <Text style={[styles.navText, active && styles.navTextActive, homeDesign && styles.homeNavText, { color }]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7}>{label}</Text>
    </Pressable>
  );
}

const useStyles = createAppStyles((dark) => StyleSheet.create({
  drawerLayer: { ...StyleSheet.absoluteFill, flexDirection: "row", zIndex: 60 },
  drawerDim: { flex: 1, backgroundColor: "rgba(36,36,36,0.32)" },
  drawerPanel: { position: "absolute", left: 0, top: 0, bottom: 0, width: "86%", maxWidth: 330, borderTopRightRadius: 22, borderBottomRightRadius: 22, overflow: "hidden", backgroundColor: dark ? night.background[0] : palette.background[1] },
  drawerHeader: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 6 },
  drawerLogoFrame: { width: 38, height: 34, overflow: "hidden", alignItems: "center" },
  drawerLogo: { width: 46, height: 41 },
  drawerBrand: { flex: 1, color: dark ? night.gold : "#A74B00", fontSize: 16, fontWeight: "700", textTransform: "uppercase" },
  closeBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: dark ? night.raised : palette.card, alignItems: "center", justifyContent: "center" },
  drawerScroll: { flex: 1 },
  drawerContent: { paddingHorizontal: 14, paddingTop: 6, paddingBottom: 14, gap: 16 },
  drawerHead: { flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 16, borderWidth: 1, borderColor: dark ? night.border : "#F1D886", backgroundColor: dark ? night.raised : palette.card, padding: 10 },
  drawerAvatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: dark ? night.raised : "#F1D886", alignItems: "center", justifyContent: "center" },
  drawerAvatarText: { color: dark ? night.gold : "#621D16", fontSize: 19, fontWeight: "700" },
  drawerTitle: { flex: 1, minWidth: 0, gap: 2 },
  drawerName: { fontSize: 16, lineHeight: 20, color: dark ? night.ink : palette.ink, fontWeight: "700" },
  phoneText: { fontSize: 12, color: dark ? night.muted : palette.muted },
  drawerGroup: { gap: 3 },
  drawerGroupTitle: { fontSize: 12, fontWeight: "700", color: dark ? night.muted : palette.muted, paddingHorizontal: 6, paddingBottom: 4 },
  drawerItem: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 12, paddingHorizontal: 6, paddingVertical: 4 },
  drawerItemSelected: { backgroundColor: dark ? night.raised : "#EBF0E2" },
  drawerPressed: { opacity: 0.72 },
  drawerIcon: { width: 32, height: 32, borderRadius: 9, backgroundColor: dark ? night.surface : "#FFF0CA", alignItems: "center", justifyContent: "center" },
  drawerIconSelected: { backgroundColor: dark ? night.positive : "#DBE9D3" },
  drawerIconDisabled: { backgroundColor: dark ? night.raised : "#F2EEE2" },
  drawerText: { flex: 1, minWidth: 0, fontSize: 13, lineHeight: 17, color: dark ? night.ink : palette.ink, fontWeight: "600" },
  drawerTextSelected: { color: dark ? night.green : palette.green, fontWeight: "700" },
  drawerTextDisabled: { color: dark ? night.muted : palette.muted },
  drawerFooter: { paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: dark ? night.border : "#E9DCA7" },
  drawerAccountButton: { minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderWidth: 1, borderColor: dark ? night.border : "#C9DFC8", borderRadius: 12, backgroundColor: dark ? night.raised : "#F6FAF0" },
  drawerAccountText: { color: dark ? night.green : palette.green, fontSize: 14, fontWeight: "700" },
  navRow: { backgroundColor: dark ? night.surface : "#fff", flexDirection: "row", justifyContent: "space-around", alignItems: "center" },
  bottomNav: { position: "absolute", left: 0, right: 0, bottom: 0, minHeight: 64, borderTopWidth: 1, borderTopColor: dark ? night.border : "#efefef" },
  homeNavPosition: { position: "absolute", left: 0, right: 0, paddingHorizontal: 16, alignItems: "center" },
  homeNav: { width: "100%", maxWidth: 398, minHeight: 56, borderRadius: 14, shadowColor: "#000000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.12, shadowRadius: 8, elevation: 4 },
  homeNavText: { minHeight: 14, fontSize: 10 },
  navItem: { width: "20%", minHeight: 56, alignItems: "center", justifyContent: "center", gap: 3, paddingHorizontal: 2 },
  navText: { width: "100%", minHeight: 28, textAlign: "center", fontSize: 11, lineHeight: 13, color: dark ? night.muted : colors.cocoa, fontWeight: "700" },
  navTextActive: { color: dark ? night.gold : colors.amber, fontWeight: "900" }
}));
