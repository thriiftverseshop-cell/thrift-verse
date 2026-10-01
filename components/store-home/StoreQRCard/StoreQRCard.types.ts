export interface StoreQRCardProps {
  /** Full URL the code opens. */
  url: string;
  /** "alex.thriftverse.shop", printed under the code. */
  displayUrl: string;
  storeName: string;
  /** Side of the QR matrix. Default 200. */
  size?: number;
}
