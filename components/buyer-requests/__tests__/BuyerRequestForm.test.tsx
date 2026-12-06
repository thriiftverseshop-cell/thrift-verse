/**
 * BuyerRequestForm ("Make a request"):
 *  - starts from the search and the profile, and posts through
 *    create_buyer_request with what was filled in;
 *  - shows the website's messages under the fields before sending anything;
 *  - shows the database's answer when it says no;
 *  - after posting, the form gives way to the website's thank-you: the
 *    reference, the manage link, the board and back to shopping;
 *  - a guest is asked to sign in and comes back to the same form.
 */
import { fireEvent, render, screen } from "@testing-library/react-native";
import React from "react";
import { BuyerRequestForm } from "../BuyerRequestForm";
import { resetMyRequestCountForTests } from "@/hooks/useMyRequestCount";

const mockRpc = jest.fn();
const mockBack = jest.fn();
const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockWarning = jest.fn();
const mockUpload = jest.fn();
let mockAuth: { user: { id: string; email: string } | null; isGuest: boolean };

const mockState = {
  profile: { profile: { name: "Sita Rai", phone_number: "9812345678", seller_data: { district: "Lalitpur" } } },
  categories: {
    categories: [
      { name: "Clothing", is_active: true },
      { name: "Shoes", is_active: true },
      { name: "Retired", is_active: false },
    ],
  },
};

jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush, back: mockBack, replace: mockReplace }) }));
jest.mock("@/lib/supabase", () => ({ supabase: { rpc: (...args: unknown[]) => mockRpc(...args) } }));
jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => mockAuth }));
jest.mock("@/contexts/ToastContext", () => ({ useToast: () => ({ warning: mockWarning }) }));
jest.mock("@/store/hooks", () => ({
  useAppDispatch: () => jest.fn(),
  useAppSelector: (select: (state: typeof mockState) => unknown) => select(mockState),
}));
jest.mock("@/store", () => ({ fetchCategories: jest.fn() }));
jest.mock("@/lib/request-photos", () => ({ uploadRequestPhotos: (...args: unknown[]) => mockUpload(...args) }));
jest.mock("expo-image-picker", () => ({
  requestMediaLibraryPermissionsAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));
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
jest.mock("@/components/guest/GuestGate", () => {
  const { Text, View } = require("react-native");
  return {
    GuestGate: ({ title, returnTo }: { title: string; returnTo: string }) => (
      <View>
        <Text>{title}</Text>
        <Text>{returnTo}</Text>
      </View>
    ),
  };
});
/* eslint-enable @typescript-eslint/no-require-imports */

const POSTED = {
  id: "r1",
  public_code: "REQ-ABC234",
  expires_at: "2026-12-20T10:00:00Z",
  on_board: true,
  manage_token: "tok123",
};

function answer(create: { data: unknown; error: unknown }) {
  mockRpc.mockImplementation((name: string) =>
    Promise.resolve(name === "create_buyer_request" ? create : { data: 1, error: null }),
  );
}

/** Everything the profile and search didn't already fill in. */
async function fillTheRest() {
  await fireEvent.press(screen.getByText("Shoes"));
  await fireEvent.changeText(
    screen.getByPlaceholderText("Colour, style, condition, anything that helps a seller find it."),
    "Size 41, black, any condition",
  );
  await fireEvent.press(screen.getByText("1,000 – 3,000"));
  await fireEvent.press(screen.getByText("This week"));
  await fireEvent.press(screen.getByText(/I accept Thriftverse/));
}

describe("BuyerRequestForm", () => {
  beforeEach(() => {
    resetMyRequestCountForTests();
    jest.clearAllMocks();
    mockAuth = { user: { id: "u1", email: "sita@mail.com" }, isGuest: false };
    answer({ data: [POSTED], error: null });
  });

  it("starts from the search and the profile, and offers only active categories", async () => {
    await render(<BuyerRequestForm query="  Dr. Martens boots " source="app_explore_empty" />);

    expect(screen.getByDisplayValue("Dr. Martens boots")).toBeTruthy();
    expect(screen.getByDisplayValue("Sita Rai")).toBeTruthy();
    expect(screen.getByDisplayValue("9812345678")).toBeTruthy();
    expect(screen.getByDisplayValue("sita@mail.com")).toBeTruthy();
    expect(screen.getByDisplayValue("Lalitpur")).toBeTruthy();
    expect(screen.getByText("Clothing")).toBeTruthy();
    expect(screen.queryByText("Retired")).toBeNull();
  });

  it("posts the request and shows the thank-you with the reference", async () => {
    await render(<BuyerRequestForm query="Dr. Martens boots" source="app_explore_empty" />);
    await fillTheRest();
    await fireEvent.press(screen.getByText("Post my request"));

    expect(mockRpc).toHaveBeenCalledWith("create_buyer_request", {
      p_title: "Dr. Martens boots",
      p_description: "Size 41, black, any condition",
      p_category: "Shoes",
      p_urgency: "week",
      p_budget_min: 1000,
      p_budget_max: 3000,
      p_open_to_offers: false,
      p_buyer_name: "Sita Rai",
      p_whatsapp_phone: "9812345678",
      p_consent: true,
      p_email: "sita@mail.com",
      p_city: "Lalitpur",
      p_image_urls: [],
      p_search_query: "Dr. Martens boots",
      p_source: "app_explore_empty",
    });
    expect(mockUpload).not.toHaveBeenCalled();
    expect(await screen.findByText("Posted")).toBeTruthy();
    expect(screen.getByText("REQ-ABC234")).toBeTruthy();
    expect(
      screen.getByText(
        "Your post is live now, where sellers can see it. We'll message you on WhatsApp as soon as we find a seller" +
          " with a match. Keep this link to extend or close your post any time.",
      ),
    ).toBeTruthy();
    expect(screen.getByText("https://thriftverse.shop/request/manage/tok123")).toBeTruthy();
    expect(screen.queryByText("Post my request")).toBeNull();
    // The cards elsewhere drop the first-request look.
    expect(mockRpc).toHaveBeenCalledWith("my_buyer_request_count");

    await fireEvent.press(screen.getByText("See it on the board"));
    expect(mockReplace).toHaveBeenCalledWith("/buyer-requests");
    await fireEvent.press(screen.getByText("Back to shopping"));
    expect(mockBack).toHaveBeenCalled();
  });

  it("sends a category from the link, matched to the active name", async () => {
    await render(<BuyerRequestForm query="Kurta" category="clothing" source="app_explore" />);
    await fireEvent.changeText(
      screen.getByPlaceholderText("Colour, style, condition, anything that helps a seller find it."),
      "Cotton kurta, size M",
    );
    await fireEvent.press(screen.getByText(/open to offers/));
    await fireEvent.press(screen.getByText("No rush"));
    await fireEvent.press(screen.getByText(/I accept Thriftverse/));
    await fireEvent.press(screen.getByText("Post my request"));

    expect(mockRpc).toHaveBeenCalledWith(
      "create_buyer_request",
      expect.objectContaining({ p_category: "Clothing", p_open_to_offers: true, p_budget_min: null, p_budget_max: null }),
    );
  });

  it("shows what to fix under each field and sends nothing", async () => {
    await render(<BuyerRequestForm source="app_home" />);
    await fireEvent.changeText(screen.getByDisplayValue("9812345678"), "12345");
    await fireEvent.press(screen.getByText("Post my request"));

    expect(screen.getByText("Tell us what you are looking for.")).toBeTruthy();
    expect(screen.getByText("Choose a category.")).toBeTruthy();
    expect(
      screen.getByText("Add a little detail so sellers know what to look for (at least 10 characters)."),
    ).toBeTruthy();
    expect(screen.getByText('Enter your lowest and highest budget, or tick "open to offers".')).toBeTruthy();
    expect(screen.getByText("Tell us how soon you need it.")).toBeTruthy();
    expect(screen.getByText("Enter a valid Nepali WhatsApp number (e.g. 98XXXXXXXX).")).toBeTruthy();
    expect(screen.getByText("Please accept the terms and conditions to continue.")).toBeTruthy();
    expect(mockRpc).not.toHaveBeenCalledWith("create_buyer_request", expect.anything());

    // Fixing a field clears its message.
    await fireEvent.press(screen.getByText("Shoes"));
    expect(screen.queryByText("Choose a category.")).toBeNull();
  });

  it("shows the database's answer when it says no, and keeps the form", async () => {
    answer({
      data: null,
      error: { code: "P0001", message: "You already have an open request for this. We are looking for it." },
    });
    await render(<BuyerRequestForm query="Dr. Martens boots" source="app_home" />);
    await fillTheRest();
    await fireEvent.press(screen.getByText("Post my request"));

    expect(await screen.findByText("You already have an open request for this. We are looking for it.")).toBeTruthy();
    expect(screen.getByText("Couldn't post your request")).toBeTruthy();
    expect(screen.queryByText("Posted")).toBeNull();
  });

  it("asks a guest to sign in and brings them back to the same form", async () => {
    mockAuth = { user: null, isGuest: true };
    await render(<BuyerRequestForm query="boots" category="Shoes" source="app_explore_empty" />);

    expect(screen.getByText("Sign in to make a request")).toBeTruthy();
    expect(screen.getByText("/buyer-requests/new?source=app_explore_empty&q=boots&category=Shoes")).toBeTruthy();
    expect(screen.queryByText("Post my request")).toBeNull();
  });
});
