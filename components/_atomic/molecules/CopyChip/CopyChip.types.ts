import type { StyleProp, ViewStyle } from "react-native";

export interface CopyChipProps {
  /** Caps label ("Tracking ID"). */
  label: string;
  /** What gets shown — and copied, unless `copyValue` is set. */
  value: string;
  /** Copied instead of `value` — a full https:// link behind a short display host. */
  copyValue?: string;
  /** After a copy lands, e.g. for analytics. */
  onCopied?: () => void;
  style?: StyleProp<ViewStyle>;
  /**
   * "chip" (default): caps label over the value on a canvas tile.
   * "inline": one slim line — globe, caramel value, copy glyph — for a link
   * that sits inside other content (the profile's closet link). The label is
   * then only read out by screen readers.
   */
  variant?: "chip" | "inline";
}
