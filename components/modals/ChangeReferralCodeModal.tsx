import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";

import React from "react";
import { IIcon, RefreshIcon, SquarePencilIcon, XIcon } from "@/components/icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { alpha, colors } from "@/constants/tokens";

interface ChangeReferralCodeModalProps {
  visible: boolean;
  value: string;
  error?: string;
  loading?: boolean;
  onChangeText: (value: string) => void;
  onGenerateSuggestion: () => void;
  onSave: () => void;
  onClose: () => void;
}

export function ChangeReferralCodeModal({
  visible,
  value,
  error,
  loading = false,
  onChangeText,
  onGenerateSuggestion,
  onSave,
  onClose,
}: ChangeReferralCodeModalProps) {
  const insets = useSafeAreaInsets();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <Pressable
          style={{
            flex: 1,
            backgroundColor: alpha(colors.ink, 0.5),
            justifyContent: "flex-end",
          }}
          onPress={onClose}
        >
          <Pressable
            onPress={() => {}}
            style={{
              backgroundColor: colors.white,
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              paddingBottom: insets.bottom + 16,
            }}
          >
            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ padding: 24 }}
            >
              <View
                style={{
                  width: 40,
                  height: 4,
                  backgroundColor: colors.line,
                  borderRadius: 2,
                  alignSelf: "center",
                  marginBottom: 20,
                }}
              />

              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  marginBottom: 20,
                }}
              >
                <View
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 12,
                    backgroundColor: colors.canvasSunk,
                    alignItems: "center",
                    justifyContent: "center",
                    marginRight: 12,
                  }}
                >
                  <SquarePencilIcon width={22} height={22} color={colors.ink} />
                </View>
                <View style={{ flex: 1 }}>
                  <Typography variation="h2" style={{ fontSize: 20 }}>
                    Change Referral Code
                  </Typography>
                  <Typography variation="caption" style={{ color: colors.inkSoft, marginTop: 2 }}>
                    Update your code without leaving this screen
                  </Typography>
                </View>
                <Pressable onPress={onClose} hitSlop={12}>
                  <XIcon width={18} height={18} color={colors.inkFaint} />
                </Pressable>
              </View>

              <View
                style={{
                  backgroundColor: colors.canvas,
                  borderWidth: 1,
                  borderColor: colors.line,
                  borderRadius: 12,
                  padding: 12,
                  marginBottom: 20,
                  flexDirection: "row",
                  gap: 10,
                }}
              >
                <IIcon width={16} height={16} color={colors.inkSoft} />
                <Typography variation="body"
                  style={{
                    color: colors.inkSoft,
                    fontSize: 13,
                    flex: 1,
                    lineHeight: 18,
                  }}
                >
                  Tap the refresh icon to suggest a new code, then save when you
                  are ready.
                </Typography>
              </View>

              <View style={{ marginBottom: 20 }}>
                <Typography variation="label" className="mb-3" style={{ fontSize: 13 }}>
                  New Referral Code
                </Typography>
                <View>
                  <TextInput
                    placeholder="Example: NIKHIL"
                    value={value}
                    onChangeText={(text) => onChangeText(text.toUpperCase())}
                    autoCapitalize="characters"
                    editable={!loading}
                    className={`h-[58px] px-4 pr-14 rounded-2xl border-[2px] text-[15px] font-sans-regular ${
                      error
                        ? "border-status-error bg-status-error-bg"
                        : loading
                          ? "border-line bg-canvas"
                          : "border-line bg-white"
                    }`}
                    style={{ color: loading ? colors.inkSoft : colors.ink }}
                    placeholderTextColor={colors.inkFaint}
                  />
                  <TouchableOpacity
                    onPress={onGenerateSuggestion}
                    disabled={loading}
                    activeOpacity={0.7}
                    className="absolute right-4 top-0 bottom-0 justify-center"
                  >
                    <RefreshIcon width={20} height={20} color={loading ? colors.lineStrong : colors.inkSoft} />
                  </TouchableOpacity>
                </View>
                {!!error && (
                  <Typography variation="caption"
                    className="mt-2"
                    style={{ color: colors.error, fontSize: 13 }}
                  >
                    {error}
                  </Typography>
                )}
              </View>

              <Button
                label="Save New Code"
                onPress={onSave}
                isLoading={loading}
                disabled={loading}
                variant="primary"
                fullWidth
              />
            </ScrollView>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}
