import { createAppStyles, night } from "@/hooks/useAppStyles";
import { Pressable, StyleSheet, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Text, useTheme } from "react-native-paper";

import { Screen } from "@/components/Screen";
import { colors, spacing } from "@/constants/theme";
import { languages, useTranslation } from "@/context/LanguageContext";

export default function Language() {
  const styles = useStyles();
  const { dark } = useTheme();
  const { language, setLanguage, t } = useTranslation();

  return (
    <Screen>
      <View style={styles.hero}>
        <MaterialCommunityIcons name="translate" size={32} color={dark ? night.gold : colors.amber} />
        <Text variant="headlineSmall" style={styles.title} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.72}>{t("Language")}</Text>
        <Text style={styles.subtitle}>{t("Choose Language")}</Text>
      </View>
      {languages.map((item) => (
        <Pressable
          key={item.code}
          style={[styles.row, language === item.code && styles.rowActive]}
          onPress={() => setLanguage(item.code)}
        >
          <View style={styles.iconCircle}>
            <Text style={styles.code}>{item.code.toUpperCase()}</Text>
          </View>
          <View style={styles.languageCopy}>
            <Text style={styles.native}>{item.nativeLabel}</Text>
            <Text style={styles.label}>{item.label}</Text>
          </View>
          {language === item.code ? <MaterialCommunityIcons name="check-circle" size={22} color={dark ? night.green : colors.success} /> : null}
        </Pressable>
      ))}
    </Screen>
  );
}

const useStyles = createAppStyles((dark) => StyleSheet.create({
  hero: { backgroundColor: dark ? night.surface : colors.surface, borderWidth: 1, borderColor: dark ? night.border : colors.border, borderRadius: 8, padding: spacing.xl, gap: spacing.sm },
  title: { color: dark ? night.ink : colors.ink, lineHeight: 30 },
  subtitle: { color: dark ? night.muted : colors.cocoa, lineHeight: 22 },
  row: { minHeight: 64, flexDirection: "row", alignItems: "center", gap: spacing.md, borderWidth: 1, borderColor: dark ? night.border : colors.border, backgroundColor: dark ? night.surface : "#fff9ef", borderRadius: 8, padding: spacing.md },
  rowActive: { borderColor: dark ? night.border : colors.success, backgroundColor: dark ? night.positive : "#efffed" },
  iconCircle: { width: 42, height: 42, borderRadius: 21, backgroundColor: dark ? night.surface : "#fff", borderWidth: 1, borderColor: dark ? night.border : colors.border, alignItems: "center", justifyContent: "center" },
  code: { color: dark ? night.ink : colors.ink, fontSize: 12, fontWeight: "900" },
  languageCopy: { flex: 1 },
  native: { color: dark ? night.ink : colors.ink, fontSize: 16, fontWeight: "900" },
  label: { color: dark ? night.muted : colors.cocoa, fontSize: 12, marginTop: 2 }
}));
