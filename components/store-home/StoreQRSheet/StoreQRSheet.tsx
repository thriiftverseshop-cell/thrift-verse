import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import React, { useRef } from "react";
import { StyleSheet, View, type ViewInstance } from "react-native";
import { StoreQRCard } from "../StoreQRCard";
import type { StoreQRSheetProps } from "./StoreQRSheet.types";

/** The store's QR code in a sheet — copy the link, or share the code as an image. */
export function StoreQRSheet({ visible, onClose, url, displayUrl, storeName, onCopy, onShare, sharing }: StoreQRSheetProps) {
  const card = useRef<ViewInstance>(null);

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Share your store"
      subtitle="Buyers scan it to open your shop."
      footer={
        <View style={styles.footer}>
          <Button label="Copy link" variant="secondary" size="compact" fullWidth={false} onPress={onCopy} style={styles.button} />
          <Button
            label="Share QR"
            variant="primary"
            size="compact"
            fullWidth={false}
            isLoading={sharing}
            onPress={() => onShare(card)}
            style={styles.button}
          />
        </View>
      }
    >
      <View style={styles.body}>
        <StoreQRCard ref={card} url={url} displayUrl={displayUrl} storeName={storeName} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { paddingVertical: 8 },
  footer: { flexDirection: "row", gap: 10 },
  button: { flex: 1 },
});
