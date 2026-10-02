export interface WhatsappChannelSheetProps {
  visible: boolean;
  /** The campaign's channel; the sheet only opens when there is one. */
  url: string;
  onClose: () => void;
}
