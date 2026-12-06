/**
 * CampaignPopup: the timing rules that keep it from leaving an invisible,
 * touch-swallowing Modal over Home on iOS (it was switched off for that):
 *  - it only asks for / shows a popup while Home is the focused screen, and
 *    only after the screen has settled (e.g. sign-in closing after login);
 *  - a tap navigates only after the popup has faded out, never in the same
 *    tick as the close;
 *  - Home losing focus closes it; it shows once per app launch.
 */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react-native";
import React from "react";
import { CampaignPopup as Popup, resetCampaignPopupForTests } from "../CampaignPopup/CampaignPopup";

const mockRpc = jest.fn();
const mockPush = jest.fn();
const mockSetReturnTo = jest.fn();
const mockTrack = jest.fn();
let mockFocused = true;
let mockUser: { id: string } | null = null;

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush }),
  useIsFocused: () => mockFocused,
}));
jest.mock("@/lib/supabase", () => ({ supabase: { rpc: (...args: unknown[]) => mockRpc(...args) } }));
jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: mockUser }) }));
jest.mock("@/contexts/TourContext", () => ({ useTour: () => ({ isActive: false }) }));
jest.mock("@/lib/analytics/events", () => ({
  Events: { CAMPAIGN_POPUP_SHOWN: "shown", CAMPAIGN_POPUP_CLICKED: "clicked" },
  track: (...args: unknown[]) => mockTrack(...args),
}));
jest.mock("@/lib/auth-return", () => ({ setReturnTo: (...args: unknown[]) => mockSetReturnTo(...args) }));
/* eslint-disable @typescript-eslint/no-require-imports -- jest.mock factories can't use imports */
jest.mock("expo-image", () => {
  const { View } = require("react-native");
  return { Image: (props: object) => <View testID="popup-image" {...props} /> };
});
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
// The native Modal is replaced by "rendered while visible"; the close button
// calls onDismiss like BlurModal's X does.
jest.mock("@/components/ui/BlurModal", () => {
  const { Pressable, Text, View } = require("react-native");
  return {
    BlurModal: ({ visible, onDismiss, children }: { visible: boolean; onDismiss: () => void; children: React.ReactNode }) =>
      visible ? (
        <View testID="popup">
          {children}
          <Pressable onPress={onDismiss}>
            <Text>Close popup</Text>
          </Pressable>
        </View>
      ) : null,
  };
});

const POPUP_ROW = [{ slug: "lucky-lakh", popup_image_url: "https://cdn.example/popup.jpg" }];

async function settle(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe("CampaignPopup", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockRpc.mockReset().mockResolvedValue({ data: POPUP_ROW, error: null });
    mockPush.mockReset();
    mockSetReturnTo.mockReset();
    mockTrack.mockReset();
    mockFocused = true;
    mockUser = null;
    resetCampaignPopupForTests();
  });
  afterEach(async () => {
    // Unmount first (a popup still up gives back its hold on Home), then let
    // lib/home-overlay's release timer run before the next test.
    await cleanup();
    await settle(1000);
    jest.useRealTimers();
  });

  it("waits for Home to settle before asking for or showing the popup", async () => {
    await render(<Popup />);

    await settle(500);
    expect(mockRpc).not.toHaveBeenCalled();
    expect(screen.queryByTestId("popup")).toBeNull();

    await settle(200);
    expect(mockRpc).toHaveBeenCalledWith("get_campaign_popup");
    expect(screen.getByTestId("popup")).toBeTruthy();
    expect(mockTrack).toHaveBeenCalledWith("shown");
  });

  it("never opens while Home isn't the focused screen", async () => {
    mockFocused = false;
    const view = await render(<Popup />);

    await settle(2000);
    expect(mockRpc).not.toHaveBeenCalled();
    expect(screen.queryByTestId("popup")).toBeNull();

    // Home comes back into focus (the sign-in screen closed): now it may open.
    mockFocused = true;
    await view.rerender(<Popup />);
    await settle(700);
    expect(screen.getByTestId("popup")).toBeTruthy();
  });

  it("a guest's tap goes to sign-in only after the popup has faded out", async () => {
    await render(<Popup />);
    await settle(700);

    await fireEvent.press(screen.getByText("Participate now"));
    // Closed straight away, but no navigation in the same tick as the close.
    expect(screen.queryByTestId("popup")).toBeNull();
    expect(mockPush).not.toHaveBeenCalled();
    expect(mockTrack).toHaveBeenCalledWith("clicked");

    await settle(450);
    expect(mockSetReturnTo).toHaveBeenCalledWith("/campaign/lucky-lakh?src=popup");
    expect(mockPush).toHaveBeenCalledWith("/(auth)/signin?reason=guest");
  });

  it("a signed-in tap opens the campaign after the fade", async () => {
    mockUser = { id: "u1" };
    await render(<Popup />);
    await settle(700);

    await fireEvent.press(screen.getByTestId("popup-image"));
    expect(mockPush).not.toHaveBeenCalled();
    await settle(450);
    expect(mockPush).toHaveBeenCalledWith("/campaign/lucky-lakh?src=popup");
    expect(mockSetReturnTo).not.toHaveBeenCalled();
  });

  it("closing with the X navigates nowhere", async () => {
    await render(<Popup />);
    await settle(700);

    await fireEvent.press(screen.getByText("Close popup"));
    await settle(1000);
    expect(screen.queryByTestId("popup")).toBeNull();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("closes if Home loses focus while it is up", async () => {
    const view = await render(<Popup />);
    await settle(700);
    expect(screen.getByTestId("popup")).toBeTruthy();

    mockFocused = false;
    await view.rerender(<Popup />);
    await settle(0);
    expect(screen.queryByTestId("popup")).toBeNull();
  });

  it("shows once per app launch", async () => {
    const first = await render(<Popup />);
    await settle(700);
    await fireEvent.press(screen.getByText("Close popup"));
    await settle(1000);
    await first.unmount();

    // Coming back to Home in the same launch (same module): no second popup.
    await render(<Popup />);
    await settle(2000);
    expect(screen.queryByTestId("popup")).toBeNull();
    expect(mockRpc).toHaveBeenCalledTimes(1);
  });

  it("shows nothing when no campaign has a popup", async () => {
    mockRpc.mockResolvedValue({ data: [], error: null });
    await render(<Popup />);
    await settle(2000);
    expect(screen.queryByTestId("popup")).toBeNull();
  });
});
