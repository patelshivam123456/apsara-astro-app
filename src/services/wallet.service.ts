import { ENDPOINTS, TRANSACTION_API_BASE_URL } from "@/constants/api";
import { RAZORPAY_KEY_ID } from "@/constants/subscription";
import type { RazorpaySuccessResponse } from "@/services/subscription.service";
import { api } from "@/services/apiClient";

const walletPath = "/transactions/payment/v1/wallet";
const rupees = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0
});

export function formatWalletAmount(amount: number) {
  return rupees.format(amount);
}

type WalletResponse<T> = { success?: boolean; message?: string; data?: T };
type BalanceValue = number | string;
type BalanceFields = {
  balance?: BalanceValue;
  walletBalance?: BalanceValue;
  availableBalance?: BalanceValue;
  amount?: BalanceValue;
};

type BalancePayload = BalanceValue | BalanceFields;
type BalanceResponse = BalanceValue | (WalletResponse<BalancePayload> & BalanceFields);

export async function getWalletBalance(signal: AbortSignal) {
  const response = await api.get<unknown, BalanceResponse>(
    `${walletPath}/balance`,
    { baseURL: TRANSACTION_API_BASE_URL, signal }
  );
  const envelope = typeof response === "object" ? response : undefined;
  if (envelope?.success === false) throw new Error(envelope.message || "Unable to load wallet balance.");

  const data = envelope?.data ?? response;
  const value = typeof data === "object" && data !== null
    ? data.balance ?? data.walletBalance ?? data.availableBalance ?? data.amount
    : data;
  const balance = typeof value === "number" || (typeof value === "string" && value.trim())
    ? Number(value)
    : NaN;
  if (!Number.isFinite(balance)) throw new Error("Invalid wallet balance received.");
  return balance;
}

type WalletOrder = {
  razorpayOrderId?: string;
  razorpay_order_id?: string;
  orderId?: string;
  order_id?: string;
  order?: { id?: string };
  transactionId?: string;
  transaction_id?: string;
  transactionPublicId?: string;
  paymentTransactionId?: string;
  id?: string;
  razorpayKeyId?: string;
  razorpay_key_id?: string;
  keyId?: string;
  key?: string;
};

export async function initiateWalletRecharge(amount: number) {
  const response = await api.post<unknown, WalletResponse<WalletOrder> & WalletOrder>(
    `${walletPath}/initiate`,
    { amount, currency: "INR" },
    { baseURL: TRANSACTION_API_BASE_URL, headers: { "Content-Type": "application/json" } }
  );
  if (response?.success === false) throw new Error(response.message || "Unable to start wallet recharge.");

  const data = response?.data ?? response;
  const razorpayOrderId = data?.razorpayOrderId ?? data?.razorpay_order_id ?? data?.orderId ?? data?.order_id ?? data?.order?.id;
  const transactionId = data?.transactionId ?? data?.transaction_id ?? data?.transactionPublicId ?? data?.paymentTransactionId ?? data?.id;
  if (typeof razorpayOrderId !== "string" || !razorpayOrderId.startsWith("order_") ||
      !transactionId || transactionId === razorpayOrderId) {
    throw new Error("Wallet checkout is missing payment order details.");
  }

  return {
    razorpayOrderId,
    transactionId,
    keyId: data.razorpayKeyId || data.razorpay_key_id || data.keyId || data.key || RAZORPAY_KEY_ID,
    amount,
    currency: "INR"
  };
}

export async function acknowledgeWalletRecharge(
  order: Awaited<ReturnType<typeof initiateWalletRecharge>>,
  payment: RazorpaySuccessResponse
) {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = payment;
  if (razorpay_order_id !== order.razorpayOrderId || !razorpay_payment_id || !razorpay_signature) {
    throw new Error("Razorpay did not return complete payment details for this wallet order.");
  }

  const response = await api.post<unknown, WalletResponse<{ paymentStatus?: string }> & { paymentStatus?: string }>(
    `${walletPath}/payment-acknowledge`,
    {
      transactionId: order.transactionId,
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
      paymentMode: "online"
    },
    { baseURL: TRANSACTION_API_BASE_URL }
  );
  const status = (response?.data?.paymentStatus ?? response?.paymentStatus)?.toUpperCase();
  if (status === "FAILED" || status === "FAILURE") return "failed";
  if (response?.success !== true || (status && status !== "SUCCESS")) return "pending";
  return "success";
}

export type PaymentTransaction = {
  transactionId: string;
  paymentPurpose: string;
  amount: number;
  currency: string;
  paymentStatus: string;
  paymentCompletionDate: string | null;
  planDescription: string | null;
  subscriptionTenure: string | null;
  subscriptionStatus: string | null;
  subscriptionStartDate: string | null;
  subscriptionEndDate: string | null;
  current: boolean;
};

export async function getPaymentHistory(signal: AbortSignal) {
  const response = await api.get<unknown, WalletResponse<PaymentTransaction[]>>(
    ENDPOINTS.myTransactions,
    { baseURL: TRANSACTION_API_BASE_URL, signal }
  );
  if (!response?.success || !Array.isArray(response.data)) {
    throw new Error(response?.message || "Unable to load payment history.");
  }
  return response.data;
}
