/**
 * Discover Thriftverse - campaign constants.
 *
 * Every external link, date and headline number the campaign needs lives here
 * so the copy team has one file to edit and the teardown has one file to delete.
 * Deliberately NOT merged into `@/lib/seo/site` - this whole campaign is
 * disposable and must not leave residue in shared config.
 */

export const DT_CAMPAIGN = {
  /** The campaign's public name. Discover Thriftverse is the umbrella. */
  name: 'Lucky Lakh',

  /** Shown on the success screen. The campaign's entire retention mechanism. */
  whatsappChannelUrl: 'https://whatsapp.com/channel/0029Vb8rjyDAojZ24HY99G0W',

  youtubeUrl: 'https://www.youtube.com/@thriftverse_shop',

  instagramUrl: 'https://www.instagram.com/thriftverse.shop',
  tiktokUrl: 'https://www.tiktok.com/@thriftverse.shop',
  facebookUrl: 'https://www.facebook.com/profile.php?id=61576514767983',

  appStoreUrl: 'https://apps.apple.com/np/app/thriftverse/id6758267809',
  playStoreUrl:
    'https://play.google.com/store/apps/details?id=com.thriftverse.app',

  /** Hero copy. */
  prizeHeadline: 'Prizes worth Rs. 1 Lakh',
  prizeSubline: 'Plus surprise drops for the reels we love most.',
  entryDeadlineLabel: 'Entries close Oct 21',

  /**
   * The real cutoff: end of Oct 21 in Nepal (UTC+5:45). The server refuses
   * entries after it and the page swaps the form for a closed notice.
   */
  entriesCloseAt: '2026-10-21T23:59:59+05:45',

  /**
   * Opens the app straight on the ThriftCoin top-up screen (expo-router path
   * /thriftcoin/buy under the app's `thriftverse` scheme).
   */
  coinLoadDeepLink: 'thriftverse://thriftcoin/buy',
  revealLabel: 'Winners revealed over 5 days on WhatsApp',
} as const;

/** True once the entry window has passed. Takes `now` so callers stay pure. */
export function areEntriesClosed(now: number = Date.now()): boolean {
  return now > Date.parse(DT_CAMPAIGN.entriesCloseAt);
}

/** Form field names for the four follow profile links. */
export type DtPlatformField =
  | 'youtube_url'
  | 'instagram_url'
  | 'facebook_url'
  | 'tiktok_url';

/**
 * The four channels a participant must follow. Drives both the follow links in
 * the details section and the four handle inputs in the form, so the list and
 * the schema can never drift apart.
 */
export const DT_PLATFORMS: {
  value: string;
  label: string;
  url: string;
  field: DtPlatformField;
  placeholder: string;
  /** Hosts a profile link for this platform may live on, incl. share domains. */
  hosts: readonly string[];
}[] = [
  {
    value: 'youtube',
    label: 'YouTube',
    url: DT_CAMPAIGN.youtubeUrl,
    field: 'youtube_url',
    placeholder: 'https://youtube.com/@yourchannel',
    hosts: ['youtube.com', 'youtu.be'],
  },
  {
    value: 'instagram',
    label: 'Instagram',
    url: DT_CAMPAIGN.instagramUrl,
    field: 'instagram_url',
    placeholder: 'https://instagram.com/yourhandle',
    hosts: ['instagram.com', 'instagr.am'],
  },
  {
    value: 'facebook',
    label: 'Facebook',
    url: DT_CAMPAIGN.facebookUrl,
    field: 'facebook_url',
    placeholder: 'https://facebook.com/your.name',
    hosts: ['facebook.com', 'fb.com', 'fb.me', 'fb.watch'],
  },
  {
    value: 'tiktok',
    label: 'TikTok',
    url: DT_CAMPAIGN.tiktokUrl,
    field: 'tiktok_url',
    placeholder: 'https://tiktok.com/@yourhandle',
    hosts: ['tiktok.com'],
  },
];

/**
 * Share sheets bolt tracking onto profile links. Stripped so two people who
 * shared the same profile different ways produce comparable rows. Anything not
 * on this list survives - Facebook profile links carry the identity in
 * `?id=`, so a blanket query-string wipe would destroy the data.
 */
const TRACKING_PARAMS = [
  'igsh', 'igshid', 'si', 'fbclid', 'gclid', 'mibextid', '_rdr',
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
];

/**
 * Accepts `instagram.com/x`, `www.instagram.com/x` and `https://instagram.com/x`
 * alike, returning a canonical https URL - or null if it is not a URL at all.
 * People paste profile links without a scheme constantly; rejecting those would
 * fail far more real entrants than it would catch bad ones.
 */
export function normalizeProfileUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  try {
    const url = new URL(candidate);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    if (!url.hostname.includes('.')) return null;

    url.protocol = 'https:';
    url.hostname = url.hostname.toLowerCase().replace(/^www\./, '');
    url.hash = '';
    for (const param of TRACKING_PARAMS) url.searchParams.delete(param);

    const normalized = url.toString();
    return normalized.endsWith('/') ? normalized.slice(0, -1) : normalized;
  } catch {
    return null;
  }
}

/** True when `raw` is a URL pointing at one of `hosts` (or a subdomain of one). */
export function isPlatformUrl(raw: string, hosts: readonly string[]): boolean {
  const normalized = normalizeProfileUrl(raw);
  if (!normalized) return false;
  try {
    const { hostname } = new URL(normalized);
    return hosts.some((host) => hostname === host || hostname.endsWith(`.${host}`));
  } catch {
    return false;
  }
}

/**
 * eSewa transaction/reference codes: letters, digits and the odd hyphen. Loose
 * on purpose - the real check is matching coin_purchases.reference_code at
 * judging, and a strict guess at eSewa's format would reject genuine codes.
 */
export const DT_TXN_CODE_PATTERN = /^[A-Z0-9-]{4,40}$/;

/** Uppercased and de-spaced, so a code typed any way matches the stored one. */
export function normalizeTxnCode(raw: string): string {
  return raw.replace(/\s+/g, '').toUpperCase();
}

/** The two activity tracks. Exactly one is chosen. */
export type DtActivity = 'thriftcoins' | 'reel';

/** Human labels for the activity tracks, for anything shown back to entrants. */
export const DT_ACTIVITY_LABELS: Record<DtActivity, string> = {
  thriftcoins: 'ThriftCoin loading',
  reel: 'Reel',
};

/** What the success screen and the downloadable entry card show back. */
export interface DtEntrySummary {
  code: string;
  fullName: string;
  whatsappPhone: string;
  activity: DtActivity;
  /** Epoch ms, captured when the entry was accepted. */
  submittedAt: number;
}
