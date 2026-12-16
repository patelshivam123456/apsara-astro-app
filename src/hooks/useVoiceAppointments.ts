import { useQuery } from "@tanstack/react-query";

import { getVoiceAppointments } from "@/services/voice.service";
import { useAuthStore } from "@/store/auth.store";
import { decodeAccessToken } from "@/utils/jwt";

export function useVoiceIdentity() {
  const user = useAuthStore((state) => state.user);
  const roles = useAuthStore((state) => state.roles);
  const token = useAuthStore((state) => state.accessToken);
  const signedIn = useAuthStore((state) => state.isLoggedIn);
  const claims = decodeAccessToken(token);
  return {
    signedIn,
    personId: signedIn ? user?.publicId || claims?.publicId || claims?.userPublicId || claims?.uid || "" : "",
    isAstrologer: roles.includes("ROLE_ASTROLOGER")
  };
}

export const voiceHistoryKey = (personId: string) => ["voice-appointments", personId] as const;

export function useVoiceAppointments(personId: string, poll = false) {
  return useQuery({
    queryKey: voiceHistoryKey(personId),
    queryFn: ({ signal }) => getVoiceAppointments(personId, signal),
    enabled: !!personId,
    staleTime: 0,
    refetchInterval: poll ? 5000 : false
  });
}
