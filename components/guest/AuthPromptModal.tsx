import React from "react";
import { GuestAuthSheet } from "./GuestAuthSheet";

interface AuthPromptModalProps {
  visible: boolean;
  /** Headline, e.g. "Sign in to save this find". */
  title: string;
  /** Supporting line explaining what signing in unlocks. */
  description: string;
  /** Where to send the user after a successful sign-in (stashed, consumed once). */
  returnTo?: string;
  onClose: () => void;
}

/**
 * Raised when a guest taps an account-only action (save, follow, notifications,
 * seller view). Kept under its old name for its callers; it now opens the
 * Flow 00 sign-in sheet with copy that names the reason.
 */
export const AuthPromptModal: React.FC<AuthPromptModalProps> = ({ description, ...props }) => (
  <GuestAuthSheet {...props} subtitle={description} />
);
