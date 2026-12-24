import { BackTopBar, FormSection } from "@/components/_atomic/molecules";
import { MorePhotosModal } from "@/components/add-product/MorePhotosModal";
import {
  RHFInput,
  RHFSelect,
  RHFTextarea,
} from "@/components/forms/ReactHookForm";
import { LineIcon } from "@/components/_atomic/atoms";
import { useStoreTabBarClearance } from "@/components/navigation/StoreTabBar";
import { ActionModal } from "@/components/ui/ActionModal";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox/Checkbox";
import { Input } from "@/components/ui/Input/Input";
import { Link } from "@/components/ui/Link/Link";
import { Textarea } from "@/components/ui/TextareaInput/TextareaInput";
import { Typography } from "@/components/ui/Typography";
import { colors, spacing } from "@/constants/tokens";
import { useAddListing } from "@/hooks/useAddListing";
import { useKeyboardVisible } from "@/hooks/useKeyboardVisible";
import React, { useRef } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  type ScrollViewInstance,
  StatusBar,
  StyleSheet,
  View,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { BrandPicker } from "../BrandPicker";
import { DepartmentPicker } from "../DepartmentPicker";
import { ListingPhotos } from "../ListingPhotos";
import { ListingPostedModal } from "../ListingPostedModal";
import { OfferChoice } from "../OfferChoice";
import { OriginalChoice } from "../OriginalChoice";
import { SubcategoryPicker } from "../SubcategoryPicker";

const RUPEES = (
  <Typography variation="body-sm" style={{ color: colors.inkFaint }}>
    Rs.
  </Typography>
);

/**
 * List an item (Flow 01) — photos first, then the few things a buyer decides
 * on, then the category's own questions, then the one action. Post listing
 * always ends the form and scrolls with it — in the full-screen closet layout
 * and in Seller view (where the floating tab bar stays) alike.
 */
export function AddListing() {
  const scrollRef = useRef<ScrollViewInstance>(null);
  const listing = useAddListing(scrollRef);
  const tabClearance = useStoreTabBarClearance();
  const fields = listing.category?.fields ?? [];
  const insets = useSafeAreaInsets();
  const keyboardOpen = useKeyboardVisible();

  const content = (
    <>
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          ref={scrollRef}
          style={styles.fill}
          contentContainerStyle={[
            styles.content,
            // Full screen: clear the home indicator. Seller view: clear the tab
            // bar. While typing the keyboard covers both, so keep a small gap.
            {
              paddingBottom: keyboardOpen
                ? spacing.md
                : listing.isClosetLayout
                  ? spacing.lg + insets.bottom
                  : tabClearance,
            },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View onLayout={listing.setAnchor("photos")}>
            <ListingPhotos
              cover={listing.coverPhoto}
              extras={listing.extraPhotos}
              maxExtras={listing.maxExtraPhotos}
              min={listing.minPhotos}
              onAddCover={listing.pickCover}
              onAddMore={listing.pickMorePhotos}
              onRemove={listing.removePhoto}
              error={listing.photoError}
            />
          </View>

          <View onLayout={listing.setAnchor("basics")}>
            <FormSection>
              <RHFInput
                control={listing.control}
                name="title"
                label="Title"
                placeholder="e.g. Oversized vintage denim jacket"
                autoCapitalize="words"
              />
              <RHFSelect
                control={listing.control}
                name="category"
                label="Category"
                placeholder="Pick a category"
                options={listing.categoryOptions}
                modalTitle="Pick a category"
              />
              {listing.showDepartment ? (
                <DepartmentPicker
                  value={listing.department}
                  onChange={listing.setDepartment}
                  error={listing.departmentError}
                />
              ) : null}
              <SubcategoryPicker
                options={listing.subcategoryOptions}
                value={listing.subcategoryId}
                onChange={listing.setSubcategory}
                error={listing.subcategoryError}
                onSuggest={listing.suggestSubcategory}
              />
              {listing.brand.ready ? (
                <BrandPicker
                  subcategoryId={listing.subcategoryId}
                  value={listing.brand.choice}
                  onChange={listing.brand.setChoice}
                  label={listing.brand.required ? "Brand" : "Brand (optional)"}
                  error={listing.brand.brandError}
                />
              ) : null}
              {listing.brand.ready && listing.brand.choice?.kind === "brand" ? (
                <OriginalChoice
                  value={listing.brand.answer}
                  onChange={listing.brand.setAnswer}
                  error={listing.brand.answerError}
                />
              ) : null}
              <RHFSelect
                control={listing.control}
                name="condition"
                label="Condition"
                placeholder="How worn is it?"
                options={listing.conditionOptions}
                modalTitle="What condition is this item in?"
                searchable={false}
              />
            </FormSection>
          </View>

          <View onLayout={listing.setAnchor("price")}>
            <FormSection
              label="Price & stock"
              hint="Quantity is how many of this piece you have — one for most closet finds."
            >
              <View style={styles.row}>
                <View style={styles.half}>
                  <RHFInput
                    control={listing.control}
                    name="price"
                    label="Price"
                    placeholder="0"
                    keyboardType="decimal-pad"
                    leftIcon={RUPEES}
                  />
                </View>
                <View style={styles.half}>
                  <RHFInput
                    control={listing.control}
                    name="availability_count"
                    label="Quantity"
                    placeholder="1"
                    keyboardType="number-pad"
                  />
                </View>
              </View>
              {listing.offersEnabled ? (
                <OfferChoice
                  value={listing.acceptsOffers}
                  onChange={listing.setAcceptsOffers}
                  price={listing.price}
                />
              ) : null}
            </FormSection>
          </View>

          {fields.length > 0 ? (
            <View onLayout={listing.setAnchor("details")}>
              <FormSection
                label={`${listing.category?.name} details`}
                hint="What buyers in this category always ask."
              >
                {fields.map((field) => {
                  const value = listing.details[field.key] ?? "";
                  const error = listing.detailErrors[field.key];
                  const onChangeText = (text: string) =>
                    listing.setDetail(field.key, text);
                  return field.type === "textarea" ? (
                    <Textarea
                      key={field.id}
                      label={field.label}
                      value={value}
                      onChangeText={onChangeText}
                      placeholder={field.label}
                      errorMessage={error}
                      numberOfLines={4}
                    />
                  ) : (
                    <Input
                      key={field.id}
                      label={field.label}
                      value={value}
                      onChangeText={onChangeText}
                      placeholder={field.label}
                      keyboardType={
                        field.type === "number" ? "decimal-pad" : "default"
                      }
                      errorMessage={error}
                      variant={error ? "error" : "default"}
                    />
                  );
                })}
              </FormSection>
            </View>
          ) : null}

          <View onLayout={listing.setAnchor("description")}>
            <FormSection>
              <RHFTextarea
                control={listing.control}
                name="description"
                label="Description"
                placeholder="Size, fit, fabric, any flaws — what you'd want to know."
                informationMessage="Include actual measurements, material, fit, and any wear or flaws."
                maxLength={500}
                numberOfLines={4}
              />
            </FormSection>
          </View>

          {/* Sellers are bound by the return windows in the Refund Policy, so it
              is linked here alongside the other two. */}
          <Checkbox
            checked={listing.acceptedTerms}
            onPress={listing.acceptTerms}
            errorMessage={listing.termsError}
            containerStyle={styles.terms}
            label={
              <View style={styles.termsLabel}>
                <Typography variation="body-sm" style={styles.termsText}>
                  I accept the
                </Typography>
                <Link
                  label="Terms"
                  href="/policies/terms"
                  type="internal"
                  underline
                  variant="primary"
                  typographyVariation="body-sm"
                />
                <Typography variation="body-sm" style={styles.termsText}>
                  ,
                </Typography>
                <Link
                  label="Privacy Policy"
                  href="/policies/privacy"
                  type="internal"
                  underline
                  variant="primary"
                  typographyVariation="body-sm"
                />
                <Typography variation="body-sm" style={styles.termsText}>
                  and
                </Typography>
                <Link
                  label="Refund Policy"
                  href="/policies/refund"
                  type="internal"
                  underline
                  variant="primary"
                  typographyVariation="body-sm"
                />
              </View>
            }
          />

          {/* The action ends the form and scrolls with it — never pinned. */}
          <Button
            label={listing.posting ? "Posting…" : "Post listing"}
            onPress={listing.submit}
            isLoading={listing.posting}
          />
        </ScrollView>
      </KeyboardAvoidingView>

      <ListingPostedModal
        listing={listing.posted}
        onView={listing.openListing}
        onListAnother={listing.clearForm}
      />

      {listing.category ? (
        <MorePhotosModal
          visible={listing.needsPhotos}
          categoryName={listing.category.name}
          minPhotos={listing.category.min_photos}
          photoCount={listing.photoCount}
          guidance={listing.category.photo_guidance}
          onAddPhotos={listing.pickPhotos}
          onClose={listing.closeNeedsPhotos}
        />
      ) : null}

      <ActionModal
        visible={listing.needsPayout}
        icon={<LineIcon name="card" size={24} color={colors.ink} />}
        title="Add your payout details"
        description="Buyers pay through eSewa, so we need your eSewa name and QR before your first listing goes up."
        primaryLabel="Set up payouts"
        secondaryLabel="Not now"
        onPrimary={listing.openPayoutSetup}
        onSecondary={listing.closeNeedsPayout}
      />
    </>
  );

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <StatusBar barStyle="dark-content" />
      <BackTopBar
        title="List an item"
        onBack={listing.isClosetLayout ? listing.goBack : undefined}
      />
      {content}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // Flow 01 sits on white; the rest of the app uses canvas.
  screen: { flex: 1, backgroundColor: colors.white },
  fill: { flex: 1 },
  content: {
    gap: 12,
    paddingTop: spacing.md,
    paddingHorizontal: spacing.gutter,
    paddingBottom: spacing.lg,
  },
  row: { flexDirection: "row", gap: 12 },
  half: { flex: 1 },
  terms: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginTop: spacing.xs,
  },
  termsLabel: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 4,
  },
  termsText: { color: colors.inkSoft },
});
