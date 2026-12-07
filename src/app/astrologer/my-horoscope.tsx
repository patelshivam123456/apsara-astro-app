import { useLocalSearchParams } from "expo-router";

import { horoscopePeriods, horoscopeSigns } from "@/components/horoscope_comp/constants";
import { HoroscopeScreen } from "@/screens/client/HoroscopeScreen";

export default function AstrologerMyHoroscope() {
  const { sign, period } = useLocalSearchParams<{ sign?: string; period?: string }>();
  const initialSign = horoscopeSigns.find(({ key }) => key === sign)?.key;
  const initialPeriod = horoscopePeriods.find(({ key }) => key === period)?.key;
  return <HoroscopeScreen key={`${initialSign}-${initialPeriod}`} initialSign={initialSign} initialPeriod={initialPeriod} />;
}
