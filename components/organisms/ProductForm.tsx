import { Button } from "@/components/ui/Button";
import {
  RHFInput,
  RHFSelect,
  RHFTextarea,
} from "@/components/forms/ReactHookForm";
import { BrandPicker } from "@/components/add-listing/BrandPicker";
import { DepartmentPicker } from "@/components/add-listing/DepartmentPicker";
import { OfferChoice } from "@/components/add-listing/OfferChoice";
import { OriginalChoice } from "@/components/add-listing/OriginalChoice";
import { SubcategoryPicker } from "@/components/add-listing/SubcategoryPicker";
import { MorePhotosModal } from "@/components/add-product/MorePhotosModal";
import { ConfirmModal } from "@/components/molecules/ConfirmModal";
import { ProductPhotoPicker } from "@/components/product";
import { Typography } from "@/components/ui/Typography";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { useListingBrand } from "@/hooks/useListingBrand";
import { Events, track } from "@/lib/analytics/events";
import { productParams } from "@/lib/analytics/params";
import { brandChoiceOf, originalAnswerOf } from "@/lib/brands";
import {
  activeSubcategories,
  categoryColumns,
  subcategoryChoices,
  validSubcategoryId,
} from "@/lib/categories";
import { departmentColumns, usesDepartment } from "@/lib/departments";
import { FeatureFlags, useFeatureFlag } from "@/lib/feature-flags";
import { getProductImageUrl } from "@/lib/storage-helpers";
import { Input } from "@/components/ui/Input/Input";
import { Textarea } from "@/components/ui/TextareaInput/TextareaInput";
import { Department, Product } from "@/lib/types/database";
import { uploadImageToStorage } from "@/lib/upload-helpers";
import {
  PRODUCT_CONDITIONS,
  ProductFormData,
  productSchema,
} from "@/lib/validations/product";
import { fetchCategories } from "@/store";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { updateProduct as updateProductAction } from "@/store/productsSlice";
import { yupResolver } from "@hookform/resolvers/yup";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  View,
} from "react-native";

interface ProductFormProps {
  product: Product | null;
}

const RsPrefix = (
  <Typography variation="body" intent="muted">
    Rs.
  </Typography>
);

export const ProductForm: React.FC<ProductFormProps> = ({ product }) => {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  // Make an offer: off = no Fixed price / Open to offers control and no
  // accepts_offers in the update (the column may not exist yet).
  const offersEnabled = useFeatureFlag(FeatureFlags.MAKE_OFFER);
  const toast = useToast();
  const categories = useAppSelector((state) => state.categories.categories);
  const [loading, setLoading] = useState(false);
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  // Category-driven structured field values + snapshot loaded off the product
  const [details, setDetails] = useState<Record<string, string>>({});
  const [savedDetails, setSavedDetails] = useState<
    Record<string, string | number | null>
  >({});
  // Inline error message per field key (cleared as the user fixes them)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  // Sub-category (071). Optional when editing — older listings have none.
  const [subcategoryId, setSubcategoryId] = useState<string | null>(null);
  // Who it's for (081). Optional when editing — older listings have none.
  const [department, setDepartment] = useState<Department | null>(null);

  const categoryOptions = categories.map((cat) => ({
    label: cat.name,
    value: cat.name,
  }));

  useEffect(() => {
    if (categories.length === 0) dispatch(fetchCategories());
  }, [categories.length, dispatch]);

  // For edit mode an image can be a local URI (newly picked) or an existing URL.
  const [coverImageUri, setCoverImageUri] = useState<string | null>(null);
  const [otherImageUris, setOtherImageUris] = useState<string[]>([]);

  // Track which images are new (local) vs existing (remote URL) to avoid
  // re-uploading images that are already in storage.
  const [isNewCoverImage, setIsNewCoverImage] = useState(false);
  const [newOtherImageIndices, setNewOtherImageIndices] = useState<Set<number>>(
    new Set(),
  );

  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showMorePhotosModal, setShowMorePhotosModal] = useState(false);
  const [pendingData, setPendingData] = useState<ProductFormData | null>(null);

  // Track keyboard visibility (controls scroll padding)
  useEffect(() => {
    const showEvent =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const keyboardShow = Keyboard.addListener(showEvent, () =>
      setIsKeyboardVisible(true),
    );
    const keyboardHide = Keyboard.addListener(hideEvent, () =>
      setIsKeyboardVisible(false),
    );

    return () => {
      keyboardShow.remove();
      keyboardHide.remove();
    };
  }, []);

  const {
    control,
    handleSubmit,
    formState: { errors },
    reset,
    setValue,
    watch,
  } = useForm<ProductFormData>({
    resolver: yupResolver(productSchema),
    defaultValues: {
      title: "",
      description: "",
      price: undefined,
      category: "",
      condition: "",
      availability_count: undefined,
      cover_image: "",
      other_images: [] as string[],
      accepts_offers: false,
    },
  });

  const selectedCategoryName = watch("category");
  const selectedCategory = categories.find(
    (c) => c.name === selectedCategoryName,
  );
  // A pick from another category stops counting once the category changes.
  const pickedSubcategoryId = validSubcategoryId(selectedCategory, subcategoryId);
  // Brand and "Is it original?" (075). Optional when editing — older listings
  // have none — but a picked brand still needs its answer.
  const brand = useListingBrand(selectedCategory, false);
  const resetBrand = brand.reset;

  // Condition is a static 4-tier list (not per-category).
  const conditionOptions = PRODUCT_CONDITIONS.map((c) => ({
    label: c.label,
    value: c.label,
    description: c.description,
  }));

  // listing_edit_started, once per listing opened for editing.
  const editStartedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!product || editStartedFor.current === product.id) return;
    editStartedFor.current = product.id;
    track(Events.LISTING_EDIT_STARTED, productParams(product));
  }, [product]);

  // Initialize the form with the product being edited
  useEffect(() => {
    if (!product) return;
    reset({
      title: product.title,
      description: product.description || "",
      price: product.price,
      category: product.category,
      condition: product.condition || "",
      availability_count: product.availability_count,
      cover_image: product.cover_image,
      other_images: product.other_images || [],
      accepts_offers: product.accepts_offers ?? false,
    });
    setCoverImageUri(product.cover_image);
    setOtherImageUris(product.other_images || []);
    setIsNewCoverImage(false);
    setNewOtherImageIndices(new Set());
    setSavedDetails(product.details || {});
    setSubcategoryId(product.subcategory_id ?? null);
    setDepartment(product.department ?? null);
    resetBrand(brandChoiceOf(product), originalAnswerOf(product));
  }, [product, reset, resetBrand]);

  // Re-derive dynamic field values when the category changes,
  // pre-filling from what was previously saved on the product.
  useEffect(() => {
    setFieldErrors({});
    if (!selectedCategory) {
      setDetails({});
      return;
    }
    const next: Record<string, string> = {};
    for (const f of selectedCategory.fields) {
      const v = savedDetails[f.key];
      next[f.key] = v == null ? "" : String(v);
    }
    setDetails(next);
  }, [selectedCategoryName, categories, savedDetails]);

  const pickCoverImage = async () => {
    try {
      const { status } =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Permission Required",
          "Please allow access to your photo library to upload images.",
        );
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        quality: 0.8,
      });
      if (!result.canceled && result.assets[0]) {
        const uri = result.assets[0].uri;
        setCoverImageUri(uri);
        setValue("cover_image", uri, { shouldValidate: true });
        setIsNewCoverImage(true);
      }
    } catch (error) {
      console.error("Error picking image:", error);
      Alert.alert("Error", "Failed to pick image. Please try again.");
    }
  };

  const pickAdditionalImages = async () => {
    const remainingSlots = 5 - otherImageUris.length;
    if (remainingSlots <= 0) {
      Alert.alert(
        "Limit Reached",
        "You can only add up to 5 additional images.",
      );
      return;
    }
    try {
      const { status } =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Permission Required",
          "Please allow access to your photo library to upload images.",
        );
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsMultipleSelection: true,
        selectionLimit: remainingSlots,
        quality: 0.8,
      });
      if (!result.canceled && result.assets.length > 0) {
        const selectedUris = result.assets.map((asset) => asset.uri);
        const newUris = [...otherImageUris, ...selectedUris];
        setOtherImageUris(newUris);
        setValue("other_images", newUris);

        const newIndices = new Set(newOtherImageIndices);
        for (let i = otherImageUris.length; i < newUris.length; i++) {
          newIndices.add(i);
        }
        setNewOtherImageIndices(newIndices);
      }
    } catch (error) {
      console.error("Error picking image:", error);
      Alert.alert("Error", "Failed to pick image. Please try again.");
    }
  };

  const removeCoverImage = () => {
    setCoverImageUri(null);
    setValue("cover_image", "", { shouldValidate: true });
    setIsNewCoverImage(false);
  };

  const removeAdditionalImage = (index: number) => {
    const newUris = otherImageUris.filter((_, i) => i !== index);
    setOtherImageUris(newUris);
    setValue("other_images", newUris);
    const newIndices = new Set<number>();
    newOtherImageIndices.forEach((i) => {
      if (i < index) newIndices.add(i);
      else if (i > index) newIndices.add(i - 1);
    });
    setNewOtherImageIndices(newIndices);
  };

  const isLocalUri = (uri: string) =>
    uri.startsWith("file://") ||
    uri.startsWith("content://") ||
    uri.startsWith("ph://");

  const getDisplayUri = (uri: string) =>
    isLocalUri(uri) ? uri : getProductImageUrl(uri);

  // Yup only validates static fields; also flag empty required category
  // fields so the seller sees ALL missing fields at once.
  const validateCategoryFields = (): boolean => {
    if (!selectedCategory) return true;
    const nextErrors: Record<string, string> = {};
    for (const f of selectedCategory.fields) {
      if (f.required && !String(details[f.key] ?? "").trim()) {
        nextErrors[f.key] = `${f.label} is required`;
      }
    }
    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const onSubmit = (data: ProductFormData) => {
    if (!user) {
      Alert.alert("Authentication Required", "Please sign in to continue.");
      return;
    }
    if (!brand.validate()) {
      Alert.alert(
        "Missing Information",
        "Please fill in the required fields highlighted in red.",
      );
      return;
    }
    if (selectedCategory) {
      const totalPhotos =
        (data.cover_image ? 1 : 0) + (data.other_images?.length ?? 0);
      if (totalPhotos < selectedCategory.min_photos) {
        Keyboard.dismiss();
        setShowMorePhotosModal(true);
        return;
      }
      if (!validateCategoryFields()) {
        Alert.alert(
          "Missing Information",
          "Please fill in the required fields highlighted in red.",
        );
        return;
      }
    }
    setPendingData(data);
    setShowConfirmModal(true);
  };

  const handleConfirmUpdate = async () => {
    if (!pendingData || !user || !product) return;

    setLoading(true);
    try {
      let finalCoverImage = pendingData.cover_image;

      // Upload a new cover image only if it changed
      if (isNewCoverImage && isLocalUri(pendingData.cover_image)) {
        const uploadResult = await uploadImageToStorage(
          pendingData.cover_image,
          "products",
          "products",
        );
        if (uploadResult.success && uploadResult.url) {
          finalCoverImage = uploadResult.url;
        } else {
          track(Events.UPLOAD_FAILED);
          Alert.alert("Upload Error", "Failed to upload cover image.");
          setShowConfirmModal(false);
          setLoading(false);
          return;
        }
      }

      // Upload only newly added additional images, keep existing URLs
      const finalOtherImages: string[] = [];
      for (let i = 0; i < (pendingData.other_images || []).length; i++) {
        const uri = pendingData.other_images![i];
        if (newOtherImageIndices.has(i) && isLocalUri(uri)) {
          const uploadResult = await uploadImageToStorage(
            uri,
            "products",
            "products",
          );
          if (uploadResult.success && uploadResult.url) {
            finalOtherImages.push(uploadResult.url);
          } else {
            track(Events.UPLOAD_FAILED);
          }
        } else {
          finalOtherImages.push(uri);
        }
      }

      const isResubmit = product.verification_status === "rejected";

      const cleanDetails: Record<string, string> = {};
      for (const f of selectedCategory?.fields ?? []) {
        const v = String(details[f.key] ?? "").trim();
        if (v) cleanDetails[f.key] = v;
      }

      await dispatch(
        updateProductAction({
          productId: product.id,
          storeId: user.id,
          data: {
            title: pendingData.title,
            description: pendingData.description,
            price: pendingData.price,
            category: pendingData.category,
            condition: pendingData.condition,
            availability_count: pendingData.availability_count,
            cover_image: finalCoverImage,
            other_images: finalOtherImages,
            details: selectedCategory ? cleanDetails : savedDetails,
            ...categoryColumns(selectedCategory, pickedSubcategoryId),
            ...departmentColumns(selectedCategory, department),
            ...brand.columns(),
            ...(offersEnabled && {
              accepts_offers: pendingData.accepts_offers ?? false,
            }),
            status:
              pendingData.availability_count > 0 ? "available" : "out_of_stock",
            // Re-enter review only if the product was previously rejected
            ...(isResubmit && {
              verification_status: "pending",
              rejected_reason: null,
            }),
          },
        }),
      ).unwrap();

      track(Events.LISTING_EDITED, {
        ...productParams({ ...product, category: pendingData.category, price: pendingData.price }),
        stock_quantity: pendingData.availability_count,
      });
      if (pendingData.availability_count !== product.availability_count) {
        track(Events.INVENTORY_UPDATED, {
          item_id: product.id,
          seller_id: product.store_id,
          category: pendingData.category,
          stock_quantity: pendingData.availability_count,
          previous_stock_quantity: product.availability_count,
        });
      }
      setShowConfirmModal(false);
      toast.success(
        isResubmit
          ? "Product re-submitted for review"
          : "Product updated successfully",
      );
      router.back();
    } catch (error: any) {
      console.error("Error updating product:", error);
      setShowConfirmModal(false);
      Alert.alert(
        "Error",
        error?.message || "Failed to update product. Please try again.",
      );
    } finally {
      setLoading(false);
      setPendingData(null);
    }
  };

  if (!product) return null;

  const isRejected = product.verification_status === "rejected";

  return (
    <>
      <KeyboardAvoidingView
        behavior="padding"
        className="flex-1"
        keyboardVerticalOffset={Platform.OS === "ios" ? 90 : 20}
      >
        <ScrollView
          className="flex-1 bg-white "
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingBottom: isKeyboardVisible ? 40 : 120,
          }}
          keyboardShouldPersistTaps="handled"
        >
          <View className="px-6 pt-4 gap-4">
            <ProductPhotoPicker
              coverUri={coverImageUri ? getDisplayUri(coverImageUri) : null}
              additionalUris={otherImageUris.map(getDisplayUri)}
              onPickCover={pickCoverImage}
              onRemoveCover={removeCoverImage}
              onPickAdditional={pickAdditionalImages}
              onRemoveAdditional={removeAdditionalImage}
              coverError={errors.cover_image?.message}
            />

            <RHFInput
              control={control}
              name="title"
              label="Product name"
              placeholder="Eg: Jeans"
              autoCapitalize="words"
            />

            <RHFSelect
              control={control}
              name="category"
              label="Category"
              placeholder="Select a category"
              options={categoryOptions}
              modalTitle="Select Category"
            />

            {usesDepartment(selectedCategory) ? (
              <DepartmentPicker
                value={department}
                onChange={setDepartment}
                hint={
                  department
                    ? undefined
                    : "Optional here, but it helps buyers find this listing."
                }
              />
            ) : null}

            <SubcategoryPicker
              options={subcategoryChoices(selectedCategory, pickedSubcategoryId)}
              value={pickedSubcategoryId}
              onChange={setSubcategoryId}
              hint={
                !pickedSubcategoryId &&
                activeSubcategories(selectedCategory).length > 0
                  ? "Optional here, but it helps buyers find this listing."
                  : undefined
              }
              onSuggest={
                brand.ready
                  ? async (name) => setSubcategoryId(await brand.suggestSubcategory(name))
                  : undefined
              }
            />

            {brand.ready ? (
              <BrandPicker
                subcategoryId={pickedSubcategoryId}
                value={brand.choice}
                onChange={brand.setChoice}
                error={brand.brandError}
                hint={
                  !brand.choice && selectedCategory?.brand_required
                    ? "Optional here, but it helps buyers find this listing."
                    : undefined
                }
              />
            ) : null}
            {brand.ready && brand.choice?.kind === "brand" ? (
              <OriginalChoice
                value={brand.answer}
                onChange={brand.setAnswer}
                error={brand.answerError}
              />
            ) : null}

            <View style={{ flexDirection: "row", gap: 12 }}>
              <View style={{ flex: 1 }}>
                <RHFInput
                  control={control}
                  name="price"
                  label="Price (NPR)"
                  placeholder="0.00"
                  keyboardType="decimal-pad"
                  leftIcon={RsPrefix}
                />
              </View>
              <View style={{ flex: 1 }}>
                <RHFInput
                  control={control}
                  name="availability_count"
                  label="Quantity"
                  placeholder="1"
                  keyboardType="number-pad"
                />
              </View>
            </View>
            {offersEnabled ? (
              <OfferChoice
                value={watch("accepts_offers") ?? false}
                onChange={(value) =>
                  setValue("accepts_offers", value, { shouldDirty: true })
                }
                price={watch("price")}
              />
            ) : null}
            <RHFTextarea
              control={control}
              name="description"
              label="Description"
              placeholder="Explain your product here..."
              informationMessage="Include actual measurements, material, fit, and any wear or flaws."
              maxLength={1000}
              numberOfLines={4}
            />

            {selectedCategory && selectedCategory.fields.length > 0 && (
              <View style={{ gap: 12 }}>
                {selectedCategory.fields.map((f) => {
                  const value = details[f.key] ?? "";
                  const err = fieldErrors[f.key];
                  const onChange = (t: string) => {
                    setDetails((prev) => ({ ...prev, [f.key]: t }));
                    if (err) {
                      setFieldErrors((prev) => {
                        const next = { ...prev };
                        delete next[f.key];
                        return next;
                      });
                    }
                  };
                  return f.type === "textarea" ? (
                    <Textarea
                      key={f.id}
                      label={f.label}
                      value={value}
                      onChangeText={onChange}
                      placeholder={f.label}
                      errorMessage={err}
                    />
                  ) : (
                    <Input
                      key={f.id}
                      label={f.label}
                      value={value}
                      onChangeText={onChange}
                      placeholder={f.label}
                      keyboardType={
                        f.type === "number" ? "decimal-pad" : "default"
                      }
                      errorMessage={err}
                    />
                  );
                })}
              </View>
            )}

            <RHFSelect
              control={control}
              name="condition"
              label="Condition"
              placeholder="Select item condition"
              options={conditionOptions}
              modalTitle="What condition is this item in?"
              searchable={false}
            />

            <Button
              label="Update Product"
              variant="primary"
              fullWidth
              onPress={handleSubmit(onSubmit, () => {
                validateCategoryFields();
                brand.validate();
              })}
              isLoading={loading}
              disabled={loading}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {selectedCategory && (
        <MorePhotosModal
          visible={showMorePhotosModal}
          categoryName={selectedCategory.name}
          minPhotos={selectedCategory.min_photos}
          photoCount={(coverImageUri ? 1 : 0) + otherImageUris.length}
          guidance={selectedCategory.photo_guidance}
          onAddPhotos={pickAdditionalImages}
          onClose={() => setShowMorePhotosModal(false)}
        />
      )}

      <ConfirmModal
        visible={showConfirmModal}
        title={isRejected ? "Re-submit for Review" : "Update Product"}
        message={
          isRejected
            ? "Your updates will re-submit this product for review. It will remain visible on your storefront but won't appear on the marketplace until approved."
            : "Are you sure you want to save these changes? The updated product details will be visible to all buyers."
        }
        confirmText="Update"
        cancelText="Cancel"
        onConfirm={handleConfirmUpdate}
        onCancel={() => {
          setShowConfirmModal(false);
          setPendingData(null);
        }}
        loading={loading}
        variant="default"
        icon="square.and.pencil"
      />
    </>
  );
};
