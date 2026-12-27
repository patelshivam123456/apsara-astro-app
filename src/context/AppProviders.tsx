import { DarkTheme, DefaultTheme, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useThemeStore } from "@/store/theme.store";
import { PropsWithChildren, useEffect, useMemo } from "react";
import { Appearance, AppState, useColorScheme } from "react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PaperProvider } from "react-native-paper";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { night } from "@/hooks/useAppStyles";
import { colors, darkTheme, lightTheme } from "@/constants/theme";
import { SubscriptionGate } from "@/components/SubscriptionGate";
import { LanguageProvider } from "@/context/LanguageContext";
import { ASTROLOGER_ROLE } from "@/services/auth.service";
import { useAuthStore } from "@/store/auth.store";

const darkNavigation = {
  ...DarkTheme,
  colors: { primary: night.gold, background: night.background[0], card: night.surface, text: night.ink, border: night.border, notification: night.danger }
};
const lightNavigation = {
  ...DefaultTheme,
  colors: { primary: colors.amber, background: colors.cream, card: colors.surface, text: colors.ink, border: colors.border, notification: colors.danger }
};

export function AppProviders({ children }: PropsWithChildren) {
  const scheme = useColorScheme();
  const mode = useThemeStore((state) => state.mode);
  const dark = mode === "Dark" || (mode === "System" && scheme === "dark");
  useEffect(() => {
    Appearance.setColorScheme(mode === "System" ? "auto" : mode === "Dark" ? "dark" : "light");
  }, [mode]);

  const restoreSession = useAuthStore((state) => state.restoreSession);
  const isAstrologer = useAuthStore((state) => state.isLoggedIn && state.roles.includes(ASTROLOGER_ROLE));
  const queryClient = useMemo(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: 1,
            staleTime: 60_000
          }
        }
      }),
    []
  );

  useEffect(() => {
    restoreSession();
  }, [restoreSession]);

  useEffect(() => {
    if (!isAstrologer) return;
    let foreground: boolean | undefined;
    const syncAvailability = (state: string | null | undefined) => {
      // Ignore temporary interruptions such as iOS permission prompts.
      if (state !== "active" && state !== "background") return;
      const active = state === "active";
      if (foreground === active) return;
      foreground = active;
      useAuthStore.getState().setOnline(active).catch(() => {
        console.warn("Could not sync astrologer availability");
      });
    };
    const subscription = AppState.addEventListener("change", syncAvailability);
    syncAvailability(AppState.currentState);
    return () => subscription.remove();
  }, [isAstrologer]);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        <PaperProvider theme={dark ? darkTheme : lightTheme}>
          <ThemeProvider value={dark ? darkNavigation : lightNavigation}>
            <StatusBar style={dark ? "light" : "dark"} />
            <LanguageProvider>
              <SubscriptionGate>{children}</SubscriptionGate>
            </LanguageProvider>
          </ThemeProvider>
        </PaperProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}
