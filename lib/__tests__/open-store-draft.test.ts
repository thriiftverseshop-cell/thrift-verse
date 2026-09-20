import AsyncStorage from "@react-native-async-storage/async-storage";

import {
  clearStoreSignupDraft,
  getStoreSignupDraft,
  patchStoreSignupDraft,
} from "../open-store-draft";

const STORE_DRAFT_KEY = "@thriftverse:open_store_draft";
const CLOSET_DRAFT_KEY = "@thriftverse:signup_draft";

const failNextStorageCall = (method: "getItem" | "setItem" | "removeItem") => {
  (AsyncStorage[method] as unknown as jest.Mock).mockRejectedValueOnce(
    new Error("disk full"),
  );
};

beforeEach(() => {
  jest.spyOn(console, "warn").mockImplementation(() => {});
});

describe("open-store draft", () => {
  it("returns null before anything is written", async () => {
    await expect(getStoreSignupDraft()).resolves.toBeNull();
  });

  it("round-trips a draft", async () => {
    await patchStoreSignupDraft({
      storeName: "Rima's Rack",
      username: "rimas-rack",
      email: "rima@example.com",
    });
    await expect(getStoreSignupDraft()).resolves.toMatchObject({
      storeName: "Rima's Rack",
      username: "rimas-rack",
      email: "rima@example.com",
    });
  });

  it("merges rather than replaces", async () => {
    // The autosave writes form fields on every keystroke while the submit path
    // owns `awaitingVerification`. A blind overwrite from either side drops the
    // other's work — and losing the flag strands the user off the OTP screen.
    await patchStoreSignupDraft({ email: "rima@example.com", storeName: "Rack" });
    await patchStoreSignupDraft({ awaitingVerification: true });

    await expect(getStoreSignupDraft()).resolves.toEqual({
      email: "rima@example.com",
      storeName: "Rack",
      awaitingVerification: true,
    });
  });

  it("does not lose the verification flag when the form autosaves afterwards", async () => {
    await patchStoreSignupDraft({ email: "rima@example.com", awaitingVerification: true });
    await patchStoreSignupDraft({ storeName: "Renamed mid-flow" });

    const draft = await getStoreSignupDraft();
    expect(draft?.awaitingVerification).toBe(true);
    expect(draft?.storeName).toBe("Renamed mid-flow");
  });

  it("seeds an empty draft when patching with nothing stored", async () => {
    await patchStoreSignupDraft({ username: "rimas-rack" });
    await expect(getStoreSignupDraft()).resolves.toEqual({ username: "rimas-rack" });
  });

  it("clears the draft", async () => {
    await patchStoreSignupDraft({ email: "rima@example.com" });
    await clearStoreSignupDraft();
    await expect(getStoreSignupDraft()).resolves.toBeNull();
  });

  it("survives a corrupt entry instead of throwing mid-boot", async () => {
    await AsyncStorage.setItem(STORE_DRAFT_KEY, "{not json");
    await expect(getStoreSignupDraft()).resolves.toBeNull();
  });

  it("stays isolated from the closet signup draft", async () => {
    // Deliberately separate keys: the app initializer reads the closet draft as
    // "resume signup-step2", which would build a closet profile out of a store
    // signup.
    await patchStoreSignupDraft({ email: "store@example.com" });
    await expect(AsyncStorage.getItem(CLOSET_DRAFT_KEY)).resolves.toBeNull();
  });

  it("never throws when storage fails", async () => {
    failNextStorageCall("getItem");
    await expect(getStoreSignupDraft()).resolves.toBeNull();

    failNextStorageCall("setItem");
    await expect(patchStoreSignupDraft({ email: "x@y.z" })).resolves.toBeUndefined();

    failNextStorageCall("removeItem");
    await expect(clearStoreSignupDraft()).resolves.toBeUndefined();
  });
});
