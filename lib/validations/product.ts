import * as yup from 'yup';

// Product categories - matching admin
export const PRODUCT_CATEGORIES = [
  'Clothing',
  'Shoes',
  'Accessories',
  'Bags',
  'Jewelry',
  'Home & Decor',
  'Electronics',
  'Books',
  'Other',
] as const;

// Product condition tiers - Thriftverse listing policy.
// `description` is surfaced inside the Select modal so sellers know
// exactly which tier to pick.
export const PRODUCT_CONDITIONS = [
  {
    value: "excellent",
    label: "Excellent Condition",
    description: "Like new, with no visible flaws.",
  },
  {
    value: "lightly_used",
    label: "Lightly Used",
    description: "Minor signs of use.",
  },
  {
    value: "brand_new",
    label: "Brand New",
    description: "Unused, in original packaging or with tags.",
  },
  {
    value: "vintage",
    label: "Vintage Item",
    description: "Older item with character or age.",
  },
] as const;

export const PRODUCT_CONDITION_VALUES = PRODUCT_CONDITIONS.map(
  (c) => c.value,
) as unknown as string[];

// Product form schema - matches admin structure
export const productSchema = yup.object().shape({
  title: yup
    .string()
    .required('Product title is required')
    .min(3, 'Title must be at least 3 characters')
    .max(100, 'Title must be less than 100 characters')
    .trim(),

  description: yup
    .string()
    .required('Product description is required')
    .min(10, 'Description must be at least 10 characters')
    .max(1000, 'Description must be less than 1000 characters')
    .trim(),

  price: yup
    .number()
    .required('Price is required')
    .positive('Price must be greater than 0')
    .typeError('Price must be a valid number'),

  // Categories are admin-managed and fetched at runtime, so we can't validate
  // against a static list here — just require a non-empty selection.
  category: yup
    .string()
    .required('Category is required'),

  // Condition tiers are now category-defined and fetched at runtime, so we
  // only require a non-empty selection here (validated against the category).
  condition: yup
    .string()
    .required('Please select the item condition'),

  availability_count: yup
    .number()
    .required('Availability count is required')
    .integer('Availability must be a whole number')
    .min(1, 'Availability must be at least 1')
    .typeError('Availability must be a valid number'),

  // Cover image (required) - stores local URI before upload
  cover_image: yup
    .string()
    .required('Cover image is required'),

  // Other images (optional)
  other_images: yup
    .array()
    .of(yup.string().defined())
    .default([]),

  // Snapshot of the selected category's checklist + what the seller confirmed.
  checklist_confirmations: yup
    .array()
    .of(
      yup.object({
        label: yup.string().defined(),
        checked: yup.boolean().defined(),
      }),
    )
    .default([]),

  // Make an offer (067): Fixed price (false) or Open to offers (true).
  accepts_offers: yup
    .boolean()
    .default(false),
});

export type ProductFormData = yup.InferType<typeof productSchema>;
