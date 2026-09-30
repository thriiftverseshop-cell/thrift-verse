import { ProductDetailScreen } from "@/components/product-detail";
import { useLocalSearchParams } from "expo-router";

/** Product detail (Flow 03 A) — the screen lives in components/product-detail. */
export default function ProductDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ProductDetailScreen id={id} />;
}
