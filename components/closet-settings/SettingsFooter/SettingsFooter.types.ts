export interface SettingsFooterProps {
  /** Small text links, dot-separated ("Privacy · Terms · Refunds"). */
  links: { label: string; onPress: () => void }[];
}
