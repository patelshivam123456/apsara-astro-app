import { useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { useFocusEffect } from "expo-router";

import { getWalletBalance } from "@/services/wallet.service";
import { useAuthStore } from "@/store/auth.store";

export function useWalletAccess() {
  return useAuthStore(({ isLoggedIn, accessToken, roles }) =>
    isLoggedIn && roles.includes("ROLE_CLIENT") && !roles.includes("ROLE_ASTROLOGER") ? accessToken : null
  );
}

export function useWalletBalance() {
  const session = useWalletAccess();
  const query = useQuery({
    queryKey: ["wallet-balance", session],
    queryFn: ({ signal }) => getWalletBalance(signal),
    enabled: Boolean(session),
    refetchOnMount: false
  });
  const { refetch } = query;
  useFocusEffect(useCallback(() => {
    if (session) void refetch();
  }, [session, refetch]));
  return query;
}
