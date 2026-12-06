/**
 * BrandPicker (075): the Brand field on add and edit listing.
 *  - the sheet lists the sub-category's brands under two fixed choices;
 *  - typing searches every brand (after a short pause) and merges the results;
 *  - "Unbranded / Local" and a brand are picked with one tap;
 *  - "Other — type the brand" sends the typed name for approval and picks it,
 *    showing "(waiting for approval)"; a database message shows under the field.
 */
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import React, { useState } from "react";
import { BrandPicker } from "../BrandPicker";
import { SEARCH_DELAY_MS } from "../BrandPicker/BrandPicker";
import type { BrandChoice } from "@/lib/brands";

const mockGetBrandOptions = jest.fn();
const mockSearchBrands = jest.fn();
const mockSuggestBrand = jest.fn();

jest.mock("@/lib/brand-api", () => ({
  getBrandOptions: (...args: unknown[]) => mockGetBrandOptions(...args),
  searchBrands: (...args: unknown[]) => mockSearchBrands(...args),
  suggestBrand: (...args: unknown[]) => mockSuggestBrand(...args),
}));
/* eslint-disable @typescript-eslint/no-require-imports -- jest.mock factories can't use imports */
// The atoms barrel pulls in Reanimated, whose mock can't load here; the
// picker only needs its icons, which say nothing.
jest.mock("@/components/_atomic/atoms", () => ({ LineIcon: () => null }));
// The native Modal + Reanimated sheet is replaced by "rendered while visible".
jest.mock("@/components/ui/BottomSheet", () => {
  const { Text, View } = require("react-native");
  return {
    BottomSheet: ({ visible, title, children }: { visible: boolean; title?: string; children: React.ReactNode }) =>
      visible ? (
        <View testID="sheet">
          <Text>{title}</Text>
          {children}
        </View>
      ) : null,
  };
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
/* eslint-enable @typescript-eslint/no-require-imports */

const brand = (id: string, name: string) => ({ id, name, slug: id });
const onChange = jest.fn();

/** The picker with its value kept, as the forms do. */
function Harness({ initial = null }: { initial?: BrandChoice }) {
  const [value, setValue] = useState<BrandChoice>(initial);
  return (
    <BrandPicker
      subcategoryId="sub-sneakers"
      value={value}
      onChange={(next) => {
        onChange(next);
        setValue(next);
      }}
    />
  );
}

async function flush() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

async function openSheet() {
  await fireEvent.press(screen.getByLabelText("Brand, pick the brand"));
  await flush();
}

describe("BrandPicker", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    onChange.mockReset();
    mockGetBrandOptions.mockReset().mockResolvedValue([brand("nike", "Nike"), brand("puma", "Puma")]);
    mockSearchBrands.mockReset().mockResolvedValue([]);
    mockSuggestBrand.mockReset();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("lists the sub-category's brands under the two fixed choices", async () => {
    await render(<Harness />);
    expect(screen.queryByTestId("sheet")).toBeNull();

    await openSheet();
    expect(mockGetBrandOptions).toHaveBeenCalledWith("sub-sneakers");
    expect(screen.getByText("Unbranded / Local")).toBeTruthy();
    expect(screen.getByText("Other — type the brand")).toBeTruthy();
    expect(screen.getByText("Brands for this sub-category")).toBeTruthy();
    expect(screen.getByText("Nike")).toBeTruthy();
    expect(screen.getByText("Puma")).toBeTruthy();
  });

  it("picks a brand with one tap and closes", async () => {
    await render(<Harness />);
    await openSheet();
    await fireEvent.press(screen.getByLabelText("Puma"));

    expect(onChange).toHaveBeenCalledWith({ kind: "brand", id: "puma", name: "Puma" });
    expect(screen.queryByTestId("sheet")).toBeNull();
    expect(screen.getByLabelText("Brand, Puma")).toBeTruthy();
  });

  it("picks Unbranded / Local", async () => {
    await render(<Harness />);
    await openSheet();
    await fireEvent.press(screen.getByLabelText("Unbranded / Local"));

    expect(onChange).toHaveBeenCalledWith({ kind: "unbranded" });
    expect(screen.getByLabelText("Brand, Unbranded / Local")).toBeTruthy();
  });

  it("searches every brand after a pause and merges the results", async () => {
    mockSearchBrands.mockResolvedValue([brand("nike", "Nike"), brand("nivea", "Nivea")]);
    await render(<Harness />);
    await openSheet();

    await fireEvent.changeText(screen.getByPlaceholderText("Search brands"), "ni");
    expect(mockSearchBrands).not.toHaveBeenCalled();
    await act(async () => {
      jest.advanceTimersByTime(SEARCH_DELAY_MS);
    });
    await flush();

    expect(mockSearchBrands).toHaveBeenCalledWith("ni");
    expect(screen.getByText("Nike")).toBeTruthy();
    expect(screen.getByText("Nivea")).toBeTruthy();
    expect(screen.queryByText("Puma")).toBeNull();
  });

  it("says so when no brand matches", async () => {
    await render(<Harness />);
    await openSheet();
    await fireEvent.changeText(screen.getByPlaceholderText("Search brands"), "zzz");
    await act(async () => {
      jest.advanceTimersByTime(SEARCH_DELAY_MS);
    });
    await flush();

    expect(screen.getByText('No brand called "zzz". Tap Other to add it.')).toBeTruthy();
  });

  it("Other sends the typed name for approval and picks it", async () => {
    mockSuggestBrand.mockResolvedValue({ id: "new", name: "Gold Star", status: "pending" });
    await render(<Harness />);
    await openSheet();
    await fireEvent.changeText(screen.getByPlaceholderText("Search brands"), "Gold  Star");
    await fireEvent.press(screen.getByLabelText("Other — type the brand"));

    // The search words carry over into the name field.
    expect(screen.getByText("Add a brand")).toBeTruthy();
    expect(screen.getByDisplayValue("Gold Star")).toBeTruthy();
    await fireEvent.press(screen.getByText("Use this brand"));
    await flush();

    expect(mockSuggestBrand).toHaveBeenCalledWith("Gold Star", "sub-sneakers");
    expect(onChange).toHaveBeenCalledWith({ kind: "brand", id: "new", name: "Gold Star", pending: true });
    expect(screen.queryByTestId("sheet")).toBeNull();
    expect(screen.getByLabelText("Brand, Gold Star (waiting for approval)")).toBeTruthy();
    expect(screen.getByText(/joins the brand list once our team checks it/)).toBeTruthy();
  });

  it("checks the name before sending and shows the database's message", async () => {
    mockSuggestBrand.mockRejectedValue(new Error("You have suggested a lot of brands today. Please try again tomorrow."));
    await render(<Harness />);
    await openSheet();
    await fireEvent.press(screen.getByLabelText("Other — type the brand"));

    await fireEvent.press(screen.getByText("Use this brand"));
    expect(screen.getByText("Type the brand name")).toBeTruthy();
    expect(mockSuggestBrand).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText("Brand name"), "Gold Star");
    await fireEvent.press(screen.getByText("Use this brand"));
    await flush();
    expect(screen.getByText("You have suggested a lot of brands today. Please try again tomorrow.")).toBeTruthy();
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByTestId("sheet")).toBeTruthy();
  });

  it("goes back from Other to the list", async () => {
    await render(<Harness />);
    await openSheet();
    await fireEvent.press(screen.getByLabelText("Other — type the brand"));
    await fireEvent.press(screen.getByLabelText("Back to brands"));
    expect(screen.getByText("Nike")).toBeTruthy();
  });

  it("shows the error under the field", async () => {
    await render(
      <BrandPicker subcategoryId={null} value={null} onChange={onChange} error="Pick a brand, or Unbranded / Local" />,
    );
    expect(screen.getByText("Pick a brand, or Unbranded / Local")).toBeTruthy();
  });

  it("without a sub-category it invites a search", async () => {
    mockGetBrandOptions.mockResolvedValue([]);
    await render(<BrandPicker subcategoryId={null} value={null} onChange={onChange} />);
    await openSheet();
    expect(screen.getByText("Type to search all brands")).toBeTruthy();
  });
});
