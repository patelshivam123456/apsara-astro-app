import { useQuery } from "@tanstack/react-query";
import { Redirect, router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { FlatList, StyleSheet, View } from "react-native";
import { ActivityIndicator, Button, IconButton, SegmentedButtons, Text } from "react-native-paper";
import { SafeAreaView } from "react-native-safe-area-context";

import { LoadingState } from "@/components/StateViews";
import { colors, spacing } from "@/constants/theme";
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
      <View style={styles.row}>
        <IconButton icon="arrow-left" accessibilityLabel={t("Back")}
          onPress={() => router.canGoBack() ? router.back() : router.replace("/wallet")} />
        <Text variant="titleLarge" style={styles.title}>{t("Subscription & Wallet History")}</Text>
      </View>
      <SegmentedButtons value={tab} onValueChange={setTab} buttons={[
        { value: "SUBSCRIPTION", label: t("Subscription") },
        { value: "WALLET", label: t("Wallet") }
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
        ListEmptyComponent={isLoading ? <ActivityIndicator /> : isError ? undefined :
          <Text style={styles.center}>{t(tab === "WALLET" ? "No wallet transactions yet." : "No subscription transactions yet.")}</Text>}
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
        <Text variant="titleMedium">{item.currency === "INR" ? formatWalletAmount(item.amount) : `${item.currency} ${item.amount}`}</Text>
      </View>
      <View style={styles.row}>
        <Text style={{ color: item.paymentStatus === "SUCCESS" ? colors.success : colors.cocoa }}>{item.paymentStatus}</Text>
        <Text variant="bodySmall">{item.paymentCompletionDate}</Text>
      </View>
      {subscription && <>
        <Text>{[item.current && t("Current plan"), item.subscriptionStatus, item.subscriptionTenure].filter(Boolean).join(" · ")}</Text>
        {!!dates && <Text>{dates}</Text>}
      </>}
      <Text selectable variant="bodySmall" style={{ color: colors.cocoa }}>{t("Transaction ID")} · {item.transactionId}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.cream, paddingHorizontal: spacing.lg, gap: spacing.md },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  title: { flex: 1, color: colors.ink },
  center: { alignSelf: "center", marginTop: spacing.xl },
  list: { flexGrow: 1, gap: spacing.md, paddingVertical: spacing.sm },
  card: { padding: spacing.lg, gap: spacing.sm, backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.border }
});
