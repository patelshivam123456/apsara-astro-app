import { createAppStyles, night } from "@/hooks/useAppStyles";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Pressable, StyleSheet, View } from "react-native";
import { Text, useTheme } from "react-native-paper";
import { LanguageSelector } from "@/components/LanguageSelector";
import { homePalette as palette, spacing } from "@/constants/theme";
import { useTranslation } from "@/context/LanguageContext";

type Props = { title: string; onBack: () => void; home?: boolean };

export function HomePageHeader({ title, onBack, home }: Props) {
  const styles = useStyles();
  const { dark } = useTheme();
  const { t } = useTranslation();
  return (
    <>
      <LinearGradient colors={dark ? night.background : palette.background} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.85 }} style={StyleSheet.absoluteFill} />
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel={t(home ? "Home" : "Back")} style={styles.back} onPress={onBack}>
          <MaterialCommunityIcons name={home ? "home-outline" : "arrow-left"} size={26} color={dark ? night.ink : palette.ink} />
        </Pressable>
        <Text accessibilityRole="header" style={styles.heading}>{title}</Text>
        <LanguageSelector compact />
      </View>
    </>
  );
}

const useStyles = createAppStyles((dark) => StyleSheet.create({
  header: { minHeight: 56, paddingHorizontal: spacing.md, flexDirection: "row", alignItems: "center", gap: spacing.sm, zIndex: 2 },
  back: { width: 36, height: 44, justifyContent: "center", alignItems: "center" },
  heading: { flex: 1, color: dark ? night.ink : palette.ink, fontSize: 21, fontWeight: "500" }
}));
