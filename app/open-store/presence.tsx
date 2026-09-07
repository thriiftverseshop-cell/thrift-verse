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
import { INPUT_COLORS } from "@/constants/theme";
import { districtsOfNepal } from "@/lib/constants/districts";
import { mergeSellerData, saveOpenStoreStep } from "@/lib/open-store";
import {
  OpenStorePresenceForm,
  openStorePresenceSchema,
} from "@/lib/validations/open-store";
import { fetchUserProfile } from "@/store";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { yupResolver } from "@hookform/resolvers/yup";
import { useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { View } from "react-native";

const BIO_MAX_LENGTH = 500;

/**
 * Open Store — step 3/5: everything a buyer uses to find and trust the store.
 *
 * Bio, location and socials sit together because they answer one question —
 * "who is this and can they get an order to me?" — and because splitting them
 * would put two nearly-empty screens between the account and the payout.
 *
 * Phone and email are NOT repeated here; step 1 already has them on the
 * account. The optional numbers below are additions, not corrections.
 */
export default function OpenStorePresenceScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const profile = useAppSelector((state) => state.profile.profile);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { control, handleSubmit } = useForm<OpenStorePresenceForm>({
    resolver: yupResolver(openStorePresenceSchema as any),
    mode: "onBlur",
    defaultValues: {
      bio: profile?.bio || "",
      district: profile?.seller_data?.district || "",
      address: profile?.address || "",
      googleMapsLink: profile?.seller_data?.google_maps_link || "",
      secondaryPhone: profile?.seller_data?.secondary_phone || "",
      instagramHandle: profile?.seller_data?.instagram_handle || "",
      tiktokHandle: profile?.seller_data?.tiktok_handle || "",
      whatsappNumber: profile?.seller_data?.whatsapp_number || "",
    },
  });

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
      router.push("/open-store/payout");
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
      title="Where buyers find you"
      subtitle="Tell buyers about your store, where it is, and where else to find you."
      onBack={() => router.back()}
      onContinue={handleSubmit(onSubmit)}
      loading={loading}
      error={error}
      footnote="Phone & email come from step 1 — never asked again."
    >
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
