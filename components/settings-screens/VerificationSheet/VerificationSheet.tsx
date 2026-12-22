import { NoticeCard } from "@/components/_atomic/molecules";
import { UploadBox } from "@/components/atoms/UploadBox";
import { RHFInput, RHFSelect } from "@/components/forms/ReactHookForm";
import { QRCodeIcon, ReceiptIcon } from "@/components/icons";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";
import { colors, spacing } from "@/constants/tokens";
import { useVerificationForm } from "@/hooks/useVerificationForm";
import { getProfileImageUrl } from "@/lib/storage-helpers";
import { ID_TYPE_OPTIONS, type VerificationFormData } from "@/lib/validations/verification";
import React from "react";
import { StyleSheet, View } from "react-native";
import { useWatch } from "react-hook-form";
import type { VerificationSheetProps } from "./VerificationSheet.types";

/** The verification request form: link, ID document, and PAN details for stores. */
export function VerificationSheet({ visible, onClose, rejected }: VerificationSheetProps) {
  const { form, isStore, saving, pickImage, submit } = useVerificationForm(onClose);
  const idImage = useWatch({ control: form.control, name: "ownerIdImage" });
  const panImage = useWatch({ control: form.control, name: "panDocImage" });
  const preview = (uri?: string) => (uri ? getProfileImageUrl(uri) : null);

  return (
    <BottomSheet
      visible={visible}
      onClose={saving ? () => {} : onClose}
      title={isStore ? "Verify your store" : "Get verified"}
      subtitle={isStore ? "Your link, ID and PAN details" : "Your link and a government ID"}
      footerInScroll
      footer={
        <Button
          label={saving ? "Sending…" : rejected ? "Resubmit" : "Submit for review"}
          onPress={submit}
          isLoading={saving}
          noShadow
        />
      }
    >
      <View style={styles.form}>
        <RHFInput<VerificationFormData>
          control={form.control}
          name="socialMediaLink"
          label="Social media link"
          placeholder="https://instagram.com/yourhandle"
          keyboardType="url"
          autoCapitalize="none"
        />
        <RHFSelect<VerificationFormData>
          control={form.control}
          name="ownerIdType"
          label={isStore ? "Owner ID type" : "Government ID type"}
          placeholder="Select document type"
          modalTitle="Select ID document"
          options={ID_TYPE_OPTIONS}
        />
        <View>
          {/* caption = 12/16 */}
          <Typography variation="caption" style={styles.label}>
            {isStore ? "Owner ID photo" : "Government ID photo"}
          </Typography>
          <UploadBox
            icon={<QRCodeIcon width={22} height={22} color={colors.caramel} />}
            title="Upload ID photo"
            subtitle="PNG or JPG, up to 5MB"
            image={preview(idImage)}
            onPress={() => pickImage("ownerIdImage")}
            disabled={saving}
          />
          {form.formState.errors.ownerIdImage ? (
            <Typography variation="caption" style={styles.error}>
              {form.formState.errors.ownerIdImage.message}
            </Typography>
          ) : null}
        </View>

        {isStore ? (
          <>
            <RHFInput<VerificationFormData>
              control={form.control}
              name="panNumber"
              label="Store PAN number"
              placeholder="Enter your store PAN number"
              autoCapitalize="characters"
              leftIcon={<ReceiptIcon width={18} height={18} color={colors.inkFaint} />}
            />
            <View>
              <Typography variation="caption" style={styles.label}>
                PAN document photo
              </Typography>
              <UploadBox
                icon={<QRCodeIcon width={22} height={22} color={colors.caramel} />}
                title="Upload PAN photo"
                subtitle="PNG or JPG, up to 5MB"
                image={preview(panImage)}
                onPress={() => pickImage("panDocImage")}
                disabled={saving}
              />
              {form.formState.errors.panDocImage ? (
                <Typography variation="caption" style={styles.error}>
                  {form.formState.errors.panDocImage.message}
                </Typography>
              ) : null}
            </View>
          </>
        ) : null}

        <NoticeCard tone="info" title="Only for checking who you are" lines={["Your documents are used to verify your account and are never shown to buyers."]} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  form: { gap: 14, paddingBottom: spacing.sm },
  label: { color: colors.inkFaint, marginBottom: 6, paddingHorizontal: 6 },
  error: { color: colors.error, marginTop: 6, paddingHorizontal: 6 },
});
