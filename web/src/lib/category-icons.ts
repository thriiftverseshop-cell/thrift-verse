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
