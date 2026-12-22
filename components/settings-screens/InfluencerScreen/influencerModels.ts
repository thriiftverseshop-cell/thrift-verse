import type { NoticeTone } from "@/components/_atomic/molecules";
import { formatCount } from "@/lib/format-count";
import type { InfluencerApplication, VerificationStatus } from "@/lib/types/database";
import type { InfluencerFormData } from "@/lib/validations/influencer";
import { formatDay } from "../VerifyStoreScreen/verificationModels";

/** What the card at the top of the Influencer screen says. */
export interface InfluencerNotice {
  tone: NoticeTone;
  title: string;
  lines: string[];
}

/** The status card for someone who has applied. Approved has its own badge, so null. */
export function influencerNotice(app: InfluencerApplication): InfluencerNotice | null {
  const sent = formatDay(app.submitted_at);
  switch (app.status) {
    case "pending":
      return {
        tone: "info",
        title: "Your application is being reviewed",
        lines: [sent ? `Sent ${sent}.` : "", "We'll send you a notification when it's checked. You can still edit it."],
      };
    case "rejected":
      return {
        tone: "warning",
        title: "Your application needs changes",
        lines: [app.rejection_reason ?? "", "Fix it and send it again — we'll take another look."],
      };
    case "revoked":
      return {
        tone: "warning",
        title: "Your influencer status was removed",
        lines: [app.rejection_reason ?? "", "If you think this is a mistake, contact support or apply again."],
      };
    default:
      return null;
  }
}

/**
 * Only verified accounts can apply (088). What someone who isn't verified yet
 * reads instead of the form, and the button to the Verification screen.
 */
export function verifyFirstNotice(status: VerificationStatus): InfluencerNotice & { action: string } {
  const title = "Only verified accounts can apply";
  switch (status) {
    case "pending":
      return {
        tone: "info",
        title,
        lines: ["We're reviewing your verification. You can apply as soon as it's approved."],
        action: "View verification",
      };
    case "rejected":
      return {
        tone: "warning",
        title,
        lines: ["Your verification needs changes. Fix it and send it again, then apply here once it's approved."],
        action: "Fix verification",
      };
    // Approved but the tick is off — only an admin can sort that out.
    case "approved":
      return {
        tone: "warning",
        title,
        lines: ["Your verified tick isn't active right now. Write to us from Help & support."],
        action: "View verification",
      };
    default:
      return {
        tone: "warning",
        title,
        lines: ["Get your account verified first. Once it's approved, come back here to apply."],
        action: "Get verified",
      };
  }
}

/** The answers as label/value rows, for the "What you sent" table. */
export function influencerFacts(app: InfluencerApplication): { label: string; value: string }[] {
  return [
    { label: "Instagram", value: app.instagram_url ?? "" },
    { label: "TikTok", value: app.tiktok_url ?? "" },
    { label: "Other link", value: app.other_url ?? "" },
    { label: "Followers", value: formatCount(app.follower_count) },
    { label: "Posts about", value: app.niche },
  ].filter((fact) => fact.value !== "");
}

/** The form, filled with what was sent last time (or empty). */
export function influencerFormDefaults(app: InfluencerApplication | null): InfluencerFormData {
  return {
    instagramUrl: app?.instagram_url ?? "",
    tiktokUrl: app?.tiktok_url ?? "",
    otherUrl: app?.other_url ?? "",
    followerCount: app ? String(app.follower_count) : "",
    niche: app?.niche ?? "",
    about: app?.about ?? "",
  };
}
