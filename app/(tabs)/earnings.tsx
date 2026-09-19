import { FullScreenLoader } from "@/components/atoms/FullScreenLoader";
import {
  EarningsStatCard,
  PaymentHistoryItem,
  PaymentMethodCard,
  WithdrawModal,
} from "@/components/earnings";
import {
  ClockArrowIcon,
  CoinsIcon,
  CreditCardFillIcon,
  GearIcon,
} from "@/components/icons";
import { GuestGate } from "@/components/guest/GuestGate";
import { TabScreenLayout } from "@/components/layouts/TabScreenLayout";
import { EsewaPaymentForm } from "@/components/payment/EsewaPaymentForm";
import { ThriftCoinCard } from "@/components/thriftcoin";
import { Typography } from "@/components/ui/Typography";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { useTour } from "@/contexts/TourContext";
import { useIsClosetLayout } from "@/hooks/useIsClosetLayout";
import { useTabBack } from "@/hooks/useTabBack";
import { supabase } from "@/lib/supabase";
import { router, useFocusEffect } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { alpha, colors } from "@/constants/tokens";

// ─────────────── Types ───────────────
interface PaymentData {
  payment_username: string;
  payment_qr_image: string | null;
}

interface WithdrawalRecord {
  amount: number;
  settledBy: string;
  transactionId: string;
  settlementDate: string;
}

interface RevenueData {
  pendingAmount: number;
  confirmedAmount: number;
  withdrawnAmount: number;
  withdrawalHistory: WithdrawalRecord[];
}

interface PaymentRequest {
  id: string;
  amount: number;
  status: "pending" | "approved" | "released" | "rejected";
  notes: string | null;
  admin_notes: string | null;
  created_at: string;
  processed_at: string | null;
  released_at: string | null;
  transaction_id: string | null;
}

const PREVIEW_COUNT = 3;

// ─────────────── Screen ───────────────
export default function EarningsScreen() {
  const { user, isGuest } = useAuth();
  const toast = useToast();
  const { isActive, isTransitioning, currentStep, registerTarget, measureAndSetSpotlight } =
    useTour();
  const earningsOverviewRef = useRef<View>(null);
  const goBack = useTabBack();
  const insets = useSafeAreaInsets();
  // The closet layout opens Earnings full-screen: back button, no tab bar to
  // clear at the bottom.
  const isClosetLayout = useIsClosetLayout();
  const closetChrome = isClosetLayout
    ? { showBackButton: true, tabBarPadding: insets.bottom + 32 }
    : {};

  const [loading, setLoading] = useState(true);
  const [revenue, setRevenue] = useState<RevenueData | null>(null);
  const [paymentData, setPaymentData] = useState<PaymentData>({
    payment_username: "",
    payment_qr_image: null,
  });
  const [hasPaymentDetails, setHasPaymentDetails] = useState(false);
  const [thriftcoin, setThriftcoin] = useState(0);
  const [paymentRequests, setPaymentRequests] = useState<PaymentRequest[]>([]);
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);

  // ── Data loading ──
  const loadData = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    try {
      const { data: profile } = await supabase
        .from("profiles")
        .select("revenue, payment_username, payment_qr_image, thriftcoin")
        .eq("id", user.id)
        .single();

      if (profile) {
        setRevenue(
          profile.revenue && typeof profile.revenue === "object"
            ? (profile.revenue as RevenueData)
            : null,
        );
        setThriftcoin(profile.thriftcoin ?? 0);
        setPaymentData({
          payment_username: profile.payment_username || "",
          payment_qr_image: profile.payment_qr_image || null,
        });
        setHasPaymentDetails(
          !!(profile.payment_username && profile.payment_qr_image),
        );
      }

      const { data: requests, error: requestsError } = await supabase
        .from("payment_requests")
        .select("id, amount, status, notes, admin_notes, created_at, processed_at, released_at, transaction_id")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (!requestsError && requests) {
        setPaymentRequests(requests as PaymentRequest[]);
      }
    } catch (err) {
      console.error("Error loading earnings:", err);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  useEffect(() => {
    registerTarget("earnings_overview", earningsOverviewRef);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useFocusEffect(
    useCallback(() => {
      if (isActive && currentStep?.key === "earnings_overview") {
        measureAndSetSpotlight("earnings_overview");
      }
    }, [isActive, currentStep, measureAndSetSpotlight]),
  );

  // Re-attempt measurement after data loads — the ref View only renders once
  // loading=false and hasPaymentDetails=true, so early attempts (during loading) fail silently.
  useEffect(() => {
    if (loading || !hasPaymentDetails || !isActive || isTransitioning) return;
    if (currentStep?.key === "earnings_overview") {
      measureAndSetSpotlight("earnings_overview");
    }
  }, [loading, hasPaymentDetails, isActive, isTransitioning, currentStep?.key, measureAndSetSpotlight]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Withdrawal submission ──
  const handleWithdrawSubmit = async (amount: number, note: string) => {
    if (!user) return;

    const { error: insertError } = await supabase
      .from("payment_requests")
      .insert({
        user_id: user.id,
        amount,
        status: "pending",
        payment_method: paymentData.payment_username || "Not specified",
        account_details: {
          payment_username: paymentData.payment_username,
          payment_qr_image: paymentData.payment_qr_image,
        },
        notes: note || null,
      });

    if (insertError) throw new Error(insertError.message);

    const current: RevenueData = revenue ?? {
      pendingAmount: 0,
      confirmedAmount: 0,
      withdrawnAmount: 0,
      withdrawalHistory: [],
    };

    const updated: RevenueData = {
      ...current,
      confirmedAmount: Math.max(0, current.confirmedAmount - amount),
    };

    const { error: revenueError } = await supabase
      .from("profiles")
      .update({ revenue: updated, updated_at: new Date().toISOString() })
      .eq("id", user.id);

    if (revenueError) {
      console.error("Revenue update error:", revenueError);
      toast.error("Request sent, but balance sync failed. Refresh to update.");
    } else {
      setRevenue(updated);
    }

    toast.success("Withdrawal request submitted!");
    setShowWithdrawModal(false);
    await loadData();
  };

  if (isGuest) {
    return (
      <GuestGate
        title="Sign in to view earnings"
        description="Sign in or create an account to track your sales, payouts, and Thrift Coin."
        icon="card"
        onBack={goBack}
      />
    );
  }

  // ── Loading state ──
  if (loading) {
    return (
      <TabScreenLayout
        title="Earnings"
        headerVariant="light"
        {...closetChrome}
        scrollable={false}
      >
        <FullScreenLoader message="Loading your earnings..." />
      </TabScreenLayout>
    );
  }

  // ── Payment setup state ──
  if (!hasPaymentDetails) {
    return (
      <TabScreenLayout
        title="Earnings"
        headerVariant="light"
        {...closetChrome}
        contentContainerStyle={{ padding: 20 }}
      >
        <EsewaPaymentForm
          userId={user?.id ?? ""}
          initialUsername={paymentData.payment_username}
          initialQrImage={paymentData.payment_qr_image}
          title="Setup Payment"
          subtitle="Link your eSewa wallet to start receiving withdrawals."
          onCancel={undefined}
          onSuccess={() => {
            setHasPaymentDetails(true);
            loadData();
          }}
        />
      </TabScreenLayout>
    );
  }

  // ── Main earnings view ──
  const pendingAmount = revenue?.pendingAmount ?? 0;
  const confirmedBalance = revenue?.confirmedAmount ?? 0;
  const withdrawnAmount = revenue?.withdrawnAmount ?? 0;
  // Lifetime earnings = everything the seller has ever made on Thriftverse.
  const totalEarned = pendingAmount + confirmedBalance + withdrawnAmount;
  const previewRequests = paymentRequests.slice(0, PREVIEW_COUNT);
  const hasMoreRequests = paymentRequests.length > PREVIEW_COUNT;

  return (
    <TabScreenLayout
      title="Earnings"
      headerVariant="light"
      {...closetChrome}
      onRefresh={loadData}
      contentContainerStyle={{ padding: 16, gap: 16 }}
    >
      {/* ── ThriftCoin reward balance ── */}
      <View style={{ gap: 10 }}>
        <ThriftCoinCard balance={thriftcoin} />
        <TouchableOpacity
          onPress={() => router.push("/thriftcoin/buy")}
          activeOpacity={0.85}
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            paddingVertical: 12,
            borderRadius: 12,
            backgroundColor: colors.amber,
          }}
        >
          <CoinsIcon width={18} height={18} color={colors.ink} />
          <Typography variation="button" style={{ color: colors.ink }}>
            Buy Thrift Coin
          </Typography>
        </TouchableOpacity>
      </View>

      {/* ── Earnings overview (4 sections) ── */}
      <Typography
        variation="caption"
        style={{
          color: alpha(colors.ink, 0.5),
          letterSpacing: 1,
          textTransform: "uppercase",
          fontSize: 11,
          marginTop: 4,
          marginLeft: 2,
        }}
      >
        Earnings Overview
      </Typography>
      <View ref={earningsOverviewRef} collapsable={false} style={{ gap: 12 }}>
        <View style={{ flexDirection: "row", gap: 12 }}>
          <EarningsStatCard
            variant="emphasis"
            label="Total Earned"
            amount={totalEarned}
            iconName="chart.line.uptrend.xyaxis"
            accentColor={colors.amber}
            tooltip="Your total lifetime earnings from sales and referrals on Thriftverse."
          />
          <EarningsStatCard
            label="Pending"
            amount={pendingAmount}
            iconName="clock.fill"
            accentColor={colors.warning}
            tooltip="Earnings from orders currently in transit or awaiting delivery confirmation."
          />
        </View>
        <View style={{ flexDirection: "row", gap: 12 }}>
          <EarningsStatCard
            label="Confirmed"
            amount={confirmedBalance}
            iconName="checkmark.circle.fill"
            accentColor={colors.success}
            tooltip="Cleared funds available for immediate withdrawal."
          />
          <EarningsStatCard
            label="Withdrawn"
            amount={withdrawnAmount}
            iconName="arrow.up.right"
            accentColor={colors.inkSoft}
            tooltip="Total earnings payouts transferred to your personal account."
          />
        </View>
      </View>

      {/* ── Withdraw CTA ── */}
      <TouchableOpacity
        onPress={() => setShowWithdrawModal(true)}
        activeOpacity={0.85}
        disabled={confirmedBalance <= 0}
        style={{
          backgroundColor: colors.ink,
          borderRadius: 16,
          paddingVertical: 18,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 10,
          opacity: confirmedBalance > 0 ? 1 : 0.45,
          shadowColor: colors.ink,
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.25,
          shadowRadius: 10,
          elevation: 6,
        }}
      >
        <CreditCardFillIcon width={20} height={20} color={colors.white} />
        <Typography
          variation="body-sm"
          style={{ color: colors.white, fontSize: 17, fontWeight: "600" }}
        >
          Withdraw Request
        </Typography>
      </TouchableOpacity>

      {confirmedBalance <= 0 && (
        <Typography
          variation="caption"
          style={{
            textAlign: "center",
            color: alpha(colors.ink, 0.4),
            marginTop: -8,
          }}
        >
          No confirmed balance available for withdrawal
        </Typography>
      )}

      {/* ── Payment method card ── */}
      <PaymentMethodCard
        username={paymentData.payment_username}
        qrImageUrl={paymentData.payment_qr_image}
        onChangePress={() => router.push("/settings/payment-method")}
      />

      {/* ── Payment history ── */}
      <View>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 12,
            paddingHorizontal: 2,
          }}
        >
          <Typography
            variation="h3"
            style={{ fontSize: 18, color: colors.ink, fontWeight: "700" }}
          >
            Payment History
          </Typography>
          <TouchableOpacity activeOpacity={0.7}>
            <GearIcon width={20} height={20} color={alpha(colors.ink, 0.4)} />
          </TouchableOpacity>
        </View>

        {paymentRequests.length === 0 ? (
          <View
            style={{
              backgroundColor: colors.white,
              borderRadius: 16,
              padding: 32,
              alignItems: "center",
              borderWidth: 1,
              borderColor: alpha(colors.ink, 0.06),
            }}
          >
            <View
              style={{
                width: 56,
                height: 56,
                backgroundColor: colors.canvasSunk,
                borderRadius: 28,
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 12,
              }}
            >
              <ClockArrowIcon width={24} height={24} color={colors.inkFaint} />
            </View>
            <Typography
              variation="body-sm"
              style={{ color: colors.inkSoft, textAlign: "center" }}
            >
              No withdrawal requests yet
            </Typography>
            <Typography
              variation="caption"
              style={{ color: colors.inkFaint, textAlign: "center", marginTop: 4 }}
            >
              Your requests will appear here
            </Typography>
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            {previewRequests.map((req) => (
              <PaymentHistoryItem
                key={req.id}
                id={req.id}
                amount={req.amount}
                createdAt={req.created_at}
                status={req.status}
                adminNotes={req.admin_notes}
                transactionId={req.transaction_id}
                processedAt={req.processed_at}
                releasedAt={req.released_at}
              />
            ))}

            {hasMoreRequests && (
              <TouchableOpacity
                onPress={() => router.push("/earnings/all-transactions")}
                activeOpacity={0.7}
                style={{ alignItems: "center", paddingVertical: 12 }}
              >
                <Typography
                  variation="body-sm"
                  style={{ color: colors.amber, fontSize: 14, fontWeight: "600" }}
                >
                  View All Transactions
                </Typography>
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>

      {/* ── Withdrawal modal (rendered outside scroll, inside layout) ── */}
      <WithdrawModal
        visible={showWithdrawModal}
        availableBalance={confirmedBalance}
        paymentUsername={paymentData.payment_username}
        onClose={() => setShowWithdrawModal(false)}
        onSubmit={handleWithdrawSubmit}
      />
    </TabScreenLayout>
  );
}
