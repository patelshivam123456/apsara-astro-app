import { ChatStartupError } from "@/services/chatStartup";
import { loadAgora } from "@/services/agora";
import type { ChatConnection, ChatSender } from "@/services/chatTransport";

export async function connectChat(events: ChatConnection): Promise<ChatSender | undefined> {
  const { signal, room, credentials } = events;
  const sdk = await loadAgora().catch(() => {
    throw new ChatStartupError("Chat requires the Apsra Astro app with Agora installed. Please update your app.");
  });
  const auth = await credentials();
  if (signal.aborted) return;
  const rtc = sdk.createAgoraRtcEngine();
  const profile = sdk.ChannelProfileType.ChannelProfileCommunication;
  let stream: number | undefined;
  const refresh = async () => {
    try {
      const next = await credentials();
      if (!signal.aborted && rtc.renewToken(next.token) !== 0) events.failed(new ChatStartupError("Unable to renew chat access."));
    } catch (error) {
      if (!signal.aborted) events.failed(error);
    }
  };
  const handler: import("react-native-agora").IRtcEngineEventHandler = {
    onJoinChannelSuccess: events.joined,
    onRejoinChannelSuccess: events.joined,
    onUserJoined: () => events.peer(true),
    onUserOffline: (_, _uid, reason) => {
      if (reason === sdk.UserOfflineReasonType.UserOfflineQuit) events.ended();
      else events.peer(false);
    },
    onConnectionStateChanged: (_, state, reason) => {
      if (state === sdk.ConnectionStateType.ConnectionStateReconnecting) events.disconnected();
      if (state === sdk.ConnectionStateType.ConnectionStateFailed) {
        events.failed(new ChatStartupError(`Chat connection failed (Agora reason ${reason}).`));
      }
    },
    onTokenPrivilegeWillExpire: refresh,
    onRequestToken: refresh,
    onStreamMessage: (_, _uid, _stream, bytes) => events.receive(bytes)
  };
  signal.addEventListener("abort", () => {
    rtc.unregisterEventHandler(handler);
    rtc.leaveChannel();
    rtc.release();
  }, { once: true });
  const initialized = rtc.initialize({ appId: auth.appId, channelProfile: profile });
  if (initialized !== 0) throw new ChatStartupError(`Chat initialization failed (Agora ${initialized}).`);
  rtc.registerEventHandler(handler);
  const options = {
    channelProfile: profile,
    clientRoleType: sdk.ClientRoleType.ClientRoleBroadcaster,
    publishMicrophoneTrack: false, publishCameraTrack: false,
    autoSubscribeAudio: false, autoSubscribeVideo: false, enableAudioRecordingOrPlayout: false
  };
  const result = auth.account
    ? rtc.joinChannelWithUserAccount(auth.token, room, auth.account, options)
    : rtc.joinChannel(auth.token, room, auth.uid, options);
  if (result !== 0) throw new ChatStartupError(`Unable to join chat (Agora ${result}).`);
  return async (payload) => {
    if (signal.aborted) throw new Error("Chat closed.");
    stream ??= rtc.createDataStream({ ordered: true, syncWithAudio: false });
    if (stream == null || stream < 0 || rtc.sendStreamMessage(stream, payload, payload.length) !== 0) {
      throw new Error("Unable to send message.");
    }
  };
}
