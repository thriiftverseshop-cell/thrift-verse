import {
  Armchair,
  BookOpen,
  Car,
  Dumbbell,
  Footprints,
  Gem,
  Lamp,
  type LucideIcon,
  Shirt,
  ShoppingBag,
  Smartphone,
  Sparkles,
  ToyBrick,
} from 'lucide-react';

// Keyed by the admin-managed category name; anything new falls back to a tag.
// A plain module, so server components can read it as well as client ones.
export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  Clothing: Shirt,
  Shoes: Footprints,
  'Accessories & Jewelry': Gem,
  Accessories: Gem,
  Bags: ShoppingBag,
  Books: BookOpen,
  'Beauty & Health': Sparkles,
  Electronics: Smartphone,
  'Home & Garden': Lamp,
  Furniture: Armchair,
  Toys: ToyBrick,
  Sports: Dumbbell,
  Automotive: Car,
};

// Each category's pastel, shared by the Stores filter chips and the store
// cards' empty photo tiles. Anything unlisted falls back to the caller's tint.
export const CATEGORY_TINTS: Record<string, string> = {
  Clothing: 'bg-tint-peach',
  'Accessories & Jewelry': 'bg-tint-lilac',
  Accessories: 'bg-tint-lilac',
  Books: 'bg-tint-sky',
  Shoes: 'bg-tint-sage',
  Bags: 'bg-tint-butter',
  'Beauty & Health': 'bg-tint-rose',
  Other: 'bg-tint-sand',
};
