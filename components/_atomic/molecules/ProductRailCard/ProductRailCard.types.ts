export interface ProductRailCardProps {
  title: string;
  price: number;
  imageUri?: string;
  /** Raw `products.condition`; shown as a chip over the photo. */
  condition?: string | null;
  onPress: () => void;
}
