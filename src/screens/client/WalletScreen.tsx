import { createAppStyles, night } from "@/hooks/useAppStyles";
import { useRef, useState, type ComponentRef } from "react";
import { KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { Redirect, router } from "expo-router";
import { Button, Text, useTheme } from "react-native-paper";

import { LoadingState } from "@/components/StateViews";
import { colors, homePalette as palette, spacing } from "@/constants/theme";
import { useTranslation } from "@/context/LanguageContext";
import { useWalletAccess, useWalletBalance } from "@/hooks/useWalletBalance";
import { ensureRazorpayCheckoutAvailable, getPaymentErrorMessage, openRazorpayCheckout } from "@/services/subscription.service";
import { acknowledgeWalletRecharge, formatWalletAmount, initiateWalletRecharge } from "@/services/wallet.service";
import { useAuthStore } from "@/store/auth.store";
import { getUserContact, getUserDisplayName } from "@/utils/user";

const presetRows = [
  [[50, 100], [100, 100], [200, 100]],
  [[500, 100], [1000, 10], [2000, 10]],
  [[3000, 10], [4000, 12], [8000, 12]]
] as const;
const amountPattern = /^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/;

export function WalletScreen() {
  const { t } = useTranslation();
  const isAuthLoaded = useAuthStore((state) => state.isAuthLoaded);
  const walletAccess = useWalletAccess();

  if (!isAuthLoaded) return <LoadingState label={t("Wallet")} />;
  if (!walletAccess) return <Redirect href="/astrologer" />;
  return <WalletRecharge key={walletAccess} />;
}

function WalletRecharge() {
  const styles = useStyles();
  const { dark } = useTheme();
  const { t } = useTranslation();
  const balance = useWalletBalance();
  const user = useAuthStore((state) => state.user);
  const name = user?.firstName?.trim() || getUserDisplayName(user) || t("User");
  const amountInput = useRef<ComponentRef<typeof TextInput>>(null);
  const [amount, setAmount] = useState("100");
  const [pending, setPending] = useState(false);
  const submitting = useRef(false);
  const paise = Math.round(Number(amount) * 100);
  const validAmount = amountPattern.test(amount) && Number.isSafeInteger(paise) && paise > 0;
  const balanceLabel = balance.data !== undefined
    ? formatWalletAmount(balance.data)
    : balance.isError ? "—" : "…";

  async function proceed() {
    if (!validAmount || submitting.current) return;

    submitting.current = true;
    setPending(true);
    try {
      ensureRazorpayCheckoutAvailable();
      const order = await initiateWalletRecharge(paise / 100);
      const payment = await openRazorpayCheckout({
        ...order,
        planName: "Wallet",
        description: "Wallet recharge",
        user: { name, email: user?.email, contact: getUserContact(user) }
      });

      const result = await acknowledgeWalletRecharge(order, payment).catch(() => "pending");
      void balance.refetch();
      router.push({ pathname: "/wallet-result", params: { result, amount: String(order.amount), transactionId: order.transactionId } });
    } catch (error) {
      router.push({
        pathname: "/wallet-result",
        params: { result: "failed", message: getPaymentErrorMessage(error, t("Unable to complete wallet checkout.")) }
      });
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace("/astrologer");
  }

  return (
    <SafeAreaView style={styles.safe}>
      <LinearGradient colors={dark ? night.background : palette.background} start={{ x: 1, y: 0 }} end={{ x: 0, y: 1 }} style={StyleSheet.absoluteFill} />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.page}>
        <View style={styles.header}>
          <Pressable style={styles.iconButton} accessibilityRole="button" accessibilityLabel={t("Back")} onPress={goBack}>
            <MaterialCommunityIcons name="arrow-left" size={26} color={dark ? night.ink : palette.ink} />
          </Pressable>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{name.charAt(0).toUpperCase()}</Text>
          </View>
          <Text numberOfLines={1} style={styles.greeting}>{t("Hi")} {name}</Text>
          <Pressable
            style={styles.balance}
            accessibilityRole="button"
            accessibilityLabel={`${t("Wallet Balance")} ${balanceLabel}. ${t("Add Cash")}`}
            onPress={() => amountInput.current?.focus()}
          >
            <MaterialCommunityIcons name="wallet-outline" size={17} color={dark ? night.gold : colors.amber} />
            <View>
              <Text style={styles.addCash}>{t("Add Cash")}</Text>
              <Text style={styles.balanceText} accessibilityLiveRegion="polite">{balanceLabel}</Text>
            </View>
            <MaterialCommunityIcons name="plus-circle" size={20} color={dark ? night.green : palette.green} />
          </Pressable>
          <Pressable style={[styles.iconButton, styles.support]} accessibilityRole="button" accessibilityLabel={t("Customer Care")} onPress={() => router.push("/customer-care")}>
            <MaterialCommunityIcons name="chat-outline" size={22} color={dark ? night.ink : palette.ink} />
          </Pressable>
        </View>
        <ScrollView
          style={{ flex: 1 }}
          alwaysBounceVertical
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl refreshing={balance.isRefetching} onRefresh={() => void balance.refetch()} />
          }
        >
          {balance.isError && balance.data === undefined && (
            <Text style={styles.error}>{t("Unable to load wallet balance.")}</Text>
          )}
          <Button icon="history" onPress={() => router.push("/wallet-history")}>
            {t("Subscription & Wallet History")}
          </Button>
          <Text style={styles.amountLabel}>{t("Enter Amount here")}</Text>
          <View style={styles.amountRow}>
            <TextInput
              ref={amountInput}
              accessibilityLabel={t("Recharge amount")}
              style={styles.amountInput}
              value={amount}
              onChangeText={setAmount}
              keyboardType="decimal-pad"
              editable={!pending}
            />
            {[50, 100].map((increment) => (
              <Pressable
                key={increment}
                style={styles.increment}
                accessibilityRole="button"
                disabled={pending}
                onPress={() => setAmount(String(((validAmount ? paise : 0) + increment * 100) / 100))}
              >
                <Text style={styles.incrementText}>+ {formatWalletAmount(increment)}</Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.offer}>
            <MaterialCommunityIcons name="percent-circle" size={22} color={dark ? night.green : palette.green} />
            <Text style={styles.offerText}>{t("Get ₹100 Extra on ₹100 recharge!")}</Text>
          </View>
          <View style={styles.grid}>
            {presetRows.map((row) => (
              <View key={row[0][0]} style={styles.presetRow}>
                {row.map(([preset, bonus]) => {
                  const selected = validAmount && paise === preset * 100;
                  return (
                    <Pressable
                      key={preset}
                      accessibilityRole="button"
                      accessibilityState={{ selected, disabled: pending }}
                      disabled={pending}
                      onPress={() => setAmount(String(preset))}
                      style={[styles.preset, selected && styles.selected]}
                    >
                      <View style={[styles.presetMain, selected && styles.selectedMain]}>
                        <Text style={styles.presetAmount}>{formatWalletAmount(preset)}</Text>
                      </View>
                      <Text style={styles.bonus}>{bonus}% {t("Extra")}</Text>
                      {preset === 200 && <Text style={styles.popular}>{t("Most Popular")}</Text>}
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>
        </ScrollView>
        <View style={styles.footer}>
          {!!amount && !validAmount && (
            <Text style={styles.error}>{t("Enter a positive amount with up to two decimal places.")}</Text>
          )}
          <Button
            mode="contained"
            buttonColor="#F6E11C"
            textColor={dark ? night.ink : palette.ink}
            style={styles.proceed}
            contentStyle={styles.proceedContent}
            labelStyle={styles.proceedLabel}
            disabled={!validAmount || pending}
            loading={pending}
            onPress={proceed}
          >
            {t("Proceed")}
          </Button>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const useStyles = createAppStyles((dark) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: dark ? night.background[0] : palette.background[2] },
  page: { flex: 1, alignSelf: "center", width: "100%", maxWidth: 600 },
  header: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.md, minHeight: 66 },
  iconButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  support: { borderWidth: 1, borderColor: dark ? night.border : palette.cardBorder, borderRadius: 22, backgroundColor: dark ? night.surface : colors.surface },
  avatar: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: dark ? night.raised : "#E29C38" },
  avatarText: { color: "#FFF", fontSize: 17, fontWeight: "700" },
  greeting: { flex: 1, color: dark ? night.ink : palette.ink, fontSize: 17, fontWeight: "600" },
  balance: { flexDirection: "row", alignItems: "center", minHeight: 44, gap: spacing.xs, paddingHorizontal: spacing.sm, borderRadius: 22, borderWidth: 1, borderColor: dark ? night.border : palette.cardBorder, backgroundColor: dark ? night.surface : colors.surface },
  addCash: { color: dark ? night.ink : palette.ink, fontWeight: "600" },
  balanceText: { color: dark ? night.muted : colors.cocoa, fontSize: 12 },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.xxl, paddingBottom: spacing.xl },
  amountLabel: { color: dark ? night.ink : palette.ink, fontSize: 18 },
  amountRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, borderBottomWidth: 1, borderBottomColor: dark ? night.border : palette.muted, paddingVertical: spacing.md },
  amountInput: { flex: 1, minWidth: 0, minHeight: 44, fontSize: 26, color: dark ? night.ink : palette.ink, paddingVertical: 0 },
  increment: { minHeight: 44, justifyContent: "center", paddingHorizontal: spacing.sm, borderRadius: 10, borderWidth: StyleSheet.hairlineWidth, borderColor: dark ? night.border : palette.muted, backgroundColor: dark ? night.surface : colors.surface },
  incrementText: { color: dark ? night.ink : palette.ink, fontSize: 15 },
  offer: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.md, padding: spacing.md, borderRadius: 12, backgroundColor: dark ? night.surface : "#FBF2DA" },
  offerText: { flex: 1, color: dark ? night.ink : palette.ink, fontSize: 15 },
  grid: { gap: spacing.lg, marginTop: spacing.xxl },
  presetRow: { flexDirection: "row", gap: spacing.sm },
  preset: { flex: 1, minWidth: 0, borderRadius: 14, borderWidth: 1, borderColor: dark ? night.border : colors.border, backgroundColor: dark ? night.surface : colors.surface },
  selected: { borderColor: dark ? night.border : palette.cardBorder },
  presetMain: { minHeight: 62, alignItems: "center", justifyContent: "center", borderTopLeftRadius: 13, borderTopRightRadius: 13 },
  selectedMain: { backgroundColor: dark ? night.background[0] : palette.background[1] },
  presetAmount: { color: dark ? night.ink : palette.ink, fontSize: 19, fontWeight: "600" },
  bonus: { textAlign: "center", color: dark ? night.green : palette.green, backgroundColor: dark ? night.positive : "#E6F5EC", paddingVertical: spacing.xs, borderBottomLeftRadius: 13, borderBottomRightRadius: 13 },
  popular: { position: "absolute", top: -10, alignSelf: "center", borderRadius: 10, overflow: "hidden", backgroundColor: "#C94D25", color: "#FFF", fontSize: 10, paddingHorizontal: 6, paddingVertical: 2 },
  footer: { gap: spacing.sm, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, backgroundColor: dark ? night.surface : colors.surface },
  proceed: { borderRadius: 14 },
  proceedContent: { minHeight: 54 },
  proceedLabel: { fontSize: 18 },
  error: { color: dark ? night.danger : colors.danger },
}));
