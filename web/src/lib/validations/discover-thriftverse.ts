import * as yup from 'yup';
import {
  DT_PLATFORMS,
  DT_TXN_CODE_PATTERN,
  isPlatformUrl,
  normalizeTxnCode,
} from '@/lib/campaigns/discover-thriftverse';

/**
 * Accepts every way a Nepali mobile gets typed:
 * 9812345678 · 09812345678 · +977 9812345678 · 977-98-1234-5678
 * The server re-normalizes to +977XXXXXXXXXX before insert, which is what
 * makes the UNIQUE constraint on whatsapp_phone actually catch duplicates.
 */
const NP_MOBILE = /^(?:\+?977[-\s]?)?0?9[678][-\s]?\d{4}[-\s]?\d{4}$/;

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
   * Required on the ThriftCoin track: the eSewa transaction code from the
   * top-up, which is what ties the entry to a real coin_purchases row.
   */
  thriftcoins_txn_code: yup
    .string()
    .transform((val) => (typeof val === 'string' ? normalizeTxnCode(val) : val))
    .transform((val) => (val === '' ? null : val))
    .nullable()
    .when('activity', {
      is: 'thriftcoins',
      then: (schema) =>
        schema
          .required('Enter the transaction code from your ThriftCoin top-up')
          .matches(DT_TXN_CODE_PATTERN, 'Use the code exactly as eSewa shows it (letters and numbers)'),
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
