import { LinearGradient } from "expo-linear-gradient";
import { useQuery } from "@tanstack/react-query";
import { Redirect, router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { FlatList, StyleSheet, View } from "react-native";
import { ActivityIndicator, Button, Icon, IconButton, SegmentedButtons, Text } from "react-native-paper";
import { SafeAreaView } from "react-native-safe-area-context";

import { LanguageSelector } from "@/components/LanguageSelector";
import { LoadingState } from "@/components/StateViews";
import { colors, homePalette as palette, spacing } from "@/constants/theme";
import { useTranslation } from "@/context/LanguageContext";
import { useWalletAccess } from "@/hooks/useWalletBalance";
import { formatWalletAmount, getPaymentHistory, type PaymentTransaction } from "@/services/wallet.service";
import { useAuthStore } from "@/store/auth.store";

export default function WalletHistory() {
  const { t } = useTranslation();
  const loaded = useAuthStore((state) => state.isAuthLoaded);
  const session = useWalletAccess();
  const [tab, setTab] = useState("WALLET");
  const { data, isLoading, isError, isRefetching, refetch } = useQuery({
    queryKey: ["payment-history", session],
    queryFn: ({ signal }) => getPaymentHistory(signal),
    enabled: Boolean(session),
    refetchOnMount: false
  });
  useFocusEffect(useCallback(() => {
    if (session) void refetch();
  }, [session, refetch]));

  if (!loaded) return <LoadingState label={t("Wallet History")} />;
  if (!session) return <Redirect href="/astrologer" />;
  return (
    <SafeAreaView style={styles.page}>
      <LinearGradient colors={palette.background} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.85 }} style={StyleSheet.absoluteFill} />
      <View style={styles.header}>
        <IconButton icon="arrow-left" size={26} iconColor={palette.ink} accessibilityLabel={t("Back")}
          onPress={() => router.canGoBack() ? router.back() : router.replace("/wallet")} />
        <Text accessibilityRole="header" style={styles.heading}>{t("Subscription & Wallet History")}</Text>
        <LanguageSelector compact />
      </View>
      <SegmentedButtons style={styles.tabs}
        theme={{ colors: { secondaryContainer: palette.green, onSecondaryContainer: "#fff", onSurface: palette.ink, outline: palette.cardBorder } }}
        value={tab} onValueChange={setTab} buttons={[
        { value: "SUBSCRIPTION", icon: "crown-outline", label: t("Subscription") },
        { value: "WALLET", icon: "wallet-outline", label: t("Wallet") }
      ]} />
      {isError && <View style={styles.center}>
        <Text>{t("Unable to load payment history.")}</Text>
        <Button onPress={() => void refetch()}>{t("Try Again")}</Button>
      </View>}
      <FlatList
        style={{ flex: 1 }}
        alwaysBounceVertical
        data={data?.filter(item => item.paymentPurpose === tab)}
        keyExtractor={item => item.transactionId}
        refreshing={isRefetching}
        onRefresh={() => void refetch()}
        contentContainerStyle={styles.list}
        ListEmptyComponent={isLoading ? <ActivityIndicator style={styles.center} color={palette.green} /> : isError ? undefined :
          <View style={styles.center}>
            <View style={styles.emptyIcon}>
              <Icon source={tab === "WALLET" ? "wallet-outline" : "crown-outline"} size={34} color={colors.amber} />
            </View>
            <Text style={styles.muted}>{t(tab === "WALLET" ? "No wallet transactions yet." : "No subscription transactions yet.")}</Text>
          </View>}
        renderItem={({ item }) => <TransactionCard item={item} />}
      />
    </SafeAreaView>
  );
}

function TransactionCard({ item }: { item: PaymentTransaction }) {
  const { t } = useTranslation();
  const subscription = item.paymentPurpose === "SUBSCRIPTION";
  const dates = [item.subscriptionStartDate, item.subscriptionEndDate].filter(Boolean).join(" – ");
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Text variant="titleMedium" style={styles.title}>
          {subscription ? item.planDescription || t("Subscription") : t("Wallet recharge")}
        </Text>
        <Text variant="titleMedium" style={styles.amount}>{item.currency === "INR" ? formatWalletAmount(item.amount) : `${item.currency} ${item.amount}`}</Text>
      </View>
      <View style={styles.row}>
        <Text style={[styles.status, item.paymentStatus === "SUCCESS" && styles.success]}>{item.paymentStatus}</Text>
        <Text variant="bodySmall" style={styles.muted}>{item.paymentCompletionDate}</Text>
      </View>
      {subscription && <>
        <Text style={styles.detail}>{[item.current && t("Current plan"), item.subscriptionStatus, item.subscriptionTenure].filter(Boolean).join(" · ")}</Text>
        {!!dates && <Text style={styles.muted}>{dates}</Text>}
      </>}
      <Text selectable variant="bodySmall" style={styles.transactionId}>{t("Transaction ID")} · {item.transactionId}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, width: "100%", maxWidth: 430, alignSelf: "center", backgroundColor: palette.background[2] },
  header: { minHeight: 56, paddingHorizontal: spacing.md, flexDirection: "row", alignItems: "center", gap: spacing.sm, zIndex: 2 },
  heading: { flex: 1, color: palette.ink, fontSize: 17, fontWeight: "700", textAlign: "center" },
  tabs: { marginHorizontal: spacing.lg, marginVertical: spacing.md, backgroundColor: palette.card, borderRadius: 24 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  title: { flex: 1, color: palette.ink, fontWeight: "700" },
  amount: { color: palette.ink, fontWeight: "700" },
  center: { alignItems: "center", marginTop: spacing.xl, gap: spacing.md, paddingHorizontal: spacing.md },
  emptyIcon: { padding: spacing.lg, borderRadius: 50, backgroundColor: palette.card, borderWidth: 1, borderColor: palette.cardBorder },
  list: { flexGrow: 1, gap: spacing.md, paddingHorizontal: spacing.lg, paddingBottom: spacing.xl },
  card: { padding: spacing.lg, gap: spacing.sm, backgroundColor: palette.card, borderRadius: 18, borderWidth: 1, borderColor: palette.cardBorder },
  status: { color: colors.cocoa, backgroundColor: palette.background[1], fontSize: 12, fontWeight: "700", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, overflow: "hidden" },
  success: { color: "#126536", backgroundColor: "#DDF4E4" },
  detail: { color: palette.ink },
  muted: { color: palette.muted, flexShrink: 1 },
  transactionId: { color: palette.muted, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border }
});
