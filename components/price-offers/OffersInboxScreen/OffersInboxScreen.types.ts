export interface OffersInboxScreenProps {
  /** `?tab=sent` opens on Sent; anything else on Received. */
  initialTab: "received" | "sent";
}
