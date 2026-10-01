import type { LineIconName } from "@/components/_atomic/atoms";

export interface GuestPerk {
  icon: LineIconName;
  label: string;
}

export interface GuestGateProps {
  /** Headline, e.g. "Sign in to see your orders". */
  title: string;
  /** What signing in unlocks, in one sentence. */
  description: string;
  /** Glyph in the ring. Default "user". */
  icon?: LineIconName;
  /** What an account gets you; defaults to the four closet basics. */
  perks?: GuestPerk[];
  /** Pushed screens pass this to show a back disc. */
  onBack?: () => void;
  /** Where to land after signing in with Google/Apple. */
  returnTo?: string;
  /** Rendered as a tab — leave room for the floating tab bar. */
  tabBar?: boolean;
}
