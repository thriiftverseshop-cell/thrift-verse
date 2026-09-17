export interface GuestAuthSheetProps {
  visible: boolean;
  /** Names the reason: "Sign in to save this find". */
  title: string;
  subtitle: string;
  /** Where to land after signing in (stashed, consumed once by the launch resolver). */
  returnTo?: string;
  onClose: () => void;
}
