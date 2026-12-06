/**
 * MakeRequestCard: the way into the request form.
 *  - guests, and buyers who have never posted, get the big first look with
 *    the three steps;
 *  - after that (or when the count can't be told) it's the one-row callout;
 *  - it opens the form with the source, the search and the category.
 */
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import React from "react";
import { MakeRequestCard } from "../MakeRequestCard";
import { noteRequestPosted, resetMyRequestCountForTests } from "@/hooks/useMyRequestCount";

const mockRpc = jest.fn();
const mockPush = jest.fn();
let mockAuth: { user: { id: string } | null; isGuest: boolean } = { user: null, isGuest: true };

jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock("@/lib/supabase", () => ({ supabase: { rpc: (...args: unknown[]) => mockRpc(...args) } }));
jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => mockAuth }));
/* eslint-disable @typescript-eslint/no-require-imports -- jest.mock factories can't use imports */
// Reanimated's own mock can't load here (the molecules barrel imports it).
jest.mock("react-native-reanimated", () => require("@/test-utils/reanimated-mock").reanimatedMock());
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

async function flush() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe("MakeRequestCard", () => {
  beforeEach(() => {
    resetMyRequestCountForTests();
    mockRpc.mockReset();
    mockPush.mockReset();
    mockAuth = { user: null, isGuest: true };
  });

  it("shows a guest the first-request look with the three steps, without asking the database", async () => {
    await render(<MakeRequestCard source="app_home" />);

    expect(screen.getByText("Can't find it?")).toBeTruthy();
    expect(screen.getByText("Tell us what you want")).toBeTruthy();
    expect(screen.getByText("Sellers send their offers")).toBeTruthy();
    expect(screen.getByText("Get the best on WhatsApp")).toBeTruthy();
    expect(mockRpc).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByText("Make a request"));
    expect(mockPush).toHaveBeenCalledWith("/buyer-requests/new?source=app_home");
  });

  it("shows the first-request look to a buyer who has never posted", async () => {
    mockAuth = { user: { id: "u1" }, isGuest: false };
    mockRpc.mockResolvedValue({ data: 0, error: null });

    await render(<MakeRequestCard source="app_explore_empty" query="red saree" category="Clothing" />);
    await flush();

    expect(mockRpc).toHaveBeenCalledWith("my_buyer_request_count");
    expect(screen.getByText("Didn't find it?")).toBeTruthy();
    // Their search shows in the pretend field.
    expect(screen.getByText("“red saree”")).toBeTruthy();
    await fireEvent.press(screen.getByText("Make a request"));
    expect(mockPush).toHaveBeenCalledWith(
      "/buyer-requests/new?source=app_explore_empty&q=red%20saree&category=Clothing",
    );
  });

  it("shows the plain callout once they have posted, asking only once per session", async () => {
    mockAuth = { user: { id: "u1" }, isGuest: false };
    mockRpc.mockResolvedValue({ data: 2, error: null });

    await render(
      <>
        <MakeRequestCard source="app_explore" query="boots" />
        <MakeRequestCard source="app_home" />
      </>,
    );
    await flush();

    expect(mockRpc).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Tell us what you want")).toBeNull();
    expect(screen.getByText("Can't find it?")).toBeTruthy();
    expect(screen.getByText("Looking for something?")).toBeTruthy();

    await fireEvent.press(screen.getByText("Can't find it?"));
    expect(mockPush).toHaveBeenCalledWith("/buyer-requests/new?source=app_explore&q=boots");
  });

  it("falls back to the plain callout when the count function isn't there yet", async () => {
    mockAuth = { user: { id: "u1" }, isGuest: false };
    mockRpc.mockResolvedValue({ data: null, error: { code: "PGRST202", message: "Could not find the function" } });

    await render(<MakeRequestCard source="app_home" />);
    await flush();

    expect(screen.getByText("Looking for something?")).toBeTruthy();
    expect(screen.queryByText("Tell us what you want")).toBeNull();
  });

  it("switches from the first look after a request is posted", async () => {
    mockAuth = { user: { id: "u1" }, isGuest: false };
    mockRpc.mockResolvedValueOnce({ data: 0, error: null }).mockResolvedValue({ data: 1, error: null });

    await render(<MakeRequestCard source="app_home" />);
    await flush();
    expect(screen.getByText("Tell us what you want")).toBeTruthy();

    await act(async () => noteRequestPosted("u1"));
    await flush();
    expect(screen.queryByText("Tell us what you want")).toBeNull();
    expect(screen.getByText("Looking for something?")).toBeTruthy();
  });

  it("compact is always the one-row look, with an optional title", async () => {
    await render(<MakeRequestCard source="app_explore" compact title="Still looking?" />);
    expect(screen.getByText("Still looking?")).toBeTruthy();
    expect(screen.queryByText("Tell us what you want")).toBeNull();
  });
});
