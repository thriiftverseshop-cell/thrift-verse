import type { RefObject } from "react";
import type { View } from "react-native";

export interface StoreQRSheetProps {
  visible: boolean;
  onClose: () => void;
  url: string;
  displayUrl: string;
  storeName: string;
  onCopy: () => void;
  /** Shares the captured card; the sheet passes the view to capture. */
  onShare: (card: RefObject<View | null>) => void;
  sharing: boolean;
}
