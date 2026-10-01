import type { Product } from "@/lib/types/database";

export interface TagItemRowProps {
  product: Product;
  selected: boolean;
  /** Five are already tagged — this one can't be added until one is untagged. */
  blocked: boolean;
  /** Add "· 3 in stock" to the meta line (stores, which keep stock). */
  showStock?: boolean;
  onPress: () => void;
}
