import {
  BookOpen,
  Car,
  Dumbbell,
  Footprints,
  Gem,
  House,
  Package,
  Shirt,
  ShoppingBag,
  Smartphone,
  Sofa,
  Sparkles,
  ToyBrick,
  type LucideIcon,
} from 'lucide-react';

export const RETURN_POLICY_EFFECTIVE_DATE = 'July 14, 2026';

export interface ReturnPolicyCategory {
  /** Display name of the product category */
  category: string;
  icon: LucideIcon;
  /** Badge label, e.g. "2 Days" or "Final Sale" */
  window: string;
  /** Caption shown under the badge, e.g. "from delivery" */
  windowNote: string;
  /** True for categories with no return window at all (final sale) */
  finalSale?: boolean;
  eligible: string;
  exclusions: string;
}

export const RETURN_POLICY_CATEGORIES: ReturnPolicyCategory[] = [
  {
    category: 'Clothing',
    icon: Shirt,
    window: '2 Days',
    windowNote: 'from delivery',
    eligible:
      'Must be unworn by the buyer, unwashed, and retain all original seller/Thriftverse tags. Returns are accepted for major unlisted fit issues or undisclosed stains/tears.',
    exclusions:
      'Intimate apparel, swimwear, bodysuits, and items altered post-delivery. Normal vintage wear (minor fading, light pilling) is excluded.',
  },
  {
    category: 'Shoes',
    icon: Footprints,
    window: '2 Days',
    windowNote: 'from delivery',
    eligible:
      'Must be returned in the exact condition received. Midsoles, outsoles, and insoles must not show new signs of outdoor wear. Original box must be included if applicable.',
    exclusions:
      'Creasing or scuffing introduced by the buyer during trying on. Sneaker restoration kits or customized shoes.',
  },
  {
    category: 'Accessories & Jewelry',
    icon: Gem,
    window: '2 Days',
    windowNote: 'from delivery',
    eligible:
      'High-value jewelry must match the exact gram weight and gem verification provided in the listing. Must be returned in original protective boxes/pouches.',
    exclusions:
      'Pierced earrings (for hygiene reasons), heavily tarnished silver due to buyer handling, and items showing signs of resizing.',
  },
  {
    category: 'Bags',
    icon: ShoppingBag,
    window: '2 Days',
    windowNote: 'from delivery',
    eligible:
      'Must retain the attached Thriftverse authenticity and security tags. Zippers, hardware, and interior linings must match the listing photographs exactly.',
    exclusions:
      'Designer bags with removed security tags. Normal leather aging or minor canvas creasing that was visible in the original listing images.',
  },
  {
    category: 'Electronics',
    icon: Smartphone,
    window: '5 Days',
    windowNote: 'from delivery',
    eligible:
      'Extended window allows for thorough functional testing. Items must be returned with all cords, chargers, batteries, and accessories included in the original sale.',
    exclusions:
      'Items subjected to liquid exposure, dropped units, or devices that have been opened, repaired, or had their software modified/jailbroken by the buyer.',
  },
  {
    category: 'Furniture',
    icon: Sofa,
    window: '7 Days',
    windowNote: 'from delivery',
    eligible:
      'Structural issues or major damage not disclosed in the listing (e.g., broken joints, unstable frames). Buyer must coordinate return freight/freight disassembly.',
    exclusions:
      'Minor surface scratches, vintage patina, or upholstery fading clearly captured in photos. Buyer’s inability to fit the item through doorways/stairwells.',
  },
  {
    category: 'Books',
    icon: BookOpen,
    window: '2 Days',
    windowNote: 'from delivery',
    eligible:
      'Eligible only if pages are missing, text blocks are detached, or there is major unlisted water damage that renders the book unreadable.',
    exclusions:
      'Change of mind after reading, highlightings/margin notes noted in description, and minor edge wear or spine creasing typical of pre-owned books.',
  },
  {
    category: 'Toys',
    icon: ToyBrick,
    window: '3 Days',
    windowNote: 'from delivery',
    eligible:
      'Collectible toys must remain inside their sealed packaging if sold as “New in Box” (NIB). Loose toys must include all specific parts/figurines listed.',
    exclusions:
      'Plush toys (hygiene exclusion), broken plastic components caused by buyer play, or missing parts that were clearly omitted in the listing description.',
  },
  {
    category: 'Sports',
    icon: Dumbbell,
    window: '5 Days',
    windowNote: 'from delivery',
    eligible:
      'Mechanical components (e.g., bicycle gears, fitness monitors) must function as described. Structural integrity of safety gear must not be compromised.',
    exclusions:
      'Protective helmets (due to safety re-certification constraints once shipped), puncture wear on tires, or cosmetic scratches from sports usage.',
  },
  {
    category: 'Home & Garden',
    icon: House,
    window: '3 Days',
    windowNote: 'from delivery',
    eligible:
      'Kitchenware, small appliances, and tools must operate properly. Rugs/textiles must be free of new odors, pet hair, or stains.',
    exclusions:
      'Live plants or bulbs, consumable gardening goods, opened bedding sheets, or cookware that shows signs of buyer use.',
  },
  {
    category: 'Beauty & Health',
    icon: Sparkles,
    window: 'Final Sale',
    windowNote: 'no returns',
    finalSale: true,
    eligible:
      'Strictly non-returnable due to health, hygiene, and sanitary regulations for second-hand items. Eligible only if a completely wrong item was shipped.',
    exclusions:
      'All opened, swatched, used, or unsealed cosmetics, perfumes, skincare products, hair styling tools, and personal care health equipment.',
  },
  {
    category: 'Automotive',
    icon: Car,
    window: '7 Days',
    windowNote: 'from delivery',
    eligible:
      'Spare parts and diagnostic tools must match the exact part number/compatibility profile listed. Parts must not have been installed or oiled.',
    exclusions:
      'Electrical components that have been plugged into a vehicle, tools showing grease/wear, or parts damaged during improper buyer installation.',
  },
  {
    category: 'Other',
    icon: Package,
    window: '2 Days',
    windowNote: 'from delivery',
    eligible:
      'Standard baseline marketplace rules apply. The item must match the listing pictures exactly and be free from post-delivery modifications.',
    exclusions:
      'Custom-made pieces, personalized items, mystery boxes, digital files, and items clearly labeled as “As-Is” or “For Parts Only.”',
  },
];

/**
 * Return window in days for a product's raw `products.category` value, or null
 * when the category is final sale / unrecognised.
 *
 * Feeds `hasMerchantReturnPolicy` on Product JSON-LD. Google treats a missing
 * return policy as a recommended-field warning on merchant listings, and these
 * windows are already the published policy - so the schema states what the
 * policy page states rather than asserting anything new.
 */
export function getReturnWindowDays(
  productCategory: string | null | undefined
): number | undefined {
  if (!productCategory) return undefined;

  const match = RETURN_POLICY_CATEGORIES.find(
    (entry) => entry.category.toLowerCase() === productCategory.toLowerCase()
  );

  if (!match || match.finalSale) return undefined;

  const days = Number.parseInt(match.window, 10);
  return Number.isFinite(days) ? days : undefined;
}
