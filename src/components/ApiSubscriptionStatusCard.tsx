import { router } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { StyleSheet, View } from "react-native";
import { Button, Text } from "react-native-paper";

import { colors, spacing } from "@/constants/theme";
import { useSubscriptionAccess } from "@/hooks/useSubscriptionAccess";

export function ApiSubscriptionStatusCard({ userPublicId, compact, onUpgrade }: {
  userPublicId: string;
  compact?: boolean;
  onUpgrade?: () => void;
}) {
  const { data, isPending, isError, refetch } = useSubscriptionAccess(userPublicId);
  const upgrade = onUpgrade ?? (() => router.push("/subscription-plan"));
  return (
    <View style={[styles.card, !isPending && !isError && data?.kind === "active" && styles.activeCard, compact && { padding: spacing.sm }]}>
      {isPending ? <Text>Loading subscription…</Text> : isError ? (
        <>
          <Text>Unable to load your subscription.</Text>
          <Button onPress={() => void refetch()}>Retry</Button>
        </>
      ) : data?.kind === "trial" ? (
        <>
          <Text style={styles.title}>Free Trial · {data.daysRemaining} {data.daysRemaining === 1 ? "day" : "days"} remaining</Text>
          <Text style={styles.text}>Enjoy all available features during your free trial.</Text>
          <Button mode="outlined" onPress={upgrade}>Upgrade Plan</Button>
        </>
      ) : data?.kind === "active" ? (
        <>
          <View style={styles.topRow}>
            <Text accessibilityRole="header" style={styles.eyebrow}>Your membership</Text>
            <View style={styles.statusBadge}>
              <View style={styles.statusDot} />
              <Text style={styles.statusText}>ACTIVE</Text>
            </View>
          </View>
          <View style={styles.planHeader}>
            <View style={styles.crown}>
              <MaterialCommunityIcons name="crown" size={26} color="#ffda89" />
            </View>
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
            <MaterialCommunityIcons name="arrow-right" size={18} color="#57807d" />
            <View style={[styles.dateColumn, styles.dateEnd]}>
              <Text style={styles.dateLabel}>Expiry date</Text>
              <Text style={styles.dateValue}>{formatBadgeValue(data.plan?.subscriptionEndDate ?? data.plan?.expiresAt ?? data.plan?.expiryDate)}</Text>
            </View>
          </View>
          <View style={styles.actions}>
            <Button
              mode="contained"
              buttonColor="#103b46"
              textColor="#fff"
              style={styles.action}
              contentStyle={styles.actionContent}
              onPress={() => router.push("/subscription-details")}
            >
              View details
            </Button>
            <Button
              mode="outlined"
              textColor="#11665f"
              style={[styles.action, styles.outline]}
              contentStyle={styles.actionContent}
              onPress={upgrade}
            >
              View plans
            </Button>
          </View>
        </>
      ) : (
        <>
          <Text style={styles.title}>You have no active plan</Text>
          <Text style={styles.text}>Continue with a Subscription</Text>
          <Button mode="outlined" onPress={upgrade}>Choose a Plan</Button>
          {data?.expiredPlans.length ? <Button onPress={() => router.push("/subscription-details")}>View Plan Details</Button> : null}
        </>
      )}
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

const styles = StyleSheet.create({
  card: { borderRadius: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, padding: spacing.lg, gap: spacing.sm },
  title: { color: colors.ink, fontSize: 17, fontWeight: "900" },
  text: { color: colors.cocoa, lineHeight: 20 },
  activeCard: {
    borderRadius: 20,
    borderColor: "#c9ded9",
    backgroundColor: "#ffffff",
    gap: spacing.lg
  },
  topRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  eyebrow: { color: "#426367", fontSize: 12, fontWeight: "700", textTransform: "uppercase", letterSpacing: 1 },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: "#dff6e9"
  },
  statusDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#178152" },
  statusText: { color: "#116342", fontSize: 10, fontWeight: "800", letterSpacing: 0.6 },
  planHeader: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.md },
  crown: { width: 48, height: 48, borderRadius: 16, backgroundColor: "#103b46", alignItems: "center", justifyContent: "center" },
  planCopy: { flexGrow: 1, flexBasis: 118, gap: 3 },
  planTitle: { color: "#103b46", fontSize: 21, lineHeight: 26, fontWeight: "800" },
  tenure: { color: "#526b6e", fontSize: 14 },
  price: { color: "#11665f", fontSize: 23, fontWeight: "800", fontVariant: ["tabular-nums"] },
  dateRange: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    borderRadius: 12,
    backgroundColor: "#edf7f4",
    padding: spacing.md
  },
  dateColumn: { flex: 1, gap: 4 },
  dateEnd: { alignItems: "flex-end" },
  dateLabel: { color: "#456963", fontSize: 12, fontWeight: "500" },
  dateValue: { color: "#103b46", fontSize: 14, fontWeight: "700", fontVariant: ["tabular-nums"] },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  action: { borderRadius: 12, flexBasis: 128, flexGrow: 1 },
  outline: { borderColor: "#91bcb5" },
  actionContent: { minHeight: 46 }
});
