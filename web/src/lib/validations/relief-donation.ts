import * as yup from 'yup';
import {
  RELIEF_ITEMS,
  RELIEF_MAX_WEIGHT_KG,
  RELIEF_MIN_WEIGHT_KG,
  RELIEF_OTHER_ITEM_ID,
  RELIEF_OTHER_MAX_LENGTH,
} from '@/lib/constants/relief-campaign';

/** Strip +977 / spaces / dashes down to the bare 10 digits NCM expects. */
export function cleanNepaliPhone(phone: string): string {
  if (!phone) return '';
  let cleaned = phone.replace(/\D/g, '');
  if (cleaned.startsWith('977') && cleaned.length === 13) {
    cleaned = cleaned.slice(3);
  }
  return cleaned;
}

/** Nepali mobile numbers: 10 digits starting 96/97/98. */
export const NEPALI_PHONE_REGEX = /^9[678]\d{8}$/;

export function isValidNepaliPhone(phone: string): boolean {
  return NEPALI_PHONE_REGEX.test(cleanNepaliPhone(phone));
}

const ITEM_IDS = [...RELIEF_ITEMS.map((item) => item.id), RELIEF_OTHER_ITEM_ID];

const optionalPhone = yup
  .string()
  .nullable()
  .transform((value: string | null) => {
    const trimmed = value?.trim();
    return trimmed ? trimmed : null;
  })
  .test(
    'nepali-phone',
    'Enter a valid 10-digit Nepali mobile number',
    (value) => !value || isValidNepaliPhone(value)
  )
  .default(null);

export const reliefDonationSchema = yup.object({
  donor_name: yup
    .string()
    .required('Your name is required')
    .min(2, 'Name must be at least 2 characters')
    .max(100, 'Name must be under 100 characters')
    .trim()
    .defined(),

  donor_phone: yup
    .string()
    .required('Phone number is required')
    .test(
      'nepali-phone',
      'Enter a valid 10-digit Nepali mobile number (e.g. 98XXXXXXXX)',
      (value) => isValidNepaliPhone(value ?? '')
    )
    .trim()
    .defined(),

  donor_phone2: optionalPhone,

  donor_email: yup
    .string()
    .email('Enter a valid email address')
    .nullable()
    .transform((value: string | null) => {
      const trimmed = value?.trim();
      return trimmed ? trimmed : null;
    })
    .default(null),

  // Branch drop-off is the only option offered. Pinned here too so a crafted
  // request cannot book a door pickup the drive does not actually run.
  delivery_type: yup
    .string()
    .oneOf(['Branch2Branch'], 'Parcels must be dropped at an NCM branch')
    .required('Parcels must be dropped at an NCM branch')
    .defined(),

  pickup_branch: yup
    .string()
    .required('Select the NCM branch nearest to you')
    .trim()
    .defined(),

  item_categories: yup
    .array()
    .of(yup.string().oneOf(ITEM_IDS).defined())
    .min(1, 'Tell us what is in the parcel. Pick at least one')
    .required('Tell us what is in the parcel. Pick at least one')
    .defined(),

  // Only meaningful when the "Other" chip is picked, and required then:
  // an "other" with nothing written down tells the sorting team nothing.
  item_other: yup
    .string()
    .trim()
    .nullable()
    .transform((value: string | null) => {
      const trimmed = value?.trim();
      return trimmed ? trimmed : null;
    })
    .when('item_categories', {
      is: (categories: string[] | undefined) =>
        Array.isArray(categories) && categories.includes(RELIEF_OTHER_ITEM_ID),
      then: (schema) =>
        schema
          .required('Tell us what else is in the parcel')
          .min(2, 'A word or two is enough')
          .max(
            RELIEF_OTHER_MAX_LENGTH,
            `Keep this under ${RELIEF_OTHER_MAX_LENGTH} characters`
          ),
      otherwise: (schema) => schema.max(RELIEF_OTHER_MAX_LENGTH),
    })
    .default(null),

  weight_kg: yup
    .number()
    .typeError('Enter the approximate weight in kg')
    .required('Enter the approximate weight in kg')
    .min(
      RELIEF_MIN_WEIGHT_KG,
      `Parcels must be at least ${RELIEF_MIN_WEIGHT_KG} kg`
    )
    .max(
      RELIEF_MAX_WEIGHT_KG,
      `Parcels over ${RELIEF_MAX_WEIGHT_KG} kg need to be split, or email us`
    )
    .defined(),

  donor_note: yup
    .string()
    .max(500, 'Note must be under 500 characters')
    .nullable()
    .transform((value: string | null) => {
      const trimmed = value?.trim();
      return trimmed ? trimmed : null;
    })
    .default(null),
});

export type ReliefDonationFormData = yup.InferType<typeof reliefDonationSchema>;
