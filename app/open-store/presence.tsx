import { PhoneCountryPrefix } from "@/components/atoms/PhoneCountryPrefix";
import {
  RHFInput,
  RHFSelect,
  RHFTextarea,
} from "@/components/forms/ReactHookForm";
import { AtSignIcon, LocationIcon } from "@/components/icons";
import { OpenStoreStepLayout } from "@/components/open-store";
import { SelectOption } from "@/components/ui/Select/Select";
import { Typography } from "@/components/ui/Typography/Typography";
import { openStoreRoute, OPEN_STORE_COMPLETE_MODE } from "@/constants/open-store";
import { INPUT_COLORS } from "@/constants/theme";
import { track } from "@/lib/analytics/events";
import { districtsOfNepal } from "@/lib/constants/districts";
import { mergeSellerData, saveOpenStoreStep } from "@/lib/open-store";
import type { Profile } from "@/lib/types/database";
import {
  OpenStorePresenceForm,
  openStorePresenceSchema,
} from "@/lib/validations/open-store";
import { fetchUserProfile } from "@/store";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { yupResolver } from "@hookform/resolvers/yup";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { View } from "react-native";

const BIO_MAX_LENGTH = 500;

function presenceDefaults(profile: Profile | null): OpenStorePresenceForm {
  return {
    storeName: profile?.seller_data?.store_name || profile?.name || "",
    bio: profile?.bio || "",
    district: profile?.seller_data?.district || "",
    address: profile?.address || "",
    googleMapsLink: profile?.seller_data?.google_maps_link || "",
    secondaryPhone: profile?.seller_data?.secondary_phone || "",
    instagramHandle: profile?.seller_data?.instagram_handle || "",
    tiktokHandle: profile?.seller_data?.tiktok_handle || "",
    whatsappNumber: profile?.seller_data?.whatsapp_number || "",
  };
}

/**
 * Open Store — step 3/5: everything a buyer uses to find and trust the store.
 *
 * Bio, location and socials sit together because they answer one question —
 * "who is this and can they get an order to me?" — and because splitting them
 * would put two nearly-empty screens between the account and the payout.
 *
 * Phone and email are NOT repeated here; step 1 already has them on the
 * account. The optional numbers below are additions, not corrections.
 *
 * Also the first screen for an EXISTING store finishing setup (`?mode=complete`,
 * from the confirm screen): legacy signups never asked for most of this, and
 * many never saved a store name, so that field appears only when it's missing.
 */
export default function OpenStorePresenceScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const profile = useAppSelector((state) => state.profile.profile);
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const completing = mode === OPEN_STORE_COMPLETE_MODE;

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Decided once, so the field doesn't vanish mid-typing as the name is saved.
  const [askStoreName] = useState(() => !profile?.seller_data?.store_name);

  const { control, handleSubmit, reset, formState } =
    useForm<OpenStorePresenceForm>({
      resolver: yupResolver(openStorePresenceSchema as any),
      mode: "onBlur",
      defaultValues: presenceDefaults(profile),
    });

  // A launch-time resume can mount this before the profile reaches Redux;
  // defaultValues are read once, so fill the form when it arrives — unless
  // the user has already started typing.
  const profileId = profile?.id;
  useEffect(() => {
    if (profileId && !formState.isDirty) reset(presenceDefaults(profile));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileId]);

  const districtOptions: SelectOption[] = useMemo(
    () => districtsOfNepal.map((d) => ({ label: d, value: d })),
    [],
  );

  const onSubmit = async (data: OpenStorePresenceForm) => {
    if (!profile) {
      setError("We couldn't load your store. Please sign in again.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const result = await saveOpenStoreStep(profile.id, {
        bio: data.bio.trim(),
        address: data.address.trim(),
        seller_data: mergeSellerData(profile.seller_data, {
          store_name: data.storeName.trim(),
          district: data.district,
          google_maps_link: data.googleMapsLink?.trim() || "",
          secondary_phone: data.secondaryPhone?.trim() || "",
          instagram_handle: data.instagramHandle?.trim() || "",
          tiktok_handle: data.tiktokHandle?.trim() || "",
          whatsapp_number: data.whatsappNumber?.trim() || "",
        }),
      });

      if (!result.success) {
        setError(result.error ?? null);
        setLoading(false);
        return;
      }

      await dispatch(fetchUserProfile(profile.id));
      // An existing store finishing its setup isn't opening a store.
      if (!completing) track("store_open_step_presence");
      // Old stores were often marked sellable before this step existed; they
      // already have a payout, so skip straight past it.
      router.push(
        openStoreRoute(
          profile.seller_onboarding_completed
            ? "/open-store/verification"
            : "/open-store/payout",
          completing,
        ) as any,
      );
    } catch (err) {
      console.error("Error in open-store presence step:", err);
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <OpenStoreStepLayout
      step={3}
      showCounter={!completing}
      eyebrow={completing ? "Finish setting up your store" : undefined}
      title="Where buyers find you"
      subtitle={
        completing
          ? "Stores need a location and details buyers can trust. Add your store's district, pickup address and a short bio."
          : "Tell buyers about your store, where it is, and where else to find you."
      }
      // Back is always the "Do you run a store?" fork — the way out for anyone
      // who picked store by mistake. The account already exists here, so the
      // screens behind (create / OTP) would only bounce them forward again,
      // and after a relaunch there is nothing behind at all.
      onBack={() => router.replace("/open-store/confirm")}
      onContinue={handleSubmit(onSubmit)}
      loading={loading}
      error={error}
      footnote={
        completing
          ? "Your listings, orders and followers are untouched."
          : "Phone & email come from step 1 — never asked again."
      }
    >
      {askStoreName ? (
        <RHFInput
          control={control}
          name="storeName"
          label="Store name"
          placeholder="Rima Thrift"
          autoCapitalize="words"
        />
      ) : null}

      <RHFTextarea
        control={control}
        name="bio"
        label="Bio"
        placeholder="Hand-picked vintage & streetwear from Butwal. New drops every Friday."
        maxLength={BIO_MAX_LENGTH}
        numberOfLines={4}
        inputClassName="min-h-[110px]"
      />

      <RHFSelect
        control={control}
        name="district"
        label="District"
        placeholder="Select your district"
        options={districtOptions}
        searchable
        searchPlaceholder="Search districts..."
        leftIcon={<LocationIcon color={INPUT_COLORS.icon} />}
      />

      <View>
        <RHFInput
          control={control}
          name="address"
          label="Pickup address"
          placeholder="Milan Chowk, Butwal-8"
          autoCapitalize="words"
        />
        <Typography variation="caption" className="text-ink-faint mt-2">
          Buyers see your district — never your full address.
        </Typography>
      </View>

      <View>
        <RHFInput
          control={control}
          name="googleMapsLink"
          label="Google Maps link · optional"
          placeholder="Paste your shop's Maps link"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
        />
        <Typography variation="caption" className="text-ink-faint mt-2">
          Shown on your storefront if you have a physical shop.
        </Typography>
      </View>

      <RHFInput
        control={control}
        name="secondaryPhone"
        label="Secondary phone · optional"
        placeholder="A backup number for orders"
        keyboardType="phone-pad"
        maxLength={10}
        leftIcon={<PhoneCountryPrefix />}
      />

      <RHFInput
        control={control}
        name="instagramHandle"
        label="Instagram · optional"
        placeholder="rimathrift"
        autoCapitalize="none"
        autoCorrect={false}
        leftIcon={<AtSignIcon color={INPUT_COLORS.icon} />}
      />

      <RHFInput
        control={control}
        name="tiktokHandle"
        label="TikTok · optional"
        placeholder="rimathrift"
        autoCapitalize="none"
        autoCorrect={false}
        leftIcon={<AtSignIcon color={INPUT_COLORS.icon} />}
      />

      <View>
        <RHFInput
          control={control}
          name="whatsappNumber"
          label="WhatsApp number · optional"
          placeholder="98XXXXXXXX"
          keyboardType="phone-pad"
          maxLength={10}
          leftIcon={<PhoneCountryPrefix />}
        />
        <Typography variation="caption" className="text-ink-faint mt-2">
          Buyers can message you directly from your storefront.
        </Typography>
      </View>
    </OpenStoreStepLayout>
  );
}
