/**
 * PhoneRequiredGate never opens under the launch splash: an RN Modal draws
 * above it, so the prompt waits until the splash has faded out.
 */
import { act, render, screen } from "@testing-library/react-native";
import React from "react";
import { PhoneRequiredGate } from "../PhoneRequiredGate";

const mockState = {
  auth: { user: { id: "u1" } },
  profile: { initialized: true, profile: { id: "u1", phone_number: "5612345678" } },
};

jest.mock("expo-router", () => ({ usePathname: () => "/(tabs)/home" }));
jest.mock("@/store/hooks", () => ({
  useAppSelector: (select: (state: typeof mockState) => unknown) => select(mockState),
}));
jest.mock("../PhoneRequiredModal", () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- jest.mock factories can't use imports
  const { Text } = require("react-native");
  return { PhoneRequiredModal: () => <Text>phone modal</Text> };
});

describe("PhoneRequiredGate", () => {
  it("waits for the launch splash to go before asking for a phone", async () => {
    // A fresh module per test: the splash flag only ever flips once.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { markSplashGone } = require("@/lib/launch");
    await render(<PhoneRequiredGate />);
    expect(screen.queryByText("phone modal")).toBeNull();

    await act(async () => markSplashGone());
    expect(screen.getByText("phone modal")).toBeTruthy();
  });
});
