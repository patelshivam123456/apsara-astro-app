import { night } from "@/hooks/useAppStyles";
import { useState } from "react";
import { Avatar, useTheme } from "react-native-paper";

import { colors } from "@/constants/theme";

export function VoiceProfileAvatar({ name, image, size = 48 }: { name: string; image?: string; size?: number }) {
  const { dark } = useTheme();
  const [failedImage, setFailedImage] = useState<string>();
  if (image && image !== failedImage) {
    return <Avatar.Image size={size} source={{ uri: image }} onError={() => setFailedImage(image)} />;
  }
  const initials = name.trim().split(/\s+/).slice(0, 2).map((word) => Array.from(word)[0]).join("").toUpperCase();
  return <Avatar.Text size={size} label={initials || "?"} style={{ backgroundColor: dark ? night.background[0] : colors.cream }} color={dark ? night.muted : colors.cocoa} />;
}
