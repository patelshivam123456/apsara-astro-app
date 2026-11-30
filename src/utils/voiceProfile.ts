import type { VoiceAppointment } from "@/services/voice.service";
import type { Astrologer, ClientProfile } from "@/types/api";
import { getAstrologerProfileImage } from "@/utils/astrologerProfileImage";
import { getUserDisplayName } from "@/utils/user";

export function getVoicePeerProfile(appointment: VoiceAppointment, isAstrologer: boolean, profile?: ClientProfile | Astrologer) {
  const embedded = isAstrologer ? appointment.client : appointment.astrologer;
  const name = (isAstrologer ? appointment.clientName : appointment.astrologerName)
    || getUserDisplayName(embedded ?? null) || getUserDisplayName(profile ?? null);
  const image = getAstrologerProfileImage(embedded ?? {})
    || getAstrologerProfileImage({ profileImageUrl: isAstrologer ? appointment.clientProfileImageUrl : appointment.astrologerProfileImageUrl })
    || getAstrologerProfileImage(profile ?? {});
  return { name, image };
}
