import { night } from "@/hooks/useAppStyles";
import { router } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Text, useTheme } from "react-native-paper";
import { Pressable, View } from "react-native";

import { LanguageSelector } from "@/components/LanguageSelector";
import { homePalette as palette } from "@/constants/theme";
import { useTranslation } from "@/context/LanguageContext";
import { useStyles } from "./styles";

export function HoroscopeHeader() {
  const styles = useStyles();
  const { dark } = useTheme();
  const { t } = useTranslation();

  return (
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel={t("Back")} style={styles.headerAction}
        onPress={() => router.canGoBack() ? router.back() : router.replace("/astrologer")}>
        <MaterialCommunityIcons name="arrow-left" size={26} color={dark ? night.ink : palette.ink} />
      </Pressable>
      <Text accessibilityRole="header" style={styles.headerTitle}>{t("My Horoscope")}</Text>
      <LanguageSelector compact />
    </View>
  );
}
