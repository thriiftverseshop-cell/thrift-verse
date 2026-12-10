/**
 * The word under a profile's name: "Store" or "Thrifter", plus "Influencer"
 * once an admin has approved them (migration 080). Goes by the ACCOUNT, not the
 * layout, so a closet influencer in Seller view is still a Thrifter.
 */
export function profileRoleLabel(
  sellerType: string | null | undefined,
  isInfluencer: boolean | null | undefined,
): string {
  const base = sellerType === "store" ? "Store" : "Thrifter";
  return isInfluencer ? `${base} · Influencer` : base;
}
