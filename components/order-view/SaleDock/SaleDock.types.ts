export interface SaleDockProps {
  /** Buyer details can still change (pending, not yet with NCM). */
  canEdit: boolean;
  onEdit: () => void;
  onSendToNcm: () => void;
}
