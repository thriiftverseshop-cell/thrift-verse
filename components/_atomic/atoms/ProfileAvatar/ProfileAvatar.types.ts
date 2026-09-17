export interface ProfileAvatarProps {
  /** Photo URL; falls back to the name's initial. */
  uri?: string | null;
  name: string;
  /** Diameter in px. Default 88 (Flow 01 mock 72 × ~1.2). */
  size?: number;
}
