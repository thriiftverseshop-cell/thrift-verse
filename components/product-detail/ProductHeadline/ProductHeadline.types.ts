export interface ProductHeadlineProps {
  title: string;
  price: number;
  available: boolean;
  /** products.availability_count. */
  stock: number;
  category: string;
}
