export interface JoinChannelFieldProps {
  /** The campaign's WhatsApp channel — what "Join" opens. */
  url: string;
  /** Tapped Join at least once. */
  joined: boolean;
  onJoin: () => void;
  error?: string;
}
