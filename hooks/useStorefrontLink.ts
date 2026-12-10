import { useToast } from "@/contexts/ToastContext";
import { creatorParams, Events, track } from "@/lib/analytics/events";
import * as Clipboard from "expo-clipboard";
import * as Sharing from "expo-sharing";
import * as WebBrowser from "expo-web-browser";
import { type RefObject, useState } from "react";
import type { ViewInstance } from "react-native";
import { captureRef } from "react-native-view-shot";

/**
 * A store's public link — `{username}.thriftverse.shop` — and what the owner
 * does with it: copy it, open it, or share its QR code as an image.
 */
export function useStorefrontLink(username: string, storeName: string) {
  const toast = useToast();
  const [sharing, setSharing] = useState(false);
  const url = `https://${username}.thriftverse.shop`;

  const copy = async () => {
    try {
      await Clipboard.setStringAsync(url);
      track(Events.STORE_LINK_COPIED, { ...creatorParams(), share_channel: "copy_link" });
      toast.success("Store link copied");
    } catch {
      toast.error("Couldn't copy the link");
    }
  };

  const visit = () => WebBrowser.openBrowserAsync(url);

  /** Captures the QR card behind `ref` as a PNG and opens the share sheet. */
  const shareQr = async (ref: RefObject<ViewInstance | null>) => {
    if (sharing) return;
    setSharing(true);
    try {
      if (!(await Sharing.isAvailableAsync())) {
        toast.error("Sharing isn't available on this device");
        return;
      }
      if (!ref.current) {
        toast.error("The QR code isn't ready yet");
        return;
      }
      const uri = await captureRef(ref, { format: "png", quality: 1, result: "tmpfile" });
      await Sharing.shareAsync(uri, { mimeType: "image/png", dialogTitle: `${storeName} on Thriftverse`, UTI: "public.png" });
      // expo-sharing can't say whether a target was picked, only that the sheet closed.
      track(Events.STORE_SHARED, { ...creatorParams(), share_target: "store", share_channel: "qr_image" });
    } catch (error) {
      console.error("Sharing the store QR failed:", error);
      toast.error("Couldn't share the QR code");
    } finally {
      setSharing(false);
    }
  };

  return { url, displayUrl: `${username}.thriftverse.shop`, copy, visit, shareQr, sharing };
}
