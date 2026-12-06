import { PRODUCT_CATEGORIES } from "@/constants/categories";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { noteRequestPosted } from "@/hooks/useMyRequestCount";
import {
  createBuyerRequest,
  firstRequestError,
  MAX_REQUEST_PHOTOS,
  REQUEST_TITLE_MAX,
  validateRequestForm,
  type PostedRequest,
  type RequestField,
  type RequestFormErrors,
  type RequestFormValues,
  type RequestSource,
} from "@/lib/buyer-requests";
import { uploadRequestPhotos } from "@/lib/request-photos";
import { fetchCategories } from "@/store";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import * as ImagePicker from "expo-image-picker";
import { useEffect, useMemo, useState } from "react";
import { Alert, Keyboard } from "react-native";

/** Which error a change clears: the two budget boxes and "open to offers" share one. */
const FIELD_FOR: Partial<Record<keyof RequestFormValues, RequestField>> = {
  title: "title",
  description: "description",
  category: "category",
  urgency: "urgency",
  budgetMin: "budget",
  budgetMax: "budget",
  openToOffers: "budget",
  name: "name",
  phone: "phone",
  email: "email",
  consent: "consent",
};

export interface BuyerRequestFormOptions {
  /** What they searched for — starts the title, and is saved with the request. */
  query?: string;
  category?: string;
  source?: RequestSource | null;
  /** Scrolls the form to a field that needs fixing (null = the top, for a server error). */
  onError?: (field: RequestField | null) => void;
}

/**
 * The in-app request form: the website's questions, filled in from the
 * profile where it can be, checked here first, then sent to
 * create_buyer_request. On success it holds the posted request — the screen
 * swaps to the thank-you.
 */
export function useBuyerRequestForm({ query = "", category = "", source, onError }: BuyerRequestFormOptions) {
  const dispatch = useAppDispatch();
  const toast = useToast();
  const { user } = useAuth();
  const profile = useAppSelector((s) => s.profile.profile);
  const storeCategories = useAppSelector((s) => s.categories.categories);

  // The database only takes active category names; the fixed list is a fallback until they load.
  const categories = useMemo(() => {
    const names = storeCategories.filter((c) => c.is_active !== false).map((c) => c.name);
    return names.length > 0 ? names : [...PRODUCT_CATEGORIES];
  }, [storeCategories]);

  useEffect(() => {
    if (storeCategories.length === 0) dispatch(fetchCategories());
  }, [dispatch, storeCategories.length]);

  const [values, setValues] = useState<RequestFormValues>(() => ({
    title: query.trim().slice(0, REQUEST_TITLE_MAX),
    description: "",
    category: "",
    urgency: "",
    budgetMin: "",
    budgetMax: "",
    openToOffers: false,
    name: profile?.name?.trim() ?? "",
    phone: profile?.phone_number ?? "",
    email: user?.email ?? "",
    city: profile?.seller_data?.district?.trim() ?? "",
    consent: false,
  }));

  // A category from the link is only kept when it's one the database accepts.
  const preselected = categories.find((name) => name.toLowerCase() === category.trim().toLowerCase()) ?? "";
  const form: RequestFormValues = values.category || !preselected ? values : { ...values, category: preselected };

  const [errors, setErrors] = useState<RequestFormErrors>({});
  const [photos, setPhotos] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [posted, setPosted] = useState<PostedRequest | null>(null);

  const set = <K extends keyof RequestFormValues>(key: K, value: RequestFormValues[K]) => {
    setValues((current) => ({ ...current, category: form.category, [key]: value }));
    const field = FIELD_FOR[key];
    if (field && errors[field]) setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const setBudget = (min: number | null, max: number | null) => {
    setValues((current) => ({
      ...current,
      category: form.category,
      openToOffers: false,
      budgetMin: min === null ? "" : String(min),
      budgetMax: max === null ? "" : String(max),
    }));
    if (errors.budget) setErrors((current) => ({ ...current, budget: undefined }));
  };

  const addPhotos = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Photo access needed", "Allow photo access so you can add a photo of what you want.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: MAX_REQUEST_PHOTOS - photos.length,
      quality: 0.8,
    });
    if (!result.canceled) {
      setPhotos((current) => [...current, ...result.assets.map((a) => a.uri)].slice(0, MAX_REQUEST_PHOTOS));
    }
  };

  const removePhoto = (index: number) => setPhotos((current) => current.filter((_, i) => i !== index));

  const submit = async () => {
    if (submitting) return;
    Keyboard.dismiss();
    const problems = validateRequestForm(form);
    const first = firstRequestError(problems);
    setErrors(problems);
    if (first) {
      onError?.(first);
      return;
    }

    setSubmitError(null);
    setSubmitting(true);
    let imageUrls: string[] = [];
    if (photos.length > 0) {
      imageUrls = await uploadRequestPhotos(photos);
      if (imageUrls.length < photos.length) {
        toast.warning("A photo could not be uploaded. We're sending your request without it.");
      }
    }
    const result = await createBuyerRequest({ values: form, imageUrls, searchQuery: query, source });
    setSubmitting(false);
    if (result.ok) {
      if (user?.id) noteRequestPosted(user.id);
      setPosted(result.request);
    } else {
      setSubmitError(result.error);
      onError?.(null);
    }
  };

  return {
    values: form,
    set,
    setBudget,
    categories,
    errors,
    photos,
    addPhotos,
    removePhoto,
    submit,
    submitting,
    submitError,
    posted,
  };
}
