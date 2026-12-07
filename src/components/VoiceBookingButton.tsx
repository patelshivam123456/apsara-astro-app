import { useRef } from "react";
import { Alert, StyleSheet, type GestureResponderEvent } from "react-native";
import { router } from "expo-router";
import { Button } from "react-native-paper";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { colors } from "@/constants/theme";
import { useTranslation } from "@/context/LanguageContext";
import { useVoiceIdentity, voiceHistoryKey } from "@/hooks/useVoiceAppointments";
import { getApiErrorMessage } from "@/services/apiClient";
import { bookVoiceAppointment, type VoiceAppointment } from "@/services/voice.service";

export function VoiceBookingButton({ astrologerId, name, image, appointment, card, style, contentStyle, labelStyle, buttonColor, textColor }: {
  astrologerId?: string;
  name: string;
  image?: string;
  appointment?: VoiceAppointment;
  card?: boolean;
  style?: React.ComponentProps<typeof Button>["style"];
  contentStyle?: React.ComponentProps<typeof Button>["contentStyle"];
  buttonColor?: string;
  textColor?: string;
  labelStyle?: React.ComponentProps<typeof Button>["labelStyle"];
}) {
  const { t } = useTranslation();
  const { signedIn, personId, isAstrologer } = useVoiceIdentity();
  const queryClient = useQueryClient();
  const busy = useRef(false);
  const mutationKey = ["book-voice", personId, astrologerId];
  const booking = useMutation({
    mutationKey,
    mutationFn: ({ astrologer, client }: { astrologer: string; client: string }) => bookVoiceAppointment(astrologer, client),
    onSuccess: async (booked) => {
      const key = voiceHistoryKey(booked.clientPublicUuid);
      await queryClient.cancelQueries({ queryKey: key });
      queryClient.setQueryData<VoiceAppointment[]>(key, (current) => [
        booked,
        ...(current || []).filter((item) => item.publicId !== booked.publicId)
      ]);
    }
  });
  const latest = appointment ?? booking.data;
  const booked = latest?.clientPublicUuid === personId && latest.astrologerPublicUuid === astrologerId ? latest : undefined;
  const status = booked?.status.toUpperCase();
  const callReady = !!booked?.roomName && !booked.endTime && ["ACCEPTED", "RINGING", "IN_PROGRESS"].includes(status || "");
  const bookingPending = !booked?.endTime && (status === "PENDING" || status === "REQUESTED");

  async function handlePress(event: GestureResponderEvent) {
    event.stopPropagation();
    if (busy.current || !astrologerId || bookingPending || queryClient.isMutating({ mutationKey, exact: true })) return;
    if (!signedIn) {
      router.push({ pathname: "/(auth)/login", params: { mode: "client" } });
      return;
    }
    if (!personId) {
      Alert.alert(t("Voice Call"), t("Your public profile ID is unavailable. Sign in again and try once more."));
      return;
    }
    if (callReady && booked.roomName) {
      router.navigate({ pathname: "/voice-call", params: { room: booked.roomName, name, image, invite: booked.publicId } });
      return;
    }
    busy.current = true;
    try {
      await booking.mutateAsync({ astrologer: astrologerId, client: personId });
    } catch (error) {
      Alert.alert(t("Unable to book a slot"), t(getApiErrorMessage(error)));
    } finally {
      busy.current = false;
    }
  }

  if (isAstrologer && signedIn) return null;
  return (
    <Button
      mode={card ? (callReady || buttonColor ? "contained" : "outlined") : "contained-tonal"}
      icon={callReady ? "phone" : "calendar-plus"}
      compact
      style={[card && styles.cardButton, style]}
      contentStyle={[card && styles.cardButtonContent, contentStyle]}
      labelStyle={[card && styles.cardButtonLabel, labelStyle]}
      buttonColor={buttonColor ?? (card ? (callReady ? "#22643a" : "#fff7e4") : undefined)}
      textColor={textColor ?? (card ? (callReady ? "#fff" : colors.cocoa) : undefined)}
      loading={booking.isPending}
      disabled={booking.isPending || bookingPending || !astrologerId}
      onPress={handlePress}
    >
      {t(callReady ? "Call Now" : bookingPending ? "Booking Pending" : "Book Slot")}
    </Button>
  );
}

const styles = StyleSheet.create({
  cardButton: { alignSelf: "stretch", borderRadius: 8, borderColor: "#e0c88b" },
  cardButtonContent: { minHeight: 44 },
  cardButtonLabel: { fontSize: 12, lineHeight: 16, fontWeight: "700", marginHorizontal: 6 }
});
