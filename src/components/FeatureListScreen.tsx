import { createAppStyles, night } from "@/hooks/useAppStyles";
import { StyleSheet, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Text, useTheme } from "react-native-paper";

import { Screen } from "@/components/Screen";
import { colors, spacing } from "@/constants/theme";
import { useTranslation } from "@/context/LanguageContext";

type Props = {
  title: string;
  subtitle: string;
  items: string[];
  icon?: keyof typeof MaterialCommunityIcons.glyphMap;
};

export function FeatureListScreen({ title, subtitle, items, icon = "star-four-points" }: Props) {
  const styles = useStyles();
  const { dark } = useTheme();
  const { t } = useTranslation();

  return (
    <Screen>
      <View style={styles.hero}>
        <MaterialCommunityIcons name={icon} size={32} color={dark ? night.gold : colors.amber} />
        <Text variant="headlineSmall" style={styles.title} numberOfLines={3} adjustsFontSizeToFit minimumFontScale={0.72}>{t(title)}</Text>
        <Text style={styles.subtitle}>{t(subtitle)}</Text>
      </View>
      {items.map((item) => (
        <View key={item} style={styles.row}>
          <MaterialCommunityIcons name="check-circle" size={20} color={dark ? night.green : colors.success} />
          <Text style={styles.rowText}>{t(item)}</Text>
        </View>
      ))}
    </Screen>
  );
}

const useStyles = createAppStyles((dark) => StyleSheet.create({
  hero: {
    backgroundColor: dark ? night.surface : colors.surface,
    borderWidth: 1,
    borderColor: dark ? night.border : colors.border,
    borderRadius: 8,
    padding: spacing.xl,
    gap: spacing.sm
  },
  subtitle: { color: dark ? night.muted : colors.cocoa, lineHeight: 22 },
  title: { color: dark ? night.ink : colors.ink, lineHeight: 30 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    borderWidth: 1,
    borderColor: dark ? night.border : colors.border,
    backgroundColor: dark ? night.surface : "#fff9ef",
    borderRadius: 8,
    padding: spacing.md
  },
  rowText: { flex: 1, minWidth: 0, color: dark ? night.ink : colors.ink, lineHeight: 20 }
}));
