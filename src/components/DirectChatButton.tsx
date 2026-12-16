import { Alert } from "react-native";
import { router } from "expo-router";
import { Button } from "react-native-paper";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useTranslation } from "@/context/LanguageContext";
import { useVoiceIdentity } from "@/hooks/useVoiceAppointments";
import { getApiErrorMessage } from "@/services/apiClient";
import { startDirectVoiceCall } from "@/services/voice.service";

type Props = Pick<React.ComponentProps<typeof Button>, "style" | "contentStyle" | "labelStyle" | "textColor" | "mode"> & {
  astrologerId?: string;
  name: string;
};

export function DirectChatButton({ astrologerId, name, ...style }: Props) {
  const { t } = useTranslation();
  const { signedIn, personId, isAstrologer } = useVoiceIdentity();
  const queryClient = useQueryClient();
  const mutationKey = ["direct-voice-call", personId];
  const chat = useMutation({
    mutationKey,
    mutationFn: (id: string) => startDirectVoiceCall(id, personId),
    retry: false,
    onSuccess: ({ roomName, publicId }) => {
      router.push({ pathname: "/direct-chat", params: { room: roomName!, appointmentId: publicId, name } });
    },
    onError: (error) => Alert.alert(t("Unable to start chat"), getApiErrorMessage(error))
  });

  if (signedIn && isAstrologer) return null;
  return (
    <Button compact mode="outlined" icon="chat" {...style}
      loading={chat.isPending} disabled={chat.isPending || !astrologerId}
      onPress={(event) => {
        event.stopPropagation();
        if (!signedIn) return router.push({ pathname: "/(auth)/login", params: { mode: "client" } });
        if (!personId) return Alert.alert(t("Chat"), t("Please sign in again."));
        if (astrologerId && !queryClient.isMutating({ mutationKey })) chat.mutate(astrologerId);
      }}
    >{t("Chat")}</Button>
  );
}
