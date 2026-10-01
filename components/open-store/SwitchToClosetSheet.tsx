import { InfoBox } from "@/components/atoms/InfoBox";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import React from "react";
import { View } from "react-native";

interface SwitchToClosetSheetProps {
  visible: boolean;
  switching: boolean;
  error: string | null;
  onConfirm: () => void;
  onClose: () => void;
}

/**
 * "Switch to a Closet?" — the one confirmation before a store account becomes
 * a closet. Shared by the confirm screen and Store Settings; state lives in
 * useSwitchToCloset. The error shows inside the sheet, since the sheet stays
 * open when the write fails.
 */
export function SwitchToClosetSheet({
  visible,
  switching,
  error,
  onConfirm,
  onClose,
}: SwitchToClosetSheetProps) {
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Switch to a Closet?"
      subtitle="Your listings, orders, followers and payout details all stay. You'll use the Closet app, and your products stay visible to buyers without store verification."
    >
      <View className="gap-3 pt-2 pb-2">
        {error ? <InfoBox type="error" message={error} /> : null}
        <Button
          label="Switch to Closet"
          size="hero"
          isLoading={switching}
          onPress={onConfirm}
          testID="switch-to-closet-yes"
        />
        <Button
          label="Keep my store"
          variant="secondary"
          size="hero"
          className="flex-row items-center justify-center rounded-full h-control-hero bg-white border-[1.5px] border-line-strong active:opacity-80"
          textClassName="text-ink font-sans-medium"
          disabled={switching}
          onPress={onClose}
          testID="switch-to-closet-no"
        />
      </View>
    </BottomSheet>
  );
}
