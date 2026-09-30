import { payoutRow, payoutsEmpty, payoutTotals, pendingNote, withdrawGate } from "../payoutModels";

jest.mock("@/lib/supabase", () => ({ supabase: {} }));

// Store Earnings and All transactions read a withdrawal request the same way.
// These pin what each status says in the list, the totals, and when Withdraw
// is off (and what the store is told about it).

const payout = (over: Record<string, any> = {}): any => ({
  id: "p1",
  amount: 2000,
  status: "pending",
  notes: null,
  admin_notes: null,
  payment_method: "9800000000",
  transaction_id: null,
  created_at: "2026-09-03T10:00:00",
  processed_at: null,
  released_at: null,
  ...over,
});

describe("payoutRow", () => {
  it("says a new request is under review, with when it was made", () => {
    const row = payoutRow(payout());
    expect(row.title).toBe("Under review");
    expect(row.meta).toBe("Requested Sep 3");
    expect(row.amount).toBe("Rs 2,000");
    expect(row.badge).toEqual({ label: "Pending", tone: "warning" });
  });

  it("gives the reason a request was rejected", () => {
    const row = payoutRow(payout({ status: "rejected", admin_notes: "QR doesn't match" }));
    expect(row.title).toBe("Request rejected");
    expect(row.meta).toBe("Sep 3 · Reason: QR doesn't match");
    expect(row.badge.tone).toBe("error");
  });

  it("shows the transaction ID once the money is sent", () => {
    const row = payoutRow(payout({ status: "released", transaction_id: "TX123" }));
    expect(row.title).toBe("Sent to your eSewa");
    expect(row.meta).toBe("Sep 3 · TXN: TX123");
  });

  it("says an approved request's payment is coming", () => {
    expect(payoutRow(payout({ status: "approved" })).title).toBe("Payment coming soon");
  });
});

describe("payoutTotals", () => {
  it("adds up pending, released and rejected amounts; approved counts in none", () => {
    const totals = payoutTotals([
      payout({ amount: 500 }),
      payout({ amount: 700, status: "approved" }),
      payout({ amount: 1000, status: "released" }),
      payout({ amount: 300, status: "rejected" }),
      payout({ amount: 200, status: "released" }),
    ]);
    expect(totals).toEqual({ pending: 500, released: 1200, rejected: 300 });
  });
});

describe("payoutsEmpty", () => {
  it("names the filter that has nothing", () => {
    expect(payoutsEmpty("all").title).toBe("No withdrawal requests yet");
    expect(payoutsEmpty("rejected").title).toBe("No rejected transactions found");
  });
});

describe("withdrawGate", () => {
  it("asks for eSewa details first", () => {
    expect(withdrawGate(5000, false)).toEqual({ disabled: true, caption: "Add your eSewa details to withdraw" });
  });

  it("is off with nothing confirmed", () => {
    expect(withdrawGate(0, true)).toEqual({ disabled: true, caption: "No confirmed balance available for withdrawal" });
  });

  it("is off below the minimum", () => {
    expect(withdrawGate(99, true).disabled).toBe(true);
  });

  it("states the rules when a withdrawal is possible", () => {
    const gate = withdrawGate(100, true);
    expect(gate.disabled).toBe(false);
    expect(gate.caption).toContain("Rs 50,000");
    expect(gate.caption).toContain("1–2 business days");
  });
});

describe("pendingNote", () => {
  it("says what's still on its way", () => {
    expect(pendingNote(1500)).toBe("Rs 1,500 on its way — confirmed on delivery");
    expect(pendingNote(0)).toBe("Sales move here once they're delivered");
  });
});
