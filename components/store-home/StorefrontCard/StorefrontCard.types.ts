export interface StorefrontCardProps {
  /** "alex.thriftverse.shop". */
  displayUrl: string;
  onVisit: () => void;
  onCopy: () => void;
  onShowQr: () => void;
}
