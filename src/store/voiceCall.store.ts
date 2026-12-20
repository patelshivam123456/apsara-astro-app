import { create } from "zustand";

export type VoiceCallParams = {
  room?: string;
  name?: string;
  image?: string;
  invite?: string;
  appointmentId?: string;
  direct?: string;
};

export type VoiceCallSession = { personId: string; params: VoiceCallParams };

type VoiceCallStore = {
  session: VoiceCallSession | null;
  open: (session: VoiceCallSession) => void;
  close: (session: VoiceCallSession) => void;
};

export const useVoiceCallStore = create<VoiceCallStore>((set) => ({
  session: null,
  // Reopening the route must keep the original credentials and invitation.
  open: (session) => set(state => state.session ? state : { session }),
  close: (session) => set(state => state.session === session ? { session: null } : state)
}));
