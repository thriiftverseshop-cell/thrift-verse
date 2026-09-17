import { useToast } from "@/contexts/ToastContext";
import { createNCMComment, getNCMOrderComments, type NCMOrderComment } from "@/lib/ncm-helpers";
import { useEffect, useState } from "react";

const MAX_LENGTH = 500;

const newestFirst = (a: NCMOrderComment, b: NCMOrderComment) =>
  new Date(b.added_time).getTime() - new Date(a.added_time).getTime();

/**
 * The seller's message thread with NCM about one parcel. Loads only once
 * opened (`enabled`), reloads on pull to refresh and after sending.
 */
export function useCourierComments(ncmOrderId: number | null | undefined, enabled: boolean, refreshTrigger: number) {
  const toast = useToast();
  const [loaded, setLoaded] = useState<{ ncmOrderId: number; comments: NCMOrderComment[] } | null>(null);
  const [sent, setSent] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!ncmOrderId || !enabled) return;
    let active = true;
    getNCMOrderComments(ncmOrderId)
      .then((result) => {
        if (!active) return;
        const comments = result.success && Array.isArray(result.data) ? [...result.data].sort(newestFirst) : [];
        setLoaded({ ncmOrderId, comments });
      })
      .catch(() => {
        if (active) setLoaded({ ncmOrderId, comments: [] });
      });
    return () => {
      active = false;
    };
  }, [ncmOrderId, enabled, refreshTrigger, sent]);

  const send = async (text: string): Promise<boolean> => {
    const message = text.trim();
    if (!ncmOrderId || !message) return false;
    if (message.length > MAX_LENGTH) {
      toast.error(`Keep it under ${MAX_LENGTH} characters`);
      return false;
    }
    setSubmitting(true);
    try {
      const result = await createNCMComment(ncmOrderId, message);
      if (!result.success) {
        toast.error(result.error || "Couldn't send your message");
        return false;
      }
      setSent((n) => n + 1);
      return true;
    } catch {
      toast.error("Couldn't send your message");
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const current = loaded?.ncmOrderId === ncmOrderId ? loaded : null;
  return {
    comments: current?.comments ?? [],
    loading: enabled && !!ncmOrderId && !current,
    submitting,
    maxLength: MAX_LENGTH,
    send,
  };
}
