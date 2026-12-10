import { finishOnboarding, markOnboardingStarted } from "../onboarding";

const DAY = 24 * 60 * 60 * 1000;

describe("onboarding durations", () => {
  it("measures from the start to the finish, in seconds", async () => {
    await markOnboardingStarted("signup", 10_000);
    expect(await finishOnboarding("signup", 130_000)).toBe(120);
  });

  it("forgets the start once finished", async () => {
    await markOnboardingStarted("seller", 0);
    await finishOnboarding("seller", 5_000);
    expect(await finishOnboarding("seller", 9_000)).toBeUndefined();
  });

  it("keeps the first start when the flow is resumed", async () => {
    await markOnboardingStarted("signup", 0);
    await markOnboardingStarted("signup", 60_000);
    expect(await finishOnboarding("signup", 90_000)).toBe(90);
  });

  it("starts over when the earlier start was abandoned weeks ago", async () => {
    await markOnboardingStarted("signup", 0);
    await markOnboardingStarted("signup", 40 * DAY);
    expect(await finishOnboarding("signup", 40 * DAY + 30_000)).toBe(30);
  });

  it("keeps signup and seller flows apart", async () => {
    await markOnboardingStarted("signup", 0);
    await markOnboardingStarted("seller", 50_000);
    expect(await finishOnboarding("seller", 60_000)).toBe(10);
    expect(await finishOnboarding("signup", 60_000)).toBe(60);
  });

  it("is undefined when the start was never recorded", async () => {
    expect(await finishOnboarding("seller", 1_000)).toBeUndefined();
  });
});
