import { PhoneCountryPrefix } from "@/components/atoms/PhoneCountryPrefix";
import PhoneFillIcon from "@/components/icons/PhoneFillIcon";
import { Button } from "@/components/ui/Button/Button";
import { Input } from "@/components/ui/Input/Input";
import { Typography } from "@/components/ui/Typography/Typography";
import { useToast } from "@/contexts/ToastContext";
import { updateUserProfile } from "@/lib/database-helpers";
import {
  NEPAL_PHONE_MESSAGE,
  NEPAL_PHONE_REGEX,
} from "@/lib/validations/signup-step4";
import { fetchUserProfile } from "@/store/profileSlice";
import { useAppDispatch } from "@/store/hooks";
import React, { useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, View } from "react-native";
import { colors } from "@/constants/tokens";

interface PhoneRequiredModalProps {
  visible: boolean;
  userId: string;
  /**
   * The saved number, when it fails the Nepali mobile rule. Switches the copy
   * to "update your number" and shows it so the user knows what's wrong.
   */
  currentPhone?: string;
}

/**
 * Blocking modal shown on app launch to users whose profile has no
 * phone_number yet, or whose saved number isn't a valid Nepali mobile
 * (`currentPhone`). There is no close affordance — the user must submit a
 * valid Nepali mobile number to dismiss it.
 */
export function PhoneRequiredModal({
  visible,
  userId,
  currentPhone,
}: PhoneRequiredModalProps) {
  const isUpdate = !!currentPhone;
  const dispatch = useAppDispatch();
  const toast = useToast();
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async () => {
    const trimmed = phone.trim();
    if (!NEPAL_PHONE_REGEX.test(trimmed)) {
      setError(`${NEPAL_PHONE_MESSAGE}.`);
      return;
    }

    setSaving(true);
    const result = await updateUserProfile({
      userId,
      phone_number: trimmed,
    });

    if (!result.success) {
      setSaving(false);
      toast.error("Could not save phone number. Please try again.");
      return;
    }

    // Refresh profile so the gate (driven by profile.phone_number) closes the modal.
    await dispatch(fetchUserProfile(userId));
    setSaving(false);
    setPhone("");
    setError("");
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      // No-op: hardware back / swipe-down cannot dismiss this — phone is required.
      onRequestClose={() => {}}
      statusBarTranslucent
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="flex-1 bg-ink/60 items-center justify-center px-6"
      >
        <View className="w-full bg-white rounded-3xl px-6 pt-8 pb-6 gap-4">
          {/* Icon badge */}
          <View className="w-16 h-16 rounded-full bg-gray-100 items-center justify-center mb-2 self-center">
            <PhoneFillIcon width={28} height={28} color={colors.ink} />
          </View>

          <Typography
            variation="h2"
            className="text-brand-espresso text-center"
          >
            {isUpdate ? "Update Your Phone Number" : "Add Your Phone Number"}
          </Typography>

          <Typography
            variation="body"
            className="text-slate-500 text-center leading-relaxed"
          >
            {isUpdate
              ? `The number on your account (+977 ${currentPhone}) isn't a valid Nepali mobile number. Enter the number buyers and riders can reach you on.`
              : "We need your phone number to deliver orders and contact you about sales. This is a one-time setup."}
          </Typography>

          <View className="mt-2">
            <Input
              label="Phone Number"
              value={phone}
              onChangeText={(text) => {
                // Digits only, capped at 10
                setPhone(text.replace(/[^0-9]/g, "").slice(0, 10));
                if (error) setError("");
              }}
              keyboardType="phone-pad"
              placeholder="98XXXXXXXX"
              maxLength={10}
              leftIcon={<PhoneCountryPrefix />}
              errorMessage={error}
              variant={error ? "error" : "default"}
            />
          </View>

          <Button
            label={isUpdate ? "Update Phone Number" : "Save Phone Number"}
            variant="primary"
            size="large"
            onPress={handleSubmit}
            isLoading={saving}
            disabled={saving || phone.length === 0}
            fullWidth
            noShadow
          />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export default PhoneRequiredModal;
