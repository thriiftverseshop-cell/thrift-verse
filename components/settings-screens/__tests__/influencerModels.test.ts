import { influencerSchema } from "@/lib/validations/influencer";
import type { InfluencerApplication } from "@/lib/types/database";
import {
  influencerFacts,
  influencerFormDefaults,
  influencerNotice,
  verifyFirstNotice,
} from "../InfluencerScreen/influencerModels";

const app = (over: Partial<InfluencerApplication> = {}): InfluencerApplication => ({
  id: "a1",
  user_id: "u1",
  instagram_url: "instagram.com/sita",
  tiktok_url: null,
  other_url: null,
  follower_count: 12500,
  niche: "Thrift & vintage",
  about: null,
  status: "pending",
  rejection_reason: null,
  submitted_at: "2026-12-08T10:00:00Z",
  reviewed_at: null,
  ...over,
});

describe("influencerNotice", () => {
  it("says pending applications are being reviewed, with the date sent", () => {
    const notice = influencerNotice(app());
    expect(notice?.tone).toBe("info");
    expect(notice?.lines[0]).toBe("Sent Dec 8, 2026.");
  });

  it("shows the admin's reason on a rejection and a revoke", () => {
    expect(influencerNotice(app({ status: "rejected", rejection_reason: "Link is private" }))?.lines[0]).toBe(
      "Link is private",
    );
    expect(influencerNotice(app({ status: "revoked", rejection_reason: "Inactive" }))?.title).toMatch(/removed/);
  });

  it("has no card for an approved influencer (the badge says it)", () => {
    expect(influencerNotice(app({ status: "approved" }))).toBeNull();
  });
});

describe("verifyFirstNotice", () => {
  it("always says only verified accounts can apply, with the next step for each status", () => {
    const actions = { unverified: "Get verified", pending: "View verification", rejected: "Fix verification", approved: "View verification" } as const;
    for (const status of ["unverified", "pending", "rejected", "approved"] as const) {
      const notice = verifyFirstNotice(status);
      expect(notice.title).toBe("Only verified accounts can apply");
      expect(notice.action).toBe(actions[status]);
    }
  });
});

describe("influencerFacts", () => {
  it("lists only the links that were sent and formats followers", () => {
    expect(influencerFacts(app())).toEqual([
      { label: "Instagram", value: "instagram.com/sita" },
      { label: "Followers", value: "12.5K" },
      { label: "Posts about", value: "Thrift & vintage" },
    ]);
  });
});

describe("influencerFormDefaults", () => {
  it("is empty before applying and pre-filled for a resubmit", () => {
    expect(influencerFormDefaults(null).followerCount).toBe("");
    expect(influencerFormDefaults(app()).followerCount).toBe("12500");
  });
});

describe("influencerSchema", () => {
  const valid = {
    instagramUrl: "",
    tiktokUrl: "tiktok.com/@sita",
    otherUrl: "",
    followerCount: "900",
    niche: "Lifestyle",
    about: "",
  };

  it("accepts one link, a whole follower count and a niche", async () => {
    await expect(influencerSchema.validate(valid)).resolves.toBeTruthy();
  });

  it("needs at least one link", async () => {
    await expect(influencerSchema.validate({ ...valid, tiktokUrl: "  " })).rejects.toThrow(/at least one/);
  });

  it("rejects a follower count that isn't digits", async () => {
    await expect(influencerSchema.validate({ ...valid, followerCount: "12k" })).rejects.toThrow(/Numbers only/);
  });
});
