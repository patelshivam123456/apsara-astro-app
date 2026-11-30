import { TurboModuleRegistry } from "react-native";

export async function loadAgora() {
  if (!TurboModuleRegistry.get("AgoraRtcNg")) {
    throw new Error("Voice calls require an updated Apsra Astro native build. Install the latest development APK to join.");
  }

  return import("react-native-agora");
}
