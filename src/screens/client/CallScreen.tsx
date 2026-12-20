import { Redirect } from "expo-router";
import { useVoiceIdentity } from "@/hooks/useVoiceAppointments";
import { VoiceHistoryScreen } from "@/screens/voice/VoiceHistoryScreen";

export function CallScreen() {
  const { isAstrologer } = useVoiceIdentity();
  if (isAstrologer) return <VoiceHistoryScreen showBack={false} />;
  return <Redirect href={{ pathname: "/astrologers", params: { mode: "call" } }} />;
}
