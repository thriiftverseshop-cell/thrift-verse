import { usePagedList } from "@/hooks/usePagedList";
import { renderHook, waitFor } from "@testing-library/react-native";

type Row = { id: string };

// fetchPage must be stable (the hook refetches when it changes), as callers memoise it.
const failing = async () => null;
const empty = async () => ({ data: [] as Row[], count: 0 });
const oneRow = async () => ({ data: [{ id: "a" }], count: 1 });

describe("usePagedList failed", () => {
  it("is true when the first page's request failed, so it isn't read as 'no results'", async () => {
    const { result } = await renderHook(() => usePagedList<Row>("q:none", failing, 20));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.failed).toBe(true);
    expect(result.current.count).toBe(0);
  });

  it("is false for a real empty result", async () => {
    const { result } = await renderHook(() => usePagedList<Row>("q:empty", empty, 20));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.failed).toBe(false);
  });

  it("is false when rows came back", async () => {
    const { result } = await renderHook(() => usePagedList<Row>("q:rows", oneRow, 20));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.failed).toBe(false);
    expect(result.current.count).toBe(1);
  });
});
