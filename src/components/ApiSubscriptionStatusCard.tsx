import { createAppStyles, night } from "@/hooks/useAppStyles";
import { router } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Image, StyleSheet, View } from "react-native";
import { Button, Text, useTheme } from "react-native-paper";

import { colors, homePalette as palette, spacing } from "@/constants/theme";
import { useSubscriptionAccess } from "@/hooks/useSubscriptionAccess";

export function ApiSubscriptionStatusCard({ userPublicId, compact, onUpgrade }: {
  userPublicId: string;
  compact?: boolean;
  onUpgrade?: () => void;
}) {
  const styles = useStyles();
  const { dark } = useTheme();
  const { data, isPending, isError, refetch } = useSubscriptionAccess(userPublicId);
  const upgrade = onUpgrade ?? (() => router.push("/subscription-plan"));
  const active = data?.kind === "active";
  const trial = data?.kind === "trial";
  const status = active ? "Active" : trial ? "Free trial" : null;
  return (
    <View style={styles.card}>
      <LinearGradient colors={dark ? night.banner : ["#F6D605", "#FAE244", "#FCE865"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.5 }}
        style={[styles.ribbon, compact && styles.compactRibbon]}>
        <Image accessible={false} source={require("@/assets/home-banner-zodiac.png")} resizeMode="contain" style={styles.zodiac} />
        <MaterialCommunityIcons name="crown" size={22} color={dark ? night.gold : "#713508"} />
        <Text accessibilityRole="header" style={styles.heading}>Your membership</Text>
        {status && !isError && (
          <View style={styles.statusBadge}>
            <View style={styles.statusDot} />
            <Text style={styles.statusText}>{status}</Text>
          </View>
        )}
      </LinearGradient>
      <View style={[styles.body, compact && styles.compactBody]}>
        {isPending ? <Text style={styles.text}>Loading subscription…</Text> : isError ? (
          <>
            <Text style={styles.text}>Unable to load your subscription.</Text>
            <Button textColor={dark ? night.green : palette.green} onPress={() => void refetch()}>Retry</Button>
          </>
        ) : data?.kind === "trial" ? (
          <>
            <Text style={styles.planTitle}>{data.daysRemaining} {data.daysRemaining === 1 ? "day" : "days"} remaining</Text>
            <Text style={styles.text}>Enjoy all available features during your free trial.</Text>
            <Button mode="contained" buttonColor={palette.green} textColor="#FFFFFF" style={styles.primary} onPress={upgrade}>Upgrade plan</Button>
          </>
        ) : data?.kind === "active" ? (
          <>
            <View style={styles.planHeader}>
              <View style={styles.planCopy}>
                <Text style={styles.planTitle}>{getActivePlanName(data.plan)}</Text>
                <Text style={styles.tenure}>{String(data.plan?.subscriptionTenure ?? data.plan?.tenure ?? "Active subscription")}</Text>
              </View>
              {data.plan?.amount !== undefined && data.plan.amount !== null ? (
                <Text style={styles.price}>{typeof data.plan.amount === "number"
                  ? `${data.plan.currency === "INR" || !data.plan.currency ? "₹" : `${data.plan.currency} `}${data.plan.amount.toLocaleString("en-IN")}`
                  : String(data.plan.amount)}</Text>
              ) : null}
            </View>
            <View style={styles.dateRange}>
              <View style={styles.dateColumn}>
                <Text style={styles.dateLabel}>Start date</Text>
                <Text style={styles.dateValue}>{formatBadgeValue(data.plan?.subscriptionStartDate ?? data.plan?.startDate)}</Text>
              </View>
              <View style={styles.timeline}>
                <View style={styles.start} />
                <View style={styles.line} />
                <MaterialCommunityIcons name="chevron-right" size={16} color={dark ? night.gold : colors.amber} />
              </View>
              <View style={[styles.dateColumn, styles.dateEnd]}>
                <Text style={styles.dateLabel}>Expiry date</Text>
                <Text style={styles.dateValue}>{formatBadgeValue(data.plan?.subscriptionEndDate ?? data.plan?.expiresAt ?? data.plan?.expiryDate)}</Text>
              </View>
            </View>
            <View style={styles.actions}>
              <Button
                mode="text"
                buttonColor="#E5EFDC"
                textColor={dark ? night.green : "#126735"}
                style={styles.action}
                contentStyle={styles.actionContent}
                onPress={() => router.push("/subscription-details")}
              >
                View details
              </Button>
              <Button
                mode="contained"
                buttonColor={palette.green}
                textColor="#FFFFFF"
                style={styles.action}
                contentStyle={styles.actionContent}
                onPress={upgrade}
              >
                View plans
              </Button>
            </View>
          </>
        ) : (
          <>
            <Text style={styles.planTitle}>No active plan</Text>
            <Button mode="contained" buttonColor={palette.green} textColor="#FFFFFF" style={styles.primary} onPress={upgrade}>Choose a plan</Button>
            {data?.expiredPlans.length ? <Button onPress={() => router.push("/subscription-details")}>View Plan Details</Button> : null}
          </>
        )}
      </View>
    </View>
  );
}

export function getActivePlanName(plan: Record<string, unknown> | null) {
  const name = plan?.planName ?? plan?.name ?? plan?.planId ?? plan?.plan;
  return typeof name === "string" && name ? name : "Your subscription is active";
}

function formatBadgeValue(value: unknown) {
  if (value === undefined || value === null || value === "") return "Not available";
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) return date.toLocaleDateString("en-IN");
  }
  return String(value);
}

const useStyles = createAppStyles((dark) => StyleSheet.create({
  card: { backgroundColor: dark ? night.raised : palette.card, borderRadius: 24, borderWidth: 1, borderColor: dark ? night.border : palette.cardBorder, overflow: "hidden" },
  ribbon: { flexDirection: "row", alignItems: "center", paddingHorizontal: spacing.lg, paddingVertical: 14, gap: spacing.sm, overflow: "hidden" },
  compactRibbon: { paddingVertical: 10, paddingHorizontal: spacing.md },
  zodiac: { position: "absolute", width: 220, height: 146, right: -36, top: -40, opacity: 0.3 },
  heading: { flex: 1, fontSize: 17, fontWeight: "700", color: dark ? night.ink : palette.ink },
  statusBadge: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 16, backgroundColor: dark ? night.raised : "#EFF8D9" },
  statusDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: palette.green },
  statusText: { color: dark ? night.green : "#126735", fontSize: 12, fontWeight: "700" },
  body: { padding: spacing.lg, gap: 14 },
  compactBody: { padding: spacing.md, gap: 10 },
  text: { color: dark ? night.muted : palette.muted, lineHeight: 20 },
  planHeader: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.sm },
  planCopy: { flexGrow: 1, flexBasis: 118, gap: 2 },
  planTitle: { color: dark ? night.gold : "#621D16", fontSize: 20, lineHeight: 25, fontWeight: "700" },
  tenure: { color: dark ? night.muted : palette.muted, fontSize: 13 },
  price: { color: dark ? night.ink : palette.ink, fontSize: 19, fontWeight: "700", fontVariant: ["tabular-nums"] },
  dateRange: { flexDirection: "row", alignItems: "center", gap: spacing.sm, borderTopWidth: 1, borderTopColor: dark ? night.border : colors.border, paddingTop: 10 },
  timeline: { flexDirection: "row", alignItems: "center", width: "18%", marginTop: 14 },
  start: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.amber },
  line: { flex: 1, height: 1, backgroundColor: dark ? night.raised : palette.cardBorder, marginRight: -6 },
  dateColumn: { flex: 1, gap: 3 },
  dateEnd: { alignItems: "flex-end" },
  dateLabel: { color: dark ? night.muted : palette.muted, fontSize: 12 },
  dateValue: { color: dark ? night.ink : palette.ink, fontSize: 14, fontWeight: "600", fontVariant: ["tabular-nums"] },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  primary: { borderRadius: 14 },
  action: { borderRadius: 14, flexBasis: 118, flexGrow: 1 },
  actionContent: { minHeight: 44 }
}));
