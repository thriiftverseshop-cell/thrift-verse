import { LineIcon } from "@/components/_atomic/atoms";
import { EmptyState, IconNote, OutlinePillButton, QuantityRow, SellerSummaryCard } from "@/components/_atomic/molecules";
import { FullScreenLoader } from "@/components/atoms/FullScreenLoader";
import { ProductRailSection } from "@/components/buyer-home/ProductRailSection";
import { AuthPromptModal } from "@/components/guest/AuthPromptModal";
import { ProductComments, ProductDescription, ProductDetails, ProductStats } from "@/components/product";
import { ActionModal } from "@/components/ui/ActionModal";
import { colors, spacing } from "@/constants/tokens";
import { useFreeDeliveryCampaign } from "@/hooks/useFreeDeliveryCampaign";
import { useListingSaveCount } from "@/hooks/useListingSaveCount";
import { useOpenExplore } from "@/hooks/useOpenExplore";
import { useProductDetail } from "@/hooks/useProductDetail";
import { SAVE_AUTH_PROMPT, useSavedProducts } from "@/hooks/useSavedProducts";
import { freeDeliveryAvailable } from "@/lib/free-delivery";
import { productDiscount } from "@/lib/product-discount";
import { getProductImageUrl, getProfileImageUrl } from "@/lib/storage-helpers";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { RefreshControl, ScrollView, StatusBar, StyleSheet, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { BuyDockBar } from "../BuyDockBar";
import { OwnerListingPanel } from "../OwnerListingPanel";
import { ProductGallery } from "../ProductGallery";
import { ProductHeadline } from "../ProductHeadline";
import type { ProductDetailScreenProps } from "./ProductDetailScreen.types";

// Room under the content for the docked buy bar.
const DOCK_SPACE = 120;

/**
 * Product detail (Flow 03 A): gallery, status and price, stock and category,
 * description, product details, where it ships from, the seller, quantity,
 * comments and similar finds, with a docked buy bar. Sellers get no bar: their
 * listing tools sit in the gallery's three-dot menu, and the listing status
 * sits under the details.
 */
export function ProductDetailScreen({ id }: ProductDetailScreenProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const detail = useProductDetail(id);
  const hearts = useSavedProducts();
  const openExplore = useOpenExplore();
  const { campaign } = useFreeDeliveryCampaign();
  const saveCount = useListingSaveCount(detail.product?.id, detail.isOwner);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const { product, isOwner, seller } = detail;

  if (detail.loading) {
    return (
      <SafeAreaView style={styles.screen}>
        <FullScreenLoader message="Loading…" />
      </SafeAreaView>
    );
  }

  if (!product) {
    return (
      <SafeAreaView style={[styles.screen, styles.missing]}>
        {detail.unavailable ? (
          <EmptyState
            icon="store"
            title="Not available yet"
            description="This store is waiting on verification. Its pieces show up once it's verified."
          />
        ) : (
          <EmptyState
            icon="tag"
            title={detail.error ? "Couldn't load this listing" : "This listing is gone"}
            description={detail.error ? "Check your connection and try again." : "It may have sold or been removed."}
          />
        )}
        <View style={styles.missingActions}>
          <OutlinePillButton label="Go back" onPress={() => router.back()} />
          {detail.error ? <OutlinePillButton label="Try again" onPress={detail.refresh} /> : null}
        </View>
      </SafeAreaView>
    );
  }

  const available = product.status === "available" && product.availability_count > 0;
  const images = [product.cover_image, ...(product.other_images ?? [])].filter(Boolean).map(getProductImageUrl);
  const handle = product.store?.store_username;
  const sellerMeta = [handle ? `@${handle}` : null, seller ? `${seller.listingCount} listings` : null].filter(Boolean).join(" · ");

  return (
    <View style={styles.screen}>
      <SafeAreaView style={styles.screen} edges={["top"]}>
        <StatusBar barStyle="dark-content" />
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: (isOwner ? spacing.lg : DOCK_SPACE) + insets.bottom }}
          refreshControl={<RefreshControl refreshing={detail.refreshing} onRefresh={detail.refresh} tintColor={colors.ink} />}
        >
          <ProductGallery
            images={images}
            onBack={() => router.back()}
            onShare={detail.share}
            saved={hearts.isSaved(product.id)}
            onToggleSave={isOwner ? undefined : () => hearts.toggleSave(product.id)}
            menuItems={
              isOwner
                ? [
                    { label: "Edit listing", icon: "pencil", onPress: detail.edit },
                    { label: "View on web", icon: "globe", onPress: detail.openWebsite },
                    { label: "Delete listing", icon: "trash", tone: "danger", onPress: () => setDeleteOpen(true) },
                  ]
                : undefined
            }
          />

          <View style={styles.body}>
            <ProductHeadline
              title={product.title}
              price={product.price}
              discount={productDiscount(product.details, product.price)}
              available={available}
              stock={product.availability_count}
              category={product.category}
            />
            <ProductStats availabilityCount={product.availability_count} category={product.category} />
            {product.description ? <ProductDescription description={product.description} /> : null}
            <ProductDetails condition={product.condition} details={product.details} category={detail.category} />
            <IconNote
              icon="truck"
              parts={seller?.district ? ["Ships from ", { bold: seller.district }, " · NCM delivery, ", { bold: "2–3 days" }] : ["NCM delivery, ", { bold: "2–3 days" }]}
            />

            {isOwner ? (
              <OwnerListingPanel
                verificationStatus={product.verification_status}
                rejectedReason={product.rejected_reason}
                storeUsername={handle}
                saveCount={saveCount}
                onEdit={detail.edit}
              />
            ) : (
              <>
                <SellerSummaryCard
                  name={product.store?.name ?? "Seller"}
                  avatarUri={product.store?.profile_image ? getProfileImageUrl(product.store.profile_image) : null}
                  verified={!!seller?.isVerified}
                  meta={sellerMeta}
                  onViewStore={detail.viewStore}
                />
                {available && product.availability_count > 1 ? (
                  <QuantityRow value={detail.quantity} max={product.availability_count} onChange={detail.setQuantity} />
                ) : null}
              </>
            )}

            <ProductComments productId={product.id} sellerId={product.store_id} />
          </View>

          <ProductRailSection
            title="You may also like"
            actionLabel="See all"
            onAction={() => openExplore(product.category)}
            products={detail.similar}
            loading={detail.similarLoading}
            onPressProduct={(similar) => router.push(`/product/${similar.id}` as never)}
          />
        </ScrollView>
      </SafeAreaView>

      {isOwner ? null : (
        <BuyDockBar
          unitPrice={product.price}
          quantity={detail.quantity}
          available={available}
          freeDelivery={freeDeliveryAvailable(campaign, product.price * detail.quantity)}
          onBuy={detail.buyNow}
        />
      )}

      <ActionModal
        visible={deleteOpen}
        icon={<LineIcon name="trash" size={24} color={colors.error} />}
        title="Delete this listing?"
        description={`"${product.title}" will be removed from Thriftverse. This can't be undone.`}
        primaryLabel={detail.deleting ? "Deleting…" : "Delete"}
        secondaryLabel="Keep listing"
        onPrimary={async () => {
          if (!(await detail.remove())) setDeleteOpen(false);
        }}
        onSecondary={() => setDeleteOpen(false)}
        primaryLoading={detail.deleting}
      />
      <AuthPromptModal
        visible={hearts.savePromptOpen}
        {...SAVE_AUTH_PROMPT}
        returnTo={`/product/${product.id}`}
        onClose={hearts.closeSavePrompt}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  missing: { justifyContent: "center" },
  missingActions: { flexDirection: "row", justifyContent: "center", gap: 10 },
  body: { gap: spacing.md, paddingTop: spacing.md, paddingHorizontal: spacing.gutter },
});
