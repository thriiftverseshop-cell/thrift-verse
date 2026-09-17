import { ActionDock, FormSection, InfoCard } from "@/components/_atomic/molecules";
import { PhoneCountryPrefix } from "@/components/atoms/PhoneCountryPrefix";
import { ProfileImagePicker } from "@/components/atoms/ProfileImagePicker";
import AtSignIcon from "@/components/icons/AtSignIcon";
import { Input } from "@/components/ui/Input/Input";
import { Select } from "@/components/ui/Select/Select";
import { Textarea } from "@/components/ui/TextareaInput";
import { Typography } from "@/components/ui/Typography";
import { colors, spacing } from "@/constants/tokens";
import { useEditProfileForm } from "@/hooks/useEditProfileForm";
import { districtsOfNepal } from "@/lib/constants/districts";
import {
  ADDRESS_MAX,
  BIO_MAX,
  sanitizeInstagramHandle,
  sanitizeUsername,
  STORE_NAME_MAX,
  USERNAME_MAX,
} from "@/lib/profile-form";
import React from "react";
import { StyleSheet, View } from "react-native";
import { SettingsPage } from "../SettingsPage";

const DISTRICTS = districtsOfNepal.map((d) => ({ label: d, value: d }));

const ACCOUNT_TYPE = {
  store: { title: "Store", line: "Professional store seller" },
  closet: { title: "Closet", line: "Personal closet seller" },
};

/** Edit profile — photo, who you are, your closet or store, and where you are. */
export function EditProfileScreen() {
  const form = useEditProfileForm();
  const { fields, set, errors, sellerType } = form;
  const isStore = sellerType === "store";
  const accountType = sellerType ? ACCOUNT_TYPE[sellerType] : null;

  return (
    <SettingsPage
      title="Edit profile"
      dock={
        <ActionDock
          label={form.saving ? "Saving…" : "Save changes"}
          onPress={form.save}
          loading={form.saving}
          disabled={!form.isDirty}
        />
      }
    >
      <View style={styles.photo}>
        <ProfileImagePicker value={fields.imageUri} onChange={(uri) => set("imageUri", uri)} name={fields.name} />
      </View>

      <FormSection label="You">
        <Input
          label="Full name"
          value={fields.name}
          onChangeText={(text) => {
            set("name", text);
            form.clearError("name");
          }}
          placeholder="Your name"
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
          errorMessage={errors.name}
          variant={errors.name ? "error" : "default"}
        />
        <View>
          <Input label="Email" value={form.email} variant="disabled" />
          {/* caption = 12/16 */}
          <Typography variation="caption" style={styles.note}>
            Your email can&apos;t be changed.
          </Typography>
        </View>
      </FormSection>

      {accountType ? (
        <InfoCard label="Account type" title={accountType.title} lines={[accountType.line, "This can't be changed after signup."]} />
      ) : null}

      <FormSection label={isStore ? "Your store" : "Your closet"}>
        <ProfileImagePicker
          value={fields.storeImageUri}
          onChange={(uri) => set("storeImageUri", uri)}
          name={isStore ? fields.storeName : fields.name}
          label={isStore ? "Store photo" : "Closet photo"}
          layout="row"
        />
        {isStore ? (
          <Input
            label="Store name"
            value={fields.storeName}
            onChangeText={(text) => set("storeName", text)}
            placeholder="e.g. The Vintage Archive"
            autoCapitalize="words"
            maxLength={STORE_NAME_MAX}
          />
        ) : null}
        <Input
          label="Username"
          value={fields.username}
          onChangeText={(text) => {
            set("username", sanitizeUsername(text));
            form.clearError("username");
          }}
          placeholder="yourcloset"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={USERNAME_MAX}
          leftIcon={<AtSignIcon color={colors.inkFaint} />}
          errorMessage={errors.username}
          variant={errors.username ? "error" : "default"}
        />
        {/* Same field as onboarding: a real textarea, counter inside the frame. */}
        <Textarea
          label="Bio"
          value={fields.bio}
          onChangeText={(text) => set("bio", text)}
          placeholder={isStore ? "What your store is known for" : "What you love to thrift"}
          maxLength={BIO_MAX}
          numberOfLines={4}
        />
        {isStore ? null : (
          <Input
            label="Instagram"
            value={fields.instagramHandle}
            onChangeText={(text) => set("instagramHandle", sanitizeInstagramHandle(text))}
            placeholder="username"
            autoCapitalize="none"
            autoCorrect={false}
            leftIcon={<AtSignIcon color={colors.inkFaint} />}
          />
        )}
      </FormSection>

      <FormSection label="Where you are" hint="Buyers see your district; the full address is only used for delivery.">
        <Select
          label="District"
          value={fields.district}
          onChange={(value) => set("district", value)}
          options={DISTRICTS}
          placeholder="Select district"
          searchable
          searchPlaceholder="Search districts…"
          modalTitle="Select district"
        />
        <Input
          label="Address"
          value={fields.address}
          onChangeText={(text) => set("address", text)}
          placeholder="e.g. Tilottama-3, Drivertole"
          autoCapitalize="words"
          maxLength={ADDRESS_MAX}
        />
        <Input
          label="Phone"
          value={fields.phoneNumber}
          onChangeText={(text) => {
            set("phoneNumber", text.replace(/[^0-9]/g, ""));
            form.clearError("phone");
          }}
          placeholder="98XXXXXXXX"
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          maxLength={10}
          leftIcon={<PhoneCountryPrefix />}
          errorMessage={errors.phone}
          variant={errors.phone ? "error" : "default"}
        />
      </FormSection>
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  photo: { alignItems: "center", paddingVertical: spacing.sm },
  note: { color: colors.inkFaint, marginTop: 4, paddingHorizontal: 6 },
});
