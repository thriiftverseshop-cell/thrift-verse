import { AnalyticsSync } from "@/components/analytics/AnalyticsSync";
import { setClarityUser } from "@/lib/analytics/clarity";
import { getAnalyticsContext, track } from "@/lib/analytics/events";
import { trackScreen } from "@/lib/analytics/session";
import { handleBackground, handleForeground, restoreSavedEvents } from "@/lib/analytics/sink";
import { act, render } from "@testing-library/react-native";
import { useSegments } from "expo-router";
import React from "react";
import { AppState, Linking } from "react-native";

/**
 * AnalyticsSync reads auth.user, profile.profile and the ui home mode. The
 * Redux state is a plain object here, changed between renders.
 */
type State = {
  auth: { user: { id: string; app_metadata?: { provider?: string } } | null };
  profile: { profile: Record<string, unknown> | null };
  ui: { homeMode: "buyer" | "seller" | null; hydrated: boolean };
};
const mockState: { current: State } = { current: blank() };
function blank(): State {
  return { auth: { user: null }, profile: { profile: null }, ui: { homeMode: null, hydrated: false } };
}

jest.mock("@/store/hooks", () => ({
  useAppSelector: (select: (state: unknown) => unknown) => select(mockState.current),
}));
jest.mock("@/lib/analytics/clarity", () => ({
  setClarityUser: jest.fn(),
  setClarityTags: jest.fn(),
  setClaritySessionTag: jest.fn(),
  setClarityScreen: jest.fn(),
  trackClarityEvent: jest.fn(),
}));
jest.mock("@/lib/analytics/sink", () => ({
  enqueueEvent: jest.fn(),
  currentSessionId: () => "session-1",
  restoreSavedEvents: jest.fn(() => Promise.resolve()),
  handleBackground: jest.fn(() => Promise.resolve()),
  handleForeground: jest.fn(() => false),
}));
jest.mock("@/lib/analytics/events", () => ({
  ...jest.requireActual("@/lib/analytics/events"),
  track: jest.fn(),
}));
jest.mock("@/lib/analytics/session", () => ({
  ...jest.requireActual("@/lib/analytics/session"),
  trackScreen: jest.fn(),
}));

const USER = { id: "u1", app_metadata: { provider: "email" } };
const profile = (over: Record<string, unknown> = {}) => ({
  id: "u1",
  seller_type: "closet",
  is_influencer: false,
  ...over,
});

async function setup() {
  const view = await render(<AnalyticsSync />);
  const update = async (patch: (state: State) => void) => {
    const next = structuredClone(mockState.current);
    patch(next);
    mockState.current = next;
    await view.rerender(<AnalyticsSync />);
  };
  return { update };
}

const roleChanges = () => (track as jest.Mock).mock.calls.filter(([name]) => name === "user_role_changed");

let appStateHandler: ((state: string) => void) | null = null;

beforeEach(() => {
  appStateHandler = null;
  jest.spyOn(AppState, "addEventListener").mockImplementation((_type, handler) => {
    appStateHandler = handler as (state: string) => void;
    return { remove: jest.fn() } as never;
  });
  jest.spyOn(Linking, "getInitialURL").mockResolvedValue(null);
  jest.spyOn(Linking, "addEventListener").mockReturnValue({ remove: jest.fn() } as never);
  (useSegments as jest.Mock).mockReturnValue(["(tabs)", "explore"]);
  mockState.current = blank();
});

afterEach(() => {
  jest.restoreAllMocks();
});

it("tracks app_open on launch and on return from the background, not on every focus", async () => {
  await setup();
  expect(track).toHaveBeenCalledWith("app_open", { source: "cold_start" });
  await act(async () => appStateHandler?.("inactive"));
  await act(async () => appStateHandler?.("active"));
  await act(async () => appStateHandler?.("background"));
  await act(async () => appStateHandler?.("inactive"));
  await act(async () => appStateHandler?.("active"));
  const opens = (track as jest.Mock).mock.calls.filter(([name]) => name === "app_open");
  expect(opens).toEqual([
    ["app_open", { source: "cold_start" }],
    ["app_open", { source: "resume" }],
  ]);
});

it("sends saved events on launch, flushes on background and checks the session on return", async () => {
  await setup();
  expect(restoreSavedEvents).toHaveBeenCalledTimes(1);
  await act(async () => appStateHandler?.("inactive"));
  await act(async () => appStateHandler?.("active"));
  expect(handleBackground).not.toHaveBeenCalled();
  expect(handleForeground).not.toHaveBeenCalled();
  await act(async () => appStateHandler?.("background"));
  expect(handleBackground).toHaveBeenCalledTimes(1);
  await act(async () => appStateHandler?.("active"));
  expect(handleForeground).toHaveBeenCalledTimes(1);
  // The new session (if any) is set before the resume app_open is stored.
  expect((handleForeground as jest.Mock).mock.invocationCallOrder[0]).toBeLessThan(
    (track as jest.Mock).mock.invocationCallOrder.at(-1)!,
  );
});

it("reports the screen as a route pattern without groups", async () => {
  await setup();
  expect(trackScreen).toHaveBeenCalledWith("explore");
});

it("labels a guest, then the signed-in user and their roles", async () => {
  const { update } = await setup();
  expect(setClarityUser).toHaveBeenLastCalledWith(null);
  expect(getAnalyticsContext()).toMatchObject({
    userId: null,
    accountType: "guest",
    activeRole: "guest",
    roles: "guest",
  });

  await update((state) => {
    state.auth.user = USER;
    state.profile.profile = profile();
  });
  expect(setClarityUser).toHaveBeenLastCalledWith("u1");
  expect(getAnalyticsContext()).toMatchObject({
    userId: "u1",
    accountType: "closet",
    activeRole: "buyer",
    roles: "buyer,seller",
    isInfluencer: false,
  });
});

it("does not call the profile loading a role change", async () => {
  const { update } = await setup();
  await update((state) => {
    state.auth.user = USER;
  });
  await update((state) => {
    state.profile.profile = profile({ seller_type: "store" });
  });
  expect(roleChanges()).toEqual([]);
});

it("tracks a closet that becomes a store", async () => {
  const { update } = await setup();
  await update((state) => {
    state.auth.user = USER;
    state.profile.profile = profile();
  });
  await update((state) => {
    state.profile.profile = profile({ seller_type: "store" });
  });
  expect(roleChanges()).toEqual([["user_role_changed", { previous_role: "buyer", new_role: "seller" }]]);
});

it("tracks an influencer switching view, but not their saved view loading", async () => {
  const { update } = await setup();
  // The profile arrives first; the default view is applied before the saved one is read.
  await update((state) => {
    state.auth.user = USER;
    state.profile.profile = profile({ is_influencer: true });
    state.ui.homeMode = "buyer";
  });
  // The saved view (Seller) is read afterwards.
  await update((state) => {
    state.ui.homeMode = "seller";
    state.ui.hydrated = true;
  });
  expect(roleChanges()).toEqual([]);

  await update((state) => {
    state.ui.homeMode = "buyer";
  });
  expect(roleChanges()).toEqual([["user_role_changed", { previous_role: "seller", new_role: "buyer" }]]);
});

it("tracks an account being approved as an influencer", async () => {
  const { update } = await setup();
  await update((state) => {
    state.auth.user = USER;
    state.profile.profile = profile();
    state.ui.homeMode = "buyer";
    state.ui.hydrated = true;
  });
  await update((state) => {
    state.profile.profile = profile({ is_influencer: true });
  });
  expect(roleChanges()).toEqual([["user_role_changed", { previous_role: "buyer", new_role: "influencer" }]]);
});

it("starts over for the next account on the same phone", async () => {
  const { update } = await setup();
  await update((state) => {
    state.auth.user = USER;
    state.profile.profile = profile();
  });
  await update((state) => {
    state.auth.user = null;
    state.profile.profile = null;
  });
  await update((state) => {
    state.auth.user = { id: "u2" };
    state.profile.profile = { id: "u2", seller_type: "store" };
  });
  expect(roleChanges()).toEqual([]);
  expect(setClarityUser).toHaveBeenLastCalledWith("u2");
  expect(getAnalyticsContext()).toMatchObject({ userId: "u2", accountType: "store", activeRole: "seller" });
});
