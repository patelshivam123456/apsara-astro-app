import { createAppStyles, night } from "@/hooks/useAppStyles";
import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "react-native-paper";

import { homePalette as palette } from "@/constants/theme";
import { useTranslation } from "@/context/LanguageContext";
import type { HoroscopePeriod } from "@/services/horoscope.service";
import { horoscopePeriods } from "./constants";
import { toTitle } from "./helpers";

type Props = {
  period: HoroscopePeriod;
  onSelectPeriod: (period: HoroscopePeriod) => void;
};

export function HoroscopePeriodPicker({ period, onSelectPeriod }: Props) {
  const styles = useStyles();
  const { t } = useTranslation();
  return (
    <View style={styles.periods}>
      {horoscopePeriods.map(({ key }) => (
        <Pressable
          key={key}
          accessibilityRole="button"
          accessibilityState={{ selected: period === key }}
          onPress={() => onSelectPeriod(key)}
          style={[styles.periodButton, period === key && styles.periodSelected]}
        >
          <Text numberOfLines={2} style={styles.periodLabel}>{t(toTitle(key))}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const useStyles = createAppStyles((dark) => StyleSheet.create({
  periods: { flexDirection: "row", borderWidth: 1, borderColor: dark ? night.border : "#F1D886", borderRadius: 22, backgroundColor: dark ? night.raised : palette.card, padding: 3 },
  periodButton: { flex: 1, minHeight: 38, justifyContent: "center", alignItems: "center", borderRadius: 18, paddingHorizontal: 2 },
  periodSelected: { backgroundColor: dark ? night.raised : "#FFAD3B" },
  periodLabel: { color: dark ? night.ink : palette.ink, fontSize: 12, fontWeight: "600", textAlign: "center" },
}));
