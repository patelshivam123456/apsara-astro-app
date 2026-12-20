import { usePageRefresh } from "@/hooks/usePageRefresh";
import { useMemo, useRef, useState } from "react";
import { LinearGradient } from "expo-linear-gradient";
import { Image, Pressable, ScrollView, type ScrollViewInstance, StyleSheet, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Button, Text } from "react-native-paper";

import { ApiSubscriptionStatusCard } from "@/components/ApiSubscriptionStatusCard";
import { useSubscriptionAccess } from "@/hooks/useSubscriptionAccess";
import { LanguageSelector } from "@/components/LanguageSelector";
import { colors, homePalette as palette, spacing } from "@/constants/theme";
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
  const pageRefresh = usePageRefresh({ onRefresh: () => access.refetch(), disabled: !userPublicId || !!loadingPlanId });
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
      <LinearGradient colors={palette.background} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.85 }} style={StyleSheet.absoluteFill} />
      <View style={styles.fixedHeader}>
        <Pressable accessibilityLabel="Back" accessibilityRole="button" style={styles.back} onPress={() => router.replace(homeRoute)}>
          <MaterialCommunityIcons name="arrow-left" size={26} color={palette.ink} />
        </Pressable>
        <Text accessibilityRole="header" style={styles.headerTitle}>Subscription plans</Text>
        <LanguageSelector compact />
      </View>
      <ScrollView {...pageRefresh} ref={scrollRef} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {!active && access.data?.kind !== "trial" && !access.isPending && !access.isError && (
          <LinearGradient colors={["#F6D605", "#FAE244", "#FCE865"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.5 }} style={styles.hero}>
            <Image source={require("@/assets/home-banner-zodiac.png")} accessible={false} resizeMode="contain" style={styles.zodiac} />
            <View style={styles.kicker}>
              <MaterialCommunityIcons name="crown" size={19} color="#713508" />
              <Text style={styles.kickerText}>APSRA ASTRO PREMIUM</Text>
            </View>
            <Text style={styles.heroTitle}>First 2 days free</Text>
            <Text style={styles.heroText}>New members get a 2-day trial. After that, you pay the full plan price plus GST.</Text>
          </LinearGradient>
        )}

        {userPublicId && (access.data?.kind !== "inactive" || access.data.expiredPlans.length > 0) ? (
          <ApiSubscriptionStatusCard userPublicId={userPublicId} onUpgrade={scrollToPlans} />
        ) : null}

        <View onLayout={(event) => { planGridY.current = event.nativeEvent.layout.y; }}>
          <Text accessibilityRole="header" style={styles.heading}>Choose your plan</Text>
          <Text style={styles.renewal}>
            {active ? "Renew or upgrade within 10 days of expiry." : "Monthly rates exclude GST. You pay for the full term at checkout."}
          </Text>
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
                    <MaterialCommunityIcons name={checked ? "radiobox-marked" : "radiobox-blank"}
                      size={22} color={checked ? palette.green : "#978352"} />
                    <View style={styles.duration}>
                      <Text style={styles.tenure}>{detail.name}</Text>
                      <View style={styles.terms}>
                        <Text style={styles.term}>{plan.tenure}</Text>
                        {current?.planId === planId || detail.badge ? (
                          <Text style={[styles.badge, current?.planId === planId && styles.current]}>
                            {current?.planId === planId ? "Current plan" : detail.badge}
                          </Text>
                        ) : null}
                      </View>
                    </View>
                    <View style={styles.cost}>
                      <Text style={styles.price}>
                        {monthlyLabel(plan.amount, plan.tenure)}
                        <Text style={styles.suffix}> / month</Text>
                      </Text>
                      <Text style={styles.total}>₹{plan.amount.toLocaleString("en-IN")} total + GST</Text>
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
              <Text style={styles.included}>Included in your plan</Text>
              {planFeatures[selectedId].map((feature) => (
                <View key={feature} style={styles.featureRow}>
                  <MaterialCommunityIcons name="check-circle" size={17} color={palette.green} />
                  <Text style={styles.featureText}>{feature}</Text>
                </View>
              ))}
              <View style={styles.divider} />
              {!action.allowed ? <Text style={styles.disabledReason}>{action.reason}</Text> : null}
              <Button
                mode="contained"
                icon="lock-outline"
                buttonColor={palette.green}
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
  root: { flex: 1, backgroundColor: palette.background[1] },
  fixedHeader: { width: "100%", maxWidth: 1000, alignSelf: "center", minHeight: 56, flexDirection: "row", alignItems: "center", paddingHorizontal: spacing.md, gap: spacing.sm, zIndex: 40 },
  back: { width: 36, height: 44, justifyContent: "center", alignItems: "center" },
  headerTitle: { flex: 1, color: palette.ink, fontSize: 21, fontWeight: "700" },
  content: { width: "100%", maxWidth: 1000, alignSelf: "center", paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: 48, gap: 20 },
  hero: { borderRadius: 24, padding: 18, gap: 5, overflow: "hidden" },
  zodiac: { position: "absolute", right: -68, top: -8, width: 260, height: 173, opacity: 0.46 },
  kicker: { flexDirection: "row", alignItems: "center", gap: 6 },
  kickerText: { color: "#713508", fontSize: 11, fontWeight: "700", letterSpacing: 1 },
  heroTitle: { color: palette.ink, fontFamily: "serif", fontSize: 26, lineHeight: 34, fontWeight: "700" },
  heroText: { width: "78%", maxWidth: 480, color: "#514617", fontSize: 13, lineHeight: 18 },
  heading: { fontSize: 19, fontWeight: "700", color: palette.ink },
  renewal: { color: palette.muted, fontSize: 13, lineHeight: 19, marginTop: 4 },
  comparison: { marginTop: spacing.md, gap: spacing.lg },
  columns: { flexDirection: "row", alignItems: "flex-start" },
  column: { flex: 1, minWidth: 0 },
  options: { gap: 10 },
  option: {
    flexDirection: "row", alignItems: "center", gap: 9, padding: 13, minHeight: 84,
    backgroundColor: palette.card, borderColor: palette.cardBorder, borderWidth: 1, borderRadius: 20
  },
  selected: { borderColor: palette.green, borderWidth: 2, padding: 12, backgroundColor: "#F0F8E7" },
  duration: { flex: 1, gap: 4 },
  tenure: { fontSize: 16, lineHeight: 21, fontWeight: "700", color: palette.ink },
  terms: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 5 },
  term: { color: palette.muted, fontSize: 13 },
  badge: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: 9, color: "#713508", backgroundColor: "#FFEA9F", fontSize: 11, fontWeight: "600" },
  current: { backgroundColor: "#DBEFCE", color: "#126735" },
  cost: { maxWidth: "46%", gap: 4 },
  price: { color: palette.ink, fontSize: 20, fontWeight: "700", textAlign: "right" },
  suffix: { color: palette.muted, fontSize: 12, fontWeight: "500" },
  total: { color: palette.muted, fontSize: 12, lineHeight: 16, textAlign: "right" },
  summary: { backgroundColor: palette.card, borderRadius: 24, borderWidth: 1, borderColor: palette.cardBorder, padding: spacing.lg, gap: 10 },
  summaryTitle: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  planName: { flex: 1, color: "#621D16", fontSize: 18, fontWeight: "700" },
  included: { color: palette.muted, fontSize: 13, marginBottom: 2 },
  featureRow: { flexDirection: "row", alignItems: "center", gap: 9 },
  featureText: { flex: 1, color: palette.ink, fontSize: 14, lineHeight: 20 },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 4 },
  disabledReason: { color: colors.cocoa, fontSize: 13, lineHeight: 18 },
  payButton: { borderRadius: 15 },
  payContent: { minHeight: 50 },
  trustRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md, paddingHorizontal: 4 },
  trustItem: { flexGrow: 1, flexBasis: 132, flexDirection: "row", alignItems: "center", gap: spacing.sm },
  trustText: { flex: 1, color: colors.cocoa, fontSize: 12, lineHeight: 16, fontWeight: "500" }
});
