import { useState } from "react";
import { Avatar } from "react-native-paper";

import { colors } from "@/constants/theme";

export function VoiceProfileAvatar({ name, image, size = 48 }: { name: string; image?: string; size?: number }) {
  const [failedImage, setFailedImage] = useState<string>();
  if (image && image !== failedImage) {
    return <Avatar.Image size={size} source={{ uri: image }} onError={() => setFailedImage(image)} />;
  }
  const initials = name.trim().split(/\s+/).slice(0, 2).map((word) => Array.from(word)[0]).join("").toUpperCase();
  return <Avatar.Text size={size} label={initials || "?"} style={{ backgroundColor: colors.cream }} color={colors.cocoa} />;
}
