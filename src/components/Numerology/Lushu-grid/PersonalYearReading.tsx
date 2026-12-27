import { night } from "@/hooks/useAppStyles";
import { View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Text, useTheme } from "react-native-paper";

import { useTranslation } from "@/context/LanguageContext";
import type { PersonalYearResponse } from "@/services/numerology.service";

import { personalYearNotes } from "./constants";
import { useStyles } from "./styles";
import { localizeDigitsInText } from "./utils";

export function PersonalYearReading({ reading }: { reading: PersonalYearResponse | null }) {
  const styles = useStyles();
  const { dark } = useTheme();
  const { language, t } = useTranslation();

  const value = reading?.personalYear;
  const badges = [
    { label: t("Personal Day"), number: reading?.personalDay },
    { label: t("Personal Month"), number: reading?.personalMonth },
    { label: t("Personal Year"), number: value }
  ];

  const lines = reading?.prediction?.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const points = lines?.length ? lines : personalYearNotes.map((note, index) =>
    index === 0 && value
      ? `${t("Your running personal year is")} ${localizeDigitsInText(value, language)}.`
      : t(note)
  );

  return (
    <View style={styles.readingBox}>
      <View style={styles.readingHeader}>
        <View style={styles.readingHeading}>
          <MaterialCommunityIcons name="star-four-points" size={20} color={dark ? night.ink : "#f5d68c"} />
          <Text accessibilityRole="header" style={styles.readingTitle}>{t("Personal Year reading")}</Text>
        </View>
        {reading && (
          <View style={styles.readingBadges}>
            {badges.map(({ label, number }) => (
              <View key={label} style={styles.readingBadge}>
                <Text style={styles.readingBadgeValue}>{localizeDigitsInText(number ?? "-", language)}</Text>
                <Text style={styles.readingBadgeLabel}>{label}</Text>
              </View>
            ))}
          </View>
        )}
      </View>
      <View style={styles.readingBody}>
        {points.map((point, index) => (
          <View key={index} style={styles.readingPoint}>
            <View style={styles.readingBullet} />
            <Text style={styles.readingText}>{point}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}
