import { AxiosError } from "axios";
import { fetch as streamFetch } from "expo/fetch";

import { VOICE_INVITES_URL, VOICE_PROXY_URL } from "@/constants/api";
import { api } from "@/services/apiClient";
import type { ApiResponse, Astrologer } from "@/types/api";

export type VoiceAppointment = {
  publicId: string;
  astrologerPublicUuid: string;
  clientPublicUuid: string;
  roomName?: string | null;
  astrologerName?: string;
  astrologerDisplayName?: string;
  clientDisplayName?: string;
  clientName?: string;
  callerName?: string;
  chatOnly?: boolean;
  astrologerProfileImageUrl?: string;
  clientProfileImageUrl?: string;
  astrologer?: Partial<Astrologer>;
  client?: Partial<Astrologer>;
  startTime?: string;
  endTime?: string | null;
  createdDate?: string;
  lastModifiedDate?: string;
  status: string;
  callType?: string | null;
};

type TokenPayload = {
  token?: string;
  rtcToken?: string;
  agoraToken?: string;
  appId?: string;
  agoraAppId?: string;
  uid?: number | string;
  userAccount?: string;
};

function unwrap<T>(response: ApiResponse<T> | T): T {
  if (response && typeof response === "object" && ("data" in response || "success" in response)) {
    const envelope = response as ApiResponse<T>;
    if (envelope.success === false || envelope.data == null) {
      throw new Error(envelope.errorDescription || envelope.message || "The voice service returned an empty response.");
    }
    return envelope.data;
  }
  return response as T;
}

export function isVoiceAppointment(value: unknown): value is VoiceAppointment {
  const item = value as Partial<VoiceAppointment> | null;
  return !!item && [item.publicId, item.astrologerPublicUuid, item.clientPublicUuid, item.status]
    .every((field) => typeof field === "string" && field.length > 0);
}

export function parseVoiceTimestamp(value?: string) {
  return Date.parse((value || "").replace(/(\.\d{3})\d+/g, "$1"));
}

const voicePath = "/communication/voice/v1";

export type VoiceBookingSlot = {
  appointmentDate: string;
  startHour: number;
  startMinute: number;
  endHour: number;
  endMinute: number;
};

export async function bookVoiceAppointment(astrologerId: string, clientId: string, slot: VoiceBookingSlot) {
  const response = await api.post<unknown, ApiResponse<VoiceAppointment> | VoiceAppointment>(
    `${voicePath}/appointment`,
    { astrologerPublicUuid: astrologerId, clientPublicUuid: clientId, ...slot },
    { headers: { "Content-Type": "application/json" } }
  );
  return readVoiceAppointment(response, astrologerId, clientId);
}

function readVoiceAppointment(response: ApiResponse<VoiceAppointment> | VoiceAppointment, astrologerId: string, clientId: string) {
  const appointment = unwrap<VoiceAppointment>(response);
  if (!isVoiceAppointment(appointment) || !appointment.roomName || appointment.clientPublicUuid !== clientId || appointment.astrologerPublicUuid !== astrologerId) {
    throw new Error("The voice service returned an invalid appointment.");
  }
  return appointment;
}

export async function startDirectVoiceCall(astrologerId: string, clientId: string) {
  const response = await api.post<unknown, ApiResponse<VoiceAppointment> | VoiceAppointment>(
    `${voicePath}/direct-call`,
    "",
    { params: { astrologerId, clientId } }
  );
  return readVoiceAppointment(response, astrologerId, clientId);
}

export async function endVoiceAppointment(personId: string, appointmentId: string) {
  const response = await api.post<unknown, ApiResponse<unknown>>(
    `${voicePath}/call-over`,
    "",
    { params: { personId, appointmentId } }
  );
  if (response?.success === false) {
    throw new Error(response.errorDescription || response.message || "Unable to end the call.");
  }
}

export async function getVoiceAppointments(personId: string, signal?: AbortSignal) {
  type History = VoiceAppointment[] | { content?: VoiceAppointment[]; appointments?: VoiceAppointment[] };
  const response = await api.get<ApiResponse<History>, ApiResponse<History>>(
    `${voicePath}/appointments`, { params: { personId }, signal }
  );
  const data = unwrap(response);
  const rows = Array.isArray(data) ? data : data?.content ?? data?.appointments;
  if (!Array.isArray(rows)) throw new Error("The voice service returned an invalid appointment list.");
  return rows.filter(isVoiceAppointment).filter((row) => row.clientPublicUuid === personId || row.astrologerPublicUuid === personId)
    .sort((a, b) => (b.createdDate ?? b.startTime ?? "").localeCompare(a.createdDate ?? a.startTime ?? ""));
}

type VoiceCallHistoryRecord = VoiceAppointment & {
  astrologerUsername?: string | null;
  astrologerJoinTime?: string | null;
  astrologerLeaveTime?: string | null;
  clientJoinTime?: string | null;
  clientLeaveTime?: string | null;
};

export async function getVoiceCallHistory(role: "astrologer" | "client", personId: string, signal?: AbortSignal) {
  const personField = role === "astrologer" ? "astrologerPublicUuid" : "clientPublicUuid";
  const response = await api.get<unknown, ApiResponse<VoiceCallHistoryRecord[]>>(
    `${voicePath}/call-history/${role}`,
    { params: { [`${role}Id`]: personId }, signal }
  );
  const rows = unwrap<VoiceCallHistoryRecord[]>(response);
  if (!Array.isArray(rows)) throw new Error("The voice service returned an invalid call history list.");

  return rows.filter((row): boolean => isVoiceAppointment(row) && row[personField] === personId).map((row) => ({
    ...row,
    astrologerName: row.astrologerName || row.astrologerUsername || undefined,
    startTime: (role === "astrologer" ? row.astrologerJoinTime : row.clientJoinTime) ?? undefined,
    endTime: role === "astrologer" ? row.astrologerLeaveTime : row.clientLeaveTime,
    createdDate: row.astrologerJoinTime ?? row.clientJoinTime ?? row.astrologerLeaveTime ?? row.clientLeaveTime ?? undefined
  }));
}

export async function getVoiceCredentials(personId: string, roomName: string, signal?: AbortSignal, direct = false) {
  const endpoint = direct ? voicePath : VOICE_PROXY_URL;
  const response = await api.get<ApiResponse<TokenPayload | string>, ApiResponse<TokenPayload | string>>(
    `${endpoint}/agora-token`, { params: { personId, roomName }, signal }
  );
  const data = unwrap(response);
  const credentials = typeof data === "string" ? { token: data } : data;
  const token = credentials?.token || credentials?.rtcToken || credentials?.agoraToken;
  const appId = credentials?.appId || credentials?.agoraAppId || process.env.EXPO_PUBLIC_AGORA_APP_ID;
  if (typeof token !== "string" || !token.trim()) throw new Error("The voice service did not return an Agora token.");
  if (typeof appId !== "string" || !appId.trim()) throw new Error("The Agora App ID is missing.");
  const uid = credentials?.uid == null || credentials.uid === "" ? undefined : Number(credentials.uid);
  if (uid !== undefined && (!Number.isInteger(uid) || uid < 0 || uid > 0xffffffff)) {
    return { token, appId, account: credentials?.userAccount || String(credentials.uid), uid: 0 };
  }
  return { token, appId, account: credentials?.userAccount || (uid === undefined ? personId : undefined), uid: uid ?? 0 };
}

export const chatStartKey = (id: string) => ["chat-start", id] as const;

export async function acceptChat(appointmentId: string) {
  const result = await api.patch<unknown, { startedAt: number }>(VOICE_INVITES_URL, { appointmentId }, {
    params: { role: "astrologer" }, timeout: 12_000
  });
  if (!Number.isSafeInteger(result?.startedAt) || result.startedAt <= 0) throw new Error("Unable to accept chat.");
  return result.startedAt;
}

export async function updateVoiceInvitation(method: "POST" | "DELETE", appointmentId: string, role: "client" | "astrologer", chatOnly = false) {
  await api.request({
    url: VOICE_INVITES_URL,
    method,
    params: { role },
    data: chatOnly ? { appointmentId, chatOnly } : { appointmentId },
    timeout: 12_000
  });
}

export async function listenForVoiceInvitations(
  role: "client" | "astrologer",
  signal: AbortSignal,
  onInvitations: (invitations: VoiceAppointment[]) => void,
  onChatAccepted?: (id: string, startedAt: number) => void
) {
  // Keep the shared authentication and token refresh while using a streaming transport.
  const stream = await api.get<unknown, ReadableStream<Uint8Array>>(
    VOICE_INVITES_URL,
    {
      params: { role },
      headers: { Accept: "text/event-stream" },
      signal,
      adapter: async (config) => {
        const headers = new Headers();
        for (const [name, value] of Object.entries(config.headers.toJSON())) {
          headers.set(name, String(value));
        }
        const response = await streamFetch(api.getUri(config), { headers, credentials: "include", signal });
        const result = {
          config,
          data: response.body,
          headers: Object.fromEntries(response.headers.entries()),
          status: response.status,
          statusText: response.statusText
        };
        if (!response.ok || !response.body || !response.headers.get("content-type")?.includes("text/event-stream")) {
          void response.body?.cancel().catch(() => {});
          throw new AxiosError("Unable to receive call invitations.", undefined, config, undefined, result);
        }
        return result;
      }
    }
  );

  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    while (!signal.aborted) {
      const { done, value } = await reader.read();
      if (done || signal.aborted) break;
      buffer += decoder.decode(value, { stream: true });
      const frames = buffer.split(/\r?\n\r?\n/);
      buffer = frames.pop() ?? "";

      for (const frame of frames) {
        const accepted = frame.match(/^event: chat-accepted\r?\ndata: (.+)$/);
        if (accepted) {
          const { appointmentId, startedAt } = JSON.parse(accepted[1]);
          if (typeof appointmentId === "string" && Number.isSafeInteger(startedAt) && startedAt > 0) {
            onChatAccepted?.(appointmentId, startedAt);
          }
          continue;
        }
        if (!frame.startsWith("data: ")) continue;
        const snapshot: unknown = JSON.parse(frame.slice(6));
        if (Array.isArray(snapshot)) onInvitations(snapshot.filter(isVoiceAppointment));
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
