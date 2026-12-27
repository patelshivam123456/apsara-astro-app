import { night } from "@/hooks/useAppStyles";
import { Image, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Text, useTheme } from "react-native-paper";

import { useTranslation } from "@/context/LanguageContext";
import { horoscopeSigns } from "./constants";
import { ZodiacPortrait, rashiNames, signDates } from "./ZodiacSigns";
import { useStyles } from "./styles";

export function HoroscopeHero({ selectedIndex }: { selectedIndex: number }) {
  const styles = useStyles();
  const { dark } = useTheme();
  const { t } = useTranslation();
  const sign = horoscopeSigns[selectedIndex];

  return (
    <LinearGradient colors={dark ? night.banner : ["#F6D605", "#FAE244", "#FCE865"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.5 }} style={styles.hero}>
      <Image accessible={false} source={require("@/assets/home-banner-zodiac.png")} resizeMode="contain" style={styles.zodiac} />
      <ZodiacPortrait index={selectedIndex} size={72} />
      <View style={styles.heroCopy}>
        <Text accessibilityRole="header" style={styles.heroTitle}>
          {t(sign.label)} <Text style={styles.rashi}>{t(rashiNames[selectedIndex])}</Text>
        </Text>
        <Text style={styles.heroSubtitle}>{signDates[selectedIndex]}</Text>
      </View>
    </LinearGradient>
  );
}
