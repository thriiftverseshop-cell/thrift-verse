import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { useIsClosetLayout } from "@/hooks/useIsClosetLayout";
import { useMakeOfferEnabled, useMyProductOffer } from "@/hooks/usePriceOffers";
import { creatorParams, Events, track } from "@/lib/analytics/events";
import { productParams } from "@/lib/analytics/params";
import { withReferral } from "@/lib/analytics/referral";
import { getPreviousScreen } from "@/lib/analytics/session";
import { categoryPath, findSubcategory } from "@/lib/categories";
import { departmentLabel } from "@/lib/departments";
import { fetchSellerSummary, fetchSimilarProducts, type SellerSummary } from "@/lib/product-detail";
import type { ProductWithStore } from "@/lib/types/database";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { deleteProduct, fetchProductById, PRODUCT_UNAVAILABLE } from "@/store/productsSlice";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Linking, Share } from "react-native";

/**
 * Product page data and actions (Flow 03 A). The listing lives in the shared
 * `products.selectedProduct` — checkout reads it from there — so a product
 * page refetches whenever it regains focus holding someone else's listing
 * (e.g. back from a "You may also like" product), and only renders its own.
 *
 * Make an offer: on an available listing that's open to offers, a buyer who
 * isn't its seller gets `offer` — their live negotiation, if any, and `send`.
 * An accepted offer locks the quantity to 1 and Buy now carries it to checkout.
 * Store accounts have no buyer view, so they never get it; guests do, and are
 * asked to sign in when they tap.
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
  const isOwner = !!product && user?.id === product.store_id;
  const available = !!product && product.status === "available" && product.availability_count > 0;

  const offersOn = useMakeOfferEnabled();
  const buyerAccount = useIsClosetLayout();
  // Look up my negotiation on any available listing, not only ones open to
  // offers: a deal accepted before the seller switched to Fixed price stays
  // honoured for its 48 hours (067 only closes the pending ones).
  const canHaveOffer = offersOn && buyerAccount && !isOwner && available;
  const offerable = canHaveOffer && product?.accepts_offers === true;
  const myOffer = useMyProductOffer(product?.id, { skip: !canHaveOffer });
  const acceptedOffer =
    canHaveOffer && myOffer.offer?.status === "accepted" && myOffer.offer.acceptedAmount != null
      ? myOffer.offer
      : null;
  const liveOffer = offerable ? myOffer.offer : acceptedOffer;

  useFocusEffect(
    useCallback(() => {
      if (id && selectedProduct?.id !== id) dispatch(fetchProductById(id));
    }, [id, selectedProduct?.id, dispatch]),
  );

  // Once per listing per visit: the product object is replaced on every refetch.
  const viewedId = useRef<string | null>(null);
  useEffect(() => {
    if (!product?.id || isOwner || viewedId.current === product.id) return;
    viewedId.current = product.id;
    // source: the screen the buyer came from (home, explore, store/[id], reel/[id]…).
    track(Events.PRODUCT_VIEWED, { ...productParams(product), source: getPreviousScreen() ?? "direct" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product?.id, isOwner]);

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
    isOwner,
    category: categories.find((c) => c.name === product?.category),
    /**
     * "Women · Clothing › Jackets & Coats" — who it's for (081) and the
     * sub-category (071) when the listing has them. A sub-category still
     * waiting for approval (075) isn't in the loaded list, so its name comes
     * from the listing itself.
     */
    categoryLabel: product
      ? [
          departmentLabel(product.department),
          categoryPath(
            product.category,
            findSubcategory(categories, product.subcategory_id)?.name ??
              (product.subcategory_id ? product.subcategory_name : null),
          ),
        ]
          .filter(Boolean)
          .join(" · ")
      : "",
    seller: seller && seller.storeId === storeId ? seller.summary : null,
    similar: similar && similar.productId === product?.id ? similar.items : [],
    similarLoading: !!product && similar?.productId !== product.id,
    // An accepted offer is for one piece.
    quantity: acceptedOffer ? 1 : quantity,
    setQuantity,
    offer: {
      /** Show "Open to offers" and the offer button / state. */
      enabled: offerable,
      /** My live negotiation on this listing (pending or accepted), or null. */
      current: liveOffer,
      /** The accepted one, when there is one — its price is what Buy now charges. */
      accepted: acceptedOffer,
      /** Sends a new offer; resolves to its id, throws a friendly Error. */
      send: myOffer.send,
    },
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
      // An influencer's link carries their referral, so what it brings in is credited.
      const creator = creatorParams();
      const url = withReferral(productUrl, creator.creator_id);
      await Share.share({
        message: `Check out "${product.title}" on Thriftverse!\n\n${url}`,
        url,
        title: product.title,
      })
        .then((result) => {
          if (result.action === Share.sharedAction) {
            track(Events.PRODUCT_SHARED, {
              ...productParams(product),
              ...creator,
              share_target: "product",
              // iOS names the app picked (e.g. com.apple.UIKit.activity.Message); Android doesn't say.
              share_channel: result.activityType ?? "system_share",
            });
          }
        })
        .catch(() => {});
    },
    openWebsite: () => {
      if (!product) return;
      const url = ownUsername ? `https://${ownUsername}.thriftverse.shop/product/${product.id}` : productUrl;
      Linking.openURL(url).catch(() => Alert.alert("Error", "Could not open the website."));
    },
    edit: () => product && router.push(`/edit-product/${product.id}` as never),
    viewStore: () => product && router.push(`/store/${product.store_id}` as never),
    buyNow: () => {
      if (!product) return;
      track(Events.BUY_NOW, { ...productParams(product), quantity: acceptedOffer ? 1 : quantity });
      const href = acceptedOffer
        ? `/checkout?productId=${product.id}&quantity=1&priceOfferId=${acceptedOffer.id}`
        : `/checkout?productId=${product.id}&quantity=${quantity}`;
      router.push(href as never);
    },
    remove: async () => {
      if (!product || !user) return false;
      try {
        await dispatch(deleteProduct({ productId: product.id, storeId: user.id })).unwrap();
        track(Events.LISTING_DELETED, { item_id: product.id });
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
