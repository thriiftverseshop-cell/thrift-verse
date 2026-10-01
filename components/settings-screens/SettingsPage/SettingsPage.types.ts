import type { ReactNode } from "react";

export interface SettingsPageProps {
  title: string;
  /** Action on the right of the title (e.g. a help disc). */
  right?: ReactNode;
  /** Pinned under the scroll area — the screen's primary action. */
  dock?: ReactNode;
  /** Pull to refresh; omitted when the screen has nothing to reload. */
  onRefresh?: () => void;
  refreshing?: boolean;
  children: ReactNode;
}
