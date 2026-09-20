import { WarningFillIcon } from "@/components/icons";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import Typography from "@/components/ui/Typography";
import React, { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { alpha, colors } from "@/constants/tokens";

const PRESET_REASONS = [
  "Ordered by mistake",
  "Changed my mind",
  "Delivery would take too long",
  "Need to change details",
  "Other",
];

interface CancelOrderModalProps {
  visible: boolean;
  submitting: boolean;
  /** Prepaid money order (eSewa/FonePay) — refund is processed manually by admin. */
  prepaid: boolean;
  onConfirm: (reason: string | null) => void;
  onClose: () => void;
}

/**
 * Buyer-side confirmation sheet for cancelling a pending order (before the
 * seller sends it to NCM). Reason is optional: a preset chip, a free-text
 * note, or both ("preset — note").
 */
export function CancelOrderModal({
  visible,
  submitting,
  prepaid,
  onConfirm,
  onClose,
}: CancelOrderModalProps) {
  const insets = useSafeAreaInsets();
  const [preset, setPreset] = useState<string | null>(null);
  const [note, setNote] = useState("");

  const handleConfirm = () => {
    if (submitting) return;
    const trimmedNote = note.trim();
    const presetPart = preset && preset !== "Other" ? preset : null;
    const reason = presetPart
      ? trimmedNote
        ? `${presetPart} — ${trimmedNote}`
        : presetPart
      : trimmedNote || null;
    onConfirm(reason);
  };

  const handleClose = () => {
    if (submitting) return;
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={handleClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1"
      >
        <View className="flex-1 justify-end" style={{ backgroundColor: alpha(colors.ink, 0.45) }}>
          <View className="bg-canvas rounded-t-[28px] px-5 pt-5" style={{ paddingBottom: insets.bottom + 20 }}>
            <View className="w-10 h-1 rounded-full self-center mb-5" style={{ backgroundColor: alpha(colors.ink, 0.2) }} />

            <Typography variation="h4" className="text-brand-espresso mb-1">Cancel this order?</Typography>
            <Typography variation="body-sm" className="text-brand-espresso/50 mb-5">
              The seller will be notified. This can&apos;t be undone.
            </Typography>

            {prepaid ? (
              <View className="bg-amber-50 rounded-xl p-4 mb-5 flex-row items-start gap-3">
                <WarningFillIcon width={18} height={18} color={colors.warning} />
                <Typography variation="body-sm" className="flex-1 text-amber-900">
                  You&apos;ve already paid for this order. Our team will process your refund manually.
                </Typography>
              </View>
            ) : null}

            <View className="flex-row flex-wrap gap-2 mb-4">
              {PRESET_REASONS.map((label) => {
                const selected = preset === label;
                return (
                  <TouchableOpacity
                    key={label}
                    activeOpacity={0.75}
                    onPress={() => setPreset(selected ? null : label)}
                    className="rounded-full px-4 py-2"
                    style={{
                      backgroundColor: selected ? colors.ink : colors.white,
                      borderWidth: 1,
                      borderColor: selected ? colors.ink : alpha(colors.ink, 0.15),
                    }}
                  >
                    <Typography
                      variation="body-sm"
                      style={{ color: selected ? colors.white : colors.ink }}
                    >
                      {label}
                    </Typography>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View className="mb-5">
              <Input
                label="Reason (optional)"
                placeholder="Add a note for the seller"
                value={note}
                onChangeText={setNote}
              />
            </View>

            <View className="flex-row gap-3">
              <View className="flex-1">
                <Button label="Keep Order" variant="secondary" onPress={handleClose} disabled={submitting} noShadow />
              </View>
              <View style={{ flex: 1.5 }}>
                <TouchableOpacity
                  onPress={handleConfirm}
                  activeOpacity={0.8}
                  disabled={submitting}
                  className="rounded-2xl items-center justify-center"
                  style={{
                    backgroundColor: colors.error,
                    paddingVertical: 16,
                    opacity: submitting ? 0.7 : 1,
                  }}
                >
                  {submitting ? (
                    <ActivityIndicator size="small" color={colors.white} />
                  ) : (
                    <Typography variation="label" style={{ fontSize: 14, color: colors.white }}>
                      Cancel Order
                    </Typography>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
