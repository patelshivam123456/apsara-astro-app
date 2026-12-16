import type { getVoiceCredentials } from "@/services/voice.service";

export type ChatConnection = {
  room: string;
  signal: AbortSignal;
  credentials: () => ReturnType<typeof getVoiceCredentials>;
  joined: () => void;
  peer: (present: boolean) => void;
  disconnected: () => void;
  ended: () => void;
  failed: (cause?: unknown) => void;
  receive: (data: Uint8Array) => void;
};

export type ChatSender = (payload: Uint8Array) => Promise<void>;
