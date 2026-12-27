import { createAppStyles, night } from "@/hooks/useAppStyles";
import { useState } from "react";
import { useVoiceCallStore } from "@/store/voiceCall.store";
import { Alert, FlatList, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, IconButton, SegmentedButtons, Text, useTheme } from "react-native-paper";
import { SafeAreaView } from "react-native-safe-area-context";

import { VoiceProfileAvatar } from "@/components/VoiceProfileAvatar";
import { EmptyState, ErrorState, LoadingState } from "@/components/StateViews";
import { colors, homePalette as palette, spacing } from "@/constants/theme";
import { useTranslation } from "@/context/LanguageContext";
import { useVoiceAppointments, useVoiceIdentity, voiceHistoryKey } from "@/hooks/useVoiceAppointments";
import { useAstrologers } from "@/hooks/useAstrologers";
import { getAstrologerClients } from "@/services/astrologer.service";
import { getVoicePeerProfile } from "@/utils/voiceProfile";
import { getApiErrorMessage } from "@/services/apiClient";
import { endVoiceAppointment, getVoiceCallHistory, parseVoiceTimestamp, type VoiceAppointment } from "@/services/voice.service";

export function VoiceHistoryScreen({ showBack = true, callHistory = false }: { showBack?: boolean; callHistory?: boolean }) {
  const styles = useStyles();
  const { dark } = useTheme();
  const { t } = useTranslation();
  const { signedIn, personId, isAstrologer } = useVoiceIdentity();
  const role = isAstrologer ? "astrologer" : "client";
  const [tab, setTab] = useState("DIRECT");
  const appointments = useVoiceAppointments(callHistory ? "" : personId);
  const calls = useQuery({
    queryKey: ["voice-call-history", role, personId],
    queryFn: ({ signal }) => getVoiceCallHistory(role, personId, signal),
    enabled: callHistory && !!personId
  });
  const history = callHistory ? calls : appointments;
  const clients = useQuery({
    queryKey: ["astrologer-clients", personId],
    queryFn: getAstrologerClients,
    enabled: !!personId && isAstrologer
  });
  const astrologers = useAstrologers();
  const queryClient = useQueryClient();
  const endAppointment = useMutation({
    mutationFn: (appointmentId: string) => endVoiceAppointment(personId, appointmentId),
    onSuccess: (_, id) => {
      const { session, close } = useVoiceCallStore.getState();
      if (session && (session.params.appointmentId || session.params.invite) === id) close(session);
      return queryClient.invalidateQueries({ queryKey: voiceHistoryKey(personId) });
    },
    onError: (error) => Alert.alert(t("Unable to end the call."), getApiErrorMessage(error))
  });

  const refresh = () => {
    if (personId && !history.isFetching) void history.refetch();
  };

  return (
    <SafeAreaView style={styles.safe} edges={showBack ? undefined : ["top", "left", "right"]}>
      <View style={styles.header}>
        {showBack ? <IconButton icon="arrow-left" accessibilityLabel={t("Back")} onPress={() => {
          if (router.canGoBack()) router.back();
          else router.replace(isAstrologer ? "/astrologer" : "/astrologers");
        }} /> : null}
        <Text variant="titleLarge" style={styles.title}>{t(callHistory ? "Call History" : "Appointments")}</Text>
        <Button mode="outlined" compact onPress={refresh} disabled={!personId || history.isFetching}>
          {t("Refresh")}
        </Button>
      </View>
      {!callHistory && signedIn && !!personId && (
        <SegmentedButtons
          style={styles.tabs}
          value={tab}
          onValueChange={setTab}
          theme={{ colors: { secondaryContainer: palette.green, onSecondaryContainer: "#fff", onSurface: dark ? night.ink : palette.ink, outline: dark ? night.border : palette.cardBorder } }}
          buttons={[
            { value: "DIRECT", label: t("Direct Call") },
            { value: "APPOINTMENT", label: t("Voice Appointment") }
          ]}
        />
      )}
      {!signedIn ? (
        <Button onPress={() => router.push("/(auth)/login")}>{t(callHistory ? "Sign in to view call history" : "Sign in to view appointments")}</Button>
      ) : !personId ? (
        <EmptyState title="Profile unavailable" description={callHistory ? "Your public profile ID is required to load call history." : "Your public profile ID is required to load appointments."} />
      ) : history.isLoading ? (
        <LoadingState label={callHistory ? "Loading call history" : "Loading appointments"} />
      ) : history.isError && !history.data ? (
        <ScrollView alwaysBounceVertical refreshControl={<RefreshControl refreshing={history.isRefetching} onRefresh={refresh} />}>
          <ErrorState message={getApiErrorMessage(history.error, callHistory ? "Unable to load call history" : "Unable to load appointments")} onRetry={() => history.refetch()} />
        </ScrollView>
      ) : (
        <FlatList alwaysBounceVertical
          key={callHistory ? "history" : tab}
          data={callHistory ? calls.data : appointments.data?.filter(item =>
            tab === "DIRECT" ? item.callType === "DIRECT" : item.callType !== "DIRECT"
          )}
          keyExtractor={(item) => item.publicId}
          contentContainerStyle={styles.list}
          refreshing={history.isRefetching}
          onRefresh={refresh}
          ListEmptyComponent={callHistory ? (
            <EmptyState title="No calls yet" description="Your call history will appear here." />
          ) : tab === "DIRECT" ? (
            <EmptyState title="No direct calls yet" description="Your direct calls will appear here." />
          ) : (
            <EmptyState title="No voice appointments" description="Booked voice appointments will appear here." />
          )}
          renderItem={({ item }) => {
            const status = item.status.toUpperCase();
            const canJoin = !item.endTime && ["ACCEPTED", "RINGING", "IN_PROGRESS"].includes(status);
            const canCallBack = ["MISSED", "NO_ANSWER", "UNANSWERED"].includes(status);
            const endedAt = parseVoiceTimestamp(item.endTime ?? undefined);
            const startedAt = parseVoiceTimestamp(item.startTime);
            const timestamp = parseVoiceTimestamp(item.startTime || item.createdDate);
            const completed = ["OVER", "COMPLETED", "ENDED", "FINISHED"].includes(status) || (!!item.endTime && status === "ACCEPTED");
            const waiting = ["PENDING", "REQUESTED", "RINGING"].includes(status);
            const inProgress = !item.endTime && ["IN_PROGRESS", "ACCEPTED"].includes(status);
            const statusLabel = completed ? "Completed" : inProgress ? "In Progress" : waiting ? "Waiting" : status.replace(/_/g, " ");
            const duration = Number.isFinite(startedAt) && endedAt >= startedAt
              ? Math.floor((endedAt - startedAt) / 1000)
              : undefined;
            const peer = isAstrologer
              ? clients.data?.find((client) => client.publicId === item.clientPublicUuid)
              : astrologers.data?.find((astrologer) => astrologer.publicId === item.astrologerPublicUuid);
            const { image } = getVoicePeerProfile(item, isAstrologer, peer);
            const embedded = isAstrologer ? item.client : item.astrologer;
            const recordedName = isAstrologer ? item.clientDisplayName : item.astrologerDisplayName;
            const displayName = (peer && "displayName" in peer && typeof peer.displayName === "string"
              ? peer.displayName.trim() : "") || embedded?.displayName?.trim() || recordedName?.trim();
            const name = displayName || t(isAstrologer ? "Client voice call" : "Astrologer voice call");
            return (
              <View style={styles.card}>
                <View style={styles.cardHeader}>
                  <Text style={styles.kind}>{t(callHistory ? "Voice Call" : item.callType === "DIRECT" ? "Direct Call" : "Voice Appointment")}</Text>
                  <Text style={[styles.badge, inProgress && styles.activeBadge, waiting && styles.waitingBadge]}>
                    {t(statusLabel)}
                  </Text>
                </View>
                <View style={styles.profile}>
                  <VoiceProfileAvatar name={name} image={image} />
                  <View style={styles.profileDetails}>
                    <Text variant="titleMedium" style={styles.value}>{name}</Text>
                    {callHistory && Number.isFinite(timestamp) && (
                      <Text style={styles.detail}>{new Date(timestamp).toLocaleString()}</Text>
                    )}
                  </View>
                </View>
                {callHistory ? (
                  <View style={styles.details}>
                    <View style={styles.detailRow}>
                      <Text style={styles.detail}>{t("Type")}</Text>
                      <Text style={styles.detailValue}>{t("Call")}</Text>
                    </View>
                    <View style={styles.detailRow}>
                      <Text style={styles.detail}>{t("Call ID")}</Text>
                      <Text selectable style={styles.detailValue}>{item.publicId}</Text>
                    </View>
                    {Number.isFinite(endedAt) && (
                      <View style={styles.detailRow}>
                        <Text style={styles.detail}>{t("Left at")}</Text>
                        <Text style={styles.detailValue}>{new Date(endedAt).toLocaleString()}</Text>
                      </View>
                    )}
                    {duration !== undefined && (
                      <View style={styles.detailRow}>
                        <Text style={styles.detail}>{t("Duration")}</Text>
                        <Text style={styles.detailValue}>{Math.floor(duration / 60)}:{String(duration % 60).padStart(2, "0")}</Text>
                      </View>
                    )}
                  </View>
                ) : (
                  <AppointmentDetails item={item} startedAt={startedAt} endedAt={endedAt} duration={duration} />
                )}
                {!callHistory && (canJoin || canCallBack) && <View style={styles.actions}>
                  {canJoin && (
                    <Button
                      mode="contained"
                      icon="phone-hangup"
                      buttonColor={colors.danger}
                      loading={endAppointment.isPending && endAppointment.variables === item.publicId}
                      disabled={endAppointment.isPending}
                      onPress={() => endAppointment.mutate(item.publicId)}
                    >
                      {t("End Call")}
                    </Button>
                  )}
                  {item.roomName && (canJoin || canCallBack) ? (
                    <Button mode="contained-tonal" icon="phone" disabled={endAppointment.isPending} onPress={() => {
                      if (!item.roomName) return;
                      router.navigate({ pathname: "/voice-call", params: {
                        room: item.roomName, name, image, appointmentId: item.publicId,
                        invite: status === "ACCEPTED" && !item.endTime ? item.publicId : undefined
                      } });
                    }}>{t(canCallBack ? "Call Back" : isAstrologer ? "Join Call" : "Call Now")}</Button>
                  ) : null}
                </View>}
              </View>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

const appointmentTime = new Intl.DateTimeFormat("en-IN", {
  day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", second: "2-digit", hour12: true
});

function AppointmentDetails({ item, startedAt, endedAt, duration }: {
  item: VoiceAppointment;
  startedAt: number;
  endedAt: number;
  duration?: number;
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const created = parseVoiceTimestamp(item.createdDate);
  const updated = parseVoiceTimestamp(item.lastModifiedDate);
  const rows = [
    ["Start", Number.isFinite(startedAt) ? appointmentTime.format(startedAt) : t("Not available")],
    ["End", Number.isFinite(endedAt) ? appointmentTime.format(endedAt) : t("Not available")]
  ];
  if (expanded) {
    if (duration !== undefined) rows.push(["Duration", `${Math.floor(duration / 60)} min ${duration % 60} sec`]);
    if (Number.isFinite(created)) rows.push(["Created", appointmentTime.format(created)]);
    if (Number.isFinite(updated)) rows.push(["Last updated", appointmentTime.format(updated)]);
    rows.push(["Appointment ID", item.publicId]);
  }

  return (
    <View style={styles.details}>
      {rows.map(([label, value]) => (
        <View key={label} style={styles.detailRow}>
          <Text style={styles.detail}>{t(label)}</Text>
          <Text selectable style={styles.detailValue}>{value}</Text>
        </View>
      ))}
      <Button compact mode="text" icon={expanded ? "chevron-up" : "chevron-down"}
        accessibilityState={{ expanded }} onPress={() => setExpanded(current => !current)}>
        {t(expanded ? "View Less" : "View More")}
      </Button>
    </View>
  );
}

const useStyles = createAppStyles((dark) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: dark ? night.background[0] : palette.background[2] },
  header: { flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.md, backgroundColor: dark ? night.background[0] : palette.background[1] },
  title: { flex: 1, color: dark ? night.ink : palette.ink, fontWeight: "700" },
  tabs: { marginHorizontal: spacing.md, marginTop: spacing.md, backgroundColor: dark ? night.raised : palette.card, borderRadius: 24 },
  list: { padding: spacing.md, gap: spacing.md },
  card: { borderRadius: 16, borderWidth: 1, borderColor: dark ? night.border : colors.border, backgroundColor: dark ? night.surface : colors.surface, padding: spacing.lg, gap: spacing.md, elevation: 2 },
  cardHeader: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingBottom: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: dark ? night.border : colors.border },
  kind: { flex: 1, color: dark ? night.gold : colors.amber, fontWeight: "700" },
  badge: { color: dark ? night.muted : colors.cocoa, backgroundColor: dark ? night.background[0] : colors.cream, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: 12, overflow: "hidden" },
  activeBadge: { color: dark ? night.green : palette.green, backgroundColor: dark ? night.positive : "#E6F5EC" },
  waitingBadge: { color: dark ? night.gold : colors.amber, backgroundColor: dark ? night.surface : "#FFF0CA" },
  profile: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  profileDetails: { flex: 1, gap: spacing.xs },
  details: { gap: spacing.xs },
  detailRow: { flexDirection: "row", gap: spacing.sm, justifyContent: "space-between" },
  detail: { color: dark ? night.muted : colors.cocoa },
  value: { flexShrink: 1, color: dark ? night.ink : palette.ink },
  detailValue: { flex: 1, textAlign: "right", color: dark ? night.ink : palette.ink },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }
}));
