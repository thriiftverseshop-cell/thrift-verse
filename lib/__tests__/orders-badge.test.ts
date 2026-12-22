import { fetchSalesToShipCount, ordersBadgeHref, ordersBadgeLabel } from "../home-feed";

// The count query: from("orders").select(..., head).eq(seller).eq(status).
const mockResult = jest.fn();
const mockEq = jest.fn();
jest.mock("@/lib/supabase", () => ({
  supabase: {
    from: () => ({
      select: () => {
        const chain = {
          eq: (...args: unknown[]) => {
            mockEq(...args);
            return calls() === 2 ? mockResult() : chain;
          },
        };
        return chain;
      },
    }),
  },
}));
const calls = () => mockEq.mock.calls.length;
jest.mock("@/lib/api-helpers", () => ({}));
jest.mock("@/lib/database-helpers", () => ({}));
jest.mock("@/lib/explore-search", () => ({}));

beforeEach(() => {
  mockEq.mockReset();
  mockResult.mockReset();
});

describe("ordersBadgeLabel", () => {
  it("is plain with nothing waiting", () => {
    expect(ordersBadgeLabel({ toShip: 0, inTransit: 0 })).toBe("My orders");
  });

  it("names sales to send and purchases on the way", () => {
    expect(ordersBadgeLabel({ toShip: 1, inTransit: 0 })).toBe("My orders, 1 sale to send");
    expect(ordersBadgeLabel({ toShip: 0, inTransit: 2 })).toBe("My orders, 2 orders on the way");
    expect(ordersBadgeLabel({ toShip: 3, inTransit: 1 })).toBe("My orders, 3 sales to send, 1 order on the way");
  });
});

describe("ordersBadgeHref", () => {
  it("opens Selling when a sale is waiting to be sent", () => {
    expect(ordersBadgeHref({ toShip: 1, inTransit: 4 })).toBe("/my-orders?tab=selling");
  });

  it("opens My Orders as usual otherwise", () => {
    expect(ordersBadgeHref({ toShip: 0, inTransit: 4 })).toBe("/my-orders");
  });
});

describe("fetchSalesToShipCount", () => {
  it("counts the seller's pending orders", async () => {
    mockResult.mockResolvedValue({ count: 2, error: null });
    await expect(fetchSalesToShipCount("seller-1")).resolves.toBe(2);
    expect(mockEq.mock.calls).toEqual([
      ["seller_id", "seller-1"],
      ["status", "pending"],
    ]);
  });

  it("is 0 signed out or when the count fails", async () => {
    await expect(fetchSalesToShipCount(undefined)).resolves.toBe(0);
    mockResult.mockResolvedValue({ count: null, error: { message: "boom" } });
    jest.spyOn(console, "error").mockImplementation(() => {});
    await expect(fetchSalesToShipCount("seller-1")).resolves.toBe(0);
  });
});
