import { createAppStyles, night } from "@/hooks/useAppStyles";
import { HomePageHeader } from "@/components/HomePageHeader";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { Image, StyleSheet, View } from "react-native";
import { Text, useTheme } from "react-native-paper";

import { HomeToolIcon } from "@/components/HomeToolIcon";
import { homePalette as palette, spacing } from "@/constants/theme";
import { useTranslation } from "@/context/LanguageContext";

export function KundaliHeader() {
  const { t } = useTranslation();
  return <HomePageHeader title={t("Kundali")} onBack={() => router.canGoBack() ? router.back() : router.replace("/astrologer")} />;
}

export function KundaliBanner({ title, subtitle }: { title: string; subtitle: string }) {
  const styles = useStyles();
  const { dark } = useTheme();
  return (
    <LinearGradient colors={dark ? night.banner : ["#F6D605", "#FAE244", "#FCE865"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.5 }} style={styles.banner}>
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

const useStyles = createAppStyles((dark) => StyleSheet.create({
  banner: { flexDirection: "row", alignItems: "center", gap: spacing.md, padding: 18, borderRadius: 24, overflow: "hidden" },
  zodiac: { position: "absolute", width: 260, height: 173, right: -50, top: -30, opacity: 0.5 },
  copy: { flex: 1, gap: 5 },
  title: { color: dark ? night.ink : palette.ink, fontFamily: "serif", fontSize: 23, lineHeight: 29, fontWeight: "700" },
  subtitle: { color: dark ? night.gold : "#514617", fontSize: 13, lineHeight: 19 },
  icon: { width: 60, height: 60, borderRadius: 30, alignItems: "center", justifyContent: "center" }
}));
