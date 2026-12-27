import { useTheme } from "react-native-paper";

export const night = {
  background: ["#151410", "#1B1A16", "#211F1A"] as const,
  banner: ["#554312", "#493819", "#382E19"] as const,
  surface: "#292822",
  card: "#39362D",
  raised: "#39362D",
  border: "#605A49",
  ink: "#FAF7ED",
  muted: "#C9C5BA",
  gold: "#FFDA73",
  green: "#86E7AD",
  danger: "#FF9999",
  blue: "#98CAFF",
  positive: "#193B2A",
  negative: "#492424"
};

export function createAppStyles<T>(create: (dark: boolean) => T) {
  const lightStyles = create(false);
  const darkStyles = create(true);
  return function useAppStyles() {
    return useTheme().dark ? darkStyles : lightStyles;
  };
}
