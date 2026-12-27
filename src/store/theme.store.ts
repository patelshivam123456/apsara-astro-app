import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export const themeModes = ["Light", "Dark", "System"] as const;
type Mode = typeof themeModes[number];

export const useThemeStore = create<{ mode: Mode; setMode: (mode: Mode) => void }>()(
  persist(
    (set) => ({ mode: "Light", setMode: (mode) => set({ mode }) }),
    { name: "apsara-theme", storage: createJSONStorage(() => AsyncStorage) }
  )
);
