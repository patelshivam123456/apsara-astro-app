import { createAppStyles, night } from "@/hooks/useAppStyles";
import { StyleSheet } from "react-native";

import { colors, homePalette as palette, spacing } from "@/constants/theme";

export const useStyles = createAppStyles((dark) => StyleSheet.create({
  root: { flex: 1, backgroundColor: dark ? night.background[0] : palette.background[1] },
  header: { width: "100%", maxWidth: 640, alignSelf: "center", minHeight: 56, flexDirection: "row", alignItems: "center", paddingHorizontal: spacing.md, gap: spacing.sm, zIndex: 2 },
  headerAction: { width: 36, height: 44, alignItems: "center", justifyContent: "center" },
  headerTitle: { flex: 1, color: dark ? night.ink : palette.ink, fontWeight: "700", fontSize: 21 },
  scroll: { flex: 1 },
  content: { width: "100%", maxWidth: 640, alignSelf: "center", paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: 48, gap: 14 },
  hero: { flexDirection: "row", alignItems: "center", borderRadius: 24, padding: spacing.lg, gap: 14, overflow: "hidden" },
  zodiac: { position: "absolute", right: -54, top: -32, width: 260, height: 173, opacity: 0.45 },
  heroCopy: { flex: 1, gap: 4 },
  heroTitle: { color: dark ? night.ink : palette.ink, fontFamily: "serif", fontSize: 25, fontWeight: "700" },
  rashi: { color: dark ? night.gold : "#713508", fontSize: 16, fontWeight: "600" },
  heroSubtitle: { color: dark ? night.gold : "#514617", fontSize: 14, fontWeight: "500" },
  tabs: {
    marginHorizontal: spacing.lg,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: dark ? night.border : colors.border,
    backgroundColor: dark ? night.surface : colors.surface,
    padding: 3,
    flexDirection: "row"
  },
  tab: { flex: 1, minHeight: 40, borderRadius: 6, alignItems: "center", justifyContent: "center" },
  tabActive: { backgroundColor: dark ? night.surface : "#fff0c1" },
  tabDisabled: { opacity: 0.4 },
  tabText: { color: dark ? night.muted : colors.cocoa, fontWeight: "800" },
  tabTextActive: { color: dark ? night.ink : colors.ink },
  tabTextDisabled: { color: dark ? night.ink : "#9d8d60" },
  panel: { gap: spacing.md },
  panelTitle: { color: dark ? night.ink : palette.ink, fontSize: 21, fontWeight: "700", lineHeight: 27 },
  meta: { color: dark ? night.muted : palette.muted, fontSize: 13, lineHeight: 19 },
  readingCard: { borderRadius: 20, borderWidth: 1, borderColor: dark ? night.border : "#F1D886", backgroundColor: dark ? night.raised : palette.card, padding: spacing.lg, gap: 10 },
  sectionHeading: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  sectionIcon: { width: 32, height: 32, alignItems: "center", justifyContent: "center", backgroundColor: dark ? night.surface : "#FFF0CA", borderRadius: 12 },
  cardTitle: { flexShrink: 1, color: dark ? night.gold : "#621D16", fontSize: 17, fontWeight: "700" },
  bodyText: { color: dark ? night.ink : palette.ink, fontSize: 15, lineHeight: 24 },
  colorRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  colorItem: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  colorSwatch: { width: 26, height: 26, borderRadius: 13, borderWidth: 1, borderColor: dark ? night.border : colors.border },
  percentRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  percentLabel: { flex: 0.9, minWidth: 82, color: dark ? night.ink : palette.ink, fontSize: 13, fontWeight: "600", lineHeight: 18 },
  percentTrack: { flex: 1, height: 7, borderRadius: 4, backgroundColor: dark ? night.raised : "#F6EBD1", overflow: "hidden" },
  percentFill: { height: "100%", borderRadius: 4, backgroundColor: palette.green },
  percentValue: { width: 46, color: dark ? night.ink : palette.ink, textAlign: "right", fontWeight: "600" }
}));
