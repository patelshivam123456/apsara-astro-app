import { night } from "@/hooks/useAppStyles";
import { usePageRefresh } from "@/hooks/usePageRefresh";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { ScrollView } from "react-native";
import { Button, Text, useTheme } from "react-native-paper";
import { SafeAreaView } from "react-native-safe-area-context";

import { colors, spacing } from "@/constants/theme";
import { useTranslation } from "@/context/LanguageContext";
import { useWalletAccess } from "@/hooks/useWalletBalance";
import { formatWalletAmount } from "@/services/wallet.service";

export default function WalletResult() {
  const { dark } = useTheme();
  const pageRefresh = usePageRefresh({ queries: ["wallet-balance", "payment-history"] });
  const { t } = useTranslation();
  const { result, amount, transactionId, message } = useLocalSearchParams<{
    result: string; amount?: string; transactionId?: string; message?: string;
  }>();
  const access = useWalletAccess();
  if (!access) return <Redirect href="/astrologer" />;

  const success = result === "success";
  const failed = result === "failed";
  const color = success ? colors.success : failed ? colors.danger : colors.amber;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: dark ? night.background[0] : colors.cream }}>
      <ScrollView {...pageRefresh} contentContainerStyle={{ flexGrow: 1, justifyContent: "center", alignItems: "center", padding: spacing.xl, gap: spacing.lg }}>
        <MaterialCommunityIcons size={76} color={color}
          name={success ? "check-circle" : failed ? "close-circle" : "clock-outline"} />
        <Text variant="headlineSmall" style={{ textAlign: "center", color }}>
          {t(success ? "Wallet recharge successful" : failed ? "Wallet recharge failed" : "Payment confirmation pending")}
        </Text>
        {amount && <Text variant="headlineMedium">{formatWalletAmount(Number(amount))}</Text>}
        {!success && <Text style={{ textAlign: "center" }}>
          {failed ? message || t("Your payment failed.") : t("Payment confirmation is pending. Check your wallet balance before retrying.")}
        </Text>}
        {transactionId && <Text selectable variant="bodySmall">{t("Transaction ID")} · {transactionId}</Text>}
        <Button mode="contained" onPress={() => router.canGoBack() ? router.back() : router.replace("/wallet")}>
          {t(failed ? "Try Again" : "Back to Wallet")}
        </Button>
        <Button icon="history" onPress={() => router.replace("/wallet-history")}>{t("Wallet History")}</Button>
      </ScrollView>
    </SafeAreaView>
  );
}
