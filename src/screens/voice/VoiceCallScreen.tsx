import { createAppStyles, night } from "@/hooks/useAppStyles";
import { usePageRefresh } from "@/hooks/usePageRefresh";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Platform, ScrollView, StyleSheet, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams, usePathname } from "expo-router";
import { Button, Text, useTheme } from "react-native-paper";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import type { IRtcEngine, IRtcEngineEventHandler } from "react-native-agora";

import { VoiceProfileAvatar } from "@/components/VoiceProfileAvatar";
import { colors, spacing } from "@/constants/theme";
import { useTranslation } from "@/context/LanguageContext";
import { useVoiceIdentity, voiceHistoryKey } from "@/hooks/useVoiceAppointments";
import { useVoiceCallStore, type VoiceCallParams, type VoiceCallSession } from "@/store/voiceCall.store";
import { loadAgora } from "@/services/agora";
import { getApiErrorMessage } from "@/services/apiClient";
import { endVoiceAppointment, getVoiceCredentials, updateVoiceInvitation } from "@/services/voice.service";

type CallState = "connecting" | "waiting" | "connected" | "reconnecting" | "ended" | "failed";

export function VoiceCallScreen() {
  const styles = useStyles();
  const { room, name, image, invite, appointmentId, direct } = useLocalSearchParams<VoiceCallParams>();
  const { personId } = useVoiceIdentity();
  useLayoutEffect(() => {
    useVoiceCallStore.getState().open({ personId, params: { room, name, image, invite, appointmentId, direct } });
  }, [personId, room, name, image, invite, appointmentId, direct]);
  return <View style={styles.safe} />;
}

// Keep the RTC engine mounted independently of the navigation stack.
export function VoiceCallHost() {
  const session = useVoiceCallStore(state => state.session);
  const { personId, isAstrologer } = useVoiceIdentity();
  const visible = usePathname() === "/voice-call";

  useEffect(() => {
    if (session && session.personId !== personId) useVoiceCallStore.getState().close(session);
  }, [session, personId]);

  if (!session || session.personId !== personId) return null;
  return <VoiceRoom session={session} visible={visible} role={isAstrologer ? "astrologer" : "client"} />;
}

function VoiceRoom({ session, visible, role }: {
  session: VoiceCallSession;
  visible: boolean;
  role: "client" | "astrologer";
}) {
  const styles = useStyles();
  const { dark } = useTheme();
  const { personId, params } = session;
  const { room, name, image, invite } = params;
  const appointmentId = params.appointmentId || invite;
  const direct = params.direct === "1";
  const insets = useSafeAreaInsets();
  const close = useVoiceCallStore(state => state.close);
  const visibleRef = useRef(visible);
  useLayoutEffect(() => { visibleRef.current = visible; }, [visible]);
  const pageRefresh = usePageRefresh({ queries: ["voice-appointments"] });
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const engineRef = useRef<IRtcEngine | null>(null);
  const [state, setState] = useState<CallState>("connecting");
  const [error, setError] = useState("");
  const ending = useRef(false);
  const [isEnding, setIsEnding] = useState(false);
  const [endError, setEndError] = useState("");
  const [inviteError, setInviteError] = useState(false);
  const [muted, setMuted] = useState(false);
  const [peerMuted, setPeerMuted] = useState(false);
  const [speakerOn, setSpeakerOn] = useState(false);
  const [speakerError, setSpeakerError] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now);

  const endRequest = useRef<Promise<void> | null>(null);
  const reportEnd = useCallback(() => {
    if (!personId || !appointmentId) {
      return Promise.reject(new Error("The voice appointment ID or your public profile ID is unavailable."));
    }
    endRequest.current ??= endVoiceAppointment(personId, appointmentId).then(() => {
      void queryClient.invalidateQueries({ queryKey: voiceHistoryKey(personId) });
    }).catch((cause) => {
      endRequest.current = null;
      throw cause;
    });
    return endRequest.current;
  }, [appointmentId, personId, queryClient]);

  useEffect(() => {
    const controller = new AbortController();
    let engine: IRtcEngine | undefined;
    let handler: IRtcEngineEventHandler | undefined;
    let localJoined = false;
    const peers = new Set<number>();
    const mutedPeers = new Set<number>();
    let joinedRoom = false;
    let connectedAt: number | null = null;
    let refreshing = false;
    let stopped = false;
    let timeout: ReturnType<typeof setTimeout> | undefined;

    let pendingInvite: Promise<void> | undefined;
    let inviteCleared = false;

    const clearInvite = () => {
      if (!invite || !pendingInvite || inviteCleared) return;
      inviteCleared = true;
      // Wait for POST so a late response cannot leave an invitation behind.
      void pendingInvite.then(
        () => updateVoiceInvitation("DELETE", invite, role),
        () => updateVoiceInvitation("DELETE", invite, role)
      ).catch(() => {});
    };

    const stop = () => {
      if (stopped) return;
      clearInvite();
      stopped = true;
      controller.abort();
      clearTimeout(timeout);
      if (joinedRoom) void queryClient.invalidateQueries({ queryKey: voiceHistoryKey(personId) });
      const activeEngine = engine;
      engine = undefined;
      engineRef.current = null;
      if (!activeEngine) return;
      try {
        if (handler) activeEngine.unregisterEventHandler(handler);
        activeEngine.leaveChannel();
      } catch {
        // Release the engine even if initialization or joining failed.
      }
      try {
        activeEngine.release();
      } catch {
        // The native engine may already have been released.
      }
    };

    const fail = (message: string) => {
      if (stopped) return;
      setError(message);
      setState("failed");
      stop();
    };

    const updateParticipants = () => {
      if (stopped || !localJoined) return;
      if (!peers.size) {
        setState("waiting");
        if (invite && !pendingInvite && connectedAt === null) {
          pendingInvite = updateVoiceInvitation("POST", invite, role);
          void pendingInvite.catch(() => {
            if (!stopped && connectedAt === null) setInviteError(true);
          });
        }
        return;
      }
      if (connectedAt === null) {
        clearTimeout(timeout);
        clearInvite();
        connectedAt = Date.now();
        setStartedAt(connectedAt);
        setNow(connectedAt);
      }
      setState("connected");
    };

    async function connect() {
      if (!personId || !room) {
        fail("A signed-in profile and a booked voice room are required.");
        return;
      }
      if (Platform.OS !== "ios" && Platform.OS !== "android") {
        fail("Voice calls are available in the Android and iOS apps.");
        return;
      }
      try {
        const directCredentials = direct ? await getVoiceCredentials(personId, room, controller.signal, true) : undefined;
        if (stopped) return;
        const { createAgoraRtcEngine, ChannelProfileType, ClientRoleType, ConnectionStateType, RemoteAudioStateReason } = await loadAgora();
        if (stopped) return;
        const { requestRecordingPermissionsAsync } = await import("expo-audio");
        const permission = await requestRecordingPermissionsAsync();
        if (stopped) return;
        if (!permission.granted) {
          fail("Allow microphone access to join the voice call.");
          return;
        }
        const credentials = directCredentials ?? await getVoiceCredentials(personId, room, controller.signal);
        if (stopped) return;
        const rtc = createAgoraRtcEngine();
        engine = rtc;
        const profile = ChannelProfileType.ChannelProfileCommunication;
        const initialized = rtc.initialize({ appId: credentials.appId, channelProfile: profile });
        if (initialized !== 0 || rtc.enableAudio() !== 0) {
          fail("The Agora audio engine could not start.");
          return;
        }

        const refreshToken = async () => {
          if (refreshing || stopped) return;
          refreshing = true;
          try {
            const next = await getVoiceCredentials(personId, room, controller.signal, direct);
            if (!stopped && rtc.renewToken(next.token) !== 0) fail("Unable to renew the voice call.");
          } catch {
            fail("Unable to renew the voice call.");
          } finally {
            refreshing = false;
          }
        };

        const updateRemoteMute = (uid: number, isMuted: boolean) => {
          if (stopped) return;
          if (isMuted) mutedPeers.add(uid);
          else mutedPeers.delete(uid);
          setPeerMuted(Array.from(peers).some((peer) => mutedPeers.has(peer)));
        };

        handler = {
          onJoinChannelSuccess: () => {
            if (stopped) return;
            joinedRoom = true;
            localJoined = true;
            setSpeakerOn(rtc.isSpeakerphoneEnabled());
            updateParticipants();
          },
          onRejoinChannelSuccess: () => {
            localJoined = true;
            updateParticipants();
          },
          onUserJoined: (_connection, uid) => {
            if (stopped) return;
            peers.add(uid);
            setPeerMuted(Array.from(peers).some((peer) => mutedPeers.has(peer)));
            updateParticipants();
          },
          onUserOffline: (_connection, uid) => {
            peers.delete(uid);
            updateRemoteMute(uid, false);
            if (stopped || peers.size || connectedAt === null) return;
            setNow(Date.now());
            setState("ended");
            void reportEnd().catch((cause) => {
              setEndError(getApiErrorMessage(cause, "Unable to record the end of the call."));
            });
            stop();
          },
          onUserMuteAudio: (_connection, uid, isMuted) => updateRemoteMute(uid, isMuted),
          onRemoteAudioStateChanged: (_connection, uid, _state, reason) => {
            if (reason === RemoteAudioStateReason.RemoteAudioReasonRemoteMuted) updateRemoteMute(uid, true);
            if (reason === RemoteAudioStateReason.RemoteAudioReasonRemoteUnmuted) updateRemoteMute(uid, false);
          },
          onAudioRoutingChanged: () => {
            if (!stopped) setSpeakerOn(rtc.isSpeakerphoneEnabled());
          },
          onTokenPrivilegeWillExpire: refreshToken,
          onRequestToken: refreshToken,
          onConnectionStateChanged: (_connection, connectionState) => {
            if (stopped) return;
            if (connectionState === ConnectionStateType.ConnectionStateReconnecting) {
              localJoined = false;
              setState("reconnecting");
            }
            if (connectionState === ConnectionStateType.ConnectionStateFailed) fail("Unable to connect to the voice room.");
          },
          onError: (code) => {
            if (connectedAt === null) fail(`Agora could not join the voice room (error ${code}).`);
          }
        };
        rtc.registerEventHandler(handler);
        engineRef.current = rtc;

        const options = {
          channelProfile: profile,
          clientRoleType: ClientRoleType.ClientRoleBroadcaster,
          publishMicrophoneTrack: true,
          publishCameraTrack: false,
          autoSubscribeAudio: true,
          autoSubscribeVideo: false
        };
        timeout = setTimeout(() => fail("No one joined the voice room. Try again from call history."), 60_000);
        const result = credentials.account
          ? rtc.joinChannelWithUserAccount(credentials.token, room, credentials.account, options)
          : rtc.joinChannel(credentials.token, room, credentials.uid, options);
        if (result !== 0) fail("Unable to join the voice room.");
      } catch (cause) {
        fail(getApiErrorMessage(cause, "Unable to start the voice call."));
      }
    }

    void connect();
    return stop;
  }, [direct, invite, personId, queryClient, reportEnd, role, room]);

  useEffect(() => {
    if (startedAt === null || (state !== "connected" && state !== "reconnecting")) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [startedAt, state]);

  const status: Record<CallState, string> = {
    connecting: "Connecting…",
    waiting: "Waiting for the other person to join…",
    connected: "Connected",
    reconnecting: "Reconnecting…",
    ended: "Call ended",
    failed: "Call unavailable"
  };
  const controlsEnabled = state === "connected" || state === "waiting";
  const finished = state === "failed" || state === "ended";
  const seconds = startedAt === null ? 0 : Math.max(0, Math.floor((now - startedAt) / 1000));

  useEffect(() => {
    if (!visible && (finished || startedAt === null)) close(session);
  }, [visible, finished, startedAt, close, session]);

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace("/voice-history");
  }

  async function leaveCall() {
    if (ending.current) return;

    if (!finished) {
      ending.current = true;
      setIsEnding(true);
      setEndError("");
      try {
        await reportEnd();
      } catch (cause) {
        setEndError(getApiErrorMessage(cause, "Unable to end the call."));
        return;
      } finally {
        ending.current = false;
        setIsEnding(false);
      }
    }

    if (useVoiceCallStore.getState().session !== session) return;
    close(session);
    if (visibleRef.current) goBack();
  }

  if (!visible) {
    if (finished || startedAt === null) return null;
    return (
      <Button mode="contained" icon="phone" buttonColor={colors.success}
        style={[styles.banner, { bottom: insets.bottom + 80 }]}
        onPress={() => router.navigate({ pathname: "/voice-call", params })}>
        {t("Return to call")} · {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
      </Button>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, StyleSheet.absoluteFill]}>
      {startedAt !== null && !finished && (
        <Button style={styles.minimize} icon="arrow-left" onPress={goBack}>{t("Back")}</Button>
      )}
      <ScrollView {...pageRefresh} contentContainerStyle={styles.content}>
        <VoiceProfileAvatar name={name || t("Voice Call")} image={image} size={86} />
        <Text variant="headlineSmall">{name || t("Voice Call")}</Text>
        <Text accessibilityLiveRegion="polite">{t(status[state])}</Text>
        {state === "connected" && peerMuted ? (
          <View style={styles.muteNotice} accessibilityLiveRegion="polite">
            <MaterialCommunityIcons name="microphone-off" size={16} color={dark ? night.muted : colors.cocoa} />
            <Text>{name ? `${name} · ${t("Microphone muted")}` : t("The other participant’s microphone is muted.")}</Text>
          </View>
        ) : null}
        {speakerError && controlsEnabled ? <Text style={styles.error}>{t("Unable to switch audio output.")}</Text> : null}
        {error ? <Text style={styles.error}>{t(error)}</Text> : null}
        {endError ? <Text style={styles.error}>{t(endError)}</Text> : null}
        {state === "waiting" && inviteError ? (
          <Text style={styles.error}>{t("Could not send the call notification. The other person can still join from their appointments.")}</Text>
        ) : null}
        {startedAt !== null ? (
          <Text variant="displaySmall">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</Text>
        ) : null}
        <View style={styles.actions}>
          {!finished ? <>
            <Button mode="outlined" icon={muted ? "microphone-off" : "microphone"} disabled={!controlsEnabled}
              onPress={() => {
                if (engineRef.current?.muteLocalAudioStream(!muted) === 0) setMuted(!muted);
              }}>
              {t(muted ? "Unmute" : "Mute")}
            </Button>
            <Button mode={speakerOn ? "contained-tonal" : "outlined"} icon={speakerOn ? "volume-high" : "volume-medium"}
              accessibilityState={{ selected: speakerOn }} disabled={!controlsEnabled} onPress={() => {
                const rtc = engineRef.current;
                if (!rtc) return;
                const result = rtc.setEnableSpeakerphone(!speakerOn);
                if (result === 0) setSpeakerOn(rtc.isSpeakerphoneEnabled());
                setSpeakerError(result !== 0);
              }}>
              {t(speakerOn ? "Speaker On" : "Speaker")}
            </Button>
          </> : null}
          <Button mode="contained" icon={finished ? "arrow-left" : "phone-hangup"} loading={isEnding} disabled={isEnding} onPress={leaveCall}>
            {t(finished ? "Back" : "End Call")}
          </Button>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const useStyles = createAppStyles((dark) => StyleSheet.create({
  banner: { position: "absolute", right: spacing.lg, elevation: 6 },
  minimize: { alignSelf: "flex-start", margin: spacing.sm },
  safe: { flex: 1, backgroundColor: dark ? night.background[0] : colors.cream },
  content: { flexGrow: 1, justifyContent: "center", alignItems: "center", padding: spacing.lg, gap: spacing.md },
  actions: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: spacing.sm, marginTop: spacing.md },
  muteNotice: { flexDirection: "row", alignItems: "center", gap: spacing.xs, paddingHorizontal: spacing.sm },
  error: { color: dark ? night.danger : colors.danger, textAlign: "center" }
}));
