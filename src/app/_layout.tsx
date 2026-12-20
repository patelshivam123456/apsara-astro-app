import "react-native-gesture-handler";

import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";

import { VoiceAppointmentAlerts } from "@/components/VoiceAppointmentAlerts";
import { VoiceCallHost } from "@/screens/voice/VoiceCallScreen";
import { AppProviders } from "@/context/AppProviders";

export default function RootLayout() {
  return (
    <AppProviders>
      <StatusBar style="auto" />
      <VoiceAppointmentAlerts />

      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="onboarding" />
        <Stack.Screen name="wallet" />
        <Stack.Screen name="wallet-history" />
        <Stack.Screen name="client-profile" />
        <Stack.Screen name="voice-call" />
        <Stack.Screen name="direct-chat" />
        <Stack.Screen name="voice-history" />
        <Stack.Screen name="call-history" />
        <Stack.Screen name="subscription-plan" />
        <Stack.Screen name="payment-success" />
        <Stack.Screen name="payment-failed" />
        <Stack.Screen name="change-password" />
        <Stack.Screen name="kundali-pdf" />
        <Stack.Screen name="kundali-pdf-result" />
        <Stack.Screen name="match-making-pdf" />
        <Stack.Screen name="match-making-pdf-result" />
        <Stack.Screen name="apsara-astro-profile" />
        <Stack.Screen name="apsara-astro-profile-result" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(drawer)" />
        <Stack.Screen name="feature/[name]" />
      </Stack>
      <VoiceCallHost />
    </AppProviders>
  );
}
