import type { ListingStatus } from "@/lib/listing-status";
import type { StyleProp, ViewStyle } from "react-native";

export interface ListingStatusChipProps {
  status: ListingStatus;
  /** Placement from the parent (e.g. absolute over a photo). */
  style?: StyleProp<ViewStyle>;
}
