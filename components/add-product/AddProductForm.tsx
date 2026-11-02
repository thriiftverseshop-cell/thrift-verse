import {
  RHFInput,
  RHFSelect,
  RHFTextarea,
} from "@/components/forms/ReactHookForm";
import { CompleteProfileModal } from "@/components/molecules/CompleteProfileModal";
import { ProductSuccessModal } from "@/components/molecules/ProductSuccessModal";
import { TabHeader } from "@/components/navigation/TabHeader";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox/Checkbox";
import { Input } from "@/components/ui/Input/Input";
import { Link } from "@/components/ui/Link/Link";
import { Textarea } from "@/components/ui/TextareaInput/TextareaInput";
import { Typography } from "@/components/ui/Typography";
import { useAuth } from "@/contexts/AuthContext";
import { useIsClosetLayout } from "@/hooks/useIsClosetLayout";
import { getProductImageUrl } from "@/lib/storage-helpers";
import { uploadImageToStorage } from "@/lib/upload-helpers";
import {
  PRODUCT_CONDITIONS,
  ProductFormData,
  productSchema,
} from "@/lib/validations/product";
import { fetchCategories, fetchUserProfile } from "@/store";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { createProduct as createProductAction } from "@/store/productsSlice";
import { yupResolver } from "@hookform/resolvers/yup";
import * as ImagePicker from "expo-image-picker";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useRef, useState } from "react";
import { FieldErrors, useForm } from "react-hook-form";
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  LayoutChangeEvent,
  Platform,
  ScrollView,
  type ScrollViewInstance,
  View,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { MorePhotosModal } from "./MorePhotosModal";
import { PhotoCarousel } from "./PhotoCarousel";
import { PriceStockRow } from "./PriceStockRow";
import { colors } from "@/constants/tokens";

const BG = colors.canvas;

export function AddProductForm() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const profile = useAppSelector((state) => state.profile.profile);
  const categories = useAppSelector((state) => state.categories.categories);
  // The closet layout opens this full-screen (no tab bar), so it needs a back
  // button and only the home-indicator inset at the bottom.
  const isClosetLayout = useIsClosetLayout();
  const insets = useSafeAreaInsets();

  const scrollViewRef = useRef<ScrollViewInstance>(null);
  const formViewY = useRef(0);
  const fieldOffsets = useRef<Partial<Record<keyof ProductFormData, number>>>(
    {},
  );

  const scrollToFirstError = useCallback(
    (errs: FieldErrors<ProductFormData>) => {
      const order: (keyof ProductFormData)[] = [
        "cover_image",
        "title",
        "category",
        "condition",
        "price",
        "availability_count",
        "description",
      ];
      for (const field of order) {
        if (!errs[field]) continue;
        const y =
          field === "cover_image"
            ? 0
            : formViewY.current + (fieldOffsets.current[field] ?? 0) - 16;
        scrollViewRef.current?.scrollTo({ y: Math.max(0, y), animated: true });
        return;
      }
    },
    [],
  );

  // Yup only validates the static fields. We also need to flag any empty
  // required category fields so the seller sees ALL missing fields at once,
  // even when the Yup gate is blocking submit.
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

  // Called when Yup blocks submit — still flag any empty category fields.
  const onInvalid = (errs: FieldErrors<ProductFormData>) => {
    scrollToFirstError(errs);
    validateCategoryFields();
    validateTerms();
  };

  // Policy acceptance lives outside Yup, so flag it alongside the other
  // manually-validated fields whenever the seller tries to submit.
  const validateTerms = (): boolean => {
    if (acceptedTerms) {
      setTermsError(undefined);
      return true;
    }
    setTermsError("You must accept the policies above to post");
    return false;
  };

  const onFieldLayout =
    (field: keyof ProductFormData) => (e: LayoutChangeEvent) => {
      fieldOffsets.current[field] = e.nativeEvent.layout.y;
    };

  const [loading, setLoading] = useState(false);
  const [coverUri, setCoverUri] = useState<string | null>(null);
  const [additionalUris, setAdditionalUris] = useState<string[]>([]);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showCompleteProfileModal, setShowCompleteProfileModal] =
    useState(false);
  const [showMorePhotosModal, setShowMorePhotosModal] = useState(false);
  const [createdProduct, setCreatedProduct] = useState<{
    id: string;
    title: string;
    price: number;
    cover_image: string;
  } | null>(null);

  // Category-driven structured field values (field key -> value)
  const [details, setDetails] = useState<Record<string, string>>({});
  // Inline error message per field key (cleared as the user fixes them)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  // Terms & Conditions acceptance — required to post. Validated manually
  // (like the cover image and category fields) rather than through Yup.
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [termsError, setTermsError] = useState<string | undefined>(undefined);

  useFocusEffect(
    useCallback(() => {
      if (user?.id) dispatch(fetchUserProfile(user.id));
      // Always refetch so admin-side edits to category fields/conditions
      // appear immediately the next time the seller opens this screen.
      dispatch(fetchCategories());
    }, [user?.id, dispatch]),
  );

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
      other_images: [],
    },
  });

  const categoryOptions = categories.map((cat) => ({
    label: cat.name,
    value: cat.name,
  }));

  const selectedCategoryName = watch("category");
  const selectedCategory = categories.find(
    (c) => c.name === selectedCategoryName,
  );

  // Reset dynamic category-field values whenever the category changes.
  // Condition is a static global list, so it isn't reset here.
  React.useEffect(() => {
    setDetails({});
    setFieldErrors({});
  }, [selectedCategoryName]);

  // Condition is a static 4-tier list (not per-category).
  const conditionOptions = PRODUCT_CONDITIONS.map((c) => ({
    label: c.label,
    value: c.label,
    description: c.description,
  }));

  const pickCoverImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert(
        "Permission Required",
        "Please allow access to your photo library.",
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
      setCoverUri(uri);
      setValue("cover_image", uri, { shouldValidate: true });
    }
  };

  const pickAdditionalImages = async () => {
    const remaining = 5 - additionalUris.length;
    if (remaining <= 0) {
      Alert.alert(
        "Limit Reached",
        "You can only add up to 5 additional images.",
      );
      return;
    }
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert(
        "Permission Required",
        "Please allow access to your photo library.",
      );
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      quality: 0.8,
    });
    if (!result.canceled && result.assets.length > 0) {
      const uris = result.assets.map((a) => a.uri);
      const merged = [...additionalUris, ...uris];
      setAdditionalUris(merged);
      setValue("other_images", merged);
    }
  };

  const removeCover = () => {
    setCoverUri(null);
    setValue("cover_image", "");
  };

  const removeAdditional = (index: number) => {
    const updated = additionalUris.filter((_, i) => i !== index);
    setAdditionalUris(updated);
    setValue("other_images", updated);
  };

  const getDisplayUri = (uri: string) =>
    uri.startsWith("file://") ||
    uri.startsWith("content://") ||
    uri.startsWith("ph://")
      ? uri
      : getProductImageUrl(uri);

  const hasPaymentDetails = () =>
    !!(profile?.payment_username?.trim() && profile?.payment_qr_image?.trim());

  const onSubmit = async (data: ProductFormData) => {
    if (!user) {
      Alert.alert("Authentication Required", "Please sign in to continue.");
      return;
    }
    if (!data.cover_image) {
      Alert.alert("Cover Image Required", "Please upload a cover image.");
      return;
    }
    if (!validateTerms()) {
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
    if (!hasPaymentDetails()) {
      setShowCompleteProfileModal(true);
      return;
    }
    Keyboard.dismiss();
    setLoading(true);
    try {
      // Upload cover + all additional images concurrently instead of one at a
      // time — this is the main thing that made submit slow. Promise.all keeps
      // the original order, so other_images stays in the order the user picked.
      const [coverUpload, ...otherUploads] = await Promise.all([
        uploadImageToStorage(data.cover_image, "products", "products"),
        ...(data.other_images ?? []).map((uri) =>
          uploadImageToStorage(uri, "products", "products"),
        ),
      ]);
      if (!coverUpload.success || !coverUpload.url) {
        Alert.alert(
          "Upload Error",
          "Failed to upload cover image. Please try again.",
        );
        return;
      }
      const uploadedOthers: string[] = otherUploads
        .filter((res) => res.success && res.url)
        .map((res) => res.url!);
      // Only persist values for fields the selected category actually defines.
      const cleanDetails: Record<string, string> = {};
      for (const f of selectedCategory?.fields ?? []) {
        const v = String(details[f.key] ?? "").trim();
        if (v) cleanDetails[f.key] = v;
      }

      const result = await dispatch(
        createProductAction({
          title: data.title,
          description: data.description,
          price: data.price,
          category: data.category,
          condition: data.condition,
          availability_count: data.availability_count,
          store_id: user.id,
          cover_image: coverUpload.url,
          other_images: uploadedOthers,
          details: cleanDetails,
        }),
      ).unwrap();

      setCreatedProduct({
        id: result.id,
        title: data.title,
        price: data.price,
        cover_image: coverUpload.url,
      });
      setShowSuccessModal(true);
    } catch (error: any) {
      Alert.alert(
        "Error",
        error?.message || "Failed to create product. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    reset();
    setCoverUri(null);
    setAdditionalUris([]);
    setCreatedProduct(null);
    setAcceptedTerms(false);
    setTermsError(undefined);
  };

  return (
    <>
      <SafeAreaView style={{ flex: 1, backgroundColor: BG }} edges={["top"]}>
        <TabHeader
          variant="light"
          title="Add Product"
          showDefaultIcons={false}
          showBackButton={isClosetLayout}
        />

        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior="padding"
          keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
        >
          <ScrollView
            ref={scrollViewRef}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              paddingBottom: isClosetLayout ? insets.bottom + 32 : 140,
            }}
            keyboardShouldPersistTaps="handled"
          >
            {/* Photo upload carousel */}
            <PhotoCarousel
              coverUri={coverUri ? getDisplayUri(coverUri) : null}
              additionalUris={additionalUris.map(getDisplayUri)}
              onPickCover={pickCoverImage}
              onPickAdditional={pickAdditionalImages}
              onRemoveCover={removeCover}
              onRemoveAdditional={removeAdditional}
              coverError={errors.cover_image?.message}
            />

            {/* Form fields */}
            <View
              className="px-6 gap-4"
              onLayout={(e) => {
                formViewY.current = e.nativeEvent.layout.y;
              }}
            >
              <View onLayout={onFieldLayout("title")}>
                <RHFInput
                  control={control}
                  name="title"
                  label="Product Title"
                  placeholder="e.g. Oversized Vintage Denim Jacket"
                  autoCapitalize="words"
                />
              </View>
              <View onLayout={onFieldLayout("category")}>
                <RHFSelect
                  control={control}
                  name="category"
                  label="Category"
                  placeholder="Select Category"
                  options={categoryOptions}
                  modalTitle="Select Category"
                />
              </View>

              <View onLayout={onFieldLayout("price")}>
                <PriceStockRow control={control} />
              </View>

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
                        numberOfLines={4}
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
              <View onLayout={onFieldLayout("description")}>
                <RHFTextarea
                  control={control}
                  name="description"
                  label="Product Description"
                  placeholder="Describe the item condition, size, material..."
                  maxLength={500}
                  numberOfLines={4}
                />
              </View>
              <View onLayout={onFieldLayout("condition")}>
                <RHFSelect
                  control={control}
                  name="condition"
                  label="Condition"
                  placeholder="Select item condition"
                  options={conditionOptions}
                  modalTitle="What condition is this item in?"
                  searchable={false}
                />
              </View>

              {/* Policy acceptance — required to post a listing. Sellers are
                  bound by the return windows in the Return & Refund Policy, so
                  it is linked here alongside the other two. */}
              <Checkbox
                checked={acceptedTerms}
                onPress={(checked) => {
                  setAcceptedTerms(checked);
                  if (checked) setTermsError(undefined);
                }}
                errorMessage={termsError}
                label={
                  <View className="flex-row flex-wrap gap-1">
                    <Typography variation="body" className="text-slate-600">
                      I accept the
                    </Typography>
                    <Link
                      label="Terms & Conditions"
                      href="/policies/terms"
                      type="internal"
                      underline
                      variant="primary"
                      typographyVariation="body-sm"
                    />
                    <Typography variation="body" className="text-slate-600">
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
                    <Typography variation="body" className="text-slate-600">
                      and
                    </Typography>
                    <Link
                      label="Return & Refund Policy"
                      href="/policies/refund"
                      type="internal"
                      underline
                      variant="primary"
                      typographyVariation="body-sm"
                    />
                  </View>
                }
              />

              <View>
                <Button
                  label="Post Product"
                  variant="primary"
                  fullWidth
                  onPress={handleSubmit(onSubmit, onInvalid)}
                  isLoading={loading}
                  disabled={loading}
                />
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>

      <ProductSuccessModal
        visible={showSuccessModal}
        product={createdProduct}
        storeUsername={profile?.store_username}
        onClose={() => {
          setShowSuccessModal(false);
          resetForm();
        }}
        onViewMyProducts={() => {
          setShowSuccessModal(false);
          resetForm();
          router.push("/(tabs)/profile" as any);
        }}
        onViewProduct={() => {
          setShowSuccessModal(false);
          resetForm();
          router.push(`/product/${createdProduct?.id}` as any);
        }}
      />

      {selectedCategory && (
        <MorePhotosModal
          visible={showMorePhotosModal}
          categoryName={selectedCategory.name}
          minPhotos={selectedCategory.min_photos}
          photoCount={(coverUri ? 1 : 0) + additionalUris.length}
          guidance={selectedCategory.photo_guidance}
          onAddPhotos={pickAdditionalImages}
          onClose={() => setShowMorePhotosModal(false)}
        />
      )}

      <CompleteProfileModal
        visible={showCompleteProfileModal}
        onGoToProfile={() => {
          setShowCompleteProfileModal(false);
          router.push("/(tabs)/earnings");
        }}
        onCancel={() => setShowCompleteProfileModal(false)}
      />
    </>
  );
}
