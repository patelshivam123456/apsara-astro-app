import type { ChatConnection, ChatSender } from "@/services/chatTransport";

export async function connectChat(events: ChatConnection): Promise<ChatSender | undefined> {
  const { room, credentials, signal } = events;
  const [{ default: AgoraRTC }, auth] = await Promise.all([import("agora-rtc-sdk-ng"), credentials()]);
  if (signal.aborted) return;
  const client = AgoraRTC.createClient({ mode: "rtc", codec: "vp8" });
  const refresh = async () => {
    try {
      const next = await credentials();
      if (!signal.aborted) await client.renewToken(next.token);
    } catch {
      if (!signal.aborted) events.failed();
    }
  };
  client.on("token-privilege-will-expire", refresh);
  client.on("token-privilege-did-expire", refresh);
  client.on("user-joined", () => events.peer(true));
  client.on("user-left", (_, reason) => {
    if (reason === "Quit") events.ended();
    else events.peer(false);
  });
  client.on("stream-message", (_, data) => events.receive(data));
  client.on("connection-state-change", (state, previous) => {
    if (state === "RECONNECTING") events.disconnected();
    if (state === "CONNECTED" && previous === "RECONNECTING") {
      events.peer(client.remoteUsers.length > 0);
      events.joined();
    }
    if (state === "DISCONNECTED") events.failed();
  });
  signal.addEventListener("abort", () => {
    client.removeAllListeners();
    void client.leave().catch(() => {});
  }, { once: true });
  await client.join(auth.appId, room, auth.token, auth.account ?? (auth.uid || null));
  if (signal.aborted) {
    await client.leave();
    return;
  }
  events.joined();
  events.peer(client.remoteUsers.length > 0);
  // The SDK exposes stream sending at runtime but omits it from IAgoraRTCClient.
  const sender = client as typeof client & {
    sendStreamMessage(options: { payload: Uint8Array; syncWithAudio: false }): Promise<void>;
  };
  return (payload) => sender.sendStreamMessage({ payload, syncWithAudio: false });
}
