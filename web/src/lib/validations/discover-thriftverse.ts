import * as yup from 'yup';
import { DT_CAMPAIGN, DT_PLATFORMS, isPlatformUrl } from '@/lib/campaigns/discover-thriftverse';

/**
 * Accepts every way a Nepali mobile gets typed:
 * 9812345678 · 09812345678 · +977 9812345678 · 977-98-1234-5678
 * The server re-normalizes to +977XXXXXXXXXX before insert, which is what
 * makes the UNIQUE constraint on whatsapp_phone actually catch duplicates.
 */
const NP_MOBILE = /^(?:\+?977[-\s]?)?0?9[678][-\s]?\d{4}[-\s]?\d{4}$/;

/**
 * Today in the viewer's own timezone as YYYY-MM-DD. Deliberately not
 * `toISOString()`: that yields the UTC date, and Nepal is UTC+5:45, so for the
 * first ~6 hours of every local day it would report yesterday and reject a
 * same-day load.
 */
export function todayISO(): string {
  const now = new Date();
  const month = `${now.getMonth() + 1}`.padStart(2, '0');
  const day = `${now.getDate()}`.padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

/**
 * One required profile link. Deliberately not `.url()`: yup's url test rejects
 * `instagram.com/name`, which is how most people paste a profile. The host
 * check below is what actually matters - a link to the wrong platform is
 * useless for verifying a follow.
 */
const profileLink = (platformValue: string) => {
  const platform = DT_PLATFORMS.find((p) => p.value === platformValue)!;
  return yup
    .string()
    .required(`Paste the link to your ${platform.label} profile`)
    .max(300, 'That link is too long')
    .trim()
    .test(
      'is-platform-url',
      `That doesn't look like a ${platform.label} link (e.g. ${platform.placeholder})`,
      (value) => !value || isPlatformUrl(value, platform.hosts)
    )
    .defined();
};

export const discoverThriftverseSchema = yup.object({
  // ── Identity ────────────────────────────────
  full_name: yup
    .string()
    .required('Full name is required')
    .min(2, 'Name must be at least 2 characters')
    .max(100, 'Name must be under 100 characters')
    .trim()
    .defined(),

  whatsapp_phone: yup
    .string()
    .required('WhatsApp number is required')
    .matches(NP_MOBILE, 'Enter a valid Nepali mobile number (e.g. 98XXXXXXXX)')
    .trim()
    .defined(),

  // ── Accounts ────────────────────────────────
  thriftverse_username: yup
    .string()
    .required('Your Thriftverse app username is required')
    .min(2, 'Username must be at least 2 characters')
    .max(50, 'Username must be under 50 characters')
    .trim()
    .defined(),

  // All four are required: the campaign asks people to follow every channel,
  // and one link cannot evidence a follow on the other three.
  youtube_url: profileLink('youtube'),
  instagram_url: profileLink('instagram'),
  facebook_url: profileLink('facebook'),
  tiktok_url: profileLink('tiktok'),

  // ── Chosen activity ─────────────────────────
  activity: yup
    .string()
    .oneOf(['thriftcoins', 'reel'] as const, 'Choose one activity')
    .required('Choose one activity')
    .defined(),

  /** Required only on the reel track - this is the whole point of Option B. */
  reel_url: yup
    .string()
    .trim()
    .transform((val) => (val === '' ? null : val))
    .nullable()
    .when('activity', {
      is: 'reel',
      then: (schema) =>
        schema
          .required('Paste the link to your posted video')
          .url('Enter a valid URL (e.g. https://www.instagram.com/reel/...)')
          .max(500, 'That link is too long'),
      otherwise: (schema) => schema.nullable(),
    })
    .default(null),

  /**
   * Required on the ThriftCoin track: loading coins is the activity, so the
   * entry has to record when it happened. Plain YYYY-MM-DD from a native date
   * input, compared as a string - ISO dates sort lexicographically, which
   * sidesteps the timezone drift a Date round-trip would introduce.
   */
  thriftcoins_loaded_on: yup
    .string()
    .trim()
    .transform((val) => (val === '' ? null : val))
    .nullable()
    .when('activity', {
      is: 'thriftcoins',
      then: (schema) =>
        schema
          .required('Tell us the date you loaded your ThriftCoin')
          .matches(/^\d{4}-\d{2}-\d{2}$/, 'Pick a valid date')
          .test('real-date', 'Pick a valid date', (value) => {
            if (!value) return true;
            // Date.parse rolls 2026-02-31 forward instead of failing.
            const parsed = new Date(`${value}T00:00:00Z`);
            return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
          })
          .test('not-future', 'That date is in the future', (value) => !value || value <= todayISO())
          .test(
            'in-window',
            'That date is before the campaign started',
            (value) => !value || !DT_CAMPAIGN.loadWindowStart || value >= DT_CAMPAIGN.loadWindowStart
          ),
      otherwise: (schema) => schema.nullable(),
    })
    .default(null),

  // ── Attestations ────────────────────────────
  // Required-true, and deliberately NOT stored: a checkbox that must be ticked
  // to submit is the same value in every row, so the column would carry no
  // information. They exist to make the honour-system commitment explicit.
  confirmed_downloaded: yup
    .boolean()
    .oneOf([true], 'Confirm you have downloaded and set up the app')
    .defined(),

  confirmed_explored: yup
    .boolean()
    .oneOf([true], 'Confirm you have explored products and stores')
    .defined(),

  confirmed_followed: yup
    .boolean()
    .oneOf([true], 'Confirm you have followed Thriftverse on all four channels')
    .defined(),

  // ── Honeypot ────────────────────────────────
  // Intentionally unvalidated. A password manager could autofill this for a
  // real person, and silently blocking them with no visible error would be a
  // support nightmare. The server decides what to do with a filled value.
  website: yup.string().default(''),
});

export type DiscoverThriftverseFormData = yup.InferType<
  typeof discoverThriftverseSchema
>;
