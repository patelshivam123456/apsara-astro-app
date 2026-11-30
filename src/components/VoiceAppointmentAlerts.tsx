import { useEffect, useState } from "react";
import { AppState, StyleSheet, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { createAudioPlayer } from "expo-audio";
import { router, usePathname } from "expo-router";
import { Button, Dialog, Portal, Text } from "react-native-paper";

import { VoiceProfileAvatar } from "@/components/VoiceProfileAvatar";
import { spacing } from "@/constants/theme";
import { useTranslation } from "@/context/LanguageContext";
import { useAstrologers } from "@/hooks/useAstrologers";
import { useVoiceAppointments, useVoiceIdentity } from "@/hooks/useVoiceAppointments";
import { getAstrologerClients } from "@/services/astrologer.service";
import { listenForVoiceInvitations, parseVoiceTimestamp, type VoiceAppointment } from "@/services/voice.service";
import { getVoicePeerProfile } from "@/utils/voiceProfile";

export function VoiceAppointmentAlerts() {
  const { personId, isAstrologer } = useVoiceIdentity();
  return <AppointmentAlert key={personId} personId={personId} isAstrologer={isAstrologer} />;
}

function AppointmentAlert({ personId, isAstrologer }: { personId: string; isAstrologer: boolean }) {
  const { t } = useTranslation();
  const pathname = usePathname();
  const [foreground, setForeground] = useState(() => AppState.currentState === "active");
  const { data, dataUpdatedAt, refetch } = useVoiceAppointments(personId, foreground);
  const [seen, setSeen] = useState(() => new Set<string>());
  const [invites, setInvites] = useState<VoiceAppointment[]>([]);
  const [dismissedInvites, setDismissedInvites] = useState(() => new Set<string>());

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => setForeground(state === "active"));
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (foreground && personId) void refetch();
  }, [foreground, personId, refetch]);

  useEffect(() => {
    if (!foreground || !personId) return;
    const controller = new AbortController();
    let retry: ReturnType<typeof setTimeout>;
    let retryDelay = 3000;

    async function connect() {
      try {
        await listenForVoiceInvitations(isAstrologer ? "astrologer" : "client", controller.signal, (snapshot) => {
          retryDelay = 3000;
          setInvites(snapshot);
          setDismissedInvites((current) => new Set(
            snapshot.filter((item) => current.has(item.publicId)).map((item) => item.publicId)
          ));
        });
      } catch {
        // Reconnect when the stream fails or closes.
      }
      if (controller.signal.aborted) return;
      setInvites([]);
      retry = setTimeout(connect, retryDelay);
      retryDelay = Math.min(retryDelay * 2, 30_000);
    }

    void connect();
    return () => {
      controller.abort();
      clearTimeout(retry);
      setInvites([]);
    };
  }, [foreground, isAstrologer, personId]);

  const incoming = invites.find((item) => item.roomName
    && (isAstrologer ? item.astrologerPublicUuid : item.clientPublicUuid) === personId
    && !dismissedInvites.has(item.publicId));
  const appointment = foreground && personId && pathname !== "/voice-call" ? incoming ?? data?.find((item) => {
    const status = item.status.toUpperCase();
    if (!item.roomName || item.endTime || seen.has(`${item.publicId}:${status}`)) return false;
    if (status === "RINGING") return true;
    const age = dataUpdatedAt - parseVoiceTimestamp(item.createdDate || item.startTime);
    return isAstrologer && status === "ACCEPTED" && age >= -30_000 && age < 120_000;
  }) : undefined;

  const clients = useQuery({
    queryKey: ["astrologer-clients", personId],
    queryFn: getAstrologerClients,
    enabled: !!appointment && isAstrologer
  });
  const astrologers = useAstrologers(!!appointment && !isAstrologer);
  if (!appointment?.roomName) return null;

  const status = appointment === incoming ? "RINGING" : appointment.status.toUpperCase();
  const ringing = status === "RINGING";
  const peer = isAstrologer
    ? clients.data?.find((item) => item.publicId === appointment.clientPublicUuid)
    : astrologers.data?.find((item) => item.publicId === appointment.astrologerPublicUuid);
  const profile = getVoicePeerProfile(appointment, isAstrologer, peer);
  const name = (ringing ? appointment.callerName : undefined) || profile.name || t(isAstrologer ? "Client" : "Astrologer");
  const room = appointment.roomName;
  const dismiss = () => {
    if (appointment === incoming) {
      setDismissedInvites((current) => new Set(current).add(appointment.publicId));
    }
    setSeen((current) => new Set(current)
      .add(`${appointment.publicId}:${status}`)
      .add(`${appointment.publicId}:${appointment.status.toUpperCase()}`));
  };

  return (
    <Portal>
      {ringing && <IncomingRingtone key={appointment.publicId} />}
      <Dialog visible dismissable={false}>
        <Dialog.Title>{t(ringing ? "Incoming voice call" : "New voice appointment")}</Dialog.Title>
        <Dialog.Content>
          <View style={styles.profile}>
            <VoiceProfileAvatar name={name} image={profile.image} size={60} />
            <Text variant="titleMedium" style={styles.name}>{name}</Text>
          </View>
        </Dialog.Content>
        <Dialog.Actions>
          <Button onPress={dismiss}>{t("Later")}</Button>
          <Button mode="contained" onPress={() => {
            dismiss();
            router.navigate({ pathname: "/voice-call", params: { room, name, image: profile.image } });
          }}>{t("Join Call")}</Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

function IncomingRingtone() {
  useEffect(() => {
    const player = createAudioPlayer(require("../assets/call-ring.wav"));
    player.loop = true;
    player.play();
    return () => {
      player.pause();
      player.remove();
    };
  }, []);

  return null;
}

const styles = StyleSheet.create({
  profile: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  name: { flex: 1 }
});
