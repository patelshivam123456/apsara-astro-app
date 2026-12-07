import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { getClientProfile, updateClientProfile } from "@/services/profile.service";

export function useClientProfile(accountId: string) {
  return useQuery({ queryKey: ["client-profile", accountId], queryFn: getClientProfile });
}

export function useUpdateClientProfile(accountId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateClientProfile,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["client-profile", accountId] })
  });
}
