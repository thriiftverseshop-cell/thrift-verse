import { followTabLabel, personMeta, shownFollowerCount } from "@/lib/follow-model";

describe("shownFollowerCount — the count moves as soon as you tap Follow", () => {
  it("shows the server's number when nothing changed", () => {
    expect(shownFollowerCount(10, false, false)).toBe(10);
    expect(shownFollowerCount(10, true, true)).toBe(10);
  });

  it("adds you when you follow and the server hasn't counted it yet", () => {
    expect(shownFollowerCount(10, false, true)).toBe(11);
  });

  it("takes you off when you unfollow, never below zero", () => {
    expect(shownFollowerCount(10, true, false)).toBe(9);
    expect(shownFollowerCount(0, true, false)).toBe(0);
  });
});

describe("personMeta and followTabLabel", () => {
  it("names stores and closets, the district and a follow-back", () => {
    expect(personMeta({ sellerType: "store", district: "Kathmandu", followsYou: true })).toBe("Store · Kathmandu · Follows you");
    expect(personMeta({ sellerType: null, district: null, followsYou: false })).toBe("Closet");
  });

  it("puts the count on the tab once it's known", () => {
    expect(followTabLabel("followers", 1200)).toBe("Followers · 1.2K");
    expect(followTabLabel("following", null)).toBe("Following");
  });
});
