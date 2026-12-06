/**
 * Explore's ways into the request form:
 *  - RequestEmptyState: the "nothing here" screen, whose button opens the form
 *    with the search and category;
 *  - RequestTabLink: the "Can't find it?" bar under the search tabs.
 */
import { fireEvent, render, screen } from "@testing-library/react-native";
import React from "react";
import { RequestEmptyState } from "../RequestEmptyState";
import { RequestTabLink } from "../RequestTabLink";

const mockPush = jest.fn();

jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }) }));
/* eslint-disable @typescript-eslint/no-require-imports -- jest.mock factories can't use imports */
// Reanimated's own mock can't load here (the atoms barrel imports it).
jest.mock("react-native-reanimated", () => require("@/test-utils/reanimated-mock").reanimatedMock());
/* eslint-enable @typescript-eslint/no-require-imports */

describe("Explore request entry points", () => {
  beforeEach(() => mockPush.mockReset());

  it("the empty state says what happened and opens the form with the search", async () => {
    await render(
      <RequestEmptyState
        source="app_explore_empty"
        title={'No finds for "red saree"'}
        description="Try another word or fewer filters."
        query="red saree"
        category="Clothing"
      />,
    );

    expect(screen.getByText('No finds for "red saree"')).toBeTruthy();
    expect(screen.getByText("Try another word or fewer filters.")).toBeTruthy();

    await fireEvent.press(screen.getByText("Make a request"));
    expect(mockPush).toHaveBeenCalledWith(
      "/buyer-requests/new?source=app_explore_empty&q=red%20saree&category=Clothing",
    );
  });

  it("the tab bar link opens the form with what was searched", async () => {
    await render(<RequestTabLink source="app_explore" query="boots" />);

    await fireEvent.press(screen.getByText("Request it"));
    expect(mockPush).toHaveBeenCalledWith("/buyer-requests/new?source=app_explore&q=boots");
  });
});
