export type LineIconName =
  // Controls
  | "bag"
  | "bell"
  | "search"
  | "heart"
  | "chevron-down"
  | "check"
  | "close"
  | "sliders"
  | "gear"
  | "share"
  | "plus"
  // Menus & navigation
  | "chevron-right"
  | "chevron-left"
  | "coins"
  | "pin"
  | "help"
  | "info"
  | "refer"
  | "logout"
  | "user"
  | "lock"
  | "shield"
  | "card"
  | "tag"
  | "store"
  | "package"
  | "flag"
  | "truck"
  | "wallet"
  | "chart"
  // Actions
  | "copy"
  | "refresh"
  | "mail"
  | "send"
  | "call"
  | "more"
  | "pencil"
  | "globe"
  | "trash"
  | "qr"
  | "minus"
  // Reels (Flow 04)
  | "play"
  | "pause"
  | "eye"
  | "eye-off"
  | "video"
  | "sound"
  | "mute"
  | "cloud-up"
  | "comment"
  | "bookmark"
  | "clock"
  | "reels"
  // Verification
  | "id-card"
  | "doc-review"
  | "doc-alert"
  | "shield-check"
  // Categories
  | "hanger"
  | "tee"
  | "shoe"
  | "handbag"
  | "sunglasses"
  | "gem"
  | "plant"
  | "phone"
  | "book"
  | "grid";

export interface LineIconProps {
  name: LineIconName;
  /** Pixel size of the square icon. Default 24. */
  size?: number;
  /** Stroke colour — pass a token. Default colors.ink. */
  color?: string;
  /** Design system: 1.8 at rest, 2–2.2 active. Default 1.8. */
  strokeWidth?: number;
  /** Fill for closed shapes — e.g. a saved heart. Default "none" (outline). */
  fill?: string;
}
