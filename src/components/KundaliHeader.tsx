import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { Image, Pressable, StyleSheet, View } from "react-native";
import { Text } from "react-native-paper";

import { HomeToolIcon } from "@/components/HomeToolIcon";
import { LanguageSelector } from "@/components/LanguageSelector";
import { homePalette as palette, spacing } from "@/constants/theme";
import { useTranslation } from "@/context/LanguageContext";

export function KundaliHeader() {
  const { t } = useTranslation();
  return (
    <>
      <LinearGradient colors={palette.background} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.85 }} style={StyleSheet.absoluteFill} />
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel={t("Back")} style={styles.back}
          onPress={() => router.canGoBack() ? router.back() : router.replace("/astrologer")}>
          <MaterialCommunityIcons name="arrow-left" size={26} color={palette.ink} />
        </Pressable>
        <Text accessibilityRole="header" style={styles.heading}>{t("Kundali")}</Text>
        <LanguageSelector compact />
      </View>
    </>
  );
}

export function KundaliBanner({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <LinearGradient colors={["#F6D605", "#FAE244", "#FCE865"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.5 }} style={styles.banner}>
      <Image accessible={false} source={require("@/assets/home-banner-zodiac.png")} resizeMode="contain" style={styles.zodiac} />
      <View style={styles.copy}>
        <Text accessibilityRole="header" style={styles.title}>{title}</Text>
        {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
      </View>
      <LinearGradient colors={["#FFB52E", "#E87900"]} style={styles.icon}>
        <HomeToolIcon name="kundali" />
      </LinearGradient>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  header: { minHeight: 56, paddingHorizontal: spacing.md, flexDirection: "row", alignItems: "center", gap: spacing.sm, zIndex: 2 },
  back: { width: 36, height: 44, justifyContent: "center", alignItems: "center" },
  heading: { flex: 1, color: palette.ink, fontSize: 21, fontWeight: "700" },
  banner: { flexDirection: "row", alignItems: "center", gap: spacing.md, padding: 18, borderRadius: 24, overflow: "hidden" },
  zodiac: { position: "absolute", width: 260, height: 173, right: -50, top: -30, opacity: 0.5 },
  copy: { flex: 1, gap: 5 },
  title: { color: palette.ink, fontFamily: "serif", fontSize: 23, lineHeight: 29, fontWeight: "700" },
  subtitle: { color: "#514617", fontSize: 13, lineHeight: 19 },
  icon: { width: 60, height: 60, borderRadius: 30, alignItems: "center", justifyContent: "center" }
});
