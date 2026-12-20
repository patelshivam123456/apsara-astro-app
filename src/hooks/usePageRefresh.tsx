import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { Keyboard, RefreshControl } from "react-native";

type Options = {
  queries?: string[];
  onRefresh?: () => void | Promise<unknown>;
  busy?: boolean;
  disabled?: boolean;
};

export function usePageRefresh({ queries = [], onRefresh, busy, disabled }: Options = {}) {
  const client = useQueryClient();
  const running = useRef(false);
  const [refreshing, setRefreshing] = useState(false);

  async function refresh() {
    if (running.current || busy || disabled) return;
    running.current = true;
    setRefreshing(true);
    Keyboard.dismiss();
    try {
      await Promise.all([
        ...queries.map(key => client.refetchQueries(
          { queryKey: [key], type: "active" },
          { cancelRefetch: false }
        )),
        onRefresh?.()
      ]);
      // Let local-only pages render their current state before finishing the gesture.
      await new Promise(resolve => requestAnimationFrame(resolve));
    } finally {
      running.current = false;
      setRefreshing(false);
    }
  }

  return {
    alwaysBounceVertical: true,
    refreshControl: disabled ? undefined : (
      <RefreshControl refreshing={refreshing || !!busy} onRefresh={refresh} />
    )
  };
}
