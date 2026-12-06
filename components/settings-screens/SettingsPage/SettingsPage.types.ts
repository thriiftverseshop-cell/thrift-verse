import type { ReactNode, Ref } from "react";
import type { ScrollViewInstance } from "react-native";

export interface SettingsPageProps {
  title: string;
  /** Action on the right of the title (e.g. a help disc). */
  right?: ReactNode;
  /** Pinned under the scroll area — the screen's primary action. */
  dock?: ReactNode;
  /** Pull to refresh; omitted when the screen has nothing to reload. */
  onRefresh?: () => void;
  refreshing?: boolean;
  /** The body's ScrollView — e.g. to scroll a form to its first error. */
  scrollRef?: Ref<ScrollViewInstance>;
  children: ReactNode;
}
