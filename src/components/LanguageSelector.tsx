import { createAppStyles, night } from "@/hooks/useAppStyles";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Text, useTheme } from "react-native-paper";

import { colors, spacing } from "@/constants/theme";
import { useTranslation } from "@/context/LanguageContext";

export function LanguageSelector({ compact = false }: { compact?: boolean }) {
  const styles = useStyles();
  const { dark } = useTheme();
  const [open, setOpen] = useState(false);
  const { language, setLanguage, t, options } = useTranslation();
  const selected = options.find((item) => item.code === language) || options[0];

  return (
    <View style={styles.wrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t("Choose Language")}, ${selected.label}`}
        accessibilityState={{ expanded: open }}
        style={[styles.iconButton, compact && styles.compactButton]}
        onPress={() => setOpen((value) => !value)}
        hitSlop={compact ? undefined : 8}
      >
        <MaterialCommunityIcons name="translate" size={compact ? 19 : 21} color={dark ? night.ink : compact ? "#242424" : "#145c24"} />
        {compact ? (
          <MaterialCommunityIcons name={open ? "menu-up" : "menu-down"} size={16} color={dark ? night.ink : "#242424"} />
        ) : (
          <Text style={styles.shortCode}>{selected.code.toUpperCase()}</Text>
        )}
      </Pressable>
      {open ? (
        <View style={styles.menu}>
          <Text style={[styles.menuTitle, compact && styles.compactLabel]}>{t("Choose Language")}</Text>
          {options.map((item) => (
            <Pressable
              key={item.code}
              style={[styles.languageRow, language === item.code && styles.languageRowActive]}
              onPress={() => {
                setLanguage(item.code);
                setOpen(false);
              }}
            >
              <Text style={[styles.languageText, compact && styles.compactLabel, language === item.code && styles.languageTextActive]}>
                {item.label}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const useStyles = createAppStyles((dark) => StyleSheet.create({
  wrap: { position: "relative", zIndex: 30 },
  iconButton: { minWidth: 44, height: 32, borderRadius: 16, borderWidth: 1, borderColor: dark ? night.border : "#c8e7c7", backgroundColor: dark ? night.surface : "#fff", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 2, paddingHorizontal: 5 },
  compactLabel: { fontWeight: "500" },
  compactButton: { height: 44, minWidth: 42, paddingHorizontal: 0, borderWidth: 0, backgroundColor: "transparent", gap: 1 },
  shortCode: { color: dark ? night.green : "#145c24", fontSize: 12, fontWeight: "900" },
  menu: { position: "absolute", right: 0, top: 40, width: 190, borderRadius: 8, borderWidth: 1, borderColor: dark ? night.border : colors.border, backgroundColor: dark ? night.surface : "#fff", padding: spacing.sm, gap: 4, shadowColor: "#000", shadowOpacity: 0.22, shadowRadius: 5, elevation: 8 },
  menuTitle: { color: dark ? night.muted : colors.cocoa, fontSize: 12, fontWeight: "900", marginBottom: 2 },
  languageRow: { borderRadius: 6, paddingHorizontal: spacing.sm, paddingVertical: 7 },
  languageRowActive: { backgroundColor: dark ? night.positive : "#d9f6d8" },
  languageText: { color: dark ? night.ink : colors.ink, fontSize: 14, fontWeight: "900" },
  languageTextActive: { color: dark ? night.green : "#145c24" }
}));
