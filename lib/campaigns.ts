import { isNetworkError } from "@/lib/fetch-with-retry";
import { supabase } from "@/lib/supabase";

/**
 * Admin-run campaigns (migration 054_campaigns.sql), starting with Lucky Lakh.
 * The admin panel writes the settings; the app reads them through
 * `get_campaign` and enters through `submit_campaign_entry`. The server takes
 * the username from the account and picks the ThriftCoin top-up itself, so
 * neither is ever sent from here.
 */

export type CampaignPlatform = "youtube" | "instagram" | "facebook" | "tiktok";
export type CampaignActivity = "thriftcoins" | "reel";

export interface Campaign {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  prizeHeadline: string | null;
  prizeSubline: string | null;
  resultsLabel: string | null;
  whatsappChannelUrl: string | null;
  rules: string[];
  startsAt: string;
  endsAt: string;
  /** Our profile on each channel an entrant must follow. */
  requiredPlatforms: Partial<Record<CampaignPlatform, string>>;
  activities: CampaignActivity[];
  /** coming_soon: announced, no entries yet; startsAt is the expected opening. */
  status: "draft" | "coming_soon" | "live" | "ended";
  /** Live and inside its window: entries are being taken right now. */
  isOpen: boolean;
}

export interface CampaignEntry {
  code: string;
  fullName: string;
  whatsappPhone: string;
  activity: CampaignActivity;
  createdAt: string;
}

/** A successful top-up made after the campaign opened and not yet used. */
export interface CampaignTopup {
  amountNpr: number;
  coins: number;
  createdAt: string;
}

export interface CampaignState {
  campaign: Campaign;
  entry: CampaignEntry | null;
  topup: CampaignTopup | null;
  /**
   * A top-up started in the last 30 minutes isn't paid. Usually it never will
   * be (eSewa closed or abandoned), so it reads "Payment not complete", not "processing".
   */
  topupPending: boolean;
  /** Store accounts can't enter campaigns. */
  isStore: boolean;
}

// ─── Platforms ──────────────────────────────────────────────────────────────

export interface CampaignPlatformSpec {
  value: CampaignPlatform;
  label: string;
  /** Hosts a profile link may live on, share domains included. Must match
   * campaign_link_matches() in migration 054. */
  hosts: readonly string[];
  /** Profile URL for a bare handle, or null when the platform has no
   * handle-only URL (Facebook profiles are links or numeric ids). */
  fromHandle: ((handle: string) => string) | null;
  placeholder: string;
}

export const CAMPAIGN_PLATFORMS: readonly CampaignPlatformSpec[] = [
  {
    value: "youtube",
    label: "YouTube",
    hosts: ["youtube.com", "youtu.be"],
    fromHandle: (h) => `https://youtube.com/@${h}`,
    placeholder: "@yourchannel or link",
  },
  {
    value: "instagram",
    label: "Instagram",
    hosts: ["instagram.com", "instagr.am"],
    fromHandle: (h) => `https://instagram.com/${h}`,
    placeholder: "@yourhandle or link",
  },
  {
    value: "facebook",
    label: "Facebook",
    hosts: ["facebook.com", "fb.com", "fb.me", "fb.watch"],
    fromHandle: null,
    placeholder: "Paste your profile link",
  },
  {
    value: "tiktok",
    label: "TikTok",
    hosts: ["tiktok.com"],
    fromHandle: (h) => `https://tiktok.com/@${h}`,
    placeholder: "@yourhandle or link",
  },
];

export const platformSpec = (platform: CampaignPlatform) =>
  CAMPAIGN_PLATFORMS.find((p) => p.value === platform)!;

/**
 * Share sheets bolt tracking onto profile links. Stripped so the same profile
 * shared two ways reads the same at judging. Anything else survives — Facebook
 * profile links carry the identity in `?id=`.
 */
const TRACKING_PARAMS = [
  "igsh", "igshid", "si", "fbclid", "gclid", "mibextid", "_rdr",
  "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content",
];

/**
 * `instagram.com/x`, `www.instagram.com/x` and `https://instagram.com/x` →
 * one canonical https URL (lowercase host, no `www.`, no tracking, no trailing
 * slash), or null if it isn't a URL at all.
 */
export function normalizeProfileUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const url = new URL(candidate);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    if (!host.includes(".")) return null;
    for (const param of TRACKING_PARAMS) url.searchParams.delete(param);
    const query = url.searchParams.toString();
    const path = url.pathname.replace(/\/+$/, "");
    return `https://${host}${path}${query ? `?${query}` : ""}`;
  } catch {
    return null;
  }
}

/** True when `url` is on one of `hosts` (or a subdomain, e.g. m.facebook.com). */
function onHosts(url: string, hosts: readonly string[]): boolean {
  const host = url.replace(/^https:\/\//, "").split(/[/?#]/)[0];
  return hosts.some((h) => host === h || host.endsWith(`.${h}`));
}

const HANDLE = /^@?([A-Za-z0-9._-]{1,60})$/;

/**
 * What an entrant typed for one platform → the profile URL we store, or null.
 * Accepts a bare handle (`asha`, `@asha`) where the platform has handle URLs,
 * or any link on that platform's hosts. A link to the wrong platform is null.
 */
export function toProfileUrl(platform: CampaignPlatform, raw: string): string | null {
  const spec = platformSpec(platform);
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const handle = trimmed.match(HANDLE);
  // "name.com" is a domain, not a handle — only dot-free strings or an
  // explicit @ count as handles.
  if (handle && (trimmed.startsWith("@") || !trimmed.includes("."))) {
    return spec.fromHandle ? spec.fromHandle(handle[1]) : null;
  }

  const url = normalizeProfileUrl(trimmed);
  if (!url || url.length > 300 || !onHosts(url, spec.hosts)) return null;
  return url;
}

// ─── Phone ──────────────────────────────────────────────────────────────────

/**
 * Every accepted spelling of a Nepali mobile → `+977XXXXXXXXXX`, else null.
 * Mirrors normalize_np_mobile() in migration 054: 977 is stripped only as a
 * country code, never from a local number that happens to start 977.
 */
export function normalizeNepaliMobile(raw: string): string | null {
  let digits = raw.replace(/\D/g, "");
  if (digits.length === 13 && digits.startsWith("977")) digits = digits.slice(3);
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return /^9[678]\d{8}$/.test(digits) ? `+977${digits}` : null;
}

/** `+9779812345678` → `9812345678`, for the field beside the +977 prefix. */
export const localMobile = (phone: string | null | undefined) =>
  (phone ?? "").replace(/^\+977/, "").replace(/\D/g, "").slice(-10);

// ─── Data ───────────────────────────────────────────────────────────────────

interface CampaignStateRow {
  campaign: {
    id: string;
    slug: string;
    name: string;
    tagline: string | null;
    prize_headline: string | null;
    prize_subline: string | null;
    results_label: string | null;
    whatsapp_channel_url: string | null;
    rules: string[] | null;
    starts_at: string;
    ends_at: string;
    required_platforms: Partial<Record<CampaignPlatform, string>> | null;
    activities: CampaignActivity[] | null;
    status: Campaign["status"];
    is_open: boolean;
  };
  entry: {
    code: string;
    full_name: string;
    whatsapp_phone: string;
    activity: CampaignActivity;
    created_at: string;
  } | null;
  topup: { base_npr: number; coins: number; created_at: string } | null;
  topup_pending: boolean;
  is_store: boolean;
}

function toState(row: CampaignStateRow): CampaignState {
  const c = row.campaign;
  // Keep only platforms this app version knows, in a stable order.
  const required: Partial<Record<CampaignPlatform, string>> = {};
  for (const spec of CAMPAIGN_PLATFORMS) {
    const ours = c.required_platforms?.[spec.value];
    if (ours) required[spec.value] = ours;
  }
  return {
    campaign: {
      id: c.id,
      slug: c.slug,
      name: c.name,
      tagline: c.tagline,
      prizeHeadline: c.prize_headline,
      prizeSubline: c.prize_subline,
      resultsLabel: c.results_label,
      whatsappChannelUrl: c.whatsapp_channel_url,
      rules: c.rules ?? [],
      startsAt: c.starts_at,
      endsAt: c.ends_at,
      requiredPlatforms: required,
      activities: (c.activities ?? []).filter((a) => a === "thriftcoins" || a === "reel"),
      status: c.status,
      isOpen: c.is_open,
    },
    entry: row.entry
      ? {
          code: row.entry.code,
          fullName: row.entry.full_name,
          whatsappPhone: row.entry.whatsapp_phone,
          activity: row.entry.activity,
          createdAt: row.entry.created_at,
        }
      : null,
    topup: row.topup
      ? { amountNpr: Number(row.topup.base_npr), coins: row.topup.coins, createdAt: row.topup.created_at }
      : null,
    topupPending: !!row.topup_pending,
    isStore: !!row.is_store,
  };
}

export type CampaignLoad =
  | { ok: true; state: CampaignState }
  | { ok: false; reason: "not_found" | "offline" | "failed" };

/** The campaign plus the viewer's entry and top-up. Never throws. */
export async function fetchCampaign(slug: string): Promise<CampaignLoad> {
  try {
    const { data, error } = await supabase.rpc("get_campaign", { p_slug: slug });
    if (error) {
      // Not migrated yet behaves like an unknown campaign.
      if (error.code === "PGRST202") return { ok: false, reason: "not_found" };
      if (isNetworkError(error)) return { ok: false, reason: "offline" };
      console.error("get_campaign RPC failed:", error);
      return { ok: false, reason: "failed" };
    }
    if (!data) return { ok: false, reason: "not_found" };
    return { ok: true, state: toState(data as CampaignStateRow) };
  } catch (error) {
    console.error("Unexpected error in fetchCampaign:", error);
    return { ok: false, reason: isNetworkError(error) ? "offline" : "failed" };
  }
}

/**
 * Has this WhatsApp number already entered (by someone else)? Advisory, for
 * flagging the field early — submit is the real check. Fails open.
 */
export async function isCampaignWhatsappAvailable(slug: string, phone: string): Promise<boolean> {
  try {
    const { data, error } = await supabase.rpc("check_campaign_whatsapp", {
      p_slug: slug,
      p_phone: phone,
    });
    if (error) return true;
    return data !== false;
  } catch {
    return true;
  }
}

export type CampaignErrorKey =
  | "not_signed_in"
  | "not_found"
  | "not_open"
  | "closed"
  | "store_account"
  | "profile_incomplete"
  | "invalid_name"
  | "invalid_phone"
  | "whatsapp_taken"
  | "already_entered"
  | "invalid_link"
  | "invalid_activity"
  | "invalid_reel_url"
  | "topup_required"
  | "topup_used"
  | "failed"
  | "offline";

export type CampaignSubmitResult =
  | { ok: true; code: string; whatsappPhone: string }
  | { ok: false; error: CampaignErrorKey; field?: CampaignPlatform };

export interface CampaignSubmission {
  fullName: string;
  /** Normalized `+977…`. */
  whatsapp: string;
  /** Canonical profile URLs, one per required platform. */
  socialLinks: Partial<Record<CampaignPlatform, string>>;
  activity: CampaignActivity;
  reelUrl: string | null;
  /** Which banner brought them here (`home_hero:<ad id>`). */
  source: string | null;
}

export async function submitCampaignEntry(
  slug: string,
  input: CampaignSubmission,
): Promise<CampaignSubmitResult> {
  try {
    const { data, error } = await supabase.rpc("submit_campaign_entry", {
      p_slug: slug,
      p_full_name: input.fullName,
      p_whatsapp: input.whatsapp,
      p_social_links: input.socialLinks,
      p_activity: input.activity,
      p_reel_url: input.reelUrl,
      p_source: input.source ? `app:${input.source}` : "app",
    });
    if (error) {
      if (isNetworkError(error)) return { ok: false, error: "offline" };
      console.error("submit_campaign_entry RPC failed:", error);
      return { ok: false, error: "failed" };
    }
    const result = data as
      | { ok: true; code: string; whatsapp_phone: string }
      | { ok: false; error: CampaignErrorKey; field?: CampaignPlatform };
    if (result.ok) return { ok: true, code: result.code, whatsappPhone: result.whatsapp_phone };
    return { ok: false, error: result.error ?? "failed", field: result.field };
  } catch (error) {
    console.error("Unexpected error in submitCampaignEntry:", error);
    return { ok: false, error: isNetworkError(error) ? "offline" : "failed" };
  }
}

/** What to tell the entrant for each server answer. */
export function campaignErrorMessage(error: CampaignErrorKey, field?: CampaignPlatform): string {
  switch (error) {
    case "whatsapp_taken":
      return "This WhatsApp number has already entered. One entry per person.";
    case "already_entered":
      return "You've already entered — your code is on this screen.";
    case "invalid_link":
      return field
        ? `That doesn't look like your ${platformSpec(field).label} profile.`
        : "One of your profile links doesn't look right.";
    case "invalid_reel_url":
      return "Paste the full link to your posted video.";
    case "topup_required":
      return "Load ThriftCoin first — a top-up made after the campaign opened counts.";
    case "topup_used":
      return "That top-up is already behind an entry.";
    case "invalid_name":
      return "Enter your full name.";
    case "invalid_phone":
      return "Enter a valid Nepali mobile number (98XXXXXXXX).";
    case "closed":
      return "Entries for this campaign have closed.";
    case "not_open":
      return "This campaign isn't taking entries yet.";
    case "store_account":
      return "Campaigns are for shoppers — store accounts can't enter.";
    case "profile_incomplete":
      return "Finish setting up your profile, then try again.";
    case "not_signed_in":
      return "Sign in to enter.";
    case "offline":
      return "You're offline. Check your connection and try again.";
    default:
      return "Couldn't submit your entry. Please try again.";
  }
}

// ─── Labels ─────────────────────────────────────────────────────────────────

const DAY_MS = 24 * 60 * 60 * 1000;

/** "Oct 21" in the device's time (entrants are in Nepal). */
export const formatCampaignDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });

/**
 * Where the campaign is in its life, by the clock as well as its status — a
 * live campaign past its close date has ended even before the admin says so.
 * Coming soon stays upcoming until the admin flips it live, whatever the date.
 * Takes `now` so it stays testable.
 */
export function campaignPhase(campaign: Campaign, now: number = Date.now()): "upcoming" | "open" | "ended" {
  if (campaign.status === "ended" || now >= Date.parse(campaign.endsAt)) return "ended";
  if (campaign.status !== "live" || now < Date.parse(campaign.startsAt)) return "upcoming";
  return "open";
}

/**
 * "Opens Oct 12", or "Opening soon" once a coming-soon campaign's planned
 * date has passed without it going live.
 */
export function campaignOpensLabel(campaign: Campaign, now: number = Date.now()): string {
  return now < Date.parse(campaign.startsAt) ? `Opens ${formatCampaignDate(campaign.startsAt)}` : "Opening soon";
}

/** The two chips under the hero: how long is left, and the deadline. */
export function campaignTimeLabels(campaign: Campaign, now: number = Date.now()) {
  const deadline = `Closes ${formatCampaignDate(campaign.endsAt)}`;
  const phase = campaignPhase(campaign, now);

  if (phase === "ended") return { countdown: "Entries closed", deadline };
  if (phase === "upcoming") return { countdown: campaignOpensLabel(campaign, now), deadline };
  const daysLeft = Math.ceil((Date.parse(campaign.endsAt) - now) / DAY_MS);
  return { countdown: daysLeft <= 1 ? "Last day" : `${daysLeft} days left`, deadline };
}

/** +9779812345678 -> +977 981-234-5678 */
export const formatCampaignPhone = (phone: string) => {
  const m = phone.match(/^\+977(\d{3})(\d{3})(\d{4})$/);
  return m ? `+977 ${m[1]}-${m[2]}-${m[3]}` : phone;
};

/** "Rs 1,000". */
export const formatNpr = (amount: number) => `Rs ${Math.round(amount).toLocaleString("en-US")}`;
