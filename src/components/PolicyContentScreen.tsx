import { createAppStyles, night } from "@/hooks/useAppStyles";
import { Image, ScrollView, StyleSheet, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Text, useTheme } from "react-native-paper";

import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { HomePageHeader } from "@/components/HomePageHeader";
import { usePageRefresh } from "@/hooks/usePageRefresh";
import { homePalette as palette } from "@/constants/theme";
import { useDrawerTranslation } from "@/context/useDrawerTranslation";
import { useHomeBack } from "@/hooks/useHomeBack";

type PolicySection = {
  title: string;
  body: string;
};

type Props = {
  title: string;
  subtitle: string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  lastUpdated?: string;
  sections: PolicySection[];
};

export function PolicyContentScreen({ icon, lastUpdated = "Last updated: September 2026", sections, subtitle, title }: Props) {
  const styles = useStyles();
  const { dark } = useTheme();
  const { t } = useDrawerTranslation();
  const goHome = useHomeBack();
  const refresh = usePageRefresh();
  return (
    <SafeAreaView style={styles.root}>
      <HomePageHeader title={t(title)} onBack={goHome} />
      <ScrollView {...refresh} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <LinearGradient colors={dark ? night.banner : ["#F6D605", "#FAE244", "#FCE865"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.5 }} style={styles.hero}>
          <Image accessible={false} source={require("@/assets/home-banner-zodiac.png")} style={styles.zodiac} />
          <View style={styles.meta}>
            <MaterialCommunityIcons name={icon} size={24} color={dark ? night.ink : palette.ink} />
            <Text style={styles.updated}>{t(lastUpdated)}</Text>
          </View>
          <Text style={styles.subtitle}>{t(subtitle)}</Text>
        </LinearGradient>
        <View style={styles.sheet}>
          {sections.map((section, index) => (
            <View key={section.title} style={[styles.section, index > 0 && styles.divider]}>
              <View style={styles.meta}>
                <Text style={styles.number}>{String(index + 1).padStart(2, "0")}</Text>
                <Text accessibilityRole="header" style={styles.sectionTitle}>{t(section.title)}</Text>
              </View>
              <Text selectable style={styles.body}>{t(section.body)}</Text>
            </View>
          ))}
        </View>
        <View style={styles.note}>
          <MaterialCommunityIcons name="shield-check" size={20} color={dark ? night.green : palette.green} />
          <Text style={styles.noteText}>{t("Apsara Astro is built to support thoughtful spiritual guidance. For urgent medical, legal, financial, or safety matters, please contact a qualified professional or emergency service.")}</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const useStyles = createAppStyles((dark) => StyleSheet.create({
  root: { flex: 1, backgroundColor: dark ? night.background[0] : palette.background[0] },
  content: { padding: 16, gap: 16, paddingBottom: 36, width: "100%", maxWidth: 760, alignSelf: "center" },
  hero: { borderRadius: 20, overflow: "hidden", padding: 20, gap: 12 },
  zodiac: { position: "absolute", width: 300, height: 200, right: -94, top: -20, opacity: 0.23 },
  meta: { flexDirection: "row", alignItems: "center", gap: 10 },
  updated: { color: dark ? night.gold : "#514617", fontSize: 13, flex: 1 },
  subtitle: { color: dark ? night.ink : palette.ink, fontSize: 17, lineHeight: 25, fontWeight: "400" },
  sheet: { backgroundColor: dark ? night.surface : "#fff", borderRadius: 20, paddingHorizontal: 18, borderWidth: 1, borderColor: dark ? night.border : "#EFE8C9" },
  section: { paddingVertical: 20, gap: 10 },
  divider: { borderTopWidth: 1, borderTopColor: dark ? night.border : "#F0EDDF" },
  number: { color: dark ? night.ink : "#17663D", backgroundColor: dark ? night.positive : "#EAF7EB", fontSize: 13, lineHeight: 28, width: 32, textAlign: "center", borderRadius: 9, overflow: "hidden" },
  sectionTitle: { flex: 1, color: dark ? night.ink : palette.ink, fontSize: 18, fontWeight: "500", lineHeight: 24 },
  body: { color: dark ? night.ink : "#484841", fontSize: 15, lineHeight: 24, fontWeight: "400" },
  note: { flexDirection: "row", gap: 10, paddingHorizontal: 4 },
  noteText: { flex: 1, color: dark ? night.ink : "#52554A", fontSize: 13, lineHeight: 20 }
}));
