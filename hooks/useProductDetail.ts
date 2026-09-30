import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { fetchSellerSummary, fetchSimilarProducts, type SellerSummary } from "@/lib/product-detail";
import type { ProductWithStore } from "@/lib/types/database";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { deleteProduct, fetchProductById, PRODUCT_UNAVAILABLE } from "@/store/productsSlice";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Alert, Linking, Share } from "react-native";

/**
 * Product page data and actions (Flow 03 A). The listing lives in the shared
 * `products.selectedProduct` — checkout reads it from there — so a product
 * page refetches whenever it regains focus holding someone else's listing
 * (e.g. back from a "You may also like" product), and only renders its own.
 */
export function useProductDetail(id: string | undefined) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const toast = useToast();
  const { user } = useAuth();
  const { selectedProduct, selectedProductLoading, selectedProductError, deleting } = useAppSelector((s) => s.products);
  const ownUsername = useAppSelector((s) => s.profile.profile?.store_username);
  const categories = useAppSelector((s) => s.categories.categories);
  const [quantity, setQuantity] = useState(1);
  const [refreshing, setRefreshing] = useState(false);
  const [seller, setSeller] = useState<{ storeId: string; summary: SellerSummary } | null>(null);
  const [similar, setSimilar] = useState<{ productId: string; items: ProductWithStore[] } | null>(null);

  const product = selectedProduct && selectedProduct.id === id ? selectedProduct : null;

  useFocusEffect(
    useCallback(() => {
      if (id && selectedProduct?.id !== id) dispatch(fetchProductById(id));
    }, [id, selectedProduct?.id, dispatch]),
  );

  const storeId = product?.store_id;
  useEffect(() => {
    if (!storeId) return;
    let active = true;
    fetchSellerSummary(storeId).then((summary) => {
      if (active) setSeller({ storeId, summary });
    });
    return () => {
      active = false;
    };
  }, [storeId]);

  useEffect(() => {
    if (!product) return;
    let active = true;
    fetchSimilarProducts(product).then((items) => {
      if (active) setSimilar({ productId: product.id, items });
    });
    return () => {
      active = false;
    };
    // Refetch per listing, not on every product object refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product?.id]);

  const productUrl = product ? `https://thriftverse.shop/product/${product.id}` : "";

  return {
    product,
    // Waiting on this listing — unless its fetch already failed.
    loading: !product && (selectedProductLoading || (!selectedProductError && selectedProduct?.id !== id)),
    error: !product && selectedProductError !== PRODUCT_UNAVAILABLE ? selectedProductError : null,
    /** The store isn't verified yet, so buyers can't see or buy this piece. */
    unavailable: !product && selectedProductError === PRODUCT_UNAVAILABLE,
    isOwner: !!product && user?.id === product.store_id,
    category: categories.find((c) => c.name === product?.category),
    seller: seller && seller.storeId === storeId ? seller.summary : null,
    similar: similar && similar.productId === product?.id ? similar.items : [],
    similarLoading: !!product && similar?.productId !== product.id,
    quantity,
    setQuantity,
    deleting,
    refreshing,
    refresh: async () => {
      if (!id) return;
      setRefreshing(true);
      await dispatch(fetchProductById(id));
      setRefreshing(false);
    },
    share: async () => {
      if (!product) return;
      await Share.share({
        message: `Check out "${product.title}" on Thriftverse!\n\n${productUrl}`,
        url: productUrl,
        title: product.title,
      }).catch(() => {});
    },
    openWebsite: () => {
      if (!product) return;
      const url = ownUsername ? `https://${ownUsername}.thriftverse.shop/product/${product.id}` : productUrl;
      Linking.openURL(url).catch(() => Alert.alert("Error", "Could not open the website."));
    },
    edit: () => product && router.push(`/edit-product/${product.id}` as never),
    viewStore: () => product && router.push(`/store/${product.store_id}` as never),
    buyNow: () => product && router.push(`/checkout?productId=${product.id}&quantity=${quantity}` as never),
    remove: async () => {
      if (!product || !user) return false;
      try {
        await dispatch(deleteProduct({ productId: product.id, storeId: user.id })).unwrap();
        toast.success("Listing deleted");
        router.back();
        return true;
      } catch (err: any) {
        Alert.alert("Error", err || "Failed to delete the listing. Please try again.");
        return false;
      }
    },
  };
}
