import { useTheme } from "react-native-paper";
import { night } from "@/hooks/useAppStyles";
import { usePageRefresh } from "@/hooks/usePageRefresh";
import { useState } from "react";
import { LinearGradient } from "expo-linear-gradient";
import { homePalette as palette } from "@/constants/theme";
import { ScrollView, StyleSheet } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { SafeAreaView } from "react-native-safe-area-context";

import { ErrorState, LoadingState } from "@/components/StateViews";
import { ZodiacSigns } from "@/components/horoscope_comp/ZodiacSigns";
import { horoscopePeriods, horoscopeSigns } from "@/components/horoscope_comp/constants";
import {
  getAstrologerMeta,
  getAstrologerPrediction,
  getDivineMeta,
  getDivinePrediction,
} from "@/components/horoscope_comp/helpers";
import { HoroscopeHeader } from "@/components/horoscope_comp/HoroscopeHeader";
import { HoroscopeHero } from "@/components/horoscope_comp/HoroscopeHero";
import { HoroscopePeriodPicker } from "@/components/horoscope_comp/HoroscopePeriodPicker";
import { PredictionPanel } from "@/components/horoscope_comp/PredictionPanel";
import { useStyles } from "@/components/horoscope_comp/styles";
import { useTranslation } from "@/context/LanguageContext";
import { getApiErrorMessage } from "@/services/apiClient";
import { getHoroscope, HoroscopePeriod, HoroscopeSign } from "@/services/horoscope.service";

export function HoroscopeScreen({ initialSign = "virgo", initialPeriod = "daily" }: { initialSign?: HoroscopeSign; initialPeriod?: HoroscopePeriod } = {}) {
  const styles = useStyles();
  const { dark } = useTheme();
  const { language, t } = useTranslation();
  const [selectedSign, setSelectedSign] = useState<HoroscopeSign>(initialSign);
  const [selectedPeriod, setSelectedPeriod] = useState<HoroscopePeriod>(initialPeriod);
  const selectedIndex = horoscopeSigns.findIndex(sign => sign.key === selectedSign);
  const selectedPeriodLabel = horoscopePeriods.find(period => period.key === selectedPeriod)?.label || "Daily horoscope";

  const horoscope = useQuery({
    queryKey: ["horoscope", selectedSign, selectedPeriod, language],
    queryFn: () => getHoroscope(selectedSign, selectedPeriod, language),
    staleTime: 0
  });

  const pageRefresh = usePageRefresh({ onRefresh: () => horoscope.refetch() });
  const astrology = horoscope.data?.astrology;
  const divine = horoscope.data?.divine?.data;
  const astrologerPrediction = getAstrologerPrediction(astrology);
  const divinePrediction = getDivinePrediction(divine, selectedPeriod);
  const prediction = divinePrediction || astrologerPrediction;
  const meta = getDivineMeta(divine) || getAstrologerMeta(astrology);

  return (
    <SafeAreaView style={styles.root} edges={["top", "left", "right"]}>
      <LinearGradient colors={dark ? night.background : palette.background} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.85 }} style={StyleSheet.absoluteFill} />
      <HoroscopeHeader />
      <ScrollView {...pageRefresh} style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <HoroscopePeriodPicker period={selectedPeriod} onSelectPeriod={setSelectedPeriod} />
        <ZodiacSigns selectedIndex={selectedIndex} onSelect={index => setSelectedSign(horoscopeSigns[index].key)} />
        <HoroscopeHero selectedIndex={selectedIndex} />

        {horoscope.isLoading ? (
          <LoadingState label="Loading horoscope" />
        ) : horoscope.isError ? (
          <ErrorState message={getApiErrorMessage(horoscope.error, "Unable to load horoscope")} onRetry={() => horoscope.refetch()} />
        ) : (
          <PredictionPanel
            key={`${selectedSign}-${selectedPeriod}-${language}`}
            title={t(selectedPeriodLabel)}
            meta={meta}
            prediction={prediction}
            colorCodes={divine?.special?.lucky_color_codes}
            percentages={divine?.special?.horoscope_percentage}
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
