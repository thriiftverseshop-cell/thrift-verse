export interface SectionHeaderProps {
  title: string;
  /** Extra context after the title ("Size M"), shown as "Title · detail". */
  detail?: string;
  /** Makes the detail tappable (with a chevron) — e.g. to change the size. */
  onPressDetail?: () => void;
  /** Accent link on the right ("See all"). Omit for a title-only header. */
  actionLabel?: string;
  onAction?: () => void;
}
