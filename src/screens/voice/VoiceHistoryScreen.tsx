import { useState } from "react";
import { FlatList, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Button, Text } from "react-native-paper";
import { SafeAreaView } from "react-native-safe-area-context";

import { VoiceProfileAvatar } from "@/components/VoiceProfileAvatar";
import { EmptyState, ErrorState, LoadingState } from "@/components/StateViews";
import { colors, spacing } from "@/constants/theme";
import { useTranslation } from "@/context/LanguageContext";
import { useVoiceAppointments, useVoiceIdentity } from "@/hooks/useVoiceAppointments";
import { useAstrologers } from "@/hooks/useAstrologers";
import { getAstrologerClients } from "@/services/astrologer.service";
import { getVoicePeerProfile } from "@/utils/voiceProfile";
import { getApiErrorMessage } from "@/services/apiClient";
import { parseVoiceTimestamp } from "@/services/voice.service";

export function VoiceHistoryScreen({ showBack = true }: { showBack?: boolean }) {
  const { t } = useTranslation();
  const { signedIn, personId, isAstrologer } = useVoiceIdentity();
  const history = useVoiceAppointments(personId);
  const clients = useQuery({
    queryKey: ["astrologer-clients", personId],
    queryFn: getAstrologerClients,
    enabled: !!personId && isAstrologer
  });
  const astrologers = useAstrologers();
  const [refreshing, setRefreshing] = useState(false);

  async function refresh() {
    setRefreshing(true);
    try {
      await history.refetch();
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={showBack ? undefined : ["top", "left", "right"]}>
      <View style={styles.header}>
        {showBack ? <Button icon="arrow-left" onPress={() => {
          if (router.canGoBack()) router.back();
          else router.replace(isAstrologer ? "/astrologer" : "/astrologers");
        }}>{t("Back")}</Button> : null}
        <Text variant="titleLarge">{t("Call History")}</Text>
      </View>
      {!signedIn ? (
        <Button onPress={() => router.push("/(auth)/login")}>{t("Sign in to view call history")}</Button>
      ) : !personId ? (
        <EmptyState title="Profile unavailable" description="Your public profile ID is required to load call history." />
      ) : history.isLoading ? (
        <LoadingState label="Loading call history" />
      ) : history.isError && !history.data ? (
        <ErrorState message={getApiErrorMessage(history.error, "Unable to load call history")} onRetry={() => history.refetch()} />
      ) : (
        <FlatList
          data={history.data}
          keyExtractor={(item) => item.publicId}
          contentContainerStyle={styles.list}
          refreshing={refreshing}
          onRefresh={refresh}
          ListEmptyComponent={<EmptyState title="No voice appointments" description="Booked voice appointments will appear here." />}
          renderItem={({ item }) => {
            const status = item.status.toUpperCase();
            const canJoin = !item.endTime && ["ACCEPTED", "RINGING", "IN_PROGRESS"].includes(status);
            const canCallBack = ["MISSED", "NO_ANSWER", "UNANSWERED", "COMPLETED", "ENDED"].includes(status) ||
              (!!item.endTime && status === "ACCEPTED");
            const endedAt = new Date(parseVoiceTimestamp(item.endTime ?? undefined));
            const timestamp = new Date(parseVoiceTimestamp(item.startTime || item.createdDate));
            const peer = isAstrologer
              ? clients.data?.find((client) => client.publicId === item.clientPublicUuid)
              : astrologers.data?.find((astrologer) => astrologer.publicId === item.astrologerPublicUuid);
            const { name: peerName, image } = getVoicePeerProfile(item, isAstrologer, peer);
            const name = peerName || t(isAstrologer ? "Client voice call" : "Astrologer voice call");
            return (
              <View style={styles.card}>
                <View style={styles.profile}>
                  <VoiceProfileAvatar name={name} image={image} />
                  <Text variant="titleMedium" style={styles.profileName}>{name}</Text>
                </View>
                <Text>{t(status === "ACCEPTED" && item.endTime ? "Completed" : status.replace(/_/g, " "))}</Text>
                {!Number.isNaN(timestamp.getTime()) ? <Text>{timestamp.toLocaleString()}</Text> : null}
                {!Number.isNaN(endedAt.getTime()) ? <Text>{t("Ended")} · {endedAt.toLocaleString()}</Text> : null}
                {item.roomName && (canJoin || canCallBack) ? (
                  <Button mode="contained-tonal" icon="phone" onPress={() => {
                    if (!item.roomName) return;
                    router.navigate({ pathname: "/voice-call", params: {
                      room: item.roomName, name, image, invite: status === "ACCEPTED" && !item.endTime ? item.publicId : undefined
                    } });
                  }}>{t(canCallBack ? "Call Back" : isAstrologer ? "Join Call" : "Call Now")}</Button>
                ) : null}
              </View>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.cream },
  header: { flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.md },
  profile: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  profileName: { flex: 1 },
  list: { padding: spacing.md, gap: spacing.md },
  card: { borderRadius: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, padding: spacing.md, gap: spacing.sm }
});
