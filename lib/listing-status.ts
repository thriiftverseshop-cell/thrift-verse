import { daysAgoLabel } from "@/lib/relative-time";
import type { Product } from "@/lib/types/database";

/**
 * What a seller sees on their own listing cards. No React here.
 *   sold     — out of stock (a closet has one of each)
 *   rejected — failed verification
 *   review   — waiting for verification
 *   active   — live in Explore and Home
 */
export type ListingStatus = "active" | "sold" | "review" | "rejected";

export function listingStatus(product: Pick<Product, "status" | "verification_status">): ListingStatus {
  if (product.status === "out_of_stock") return "sold";
  if (product.verification_status === "rejected") return "rejected";
  if (product.verification_status === "pending") return "review";
  return "active";
}

/** The line under the price: "Listed 3 days ago · 2 saves", "Sold yesterday". */
export function listingMeta(product: Pick<Product, "status" | "verification_status" | "created_at" | "updated_at">, saves = 0): string {
  const status = listingStatus(product);
  if (status === "sold") return `Sold ${daysAgoLabel(product.updated_at)}`;
  if (status === "rejected") return "Not approved";
  if (status === "review") return "Checking your listing";

  const listed = `Listed ${daysAgoLabel(product.created_at)}`;
  return saves > 0 ? `${listed} · ${saves} ${saves === 1 ? "save" : "saves"}` : listed;
}
