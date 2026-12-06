/**
 * SubcategoryPicker's "Other…" chip (075): only offered when the form passes
 * onSuggest (075 applied); sends the typed name; a pending pick says it's
 * waiting for approval.
 */
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import React from "react";
import { SubcategoryPicker } from "../SubcategoryPicker";
import type { Subcategory } from "@/lib/types/database";

/* eslint-disable @typescript-eslint/no-require-imports -- jest.mock factories can't use imports */
jest.mock("@/components/_atomic/molecules", () => {
  const { Pressable, Text } = require("react-native");
  return {
    SelectableChip: ({ label, onPress, accessibilityLabel }: { label: string; onPress: () => void; accessibilityLabel?: string }) => (
      <Pressable onPress={onPress} accessibilityLabel={accessibilityLabel ?? label}>
        <Text>{label}</Text>
      </Pressable>
    ),
  };
});
jest.mock("@/components/ui/BottomSheet", () => {
  const { View } = require("react-native");
  return {
    BottomSheet: ({ visible, children }: { visible: boolean; children: React.ReactNode }) =>
      visible ? <View testID="sheet">{children}</View> : null,
  };
});
jest.mock("@/components/ui/Button", () => {
  const { Pressable, Text } = require("react-native");
  return {
    Button: ({ label, onPress }: { label: string; onPress: () => void }) => (
      <Pressable onPress={onPress}>
        <Text>{label}</Text>
      </Pressable>
    ),
  };
});
/* eslint-enable @typescript-eslint/no-require-imports */

const sub = (id: string, extra: Partial<Subcategory> = {}): Subcategory => ({
  id,
  category_id: "c1",
  name: id,
  slug: id,
  icon: null,
  sort_order: 0,
  is_active: true,
  ...extra,
});

describe("SubcategoryPicker — Other…", () => {
  it("has no Other chip before 075", async () => {
    await render(<SubcategoryPicker options={[sub("Shirts")]} value={null} onChange={jest.fn()} />);
    expect(screen.queryByText("Other…")).toBeNull();
  });

  it("sends the typed name and closes", async () => {
    const onSuggest = jest.fn().mockResolvedValue(undefined);
    await render(<SubcategoryPicker options={[sub("Shirts")]} value={null} onChange={jest.fn()} onSuggest={onSuggest} />);

    await fireEvent.press(screen.getByLabelText("Other sub-category, type your own"));
    await fireEvent.changeText(screen.getByLabelText("Name the sub-category"), "  Hoodies ");
    await fireEvent.press(screen.getByText("Use this name"));
    await act(async () => {
      await Promise.resolve();
    });

    expect(onSuggest).toHaveBeenCalledWith("Hoodies");
    expect(screen.queryByTestId("sheet")).toBeNull();
  });

  it("marks a pending pick as waiting for approval", async () => {
    await render(
      <SubcategoryPicker
        options={[sub("Shirts"), sub("h1", { name: "Hoodies", is_active: false, status: "pending" })]}
        value="h1"
        onChange={jest.fn()}
        onSuggest={jest.fn()}
      />,
    );
    expect(screen.getByText("Hoodies (waiting for approval)")).toBeTruthy();
    expect(screen.getByText(/joins the list for everyone once our team checks it/)).toBeTruthy();
  });
});
