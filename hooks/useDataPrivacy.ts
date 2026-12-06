import type { DeleteInfo } from "@/components/data-privacy/DeleteModal";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { Events, track } from "@/lib/analytics/events";
import { getOrdersBySeller } from "@/lib/database-helpers";
import { supabase } from "@/lib/supabase";
import { SUPPORT_EMAIL } from "@/lib/support";
import { clearAuth, signOutUser } from "@/store/authSlice";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { clearProfile } from "@/store/profileSlice";
import { router } from "expo-router";
import { useState } from "react";
import { Linking } from "react-native";

// While an order is any of these, the account still owes someone something.
const ACTIVE_ORDER_STATUSES = ["pending", "processing", "confirmed", "shipped"];

export interface DataSummary {
  name: string;
  email: string;
  memberSince: string;
  activeListings: number;
  totalListings: number;
  totalOrders: number;
}

/** What we hold, how to get a copy, and deleting the account for good. */
export function useDataPrivacy() {
  const dispatch = useAppDispatch();
  const toast = useToast();
  const { user } = useAuth();
  const profile = useAppSelector((s) => s.profile.profile);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [summary, setSummary] = useState<DataSummary | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteInfo, setDeleteInfo] = useState<DeleteInfo | null>(null);
  const [deleting, setDeleting] = useState(false);

  const countActiveOrders = async () => {
    const result = await getOrdersBySeller(user!.id);
    return result.success ? result.data.filter((o: any) => ACTIVE_ORDER_STATUSES.includes(o.status)).length : 0;
  };

  // Listings belong to their seller through `store_id`.
  const countListings = () => supabase.from("products").select("id", { count: "exact", head: true }).eq("store_id", user!.id);

  const openSummary = async () => {
    if (!user) return;
    setSummary(null);
    setSummaryOpen(true);
    try {
      const [active, total, orders] = await Promise.all([
        // Live in Explore: in stock and verified (lib/listing-status "active").
        countListings().eq("status", "available").eq("verification_status", "verified"),
        countListings(),
        supabase.from("orders").select("id", { count: "exact", head: true }).eq("seller_id", user.id),
      ]);
      const failed = active.error ?? total.error ?? orders.error;
      if (failed) throw failed;
      setSummary({
        name: profile?.name || "—",
        email: user.email || "—",
        memberSince: user.created_at ? new Date(user.created_at).toLocaleDateString("en-US", { month: "long", year: "numeric" }) : "—",
        activeListings: active.count ?? 0,
        totalListings: total.count ?? 0,
        totalOrders: orders.count ?? 0,
      });
    } catch {
      toast.error("Couldn't load your data");
      setSummaryOpen(false);
    }
  };

  const requestExport = () => {
    const subject = encodeURIComponent("Data export request – Thriftverse");
    const body = encodeURIComponent(`Hi Thriftverse,\n\nPlease send an export of all data for my account.\n\nEmail: ${user?.email ?? ""}\n\nThank you.`);
    Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`).catch(() =>
      toast.error("No mail app found on this device"),
    );
  };

  const openDelete = async () => {
    if (!user) return;
    setDeleteInfo(null);
    setDeleteOpen(true);
    try {
      const [activeOrders, listings] = await Promise.all([countActiveOrders(), countListings()]);
      if (listings.error) throw listings.error;
      setDeleteInfo({ activeOrders, totalListings: listings.count ?? 0 });
    } catch {
      toast.error("Couldn't check your account status.");
      setDeleteOpen(false);
    }
  };

  const confirmDelete = async () => {
    if (!user) return;
    setDeleting(true);
    try {
      // Re-check at the last moment: an order may have landed while this was open.
      const activeOrders = await countActiveOrders();
      if (activeOrders > 0) {
        toast.error("You still have active orders. Finish them before deleting your account.");
        setDeleteInfo({ activeOrders, totalListings: deleteInfo?.totalListings ?? 0 });
        setDeleting(false);
        return;
      }
      // Take every listing down first, or the fallback below would leave them
      // live and buyable. A past order can block the hard delete, so mark them
      // sold out instead; if even that fails, stop before touching the account.
      const removed = await supabase.from("products").delete().eq("store_id", user.id);
      if (removed.error) {
        const hidden = await supabase
          .from("products")
          .update({ status: "out_of_stock", availability_count: 0 })
          .eq("store_id", user.id);
        if (hidden.error) throw hidden.error;
      }
      const { error } = await supabase.rpc("delete_user");
      if (error) {
        // Couldn't remove the row — strip it of everything personal instead.
        await supabase
          .from("profiles")
          .update({ name: "Deleted User", profile_image: null, payment_username: null, payment_qr_image: null, store_username: null })
          .eq("id", user.id);
      }
      track(Events.ACCOUNT_DELETE_REQUESTED);
      await dispatch(signOutUser());
      dispatch(clearAuth());
      dispatch(clearProfile());
      if (router.canDismiss()) router.dismissAll();
      router.replace("/(auth)/welcome");
    } catch {
      toast.error("Something went wrong. Please try again.");
      setDeleting(false);
    }
  };

  return {
    summaryOpen,
    summary,
    openSummary,
    closeSummary: () => setSummaryOpen(false),
    requestExport,
    deleteOpen,
    deleteInfo,
    deleting,
    openDelete,
    confirmDelete,
    closeDelete: () => {
      if (deleting) return;
      setDeleteOpen(false);
      setDeleteInfo(null);
    },
  };
}
