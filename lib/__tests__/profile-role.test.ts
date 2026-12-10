import { profileRoleLabel } from "../profile-role";

describe("profileRoleLabel", () => {
  it("names the account type", () => {
    expect(profileRoleLabel("store", false)).toBe("Store");
    expect(profileRoleLabel("closet", undefined)).toBe("Thrifter");
    expect(profileRoleLabel(null, null)).toBe("Thrifter");
  });

  it("adds Influencer for approved influencers", () => {
    expect(profileRoleLabel("closet", true)).toBe("Thrifter · Influencer");
    expect(profileRoleLabel("store", true)).toBe("Store · Influencer");
  });
});
