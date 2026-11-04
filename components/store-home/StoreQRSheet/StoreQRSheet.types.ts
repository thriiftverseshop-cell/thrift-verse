import type { RefObject } from "react";
import type { ViewInstance } from "react-native";

export interface StoreQRSheetProps {
  visible: boolean;
  onClose: () => void;
  url: string;
  displayUrl: string;
  storeName: string;
  onCopy: () => void;
  /** Shares the captured card; the sheet passes the view to capture. */
  onShare: (card: RefObject<ViewInstance | null>) => void;
  sharing: boolean;
}
