import { Redirect } from "expo-router";

import { AstrologerListScreen } from "@/screens/client/AstrologerListScreen";
import { useAuthStore } from "@/store/auth.store";

export default function Astrologers() {
  const isAuthLoaded = useAuthStore((state) => state.isAuthLoaded);
  const isAstrologer = useAuthStore((state) => state.roles.includes("ROLE_ASTROLOGER"));

  if (!isAuthLoaded) return null;
  return isAstrologer ? <Redirect href="/astrologer" /> : <AstrologerListScreen />;
}
