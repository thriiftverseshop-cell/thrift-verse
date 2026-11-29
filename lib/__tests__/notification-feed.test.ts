import {
  groupNotifications,
  notificationAmount,
  notificationHref,
  notificationLook,
  notificationProduct,
} from "@/lib/notification-feed";
import type { AppNotification } from "@/lib/types/database";

const at = (iso: string, extra: Partial<AppNotification> = {}): AppNotification => ({
  id: iso,
  user_id: "u1",
  title: "Title",
  body: "Body",
  type: "new_order",
  data: {},
  is_read: false,
  created_at: iso,
  ...extra,
});

const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3600_000).toISOString();

describe("notificationLook — a new follower reads as good news", () => {
  it("has its own icon and tone", () => {
    expect(notificationLook("new_follower")).toEqual({ icon: "user", tone: "good" });
  });

  it("gives an admin announcement its own icon as plain news", () => {
    expect(notificationLook("admin_announcement")).toEqual({ icon: "mail", tone: "neutral" });
  });

  it("shows a buyer request alert as a search, good news for the seller", () => {
    expect(notificationLook("buyer_request")).toEqual({ icon: "search", tone: "good" });
  });

  it("falls back to a bell for a type this build doesn't know", () => {
    expect(notificationLook("something_new")).toEqual({ icon: "bell", tone: "neutral" });
  });
});

describe("groupNotifications — the day headings on the screen", () => {
  it("returns nothing for an empty feed", () => {
    expect(groupNotifications([])).toEqual([]);
  });

  it("puts this morning under Today, last week under This month and older under Earlier", () => {
    const sections = groupNotifications([at(hoursAgo(1)), at(hoursAgo(24 * 9)), at(hoursAgo(24 * 40))]);
    expect(sections.map((s) => s.title)).toEqual(["Today", "This month", "Earlier"]);
    expect(sections[0].data).toHaveLength(1);
  });

  it("keeps consecutive notifications from the same day in one section", () => {
    const sections = groupNotifications([at(hoursAgo(1)), at(hoursAgo(2)), at(hoursAgo(3))]);
    expect(sections).toHaveLength(1);
    expect(sections[0].data).toHaveLength(3);
  });
});

describe("notificationHref — where a notification leads", () => {
  it("prefers the server-set href", () => {
    expect(notificationHref(at(hoursAgo(1), { data: { href: "/my-orders", order_id: "o1" } }))).toBe(
      "/my-orders",
    );
  });

  it("falls back to the order, then the product, then nowhere", () => {
    expect(notificationHref(at(hoursAgo(1), { data: { order_id: "o1" } }))).toBe("/order/o1");
    expect(notificationHref(at(hoursAgo(1), { data: { product_id: "p1" } }))).toBe("/product/p1");
    expect(notificationHref(at(hoursAgo(1)))).toBeNull();
  });
});

describe("the row's look and amount", () => {
  it("falls back to a bell for a type this build doesn't know", () => {
    expect(notificationLook("something_new").icon).toBe("bell");
  });

  it("formats an amount and ignores a missing or unreadable one", () => {
    expect(notificationAmount(at(hoursAgo(1), { data: { amount: "1500" } }))).toBe("Rs. 1,500");
    expect(notificationAmount(at(hoursAgo(1), { data: { amount: "" } }))).toBeNull();
    expect(notificationAmount(at(hoursAgo(1), { data: { amount: "abc" } }))).toBeNull();
  });
});

describe("notificationProduct — offers show the listing", () => {
  it("returns the name and photo the server sent", () => {
    const item = at(hoursAgo(1), {
      type: "price_offer_received",
      data: { product_title: "Denim Jacket", product_image: "products/a.jpg" },
    });
    expect(notificationProduct(item)).toEqual({ title: "Denim Jacket", image: "products/a.jpg" });
  });

  it("keeps the name when there is no photo", () => {
    const item = at(hoursAgo(1), { data: { product_title: "Denim Jacket" } });
    expect(notificationProduct(item)).toEqual({ title: "Denim Jacket", image: null });
  });

  it("is null for notifications without a product", () => {
    expect(notificationProduct(at(hoursAgo(1)))).toBeNull();
  });
});
