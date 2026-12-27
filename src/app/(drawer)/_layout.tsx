import { useTheme } from "react-native-paper";
import { night } from "@/hooks/useAppStyles";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Drawer } from "expo-router/drawer";
import { router } from "expo-router";

import { LanguageSelector } from "@/components/LanguageSelector";
import { colors } from "@/constants/theme";
import { useDrawerTranslation } from "@/context/useDrawerTranslation";
import { useAuthStore } from "@/store/auth.store";

const drawerItems = [
  ["language", "Language", "translate"],
  ["my-horoscope", "My Horoscope", "zodiac-aries"],
  ["numerology", "Numerology", "numeric"],
  ["tarot-reading", "Tarot Reading", "cards"],
  ["vastu-consultation", "Vastu Consultation", "home-city"],
  ["palmist-consultation", "Palmist Consultation", "hand-front-right"],
  ["graphologist-consultation", "Graphologist Consultation", "pencil"],
  ["gift-cards", "Gift Cards", "gift"],
  ["order-history", "Order History", "clipboard-list"],
  ["remedies", "Remedies", "flower"],
  ["store", "Store", "shopping"],
  ["customer-care", "Customer Care", "headset"],
  ["about-us", "About Us", "information"],
  ["privacy-policy", "Privacy Policy", "shield-lock"],
  ["terms-and-conditions", "Terms & Conditions", "file-document-check"],
  ["settings", "Settings", "cog"],
] as const;

const customHeaderScreens = new Set(["my-horoscope", "about-us", "privacy-policy", "terms-and-conditions"]);

export default function DrawerLayout() {
  const { dark } = useTheme();
  const signOut = useAuthStore((state) => state.signOut);
  const { t } = useDrawerTranslation();

  return (
    <Drawer
      drawerContent={() => null}
      screenOptions={{
        headerShown: false,
        swipeEnabled: false,
        headerStyle: { backgroundColor: dark ? night.surface : colors.surface },
        headerTintColor: dark ? night.ink : colors.ink,
        drawerActiveTintColor: dark ? night.gold : colors.amber,
        drawerInactiveTintColor: dark ? night.muted : colors.cocoa,
        drawerStyle: { width: 0, backgroundColor: dark ? night.background[0] : colors.cream },
        headerRight: () => <LanguageSelector />,
        headerRightContainerStyle: { paddingRight: 12 },
      }}
    >
      {drawerItems.map(([name, title, icon]) => (
        <Drawer.Screen
          key={name}
          name={name}
          options={{
            title: t(title),
            headerShown: false,
            drawerIcon: ({ color, size }) => (
              <MaterialCommunityIcons
                name={icon as keyof typeof MaterialCommunityIcons.glyphMap}
                color={typeof color === "number" ? undefined : color ?? undefined}
                size={size}
              />
            ),
          }}
        />
      ))}

      <Drawer.Screen
        name="logout"
        listeners={{
          drawerItemPress: async (event) => {
            event.preventDefault();
            await signOut();
            router.replace("/(auth)/login");
          },
        }}
        options={{
          title: t("Logout"),
          drawerIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="logout" color={typeof color === "number" ? undefined : color ?? undefined} size={size} />
          ),
        }}
      />
    </Drawer>
  );
}
