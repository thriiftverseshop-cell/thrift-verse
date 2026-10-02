import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import React from "react";
import { Linking, StyleSheet, View } from "react-native";
import type { WhatsappChannelSheetProps } from "./WhatsappChannelSheet.types";

/**
 * Asked once, just after entering: winners and next steps are posted on the
 * WhatsApp channel, so following it is how an entrant hears they've won.
 */
export function WhatsappChannelSheet({ visible, url, onClose }: WhatsappChannelSheetProps) {
  const follow = () => {
    onClose();
    Linking.openURL(url).catch(() => {});
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Join our WhatsApp channel"
      subtitle="Winners and the next steps are announced there. Follow it so you don't miss your name."
    >
      <View style={styles.actions}>
        <Button label="Follow on WhatsApp" size="hero" fullWidth onPress={follow} />
        <Button label="Maybe later" variant="tertiary" size="large" fullWidth onPress={onClose} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  actions: { gap: 8, paddingTop: 8, paddingBottom: 8 },
});
