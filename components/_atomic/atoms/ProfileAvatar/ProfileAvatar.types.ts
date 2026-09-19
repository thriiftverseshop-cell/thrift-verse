export interface ProfileAvatarProps {
  /** Photo URL; falls back to the name's initial. */
  uri?: string | null;
  name: string;
  /** Diameter in px. Default 88 (Flow 01 mock 72 × ~1.2). */
  size?: number;
  /**
   * Profile completion, 0–1. A number draws a progress ring and a percent
   * pill — amber while unfinished, green at 1. null or omitted draws the
   * plain hairline ring.
   */
  completion?: number | null;
}
