import { Redirect } from "expo-router";

import { LoadingState } from "@/components/StateViews";
import { ProfileScreen } from "@/screens/client/ProfileScreen";
import { useAuthStore } from "@/store/auth.store";
import { getUserPublicId } from "@/utils/user";

export default function ProfileRoute() {
  const { isAuthLoaded, isLoggedIn, user, accessToken, roles } = useAuthStore();

  if (!isAuthLoaded) return <LoadingState label="Loading profile" />;
  if (!isLoggedIn) return <Redirect href={{ pathname: "/(auth)/login", params: { next: "profile" } }} />;
  if (roles.includes("ROLE_ASTROLOGER")) return <Redirect href="/astrologer/profile-me" />;

  const accountId = getUserPublicId(user, accessToken) || user?.email || user?.mobileNo || user?.phone || "";
  return <ProfileScreen key={accountId} accountId={accountId} />;
}
