import { useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, type ScrollViewInstance, StyleSheet, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Button, Text } from "react-native-paper";

import { ApiSubscriptionStatusCard } from "@/components/ApiSubscriptionStatusCard";
import { useSubscriptionAccess } from "@/hooks/useSubscriptionAccess";
import { LanguageSelector } from "@/components/LanguageSelector";
import { colors, spacing } from "@/constants/theme";
import {
  orderedSubscriptionPlanIds,
  subscriptionPlanDetails,
  SubscriptionPlanId,
  subscriptionPlans
} from "@/constants/subscription";
import {
  acknowledgeSubscriptionPayment,
  createPaymentInitiatePayload,
  ensureRazorpayCheckoutAvailable,
  getPaymentErrorMessage,
  initiateSubscriptionPayment,
  openRazorpayCheckout
} from "@/services/subscription.service";
import { useAuthStore } from "@/store/auth.store";
import {
  buildSubscriptionRecord,
  canSelectPlan,
  SubscriptionRecord,
  useSubscriptionStore
} from "@/store/subscription.store";
import { getUserContact, getUserDisplayName, getUserPublicId } from "@/utils/user";

const standardFeatures = [
  "LoShu Grid Analysis",
  "Vedic Grid Analysis",
  "Pythagoras Grid Analysis",
  "Name Frequency Analysis",
  "Compatibility/Relationship Analysis",
  "Mobile Number Analysis"
];
const sixMonthFeatures = [...standardFeatures, "Early access to new features"];
const planFeatures: Record<SubscriptionPlanId, string[]> = {
  "AST-BASIC-A51": standardFeatures,
  "AST-POPULAR-B68": standardFeatures,
  "AST-VALUE-C73": sixMonthFeatures,
  "AST-PREMIUM-D84": [...sixMonthFeatures, "Priority Support"]
};

export default function SubscriptionPlanScreen() {
  const { width } = useWindowDimensions();
  const user = useAuthStore((state) => state.user);
  const accessToken = useAuthStore((state) => state.accessToken);
  const userPublicId = getUserPublicId(user, accessToken);
  const access = useSubscriptionAccess(userPublicId);
  const active = access.data?.kind === "active";
  const planGridY = useRef(0);
  const comparisonY = useRef(0);
  const summaryY = useRef(0);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const scrollToPlans = () => scrollRef.current?.scrollTo({ y: planGridY.current, animated: true });
  const setActiveSubscription = useSubscriptionStore((state) => state.setActiveSubscription);
  const setLastPayment = useSubscriptionStore((state) => state.setLastPayment);
  const [loadingPlanId, setLoadingPlanId] = useState<SubscriptionPlanId | null>(null);
  const [choice, setChoice] = useState<SubscriptionPlanId | null>(null);
  const selectPlan = (planId: SubscriptionPlanId) => {
    setChoice(planId);
    requestAnimationFrame(() => {
      // Each layout offset is relative to its immediate parent.
      const y = planGridY.current + comparisonY.current + summaryY.current;
      scrollRef.current?.scrollTo({ y: Math.max(0, y - spacing.md), animated: true });
    });
  };
  const serverPlan = access.data?.plan;
  const currentPlanId = serverPlan?.planId;
  const current = active && typeof currentPlanId === "string" && currentPlanId in subscriptionPlans
    ? { ...serverPlan, planId: currentPlanId, status: "Active", expiryDate: serverPlan?.expiresAt ?? serverPlan?.expiryDate } as SubscriptionRecord
    : undefined;
  const selectedId = choice ?? current?.planId ?? orderedSubscriptionPlanIds[0];
  const selected = subscriptionPlans[selectedId];
  const action = canSelectPlan(current, selectedId);
  const homeRoute = "/astrologer";

  const userPrefill = useMemo(
    () => ({
      name: getUserDisplayName(user),
      email: user?.email || "",
      contact: getUserContact(user)
    }),
    [user]
  );

  const handlePayNow = async (planId: SubscriptionPlanId) => {
    if (!userPublicId || loadingPlanId) return;

    setLoadingPlanId(planId);
    const planDetail = subscriptionPlanDetails[planId];

    try {
      ensureRazorpayCheckoutAvailable();
      const payload = createPaymentInitiatePayload(userPublicId, planId);
      console.log("[subscription.payment-initiate]", {
        userPublicId: payload.userPublicId,
        planId: payload.planId,
        amount: payload.amount,
        subscriptionTenure: payload.subscriptionTenure
      });
      const initiateResult = await initiateSubscriptionPayment(payload);
      const checkoutResponse = await openRazorpayCheckout({
        keyId: initiateResult.keyId,
        amount: initiateResult.amount,
        currency: initiateResult.currency,
        razorpayOrderId: initiateResult.razorpayOrderId,
        planName: planDetail.name,
        description: payload.planDescription,
        user: userPrefill
      });

      const razorpayOrderId = checkoutResponse.razorpay_order_id || initiateResult.razorpayOrderId;
      const razorpayPaymentId = checkoutResponse.razorpay_payment_id || "";
      const razorpaySignature = checkoutResponse.razorpay_signature || "";

      if (!razorpayPaymentId || !razorpaySignature) {
        throw new Error("Razorpay did not return complete payment details.");
      }

      await acknowledgeSubscriptionPayment({
        transactionId: initiateResult.transactionId,
        razorpayOrderId,
        razorpayPaymentId,
        razorpaySignature,
        paymentMode: "online"
      });

      const record = buildSubscriptionRecord({
        userPublicId,
        planId,
        transactionId: initiateResult.transactionId
      });
      setActiveSubscription(record);
      router.replace("/payment-success");
    } catch (error) {
      const message = getPaymentErrorMessage(error);
      setLastPayment({ status: "failed", message });
      router.replace("/payment-failed");
    } finally {
      setLoadingPlanId(null);
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={["top", "left", "right"]}>
      <View style={styles.fixedHeader}>
        <Button mode="text" icon="arrow-left" compact onPress={() => router.replace(homeRoute)}>Back</Button>
        <Text style={styles.headerTitle} numberOfLines={1}>Subscription Plan</Text>
        <View style={styles.headerActions}>
          <LanguageSelector />
        </View>
      </View>
      <ScrollView ref={scrollRef} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <View style={styles.orbit} pointerEvents="none">
            <MaterialCommunityIcons name="weather-night" size={76} color="#ffda89" />
          </View>
          <Text style={styles.kicker}>APSRA ASTRO PREMIUM</Text>
          <Text style={styles.heroTitle}>{active ? "My subscription" : "First 2 days free"}</Text>
          <Text style={styles.heroText}>
            {active ? "Renew or upgrade within 10 days of expiry." : "Introductory offer for new members. After your trial, you pay for the full plan duration plus GST."}
          </Text>
        </View>

        {userPublicId && (access.data?.kind !== "inactive" || access.data.expiredPlans.length > 0) ? (
          <ApiSubscriptionStatusCard userPublicId={userPublicId} onUpgrade={scrollToPlans} />
        ) : null}

        <View onLayout={(event) => { planGridY.current = event.nativeEvent.layout.y; }}>
          <Text style={styles.heading}>Choose your plan</Text>
          <View
            style={[styles.comparison, width >= 800 && styles.columns]}
            onLayout={(event) => { comparisonY.current = event.nativeEvent.layout.y; }}
          >
            <View style={[styles.options, width >= 800 && styles.column]} accessibilityRole="radiogroup">
              {orderedSubscriptionPlanIds.map((planId) => {
                const plan = subscriptionPlans[planId];
                const detail = subscriptionPlanDetails[planId];
                const checked = selectedId === planId;
                return (
                  <Pressable
                    key={planId}
                    accessibilityRole="radio"
                    accessibilityState={{ checked, disabled: !!loadingPlanId }}
                    disabled={!!loadingPlanId}
                    onPress={() => selectPlan(planId)}
                    style={[styles.option, checked && styles.selected]}
                  >
                    <MaterialCommunityIcons
                      name={checked ? "radiobox-marked" : "radiobox-blank"}
                      size={21}
                      color={checked ? "#11665f" : "#89999a"}
                    />
                    <View style={styles.duration}>
                      <Text style={styles.tenure}>{plan.tenure}</Text>
                      {current?.planId === planId || detail.badge ? (
                        <Text style={styles.badge}>{current?.planId === planId ? "Current plan" : detail.badge}</Text>
                      ) : null}
                    </View>
                    <View style={styles.cost}>
                      <Text style={styles.price}>
                        {monthlyLabel(plan.amount, plan.tenure)}
                        <Text style={styles.suffix}> / month + GST</Text>
                      </Text>
                      <Text style={styles.total}>Total ₹{plan.amount.toLocaleString("en-IN")} + GST</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
            <View
              style={[styles.summary, width >= 800 && styles.column]}
              onLayout={(event) => { summaryY.current = event.nativeEvent.layout.y; }}
            >
              <View style={styles.summaryTitle}>
                <MaterialCommunityIcons name="star-four-points" size={19} color={colors.amber} />
                <Text style={styles.planName} accessibilityLiveRegion="polite">
                  {subscriptionPlanDetails[selectedId].name} · {selected.tenure}
                </Text>
              </View>
              {planFeatures[selectedId].map((feature) => (
                <View key={feature} style={styles.featureRow}>
                  <MaterialCommunityIcons name="check-circle-outline" size={18} color="#11665f" />
                  <Text style={styles.featureText}>{feature}</Text>
                </View>
              ))}
              <View style={styles.divider} />
              {!action.allowed ? <Text style={styles.disabledReason}>{action.reason}</Text> : null}
              <Button
                mode="contained"
                buttonColor="#103b46"
                textColor="#ffffff"
                disabled={!userPublicId || !action.allowed || !!loadingPlanId}
                loading={!!loadingPlanId}
                onPress={() => handlePayNow(selectedId)}
                contentStyle={styles.payContent}
                style={styles.payButton}
              >
                Pay ₹{selected.amount.toLocaleString("en-IN")} + GST
              </Button>
            </View>
          </View>
        </View>

        <View style={styles.trustRow}>
          <TrustItem icon="shield-check" label="Trusted by 1,00,000+ Users" />
          <TrustItem icon="flower" label="Expert Verified Astrologers" />
          <TrustItem icon="lock-check" label="100% Secure Payments" />
          <TrustItem icon="headset" label="Dedicated Support" />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function TrustItem({ icon, label }: { icon: keyof typeof MaterialCommunityIcons.glyphMap; label: string }) {
  return (
    <View style={styles.trustItem}>
      <MaterialCommunityIcons name={icon} size={26} color={colors.amber} />
      <Text style={styles.trustText}>{label}</Text>
    </View>
  );
}

function monthlyLabel(amount: number, tenure: string) {
  const months = Number(tenure.match(/^\d+/)?.[0] || 1);
  return `₹${Math.round(amount / months).toLocaleString("en-IN")}`;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.cream },
  fixedHeader: { minHeight: 56, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: spacing.md, gap: spacing.sm, backgroundColor: colors.cream, borderBottomWidth: 1, borderBottomColor: "#f0dfae", zIndex: 40 },
  headerTitle: { flex: 1, minWidth: 0, color: "#103b46", fontSize: 16, lineHeight: 20, fontWeight: "900", textAlign: "center" },
  headerActions: { width: 72, flexDirection: "row", justifyContent: "flex-end", zIndex: 45 },
  content: { width: "100%", maxWidth: 1000, alignSelf: "center", padding: 16, paddingBottom: 44, gap: 20 },
  hero: { borderRadius: 20, backgroundColor: "#103b46", padding: 20, gap: 8, overflow: "hidden" },
  orbit: {
    position: "absolute", right: -36, top: -40, width: 168, height: 168, borderRadius: 84,
    alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#48646a", opacity: 0.22
  },
  kicker: { color: "#ffda89", fontSize: 11, fontWeight: "800", letterSpacing: 1.6 },
  heroTitle: { color: "#fffaf0", fontFamily: "serif", fontSize: 30, lineHeight: 38, fontWeight: "700" },
  heroText: { maxWidth: 520, color: "#e0eeec", lineHeight: 21 },
  heading: { fontSize: 21, fontWeight: "800", color: "#103b46", marginBottom: 12 },
  comparison: { gap: 16 },
  columns: { flexDirection: "row", alignItems: "flex-start" },
  column: { flex: 1, minWidth: 0 },
  options: { gap: 10 },
  option: {
    flexDirection: "row", alignItems: "center", gap: 8, padding: 12, minHeight: 80,
    backgroundColor: "#fff", borderColor: "#e6ded1", borderWidth: 1.5, borderRadius: 14
  },
  selected: { borderColor: "#11665f", backgroundColor: "#eaf7f3" },
  duration: { flex: 1, gap: 4 },
  tenure: { fontSize: 16, fontWeight: "800", color: "#103b46" },
  badge: {
    alignSelf: "flex-start", paddingHorizontal: 6, paddingVertical: 3, borderRadius: 6,
    color: "#79500e", backgroundColor: "#ffedc4", fontSize: 11, fontWeight: "700"
  },
  cost: { maxWidth: "54%", gap: 3 },
  price: { color: "#103b46", fontSize: 22, fontWeight: "800", textAlign: "right" },
  suffix: { color: "#435e61", fontSize: 12, fontWeight: "600" },
  total: { color: "#526365", fontSize: 12, textAlign: "right" },
  summary: { backgroundColor: "#fff", borderRadius: 16, borderWidth: 1, borderColor: "#e6ded1", padding: 18, gap: 11 },
  summaryTitle: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 5 },
  planName: { flex: 1, color: "#103b46", fontSize: 18, fontWeight: "800" },
  featureRow: { flexDirection: "row", alignItems: "center", gap: 9 },
  featureText: { flex: 1, color: "#324c50", fontSize: 14, lineHeight: 20 },
  divider: { height: 1, backgroundColor: "#e6ded1", marginVertical: 4 },
  disabledReason: { color: colors.danger, fontSize: 13, lineHeight: 18 },
  payButton: { borderRadius: 12 },
  payContent: { minHeight: 50 },
  trustRow: { padding: 8, flexDirection: "row", flexWrap: "wrap", gap: 12 },
  trustItem: { flexGrow: 1, flexBasis: 150, flexDirection: "row", alignItems: "center", gap: spacing.sm },
  trustText: { flex: 1, color: colors.cocoa, fontSize: 12, lineHeight: 16, fontWeight: "800" }
});
