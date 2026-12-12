import { useAuth } from "@/contexts/AuthContext";
import { useIsClosetLayout } from "@/hooks/useIsClosetLayout";
import { useListingBrand } from "@/hooks/useListingBrand";
import { useTabBack } from "@/hooks/useTabBack";
import { Events, track } from "@/lib/analytics/events";
import { productParams } from "@/lib/analytics/params";
import { categoryColumns, subcategoryChoices, subcategoryProblem } from "@/lib/categories";
import { departmentColumns, departmentProblem, usesDepartment } from "@/lib/departments";
import { FeatureFlags, useFeatureFlag } from "@/lib/feature-flags";
import { getProductImageUrl } from "@/lib/storage-helpers";
import { uploadImageToStorage } from "@/lib/upload-helpers";
import type { Department } from "@/lib/types/database";
import { PRODUCT_CONDITIONS, type ProductFormData, productSchema } from "@/lib/validations/product";
import { fetchCategories, fetchUserProfile } from "@/store";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { createProduct as createProductAction } from "@/store/productsSlice";
import { yupResolver } from "@hookform/resolvers/yup";
import * as ImagePicker from "expo-image-picker";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { useForm, type FieldErrors } from "react-hook-form";
import {
  Alert,
  Keyboard,
  type LayoutChangeEvent,
  type ScrollViewInstance,
} from "react-native";

/** Cover + this many extra photos. */
const MAX_EXTRA_PHOTOS = 5;

/** The blocks the form scrolls to when a field in them is missing. */
type Anchor = "photos" | "basics" | "price" | "details" | "description";

const FIELD_ANCHOR: Record<string, Anchor> = {
  cover_image: "photos",
  title: "basics",
  category: "basics",
  condition: "basics",
  price: "price",
  availability_count: "price",
  description: "description",
};

/** Top to bottom — the first missing one is the one we scroll to. */
const ERROR_ORDER: (keyof ProductFormData)[] = [
  "cover_image",
  "title",
  "category",
  "condition",
  "price",
  "availability_count",
  "description",
];

interface PostedListing {
  id: string;
  title: string;
  price: number;
  cover_image: string;
  /** Approved on insert — a verified store's listings skip review (migration 053). */
  live: boolean;
}

/**
 * Everything the "List an item" screen does: the photos, the form, the
 * category's own fields, and posting. The screen itself only lays it out.
 *
 * Three things are validated outside Yup, so the seller sees every problem at
 * once rather than one per tap: the category's required fields, its minimum
 * photo count, and accepting the policies.
 *
 * The screen owns the ScrollView ref and hands it over, so nothing this hook
 * returns is a ref — the screen reads these values while rendering.
 */
export function useAddListing(scrollRef: RefObject<ScrollViewInstance | null>) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const goBack = useTabBack();
  // The closet layout opens this full-screen (no tab bar), so it needs a back
  // button and only the home-indicator inset at the bottom.
  const isClosetLayout = useIsClosetLayout();
  const profile = useAppSelector((state) => state.profile.profile);
  const categories = useAppSelector((state) => state.categories.categories);

  const anchors = useRef<Partial<Record<Anchor, number>>>({});
  // This tab stays mounted with its input, so a "start" is the first focus of
  // a fresh form — not every return from a detour. clearForm re-arms it.
  const startedRef = useRef(false);

  const [posting, setPosting] = useState(false);
  const [coverUri, setCoverUri] = useState<string | null>(null);
  const [extraUris, setExtraUris] = useState<string[]>([]);
  const [posted, setPosted] = useState<PostedListing | null>(null);
  const [needsPayout, setNeedsPayout] = useState(false);
  const [needsPhotos, setNeedsPhotos] = useState(false);
  // Category-driven field values and their inline errors, both keyed by field key.
  const [details, setDetails] = useState<Record<string, string>>({});
  const [detailErrors, setDetailErrors] = useState<Record<string, string>>({});
  // Sub-category (071) — required for a new listing when the category has any.
  const [subcategoryId, setSubcategoryId] = useState<string | null>(null);
  const [subcategoryError, setSubcategoryError] = useState<string | undefined>(undefined);
  // Who it's for (081) — required for a new listing when the category asks.
  // Kept when the category changes: a shirt moved to Shoes is still for women.
  const [department, setDepartment] = useState<Department | null>(null);
  const [departmentError, setDepartmentError] = useState<string | undefined>(undefined);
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

  useFocusEffect(
    useCallback(() => {
      if (startedRef.current) return;
      startedRef.current = true;
      // No category yet: the seller picks it in the form.
      track(Events.LISTING_STARTED, { seller_id: user?.id, seller_type: profile?.seller_type ?? undefined });
    }, [user?.id, profile?.seller_type]),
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
      accepts_offers: false,
    },
  });
  // Make an offer: the Fixed price / Open to offers choice. Off = no control
  // and no accepts_offers in the insert (the column may not exist yet).
  const offersEnabled = useFeatureFlag(FeatureFlags.MAKE_OFFER);
  const acceptsOffers = watch("accepts_offers") ?? false;
  const price = watch("price");

  const categoryName = watch("category");
  const category = categories.find((c) => c.name === categoryName);
  // Brand and "Is it original?" (075) — nothing until 075 is applied.
  const brand = useListingBrand(category, true);
  const resetBrand = brand.reset;

  // A new category brings its own fields, sub-categories and brands — the old
  // answers no longer apply.
  useEffect(() => {
    setDetails({});
    setDetailErrors({});
    setSubcategoryId(null);
    setSubcategoryError(undefined);
    resetBrand();
  }, [categoryName, resetBrand]);

  const setAnchor = (key: Anchor) => (e: LayoutChangeEvent) => {
    anchors.current[key] = e.nativeEvent.layout.y;
  };

  const scrollTo = useCallback(
    (anchor: Anchor) => {
      const y = Math.max(0, (anchors.current[anchor] ?? 0) - 16);
      scrollRef.current?.scrollTo({ y, animated: true });
    },
    [scrollRef],
  );

  const photoCount = (coverUri ? 1 : 0) + extraUris.length;
  const minPhotos = category?.min_photos ?? 1;

  const canUseLibrary = async (): Promise<boolean> => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Photo access needed", "Allow access to your photo library to add photos.");
      return false;
    }
    return true;
  };

  /** The cover is picked one at a time and croppable. Picking again replaces it. */
  const pickCover = async () => {
    if (!(await canUseLibrary())) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      track(Events.LISTING_PHOTO_ADDED);
      setCoverUri(result.assets[0].uri);
      setValue("cover_image", result.assets[0].uri, { shouldValidate: true });
    }
  };

  /** The other photos, several at once, up to the limit. */
  const pickMorePhotos = async () => {
    const remaining = MAX_EXTRA_PHOTOS - extraUris.length;
    if (remaining <= 0) {
      Alert.alert("That's the limit", `A listing can have a cover and ${MAX_EXTRA_PHOTOS} more photos.`);
      return;
    }
    if (!(await canUseLibrary())) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      quality: 0.8,
    });
    if (!result.canceled && result.assets.length > 0) {
      track(Events.LISTING_PHOTO_ADDED);
      const merged = [...extraUris, ...result.assets.map((a) => a.uri)].slice(0, MAX_EXTRA_PHOTOS);
      setExtraUris(merged);
      setValue("other_images", merged);
    }
  };

  /** Whatever's missing next: the cover first, then more photos. */
  const pickPhotos = () => (coverUri ? pickMorePhotos() : pickCover());

  /**
   * Photos read as one strip, cover first. Removing the cover promotes the
   * next photo rather than leaving the listing coverless with photos in hand.
   */
  const removePhoto = (index: number) => {
    if (index > 0) {
      const updated = extraUris.filter((_, i) => i !== index - 1);
      setExtraUris(updated);
      setValue("other_images", updated);
      return;
    }
    const [next, ...rest] = extraUris;
    setCoverUri(next ?? null);
    setValue("cover_image", next ?? "", { shouldValidate: true });
    setExtraUris(rest);
    setValue("other_images", rest);
  };

  const validateDetails = (): boolean => {
    if (!category) return true;
    const next: Record<string, string> = {};
    for (const field of category.fields) {
      if (field.required && !String(details[field.key] ?? "").trim()) {
        next[field.key] = `${field.label} is required`;
      }
    }
    setDetailErrors(next);
    return Object.keys(next).length === 0;
  };

  // The department, sub-category and brand fields all sit in "basics".
  const validateSubcategory = (): boolean => {
    const problem = subcategoryProblem(category, subcategoryId, true);
    setSubcategoryError(problem);
    const departmentIssue = departmentProblem(category, department, true);
    setDepartmentError(departmentIssue);
    const brandOk = brand.validate();
    return !problem && !departmentIssue && brandOk;
  };

  const validateTerms = (): boolean => {
    if (acceptedTerms) {
      setTermsError(undefined);
      return true;
    }
    setTermsError("Accept the policies above to post");
    return false;
  };

  // Yup blocked the submit: scroll to the first gap, and flag the fields Yup
  // doesn't know about so nothing is left to discover on the next tap.
  const onInvalid = (errors: FieldErrors<ProductFormData>) => {
    const first = ERROR_ORDER.find((field) => errors[field]);
    // The sub-category sits in "basics", so only a missing cover outranks it.
    const subcategoryOk = validateSubcategory();
    if (first && (subcategoryOk || first === "cover_image")) scrollTo(FIELD_ANCHOR[first]);
    else if (!subcategoryOk) scrollTo("basics");
    validateDetails();
    validateTerms();
  };

  const post = async (data: ProductFormData) => {
    if (!user) {
      Alert.alert("Sign in to post", "You need to be signed in to list an item.");
      return;
    }
    if (!validateTerms()) return;
    if (!validateSubcategory()) {
      scrollTo("basics");
      return;
    }
    if (category) {
      if (photoCount < category.min_photos) {
        Keyboard.dismiss();
        setNeedsPhotos(true);
        return;
      }
      if (!validateDetails()) {
        scrollTo("details");
        return;
      }
    }
    // Sellers are paid through eSewa — without those details there's no way to
    // pay them for what they sell.
    if (!(profile?.payment_username?.trim() && profile?.payment_qr_image?.trim())) {
      setNeedsPayout(true);
      return;
    }

    Keyboard.dismiss();
    setPosting(true);
    try {
      // Cover and extras upload together — one at a time was the slow part.
      // Promise.all keeps the order the seller picked.
      const [cover, ...extras] = await Promise.all([
        uploadImageToStorage(data.cover_image, "products", "products"),
        ...(data.other_images ?? []).map((uri) => uploadImageToStorage(uri, "products", "products")),
      ]);
      if (!cover.success || !cover.url) {
        track(Events.UPLOAD_FAILED);
        Alert.alert("Upload failed", "The cover photo didn't upload. Please try again.");
        return;
      }
      // A failed extra photo is dropped from the listing without a word.
      if (extras.some((r) => !r.success)) track(Events.UPLOAD_FAILED);
      // Only keep values for fields this category actually defines.
      const cleanDetails: Record<string, string> = {};
      for (const field of category?.fields ?? []) {
        const value = String(details[field.key] ?? "").trim();
        if (value) cleanDetails[field.key] = value;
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
          cover_image: cover.url,
          other_images: extras.filter((r) => r.success && r.url).map((r) => r.url!),
          details: cleanDetails,
          ...categoryColumns(category, subcategoryId),
          ...departmentColumns(category, department),
          ...brand.columns(),
          ...(offersEnabled ? { accepts_offers: data.accepts_offers ?? false } : {}),
        }),
      ).unwrap();

      track(Events.LISTING_PUBLISHED, {
        ...productParams({ ...result, category: result.category ?? data.category }),
        seller_type: profile?.seller_type ?? undefined,
        stock_quantity: data.availability_count,
      });
      setPosted({
        id: result.id,
        title: data.title,
        price: data.price,
        cover_image: cover.url,
        live: result.verification_status === "verified",
      });
    } catch (error: any) {
      Alert.alert("Couldn't post", error?.message || "Something went wrong. Please try again.");
    } finally {
      setPosting(false);
    }
  };

  const clearForm = () => {
    startedRef.current = false;
    reset();
    setCoverUri(null);
    setExtraUris([]);
    setPosted(null);
    setDetails({});
    setDetailErrors({});
    setSubcategoryId(null);
    setSubcategoryError(undefined);
    setDepartment(null);
    setDepartmentError(undefined);
    resetBrand();
    setAcceptedTerms(false);
    setTermsError(undefined);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  const displayUri = (uri: string) =>
    uri.startsWith("file://") || uri.startsWith("content://") || uri.startsWith("ph://")
      ? uri
      : getProductImageUrl(uri);

  return {
    control,
    isClosetLayout,
    goBack,
    setAnchor,

    /** The cover, ready to display, or null. */
    coverPhoto: coverUri ? displayUri(coverUri) : null,
    /** The other photos, ready to display. */
    extraPhotos: extraUris.map(displayUri),
    maxPhotos: MAX_EXTRA_PHOTOS + 1,
    maxExtraPhotos: MAX_EXTRA_PHOTOS,
    minPhotos,
    photoCount,
    pickPhotos,
    pickCover,
    pickMorePhotos,
    /** 0 is the cover; 1… are the other photos in order. */
    removePhoto,
    /** Set once a submit has been blocked for want of a cover. */
    photoError: errors.cover_image ? "Cover photo needed" : undefined,

    categoryOptions: categories.map((c) => ({ label: c.name, value: c.name })),
    conditionOptions: PRODUCT_CONDITIONS.map((c) => ({
      label: c.label,
      value: c.label,
      description: c.description,
    })),
    category,
    /** "Who is it for?" (081) — only for a category that asks. */
    showDepartment: usesDepartment(category),
    department,
    departmentError,
    setDepartment: (value: Department | null) => {
      setDepartment(value);
      if (value) setDepartmentError(undefined);
    },
    /** The sub-category chips for the picked category (none = no picker). */
    subcategoryOptions: subcategoryChoices(category, subcategoryId),
    subcategoryId,
    subcategoryError,
    setSubcategory: (id: string | null) => {
      setSubcategoryId(id);
      if (id) setSubcategoryError(undefined);
    },
    /** "Other…" under the sub-categories (075): sends the name and picks it. Undefined before 075. */
    suggestSubcategory: brand.ready
      ? async (name: string) => {
          const id = await brand.suggestSubcategory(name);
          setSubcategoryId(id);
          setSubcategoryError(undefined);
        }
      : undefined,
    /** Brand + "Is it original?" (075); `brand.ready` is false before 075. */
    brand,
    details,
    detailErrors,
    setDetail: (key: string, value: string) => {
      setDetails((prev) => ({ ...prev, [key]: value }));
      setDetailErrors((prev) => {
        if (!prev[key]) return prev;
        const next = { ...prev };
        delete next[key];
        return next;
      });
    },

    offersEnabled,
    acceptsOffers,
    setAcceptsOffers: (value: boolean) => setValue("accepts_offers", value, { shouldDirty: true }),
    price,

    acceptedTerms,
    termsError,
    acceptTerms: (checked: boolean) => {
      setAcceptedTerms(checked);
      if (checked) setTermsError(undefined);
    },

    posting,
    submit: handleSubmit(post, onInvalid),

    posted,
    clearForm,
    openListing: () => {
      const id = posted?.id;
      clearForm();
      if (id) router.push(`/product/${id}` as never);
    },

    needsPhotos,
    closeNeedsPhotos: () => setNeedsPhotos(false),
    needsPayout,
    closeNeedsPayout: () => setNeedsPayout(false),
    /** Where payout details are set up — Settings in the closet layout, the Cash tab in the store one. */
    openPayoutSetup: () => {
      setNeedsPayout(false);
      router.push((isClosetLayout ? "/settings/payment-method" : "/(tabs)/earnings") as never);
    },
  };
}
