import { mergeOrders, type MyOrder } from "@/lib/my-orders";

// jest hoists this above the import.
jest.mock("@/lib/supabase", () => ({ supabase: {} }));

const order = (id: string, created_at: string) => ({ id, created_at }) as MyOrder;

describe("mergeOrders — buying list from account + email matches", () => {
  it("lists each order once, newest first", () => {
    const byAccount = [order("b", "2026-11-28T10:00:00Z"), order("a", "2026-11-27T10:00:00Z")];
    const byEmail = [order("a", "2026-11-27T10:00:00Z"), order("c", "2026-11-28T12:00:00Z")];
    expect(mergeOrders([...byAccount, ...byEmail]).map((o) => o.id)).toEqual(["c", "b", "a"]);
  });

  it("is empty when nothing matched", () => {
    expect(mergeOrders([])).toEqual([]);
  });
});
