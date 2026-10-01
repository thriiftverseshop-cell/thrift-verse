import type { ReelAuthor } from "@/lib/types/reels";

/**
 * Reels wording that depends on who's involved. Stores post reels too (048),
 * so the player names a reel's author by what they are, and the Reels feed
 * speaks to whoever is watching. The closet strings are exactly the ones the
 * app has always shown — lib/__tests__/reel-copy.test.ts pins them. Pure.
 */

export type SellerNoun = "closet" | "store";

/** What a reel's author is. A server without 048 sends no seller_type — read as a closet. */
export function authorNoun(author: Pick<ReelAuthor, "sellerType"> | null | undefined): SellerNoun {
  return author?.sellerType === "store" ? "store" : "closet";
}

/** Stands in for an author with no name or handle. */
export function unnamedAuthor(noun: SellerNoun): string {
  return noun === "store" ? "This store" : "This closet";
}

/** The options sheet's tile to the author's profile. */
export function visitAuthorLabel(noun: SellerNoun): string {
  return noun === "store" ? "Visit store" : "Visit closet";
}

/** A tagged item that's gone. A one-of-one closet piece sold; a store item is out of stock. */
export function soldLine(noun: SellerNoun): string {
  return noun === "store" ? "Out of stock" : "Sold · someone was faster";
}

/** The promise under Report in the options sheet. */
export function reportPrivacyLine(handle: string | null | undefined, noun: SellerNoun): string {
  const who = handle ?? (noun === "store" ? "The store" : "The closet");
  return `Only our team sees a report. ${who} is never told who sent it.`;
}

/** The promise at the top of the report sheet. */
export function reportSheetPrivacyLine(noun: SellerNoun): string {
  return `Only our team sees this. The ${noun} is never told who reported them.`;
}

/** The hint in the comments sheet's empty question box. */
export function askHint(noun: SellerNoun): string {
  return `Ask about the fit, the fabric or the wear — the ${noun} gets a notification.`;
}

/** The notice a non-owner sees on a reel's details screen. */
export function ownNumbersCopy(noun: SellerNoun): { title: string; description: string } {
  return {
    title: `These are the ${noun}'s own numbers`,
    description: `Views, taps and comments are only shown to the ${noun} that posted the reel.`,
  };
}

/** Where your own reel shows — "Your closet" / "Your store". */
export function yourPlace(isStore: boolean): string {
  return isStore ? "your store" : "your closet";
}

/** The Reels feed's empty and missing states, for whoever is watching. */
export interface ReelFeedCopy {
  followEmpty: { title: string; body: string; primary: string };
  followQuiet: { title: string; body: string; secondary: string };
  forYou: { title: string; body: string };
  /** A reel link that no longer plays. */
  missingBody: string;
}

export const CLOSET_FEED_COPY: ReelFeedCopy = {
  followEmpty: {
    title: "Follow closets to fill this feed",
    body: "Reels from closets you follow land here first — you'll see their drops before they hit For You.",
    primary: "Discover closets",
  },
  followQuiet: {
    title: "Nothing new from your closets",
    body: "The closets you follow haven't posted a reel yet. We'll put them here first when they do.",
    secondary: "Find more closets",
  },
  forYou: {
    title: "Reels are just getting started",
    body: "No closet near you has posted one yet. Post the first and every buyer opening this tab sees your items.",
  },
  missingBody: "The closet took it down, or the link has expired. Their other reels may still be up.",
};

export const STORE_FEED_COPY: ReelFeedCopy = {
  followEmpty: {
    title: "Follow sellers to fill this feed",
    body: "Reels from the closets and stores you follow land here first — see their drops before they hit For You.",
    primary: "Discover sellers",
  },
  followQuiet: {
    title: "Nothing new from who you follow",
    body: "The sellers you follow haven't posted a reel yet. We'll put them here first when they do.",
    secondary: "Find more sellers",
  },
  forYou: {
    title: "Reels are just getting started",
    body: "Post the first reel and every buyer who opens Reels sees your pieces first.",
  },
  missingBody: "The seller took it down, or the link has expired. Their other reels may still be up.",
};

/** The feed copy for a layout: closets (and guests) keep theirs; stores in Seller view get their own. */
export function reelFeedCopy(isClosetLayout: boolean): ReelFeedCopy {
  return isClosetLayout ? CLOSET_FEED_COPY : STORE_FEED_COPY;
}
