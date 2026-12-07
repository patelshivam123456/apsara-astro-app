import { useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { ActivityIndicator, Button, Text } from "react-native-paper";

import { homePalette as palette } from "@/constants/theme";
import { useTranslation } from "@/context/LanguageContext";
import { getHoroscope, type HoroscopePeriod } from "@/services/horoscope.service";
import { horoscopePeriods, horoscopeSigns } from "./constants";
import { getAstrologerPrediction, getDivinePrediction, toTitle } from "./helpers";

const rashiNames = ["Mesh", "Vrishabh", "Mithun", "Kark", "Singh", "Kanya", "Tula", "Vrishchik", "Dhanu", "Makar", "Kumbh", "Meen"];
const signDates = ["Mar 21 – Apr 19", "Apr 20 – May 20", "May 21 – Jun 20", "Jun 21 – Jul 22", "Jul 23 – Aug 22", "Aug 23 – Sep 22", "Sep 23 – Oct 22", "Oct 23 – Nov 21", "Nov 22 – Dec 21", "Dec 22 – Jan 19", "Jan 20 – Feb 18", "Feb 19 – Mar 20"];
const scoreFields = [
  { label: "Love", keys: ["love", "relationship", "personal"], color: "#EF416F" },
  { label: "Career", keys: ["career", "profession"], color: "#E5A500" },
  { label: "Health", keys: ["health"], color: "#008940" },
  { label: "Luck", keys: ["luck"], color: "#E87900" }
];

function readingText(value: unknown) {
  if (typeof value === "string" || typeof value === "number") return String(value).trim();
  if (Array.isArray(value)) return value.filter((item) => typeof item === "string" || typeof item === "number").join(", ");
  return "";
}

function getLuckDetail(value: unknown, pattern: RegExp) {
  if (!Array.isArray(value)) return "";
  for (const item of value) {
    if (typeof item !== "string") continue;
    const separator = item.indexOf(":");
    if (separator >= 0 && pattern.test(item.slice(0, separator))) {
      return item.slice(separator + 1).trim();
    }
  }
  return "";
}

function ZodiacPortrait({ index, size }: { index: number; size: number }) {
  return (
    <View style={[styles.portrait, { width: size + 4, height: size + 4, borderRadius: (size + 4) / 2 }]}>
      <Image
        source={require("@/assets/zodiac-portraits.webp")}
        resizeMode="stretch"
        style={{ position: "absolute", width: size * 4, height: size * 3, left: -(index % 4) * size, top: -Math.floor(index / 4) * size }}
      />
    </View>
  );
}

export function HomeHoroscope() {
  const { language, t } = useTranslation();
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [period, setPeriod] = useState<HoroscopePeriod>("daily");
  const sign = horoscopeSigns[selectedIndex];
  const periodLabel = t(toTitle(period));
  const horoscope = useQuery({
    queryKey: ["horoscope", sign.key, period, language],
    queryFn: () => getHoroscope(sign.key, period, language),
    staleTime: 5 * 60 * 1000
  });

  const divine = horoscope.data?.divine?.data;
  const astrology = horoscope.data?.astrology;
  const prediction = getDivinePrediction(divine, period) ?? getAstrologerPrediction(astrology);
  const summary = [prediction?.personal, prediction?.personal_prediction, prediction?.personalPrediction, prediction?.summary, prediction?.general, prediction?.prediction]
    .map(readingText).find(Boolean);
  const date = divine?.date || divine?.week || divine?.month || divine?.year ||
    (astrology && typeof astrology === "object" && (astrology.prediction_date || astrology.week_start_date || astrology.prediction_month || astrology.prediction_year));
  const luckyNumbers = readingText(prediction?.lucky_numbers ?? prediction?.luckyNumbers ?? prediction?.lucky_number)
    || getLuckDetail(prediction?.luck, /number|अंक|संख्या/iu);
  const luckyColor = readingText(divine?.special?.lucky_color_codes?.[0] ?? prediction?.lucky_colors ?? prediction?.lucky_color)
    || getLuckDetail(prediction?.luck, /colou?r|रंग/iu);
  const percentages = divine?.special?.horoscope_percentage;
  const scores = scoreFields.flatMap((item) => {
    const value = item.keys.map((key) => percentages?.[key]).find((score) => Number.isFinite(score));
    return value === undefined ? [] : [{ ...item, value: Math.max(0, Math.min(100, value)) }];
  });

  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.title}>
        {t("Your")} <Text style={styles.titleAccent}>{periodLabel}</Text> {t("Horoscope Reading")}
      </Text>

      <View style={styles.periods}>
        {horoscopePeriods.map(({ key }) => (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityState={{ selected: period === key }}
            onPress={() => setPeriod(key)}
            style={[styles.periodButton, period === key && styles.periodSelected]}
          >
            <Text numberOfLines={2} style={styles.periodLabel}>{t(toTitle(key))}</Text>
          </Pressable>
        ))}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.rail} contentContainerStyle={styles.signs}>
        {horoscopeSigns.map((item, index) => (
          <Pressable
            key={item.key}
            accessibilityRole="button"
            accessibilityState={{ selected: index === selectedIndex }}
            onPress={() => setSelectedIndex(index)}
            style={[styles.signTile, index === selectedIndex && styles.signSelected]}
          >
            <ZodiacPortrait index={index} size={42} />
            <Text style={styles.signName} numberOfLines={1}>{t(item.label)}</Text>
            <Text style={styles.rashi} numberOfLines={1}>{t(rashiNames[index])}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <View style={styles.card}>
        <View style={styles.readingHeader}>
          <ZodiacPortrait index={selectedIndex} size={52} />
          <View style={styles.signInfo}>
            <Text style={styles.readingTitle}>{t(sign.label)} <Text style={styles.rashi}>{t(rashiNames[selectedIndex])}</Text></Text>
            <Text style={styles.rashi}>{signDates[selectedIndex]}</Text>
          </View>
        </View>
        <Text style={styles.date}>{periodLabel}{date ? ` · ${date}` : ""}</Text>

        {horoscope.isPending ? (
          <ActivityIndicator accessibilityLabel={t("Loading horoscope")} color={palette.green} style={styles.loader} />
        ) : horoscope.isError && !horoscope.data ? (
          <View>
            <Text style={styles.readingText}>{t("Unable to load horoscope")}</Text>
            <Button compact textColor={palette.green} onPress={() => horoscope.refetch()}>{t("Try again")}</Button>
          </View>
        ) : (
          <>
            <Text style={styles.readingText} numberOfLines={5}>{summary || t("No horoscope details available")}</Text>
            {luckyNumbers || luckyColor ? (
              <View style={styles.luckRow}>
                {luckyNumbers ? <Text style={styles.rashi}>{t("Lucky Numbers")} <Text style={styles.luckValue}>{luckyNumbers}</Text></Text> : null}
                {luckyColor ? (
                  <View style={styles.colorDetail}>
                    <Text style={styles.rashi}>{t("Lucky colors")} <Text style={styles.luckValue}>{luckyColor}</Text></Text>
                    {/^#[0-9a-f]{6}$/i.test(luckyColor) ? <View style={[styles.swatch, { backgroundColor: luckyColor }]} /> : null}
                  </View>
                ) : null}
              </View>
            ) : null}
            {scores.length ? (
              <View style={styles.scores}>
                {scores.map(({ label, value, color }) => (
                  <View key={label} style={styles.score}>
                    <View style={styles.scoreLabels}>
                      <Text style={styles.signName}>{t(label)}</Text>
                      <Text style={styles.rashi}>{value}%</Text>
                    </View>
                    <View style={styles.track}>
                      <View style={[styles.fill, { backgroundColor: color, width: `${value}%` }]} />
                    </View>
                  </View>
                ))}
              </View>
            ) : null}
          </>
        )}

        <Button mode="contained" buttonColor="#FFAD3B" textColor={palette.ink} onPress={() => router.push({
          pathname: "/astrologer/my-horoscope",
          params: { sign: sign.key, period }
        })}>
          {t("Read my detailed horoscope")}
        </Button>
        <Button mode="outlined" textColor={palette.green} style={styles.secondaryButton} onPress={() => router.push("/astrologers")}>
          {t("Talk to a specialist")}
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 10 },
  title: { fontSize: 22, lineHeight: 27, color: palette.ink, fontWeight: "700" },
  titleAccent: { color: "#A74B00", fontWeight: "700" },
  periods: { flexDirection: "row", borderWidth: 1, borderColor: "#F1D886", borderRadius: 22, backgroundColor: palette.card, padding: 3 },
  periodButton: { flex: 1, minHeight: 38, justifyContent: "center", alignItems: "center", borderRadius: 18, paddingHorizontal: 2 },
  periodSelected: { backgroundColor: "#FFAD3B" },
  periodLabel: { color: palette.ink, fontSize: 12, fontWeight: "600", textAlign: "center" },
  rail: { marginHorizontal: -16 },
  signs: { gap: 8, paddingHorizontal: 16 },
  signTile: { width: 86, minHeight: 94, alignItems: "center", justifyContent: "center", gap: 3, borderRadius: 14, borderWidth: 1, borderColor: "#F1D886", backgroundColor: palette.card },
  signSelected: { backgroundColor: "#FFE4A3", borderColor: "#E87900" },
  portrait: { overflow: "hidden", borderWidth: 2, borderColor: "#F1D886", backgroundColor: "#FFE4A3" },
  signName: { color: palette.ink, fontSize: 12, fontWeight: "600" },
  rashi: { color: palette.muted, fontSize: 11, fontWeight: "400" },
  card: { gap: 10, padding: 14, borderRadius: 20, borderWidth: 1, borderColor: "#F1D886", backgroundColor: palette.card },
  readingHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  signInfo: { flex: 1, gap: 3 },
  readingTitle: { color: palette.ink, fontSize: 19, fontWeight: "700" },
  date: { alignSelf: "flex-start", paddingHorizontal: 9, paddingVertical: 4, borderRadius: 12, backgroundColor: "#FFF0CA", color: palette.ink, fontSize: 11 },
  readingText: { color: palette.ink, fontSize: 14, lineHeight: 20 },
  loader: { alignSelf: "flex-start", marginVertical: 8 },
  luckRow: { flexDirection: "row", flexWrap: "wrap", columnGap: 14, rowGap: 6 },
  luckValue: { color: palette.ink, fontWeight: "700" },
  colorDetail: { flexDirection: "row", alignItems: "center", gap: 5 },
  swatch: { width: 14, height: 14, borderRadius: 4, borderWidth: 1, borderColor: "#DFD4B8" },
  scores: { borderRadius: 12, borderWidth: 1, borderColor: "#F1D886", backgroundColor: "#FFFDF6", padding: 10, gap: 9 },
  score: { gap: 4 },
  scoreLabels: { flexDirection: "row", justifyContent: "space-between" },
  track: { height: 5, borderRadius: 3, backgroundColor: "#F6EBD1", overflow: "hidden" },
  fill: { height: "100%", borderRadius: 3 },
  secondaryButton: { borderColor: "#F1D886" }
});
