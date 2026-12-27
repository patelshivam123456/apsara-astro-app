import { useTheme } from "react-native-paper";
import { night } from "@/hooks/useAppStyles";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Tabs } from "expo-router";

import { colors } from "@/constants/theme";
import { useTranslation } from "@/context/LanguageContext";

export default function TabsLayout() {
  const { dark } = useTheme();
  const { t } = useTranslation();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: dark ? night.gold : colors.amber,
        tabBarInactiveTintColor: dark ? night.muted : colors.cocoa,
        tabBarStyle: { backgroundColor: dark ? night.surface : colors.surface, borderTopColor: dark ? night.border : colors.border }
      }}
    >
      <Tabs.Screen name="index" options={{ href: null }} />
      <Tabs.Screen name="chat" options={{ title: t("Chat"), tabBarIcon: ({ color }) => <MaterialCommunityIcons name="chat" size={22} color={typeof color === "number" ? undefined : color ?? undefined} /> }} />
      <Tabs.Screen name="call" options={{ title: t("Call"), tabBarIcon: ({ color }) => <MaterialCommunityIcons name="phone" size={22} color={typeof color === "number" ? undefined : color ?? undefined} /> }} />
      <Tabs.Screen name="remedy" options={{ title: t("Remedy"), tabBarIcon: ({ color }) => <MaterialCommunityIcons name="flower" size={22} color={typeof color === "number" ? undefined : color ?? undefined} /> }} />
      <Tabs.Screen
        name="profile"
        options={{
          title: t("Profile"),
          tabBarStyle: { display: "none" },
          tabBarIcon: ({ color }) => <MaterialCommunityIcons name="account" size={22} color={typeof color === "number" ? undefined : color ?? undefined} />
        }}
      />
    </Tabs>
  );
}
