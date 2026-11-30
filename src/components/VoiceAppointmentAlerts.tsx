import { useEffect, useRef, useState } from "react";
import { Alert, AppState } from "react-native";
import { router, usePathname } from "expo-router";

import { useTranslation } from "@/context/LanguageContext";
import { useVoiceAppointments, useVoiceIdentity } from "@/hooks/useVoiceAppointments";
import { parseVoiceTimestamp } from "@/services/voice.service";

export function VoiceAppointmentAlerts() {
  const { personId, isAstrologer } = useVoiceIdentity();
  const { t } = useTranslation();
  const pathname = usePathname();
  const [foreground, setForeground] = useState(() => AppState.currentState === "active");
  const { data, dataUpdatedAt, refetch } = useVoiceAppointments(personId, foreground);
  const alertOpen = useRef(false);
  const seen = useRef<Set<string>>(new Set());
  const seenPerson = useRef("");

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => setForeground(state === "active"));
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (foreground && personId) void refetch();
  }, [foreground, personId, refetch]);

  useEffect(() => {
    if (seenPerson.current !== personId) {
      seenPerson.current = personId;
      seen.current.clear();
    }
    if (!personId || !data || pathname === "/voice-call" || !foreground || alertOpen.current) return;
    const appointment = data.find((item) => {
      const status = item.status.toUpperCase();
      if (item.endTime || seen.current.has(`${item.publicId}:${status}`)) return false;
      if (status === "RINGING") return true;
      const age = Date.now() - parseVoiceTimestamp(item.createdDate || item.startTime);
      return isAstrologer && status === "ACCEPTED" && age >= -30_000 && age < 120_000;
    });
    if (!appointment) return;

    const status = appointment.status.toUpperCase();
    seen.current.add(`${appointment.publicId}:${status}`);
    const ringing = status === "RINGING";
    const name = t(isAstrologer ? "Client voice call" : "Astrologer voice call");
    alertOpen.current = true;
    Alert.alert(
      t(ringing ? "Incoming voice call" : "New voice appointment"),
      t(ringing ? "Join the voice call?" : "A client booked a voice appointment."),
      [
        { text: t("Later"), style: "cancel", onPress: () => { alertOpen.current = false; } },
        {
          text: t("Join Call"),
          onPress: () => {
            alertOpen.current = false;
            if (seenPerson.current === personId) {
              router.navigate({ pathname: "/voice-call", params: { room: appointment.roomName, name } });
            }
          }
        }
      ],
      { cancelable: false }
    );
  }, [data, dataUpdatedAt, foreground, isAstrologer, pathname, personId, t]);

  return null;
}
