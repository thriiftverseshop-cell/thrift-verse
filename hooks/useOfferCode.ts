import { useToast } from "@/contexts/ToastContext";
import { deleteMyOfferCode, getMyOfferCode, upsertMyOfferCode } from "@/lib/database-helpers";
import { closestDurationHours, DURATION_OPTIONS, type OfferCodeErrors, validateOfferCode } from "@/lib/offer-code";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchUserProfile } from "@/store/profileSlice";
import { useEffect, useState } from "react";

const NO_ERRORS: OfferCodeErrors = { code: "", discount: "" };

/**
 * The seller's single offer code: load the live one, create or update it, or
 * delete it. Saving an existing code restarts its expiry from now.
 */
export function useOfferCode() {
  const dispatch = useAppDispatch();
  const toast = useToast();
  const user = useAppSelector((state) => state.auth.user);
  const [code, setCode] = useState("");
  const [discount, setDiscount] = useState("");
  const [hours, setHours] = useState(DURATION_OPTIONS[0].hours);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [errors, setErrors] = useState<OfferCodeErrors>(NO_ERRORS);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<"saving" | "deleting" | null>(null);

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    getMyOfferCode().then((result) => {
      if (!active) return;
      if (result.success && result.data) {
        setCode(result.data.code);
        setDiscount(String(result.data.discount_percent));
        setExpiresAt(result.data.expires_at);
        setHours(closestDurationHours(result.data.expires_at));
      } else if (!result.success && result.error) {
        toast.error(result.error);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
    // Loaded once per signed-in user; toast is stable enough not to re-run this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const save = async () => {
    const found = validateOfferCode(code, discount);
    setErrors(found);
    if (!user?.id || found.code || found.discount) return;

    const updating = !!expiresAt;
    setBusy("saving");
    const result = await upsertMyOfferCode({
      code: code.trim().toUpperCase(),
      discountPercent: Number(discount),
      validHours: hours,
    });
    setBusy(null);

    if (!result.success || !result.data) {
      toast.error(result.error || "Couldn't save your offer code.");
      return;
    }
    setCode(result.data.code);
    setDiscount(String(result.data.discount_percent));
    setExpiresAt(result.data.expires_at);
    dispatch(fetchUserProfile(user.id));
    toast.success(updating ? "Offer code updated." : "Offer code created.");
  };

  const remove = async () => {
    if (!user?.id) return;
    setBusy("deleting");
    const result = await deleteMyOfferCode();
    setBusy(null);
    if (!result.success) {
      toast.error(result.error || "Couldn't delete your offer code.");
      return;
    }
    setCode("");
    setDiscount("");
    setExpiresAt(null);
    setHours(DURATION_OPTIONS[0].hours);
    dispatch(fetchUserProfile(user.id));
    toast.success("Offer code deleted.");
  };

  return {
    code,
    setCode: (value: string) => {
      setCode(value.toUpperCase().replace(/[^A-Z0-9_-]/g, ""));
      setErrors((current) => (current.code ? { ...current, code: "" } : current));
    },
    discount,
    setDiscount: (value: string) => {
      setDiscount(value.replace(/[^0-9]/g, ""));
      setErrors((current) => (current.discount ? { ...current, discount: "" } : current));
    },
    hours,
    setHours,
    expiresAt,
    errors,
    loading,
    saving: busy === "saving",
    deleting: busy === "deleting",
    save,
    remove,
  };
}
