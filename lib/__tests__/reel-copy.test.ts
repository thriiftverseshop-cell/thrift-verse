import {
  askHint,
  authorNoun,
  CLOSET_FEED_COPY,
  reelFeedCopy,
  reportPrivacyLine,
  reportSheetPrivacyLine,
  soldLine,
  STORE_FEED_COPY,
  unnamedAuthor,
  visitAuthorLabel,
} from "@/lib/reel-copy";

describe("reel-copy — closet wording never changes", () => {
  // These are the exact strings the app showed before stores could post.
  it("pins the closet strings", () => {
    const closet = authorNoun({ sellerType: "closet" });
    expect(unnamedAuthor(closet)).toBe("This closet");
    expect(visitAuthorLabel(closet)).toBe("Visit closet");
    expect(soldLine(closet)).toBe("Sold · someone was faster");
    expect(reportPrivacyLine(null, closet)).toBe("Only our team sees a report. The closet is never told who sent it.");
    expect(reportSheetPrivacyLine(closet)).toBe("Only our team sees this. The closet is never told who reported them.");
    expect(askHint(closet)).toBe("Ask about the fit, the fabric or the wear — the closet gets a notification.");
    expect(CLOSET_FEED_COPY.followEmpty.title).toBe("Follow closets to fill this feed");
    expect(CLOSET_FEED_COPY.followQuiet.secondary).toBe("Find more closets");
    expect(CLOSET_FEED_COPY.forYou.body).toBe(
      "No closet near you has posted one yet. Post the first and every buyer opening this tab sees your items.",
    );
    expect(CLOSET_FEED_COPY.missingBody).toBe(
      "The closet took it down, or the link has expired. Their other reels may still be up.",
    );
  });

  it("reads an author with no seller_type (a server before 048) as a closet", () => {
    expect(authorNoun({ sellerType: null })).toBe("closet");
    expect(authorNoun(undefined)).toBe("closet");
  });
});

describe("reel-copy — store wording", () => {
  it("names a store's reel as a store", () => {
    const store = authorNoun({ sellerType: "store" });
    expect(visitAuthorLabel(store)).toBe("Visit store");
    expect(soldLine(store)).toBe("Out of stock");
    expect(reportPrivacyLine("@shop", store)).toBe("Only our team sees a report. @shop is never told who sent it.");
  });

  it("gives Seller view its own feed copy and keeps closets on theirs", () => {
    expect(reelFeedCopy(true)).toBe(CLOSET_FEED_COPY);
    expect(reelFeedCopy(false)).toBe(STORE_FEED_COPY);
  });
});
