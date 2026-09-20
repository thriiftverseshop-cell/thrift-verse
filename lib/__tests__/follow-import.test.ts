import AsyncStorage from "@react-native-async-storage/async-storage";

import { importDeviceFollowsOnce, LEGACY_FOLLOWS_KEY } from "@/lib/follow-import";
import { importFollows } from "@/lib/follows";

jest.mock("@/lib/follows", () => ({ importFollows: jest.fn() }));

const importMock = importFollows as jest.Mock;

describe("importDeviceFollowsOnce — moving phone follows onto the account", () => {
  beforeEach(async () => {
    importMock.mockReset();
    await AsyncStorage.clear();
  });

  it("does nothing when the phone never followed anyone", async () => {
    await importDeviceFollowsOnce();
    expect(importMock).not.toHaveBeenCalled();
  });

  it("imports the stored ids once and then forgets them", async () => {
    await AsyncStorage.setItem(LEGACY_FOLLOWS_KEY, JSON.stringify(["a", "b", "a"]));
    importMock.mockResolvedValue(2);

    await importDeviceFollowsOnce();
    await importDeviceFollowsOnce();

    expect(importMock).toHaveBeenCalledTimes(1);
    expect(importMock).toHaveBeenCalledWith(["a", "b"]);
    expect(await AsyncStorage.getItem(LEGACY_FOLLOWS_KEY)).toBeNull();
  });

  it("keeps the ids for next time when the import fails", async () => {
    await AsyncStorage.setItem(LEGACY_FOLLOWS_KEY, JSON.stringify(["a"]));
    importMock.mockResolvedValue(null);

    await importDeviceFollowsOnce();

    expect(await AsyncStorage.getItem(LEGACY_FOLLOWS_KEY)).not.toBeNull();
  });

  it("clears an empty or corrupt list without calling the server", async () => {
    await AsyncStorage.setItem(LEGACY_FOLLOWS_KEY, "not json");

    await importDeviceFollowsOnce();

    expect(importMock).not.toHaveBeenCalled();
    expect(await AsyncStorage.getItem(LEGACY_FOLLOWS_KEY)).toBeNull();
  });
});
