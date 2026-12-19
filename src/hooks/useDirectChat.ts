import { useCallback, useEffect, useRef, useState } from "react";
import { skipToken, useQuery, useQueryClient } from "@tanstack/react-query";

import { useVoiceAppointments, useVoiceIdentity, voiceHistoryKey } from "@/hooks/useVoiceAppointments";
import { chatRequest, ChatStartupError } from "@/services/chatStartup";
import { connectChat } from "@/services/chatRoom";
import type { ChatSender } from "@/services/chatTransport";
import {
  acceptChat, chatStartKey, endVoiceAppointment, getVoiceCredentials, updateVoiceInvitation
} from "@/services/voice.service";

export type Message = { edited?: boolean; deleted?: boolean; receipt?: "delivered" | "seen"; id: string; text: string; mine: boolean; sentAt: number };
type Phase = "connecting" | "waiting" | "connected" | "reconnecting" | "ended";

function revise(items: Message[], id: string, mine: boolean, text: string | null) {
  return items.map((item) => {
    if (item.mine !== mine || item.id !== id || item.deleted) return item;
    return text === null
      ? { ...item, text: "", deleted: true, edited: false }
      : { ...item, text, edited: true };
  });
}

function encode(packet: object) {
  return new TextEncoder().encode(JSON.stringify(packet));
}

export function useDirectChat(appointmentId: string, room: string) {
  const { personId, isAstrologer } = useVoiceIdentity();
  const queryClient = useQueryClient();
  const { data: appointments } = useVoiceAppointments(personId);
  const appointment = appointments?.find((item) => item.publicId === appointmentId);
  const { data: acceptedAt } = useQuery<number>({ queryKey: chatStartKey(appointmentId), queryFn: skipToken });
  const [phase, setPhase] = useState<Phase>("connecting");
  const [startedAt, setStartedAt] = useState<number>();
  const [messages, setMessages] = useState<Message[]>([]);
  const [error, setError] = useState("");
  const [peerTyping, setPeerTyping] = useState(false);
  const seen = useRef(new Set<string>());
  const sender = useRef<ChatSender | undefined>(undefined);
  const typing = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const stopTyping = useCallback(() => {
    if (typing.current === undefined) return;
    clearInterval(typing.current);
    typing.current = undefined;
    void sender.current?.(encode({ type: "consultation-chat-typing", active: false })).catch(() => {});
  }, []);
  const notifyTyping = (text: string) => {
    if (!text.trim() || phase !== "connected") return stopTyping();
    if (typing.current !== undefined) return;
    // Refresh before the peer's 3.5 second expiry, even during pauses.
    const refresh = () => {
      void sender.current?.(encode({ type: "consultation-chat-typing", active: true })).catch(() => {});
    };
    refresh();
    typing.current = setInterval(refresh, 1500);
  };
  function deleteForMe(id: string, mine: boolean) {
    setMessages((items) => items.filter((item) => item.id !== id || item.mine !== mine));
  }
  const markSeen = useCallback((id: string) => {
    if (!sender.current || seen.current.has(id)) return;
    const sent = seen.current;
    sent.add(id);
    void sender.current(encode({ type: "consultation-chat-receipt", id, status: "seen" }))
      .catch(() => sent.delete(id));
  }, []);
  const session = useRef<{ cancel: () => void; remoteEnd: () => void; accepted: (at: number) => void } | null>(null);

  useEffect(() => {
    if (!personId || !appointmentId || !room) return;
    const controller = new AbortController();
    const { signal } = controller;
    let setupStarted = false;
    let joined = false;
    let peer = false;
    let accepting = false;
    let start: number | undefined;
    let invite: Promise<void> | undefined;
    let typingExpiry: ReturnType<typeof setTimeout> | undefined;
    function clearTyping() {
      clearTimeout(typingExpiry);
      setPeerTyping(false);
    }
    const received = new Set<string>();
    const deleted = new Set<string>();
    const timeout = setTimeout(() => finish(true, "No response. The chat request expired."), 120_000);

    function finish(notify: boolean, reason = "") {
      if (signal.aborted) return;
      clearTimeout(timeout);
      stopTyping();
      clearTimeout(typingExpiry);
      sender.current = undefined;
      controller.abort();
      setPhase("ended");
      setError(reason);
      // A fast cancellation must not leave a late POST visible to the recipient.
      if (invite) {
        const remove = () => updateVoiceInvitation("DELETE", appointmentId, "client");
        void invite.then(remove, remove).catch(() => {});
      }
      const refresh = () => queryClient.invalidateQueries({ queryKey: voiceHistoryKey(personId) });
      if (notify) {
        void endVoiceAppointment(personId, appointmentId).then(refresh, () => {
          setError(reason || "Disconnected. Could not confirm the session ended on the server.");
          void refresh();
        });
      } else void refresh();
    }

    const failed = (cause?: unknown) => {
      if (signal.aborted) return;
      const message = cause instanceof ChatStartupError ? cause.message : "Unable to join the chat room. Please try again.";
      finish(true, message);
    };

    function update() {
      if (signal.aborted) return;
      if (!joined || !peer) {
        clearTyping();
        stopTyping();
        setPhase(start ? "reconnecting" : joined ? "waiting" : "connecting");
        return;
      }
      if (start) {
        clearTimeout(timeout);
        setStartedAt(start);
        setPhase("connected");
      } else if (isAstrologer && !accepting) {
        accepting = true;
        void chatRequest("Chat acceptance", signal, () => acceptChat(appointmentId)).then((at) => {
          if (signal.aborted) return;
          start = at;
          update();
          // Also send over RTC so a reconnecting invitation stream cannot stall the client.
          void sender.current?.(encode({ type: "consultation-chat-start", startedAt: at })).catch(() => {});
        }, failed);
      }
    }

    function accepted(at: number) {
      if (isAstrologer || signal.aborted || start || !Number.isSafeInteger(at) || at <= 0) return;
      start = at;
      update();
    }

    session.current = { cancel: () => finish(true), remoteEnd: () => finish(false), accepted };
    const connect = async () => {
      if (signal.aborted) return;
      setupStarted = true;
      const sendPacket = await connectChat({
        room, signal,
        credentials: () => chatRequest("Chat credentials", signal, () => getVoiceCredentials(personId, room, signal, true)),
        joined: () => {
          if (signal.aborted) return;
          joined = true;
          if (!isAstrologer && !invite) {
            invite = chatRequest("Chat invitation", signal,
              () => updateVoiceInvitation("POST", appointmentId, "client", true),
              () => peer || !!start
            );
            // A lost HTTP response can arrive after the recipient already joined.
            void invite.catch((error) => {
              if (!peer && !start) failed(error);
            });
          }
          update();
        },
        peer: (present) => { peer = present; update(); },
        disconnected: () => { joined = false; update(); },
        ended: () => finish(false),
        failed,
        receive: (bytes) => {
          if (signal.aborted || bytes.length > 1024) return;
          try {
            const packet = JSON.parse(new TextDecoder().decode(bytes));
            if (packet?.type === "consultation-chat-start") return accepted(packet.startedAt);
            if (packet?.type === "consultation-chat-typing") {
              clearTimeout(typingExpiry);
              const active = joined && peer && packet.active === true;
              setPeerTyping(active);
              if (active) typingExpiry = setTimeout(clearTyping, 3500);
              return;
            }
            if (packet?.type === "consultation-chat-change") {
              const { id, key, action } = packet;
              // Older mobile clients send a key and use null text for deletion.
              const keyed = typeof key === "string" && key.length <= 64;
              if (!received.has(id) || !(action === "delete" || action === "edit" ||
                  (action === undefined && keyed))) return;
              const text = action === "delete" ? null : packet.text;
              if (text === null) {
                if (action === "edit") return;
                deleted.add(id);
              } else if (deleted.has(id) || typeof text !== "string" || !text.trim()) return;
              setMessages((items) => revise(items, id, false, text));
              if (keyed) void sender.current?.(encode({ type: "consultation-chat-change-ack", key })).catch(() => {});
              return;
            }
            if (packet?.type === "consultation-chat-receipt") {
              const { id, status } = packet;
              if (typeof id !== "string" || (status !== "delivered" && status !== "seen")) return;
              setMessages((items) => items.map((item) =>
                item.mine && item.id === id && item.receipt !== "seen" ? { ...item, receipt: status } : item
              ));
              return;
            }
            if (packet?.type !== "consultation-chat-message" || typeof packet.id !== "string" ||
                typeof packet.text !== "string" || !packet.text.trim() || received.has(packet.id)) return;
            clearTyping();
            received.add(packet.id);
            const message = { id: packet.id, text: packet.text, sentAt: Date.now(), mine: false };
            setMessages((items) => [...items, message]);
            void sender.current?.(encode({ type: "consultation-chat-receipt", id: packet.id, status: "delivered" })).catch(() => {});
          } catch {
            // Ignore malformed data from the channel.
          }
        }
      });
      if (!signal.aborted) sender.current = sendPacket;
    };
    // Defer initialization so a discarded React mount cannot terminate a real session.
    const setup = setTimeout(() => void connect().catch(failed), 0);
    return () => {
      clearTimeout(setup);
      clearTimeout(timeout);
      session.current = null;
      if (!signal.aborted) {
        if (setupStarted) finish(true);
        else controller.abort();
      }
    };
  }, [appointmentId, room, personId, isAstrologer, queryClient, stopTyping]);

  useEffect(() => {
    if (acceptedAt) session.current?.accepted(acceptedAt);
  }, [acceptedAt]);

  useEffect(() => {
    // Covers declines before the peer ever joins RTC, and missed leave events.
    if (appointment?.endTime || /^(OVER|COMPLETED|ENDED|FINISHED|CANCELLED|CANCELED|REJECTED|DECLINED|MISSED|NO_ANSWER|UNANSWERED)$/i.test(appointment?.status ?? "")) {
      session.current?.remoteEnd();
    }
  }, [appointment]);

  const cancel = useCallback(() => session.current?.cancel(), []);
  const send = async (text: string) => {
    if (phase !== "connected" || !sender.current) return false;
    const sentAt = Date.now();
    const id = sentAt + "-" + Math.random().toString(36).slice(2);
    const bytes = encode({ type: "consultation-chat-message", id, text, sentAt });
    if (bytes.length > 1024) {
      setError("Message too long. Send it in smaller parts.");
      return false;
    }
    try {
      stopTyping();
      // A peer can acknowledge the message before the local send resolves.
      setMessages((items) => [...items, { id, text, sentAt, mine: true }]);
      await sender.current(bytes);
      setError("");
      return true;
    } catch {
      setMessages((items) => items.filter((item) => !item.mine || item.id !== id));
      setError("Message not sent. Please try again.");
      return false;
    }
  };
  async function changeMessage(id: string, replacement: string | null) {
    const transmit = sender.current;
    if (phase !== "connected" || !transmit ||
        !messages.some((item) => item.mine && item.id === id && !item.deleted)) return false;
    const text = replacement === null ? null : replacement.trim();
    if (text === "") return false;
    const key = Date.now() + "-" + Math.random().toString(36).slice(2);
    const action = text === null ? "delete" : "edit";
    const bytes = encode({ type: "consultation-chat-change", id, key, action, text });
    if (bytes.length > 1024) {
      setError("Message too long. Send it in smaller parts.");
      return false;
    }
    // Web clients apply the change without sending an acknowledgement.
    try {
      await transmit(bytes);
      setMessages((items) => revise(items, id, true, text));
      setError("");
      return true;
    } catch {
      setError("Could not send the change. Please try again.");
      return false;
    }
  }

  return { phase, startedAt, messages, error, cancel, send, changeMessage, deleteForMe, peerTyping, notifyTyping, stopTyping, markSeen };
}
