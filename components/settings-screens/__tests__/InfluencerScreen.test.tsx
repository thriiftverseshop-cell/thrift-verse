/**
 * InfluencerScreen — only verified accounts can apply (migration 088):
 *  - not verified: no form, a plain reason and a button to Verification;
 *  - verified: the application form;
 *  - turned down and not verified: the status stays, but no resubmit.
 */
import { fireEvent, render, screen } from "@testing-library/react-native";
import React from "react";
import { InfluencerScreen } from "../InfluencerScreen";

const mockPush = jest.fn();
const mockFetch = jest.fn();
let mockProfile: Record<string, unknown>;

jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush, back: jest.fn() }) }));
jest.mock("@/lib/influencer-api", () => ({
  fetchMyInfluencerApplication: (...args: unknown[]) => mockFetch(...args),
  submitInfluencerApplication: jest.fn(),
}));
jest.mock("@/contexts/ToastContext", () => ({ useToast: () => ({ success: jest.fn() }) }));
jest.mock("@/hooks/useInfluencerView", () => ({
  useInfluencerView: () => ({ isInfluencer: false, view: "buyer", switchTo: jest.fn() }),
}));
jest.mock("@/lib/analytics/events", () => ({ Events: {}, track: jest.fn() }));
const mockDispatch = jest.fn(() => Promise.resolve());
jest.mock("@/store/hooks", () => ({
  useAppDispatch: () => mockDispatch,
  useAppSelector: (select: (state: unknown) => unknown) => select({ profile: { profile: mockProfile } }),
}));
jest.mock("@/store", () => ({ fetchUserProfile: jest.fn() }));
/* eslint-disable @typescript-eslint/no-require-imports -- jest.mock factories can't use imports */
jest.mock("react-native-reanimated", () => require("@/test-utils/reanimated-mock").reanimatedMock());
jest.mock("react-native-safe-area-context", () => require("react-native-safe-area-context/jest/mock").default);
jest.mock("@/components/ui/Button", () => {
  const { Pressable, Text } = require("react-native");
  return {
    Button: ({ label, onPress }: { label: string; onPress: () => void }) => (
      <Pressable onPress={onPress} accessibilityRole="button">
        <Text>{label}</Text>
      </Pressable>
    ),
  };
});
/* eslint-enable @typescript-eslint/no-require-imports */

describe("InfluencerScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFetch.mockResolvedValue(null);
    mockProfile = { id: "u1", name: "Sita", is_verified: false, verification_status: "unverified" };
  });

  it("sends someone who isn't verified to Verification instead of the form", async () => {
    await render(<InfluencerScreen />);
    expect(await screen.findByText("Only verified accounts can apply")).toBeTruthy();
    expect(screen.queryByText("Send application")).toBeNull();
    await fireEvent.press(screen.getByText("Get verified"));
    expect(mockPush).toHaveBeenCalledWith("/settings/verify-store");
  });

  it("shows the form to a verified account", async () => {
    mockProfile = { ...mockProfile, is_verified: true, verification_status: "approved" };
    await render(<InfluencerScreen />);
    expect(await screen.findByText("Send application")).toBeTruthy();
    expect(screen.queryByText("Only verified accounts can apply")).toBeNull();
  });

  it("keeps the status but blocks a resubmit when not verified", async () => {
    mockFetch.mockResolvedValue({
      id: "a1", user_id: "u1", instagram_url: "instagram.com/sita", tiktok_url: null, other_url: null,
      follower_count: 900, niche: "Lifestyle", about: null, status: "rejected",
      rejection_reason: "Link is private", submitted_at: "2026-12-08T10:00:00Z", reviewed_at: null,
    });
    await render(<InfluencerScreen />);
    expect(await screen.findByText("Link is private")).toBeTruthy();
    expect(screen.getByText("Only verified accounts can apply")).toBeTruthy();
    expect(screen.queryByText("Fix & resubmit")).toBeNull();
  });
});
