import type { StatusTone } from "@/components/_atomic/atoms";
import { ID_TYPE_OPTIONS } from "@/lib/validations/verification";
import type { VerificationStatus } from "@/lib/types/database";
import dayjs from "dayjs";

/** What the hero at the top of Verification says for each status. */
export interface VerificationHeroCopy {
  badge: string;
  tone: StatusTone;
  title: string;
  body: string;
}

interface HeroInput {
  status: VerificationStatus;
  isStore: boolean;
  submittedAt: string | null | undefined;
  verifiedAt: string | null | undefined;
}

/** "Sep 27, 2026", or null when there's no usable date. */
export function formatDay(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const day = dayjs(iso);
  return day.isValid() ? day.format("MMM D, YYYY") : null;
}

export function verificationHero({ status, isStore, submittedAt, verifiedAt }: HeroInput): VerificationHeroCopy {
  const who = isStore ? "store" : "closet";
  if (status === "pending") {
    const sent = formatDay(submittedAt);
    return {
      badge: "Under review",
      tone: "warning",
      title: `We're reviewing your ${who}`,
      body: `${sent ? `Sent ${sent}. ` : ""}This usually takes a couple of days${
        isStore ? " — your products go live for buyers as soon as it's approved." : "."
      }`,
    };
  }
  if (status === "approved") {
    const on = formatDay(verifiedAt);
    return {
      badge: "Verified",
      tone: "success",
      title: isStore ? "Your store is verified" : "You're verified",
      body: `${on ? `Approved ${on}. ` : ""}Buyers see the tick beside your name in Explore and on every listing.`,
    };
  }
  if (status === "rejected") {
    return {
      badge: "Action needed",
      tone: "error",
      title: "Your request needs changes",
      body: "Fix what's below and send it again — you keep everything you already sent.",
    };
  }
  return {
    badge: "Not verified",
    tone: "neutral",
    title: isStore ? "Finish verifying your store" : "Get the verified tick",
    body: isStore
      ? "Buyers only see products from verified stores. It takes a few minutes to send."
      : "Verified closets get the tick beside their name, so buyers know who they're buying from.",
  };
}

/** The progress strip in the hero; null before anything has been sent. */
export function verificationSteps(status: VerificationStatus): { steps: string[]; current: number } | null {
  if (status === "pending") return { steps: ["Sent", "In review", "Live"], current: 1 };
  if (status === "approved") return { steps: ["Sent", "In review", "Live"], current: 3 };
  if (status === "rejected") return { steps: ["Sent", "Changes", "Live"], current: 1 };
  return null;
}

/** "Citizenship certificate", or null for an unknown or missing type. */
export function idTypeLabel(type: string | null | undefined): string | null {
  return ID_TYPE_OPTIONS.find((option) => option.value === type)?.label ?? null;
}

/** Only the last three characters show: "•••• 789". */
export function maskPan(pan: string | null | undefined): string | null {
  const clean = (pan ?? "").trim();
  if (!clean) return null;
  if (clean.length <= 3) return clean;
  return `•••• ${clean.slice(-3)}`;
}

/** "instagram.com/handle" — the link without its scheme, www. or trailing slash. */
export function linkLabel(url: string | null | undefined): string | null {
  const clean = (url ?? "").trim();
  if (!clean) return null;
  return clean.replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/+$/, "");
}

/**
 * Sent documents stay editable until the request is approved; after that they
 * are locked and only support can change them.
 */
export function documentsLocked(status: VerificationStatus): boolean {
  return status === "approved";
}
