import { PlusIcon, WarningFillIcon, XCircleFillIcon } from "@/components/icons";
import { ScreenHeader } from "@/components/navigation/ScreenHeader";
import { Textarea } from "@/components/ui/TextareaInput";
import Typography from "@/components/ui/Typography";
import { useToast } from "@/contexts/ToastContext";
import { Events, track } from "@/lib/analytics/events";
import { requestRefundByBuyer } from "@/lib/database-helpers";
import { uploadMultipleImages } from "@/lib/upload-helpers";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { alpha, colors } from "@/constants/tokens";

const PRESET_REASONS = [
  "Item not as described",
  "Damaged / defective",
  "Wrong item received",
  "Missing parts",
  "Other",
];

const MAX_PHOTOS = 4;

/**
 * Full-screen refund request form for a delivered order. Replaces the old
 * bottom-sheet modal so the details text area and photo upload have proper
 * room (the keyboard no longer covers the form). The buyer reaches this via the
 * "Request Refund" button on the purchase screen; on success we pop back and
 * that screen reloads the order (now `refund_requested`) on focus.
 */
export default function RefundRequestScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();

  const [preset, setPreset] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [keyboardShown, setKeyboardShown] = useState(false);

  // Drop the bottom safe-area inset while the keyboard is up — otherwise the
  // home-indicator padding leaves a gap between the button bar and the keyboard.
  useEffect(() => {
    const showEvt =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvt =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const show = Keyboard.addListener(showEvt, () => setKeyboardShown(true));
    const hide = Keyboard.addListener(hideEvt, () => setKeyboardShown(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const handlePickImage = async () => {
    if (submitting) return;
    if (photos.length >= MAX_PHOTOS) {
      Alert.alert("Limit reached", `You can attach up to ${MAX_PHOTOS} photos.`);
      return;
    }
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert(
        "Permission required",
        "Please allow access to your photo library in Settings.",
      );
      return;
    }
    const remaining = MAX_PHOTOS - photos.length;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      quality: 0.8,
    });
    if (!result.canceled) {
      const uris = result.assets.map((a) => a.uri);
      setPhotos((prev) => [...prev, ...uris].slice(0, MAX_PHOTOS));
    }
  };

  const handleRemovePhoto = (index: number) => {
    if (submitting) return;
    setPhotos((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async () => {
    if (submitting || !id) return;
    const trimmedNote = note.trim();
    const presetPart = preset && preset !== "Other" ? preset : null;
    const reason = presetPart
      ? trimmedNote
        ? `${presetPart} — ${trimmedNote}`
        : presetPart
      : trimmedNote || null;

    if (!reason) {
      toast.error("Please choose a reason or add some details.");
      return;
    }

    setSubmitting(true);
    try {
      let photoUrls: string[] = [];
      if (photos.length > 0) {
        const uploads = await uploadMultipleImages(
          photos,
          "refund-requests",
          "refund-requests",
        );
        photoUrls = uploads
          .filter((r) => r.success && r.url)
          .map((r) => r.url!);
        if (photoUrls.length < photos.length) {
          toast.warning(
            "Some photos could not be uploaded, but your request will still be submitted.",
          );
        }
      }

      const result = await requestRefundByBuyer(id, reason, photoUrls);
      if (result.success) {
        track(Events.REFUND_REQUESTED);
        toast.success("Refund requested — our team will review it shortly");
        router.back();
      } else {
        toast.error(result.error || "Failed to request a refund");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View className="flex-1 bg-canvas">
      <ScreenHeader title="Request a Refund" showBackButton />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 8 : 0}
      >
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: 16, paddingBottom: 32, gap: 18 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Typography variation="body-sm" className="text-brand-espresso/60">
            Tell us what went wrong with this order. Our team will review your
            request and get back to you.
          </Typography>

          <View className="bg-amber-50 rounded-2xl p-4 gap-3">
            <View className="flex-row items-start gap-3">
              <WarningFillIcon width={18} height={18} color={colors.warning} />
              <Typography variation="body-sm" className="flex-1 text-amber-900">
                Return windows depend on the item&apos;s category (2–7 days from
                delivery). Items not as described can be reported within 48
                hours. Any approved refund is processed by our team.
              </Typography>
            </View>
            <TouchableOpacity
              onPress={() => router.push("/policies/refund" as never)}
              className="self-start"
            >
              <Typography
                variation="body-sm"
                className="text-brand-espresso font-sans-semibold underline"
              >
                View Return &amp; Refund Policy
              </Typography>
            </TouchableOpacity>
          </View>

          {/* Reason */}
          <View style={{ gap: 10 }}>
            <Typography variation="label" className="text-brand-espresso">
              Reason
            </Typography>
            <View className="flex-row flex-wrap gap-2">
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
          </View>

          {/* Details — proper multi-line text area */}
          <Textarea
            label="Details"
            placeholder="Describe the issue in as much detail as you can…"
            value={note}
            onChangeText={setNote}
            numberOfLines={6}
            maxLength={1000}
            informationMessage="Optional if you selected a reason above."
          />

          {/* Photos */}
          <View style={{ gap: 10 }}>
            <Typography variation="label" className="text-brand-espresso">
              Photos (optional)
            </Typography>
            <Typography variation="body-sm" className="text-brand-espresso/50">
              Add up to {MAX_PHOTOS} photos showing the issue.
            </Typography>
            <View className="flex-row flex-wrap gap-3">
              {photos.map((uri, index) => (
                <View key={uri} style={{ position: "relative" }}>
                  <Image
                    source={{ uri }}
                    style={{ width: 96, height: 96, borderRadius: 14 }}
                  />
                  <TouchableOpacity
                    onPress={() => handleRemovePhoto(index)}
                    activeOpacity={0.8}
                    style={{
                      position: "absolute",
                      top: -8,
                      right: -8,
                      backgroundColor: colors.white,
                      borderRadius: 999,
                    }}
                  >
                    <XCircleFillIcon width={24} height={24} color={colors.error} />
                  </TouchableOpacity>
                </View>
              ))}
              {photos.length < MAX_PHOTOS ? (
                <TouchableOpacity
                  onPress={handlePickImage}
                  activeOpacity={0.75}
                  style={{
                    width: 96,
                    height: 96,
                    borderRadius: 14,
                    borderWidth: 1.5,
                    borderColor: alpha(colors.ink, 0.2),
                    borderStyle: "dashed",
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: colors.white,
                  }}
                >
                  <PlusIcon width={24} height={24} color={colors.ink} />
                </TouchableOpacity>
              ) : null}
            </View>
          </View>
        </ScrollView>

        {/* Submit bar — hug the keyboard when it's open, otherwise clear the
            home indicator with the bottom safe-area inset. */}
        <View
          style={{
            backgroundColor: colors.white,
            flexDirection: "row",
            gap: 12,
            paddingHorizontal: 16,
            paddingTop: 12,
            paddingBottom: keyboardShown ? 12 : insets.bottom + 8,
            borderTopWidth: 1,
            borderTopColor: alpha(colors.ink, 0.08),
          }}
        >
            <TouchableOpacity
              onPress={() => !submitting && router.back()}
              activeOpacity={0.8}
              disabled={submitting}
              style={{
                flex: 1,
                alignItems: "center",
                justifyContent: "center",
                paddingVertical: 16,
                borderRadius: 16,
                borderWidth: 1.5,
                borderColor: alpha(colors.ink, 0.15),
                backgroundColor: colors.white,
              }}
            >
              <Typography
                variation="label"
                style={{ fontSize: 15, color: colors.ink }}
              >
                Not now
              </Typography>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleSubmit}
              activeOpacity={0.85}
              disabled={submitting}
              style={{
                flex: 1.5,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                paddingVertical: 16,
                borderRadius: 16,
                backgroundColor: colors.ink,
                opacity: submitting ? 0.7 : 1,
              }}
            >
              {submitting ? (
                <ActivityIndicator size="small" color={colors.white} />
              ) : (
                <Typography
                  variation="label"
                  style={{ fontSize: 15, color: colors.white }}
                >
                  Submit Request
                </Typography>
              )}
            </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
