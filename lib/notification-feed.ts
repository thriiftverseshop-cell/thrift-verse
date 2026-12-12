import type { LineIconName } from "@/components/_atomic/atoms";
import type { AppNotification, NotificationType } from "@/lib/types/database";
import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";

// "2h", "3d" — this module is the only place notification ages are formatted.
dayjs.extend(relativeTime);

/**
 * How a notification reads at a glance: money in, something approved,
 * something wrong, or just news. The tone picks the disc colour on the row.
 */
export type NotificationTone = "neutral" | "good" | "bad" | "money";

interface NotificationLook {
  icon: LineIconName;
  tone: NotificationTone;
}

const LOOK: Record<NotificationType, NotificationLook> = {
  new_order: { icon: "bag", tone: "good" },
  order_cancelled: { icon: "close", tone: "bad" },
  order_refunded: { icon: "refresh", tone: "money" },
  refund_requested: { icon: "refresh", tone: "bad" },
  product_approved: { icon: "check", tone: "good" },
  product_rejected: { icon: "flag", tone: "bad" },
  product_comment_added: { icon: "comment", tone: "neutral" },
  reel_comment_added: { icon: "comment", tone: "neutral" },
  reel_live: { icon: "video", tone: "good" },
  reel_removed: { icon: "video", tone: "bad" },
  new_follower: { icon: "user", tone: "good" },
  payment_approved: { icon: "card", tone: "good" },
  payment_rejected: { icon: "card", tone: "bad" },
  payment_released: { icon: "coins", tone: "money" },
  store_verification_approved: { icon: "shield", tone: "good" },
  store_verification_rejected: { icon: "shield", tone: "bad" },
  influencer_approved: { icon: "gem", tone: "good" },
  influencer_rejected: { icon: "gem", tone: "bad" },
  influencer_revoked: { icon: "gem", tone: "bad" },
  // A message from the ThriftVerse team — news, not a verdict on anything yours.
  admin_announcement: { icon: "mail", tone: "neutral" },
  // Make an offer — every step opens the offer thread (data.href).
  price_offer_received: { icon: "tag", tone: "neutral" },
  price_offer_countered: { icon: "tag", tone: "neutral" },
  price_offer_accepted: { icon: "check", tone: "good" },
  price_offer_rejected: { icon: "close", tone: "bad" },
  price_offer_expired: { icon: "clock", tone: "neutral" },
  price_offer_closed: { icon: "tag", tone: "neutral" },
  price_offer_purchased: { icon: "bag", tone: "money" },
  // A shopper is looking for something you sell — an opportunity, so it reads as good news.
  buyer_request: { icon: "search", tone: "good" },
};

const DEFAULT_LOOK: NotificationLook = { icon: "bell", tone: "neutral" };

/** Icon and tone for a type — unknown types (a newer server) fall back to a bell. */
export function notificationLook(type: string): NotificationLook {
  return LOOK[type as NotificationType] ?? DEFAULT_LOOK;
}

/** "Rs. 1,200" when the notification carries an amount. */
export function notificationAmount(item: AppNotification): string | null {
  const amount = Number(item.data?.amount);
  if (!item.data?.amount || Number.isNaN(amount)) return null;
  return `Rs. ${amount.toLocaleString()}`;
}

/**
 * The listing a notification is about, when the server sent its name and
 * cover (offer notifications, 069) — the row shows the photo and the name.
 */
export function notificationProduct(item: AppNotification): { title: string; image: string | null } | null {
  const title = item.data?.product_title;
  if (!title) return null;
  return { title, image: item.data?.product_image || null };
}

/**
 * Where a notification leads. Server-set `href` wins; otherwise the order or
 * product it is about. Null means there is nothing to open.
 */
export function notificationHref(item: AppNotification): string | null {
  if (item.data?.href) return item.data.href;
  if (item.data?.order_id) return `/order/${item.data.order_id}`;
  const productId = item.data?.product_id ?? item.product_id;
  if (productId) return `/product/${productId}`;
  return null;
}

/** "2h ago", "3d ago" — short enough to sit beside the title. */
export function notificationAge(item: AppNotification): string {
  return dayjs(item.created_at).fromNow(true);
}

export interface NotificationSection {
  title: string;
  data: AppNotification[];
}

/**
 * Days, not a flat wall: what arrived today reads as news, the rest as history.
 * Order is preserved — the list already comes back newest first.
 */
export function groupNotifications(items: AppNotification[]): NotificationSection[] {
  const now = dayjs();
  const sections: NotificationSection[] = [];

  for (const item of items) {
    const at = dayjs(item.created_at);
    const days = now.startOf("day").diff(at.startOf("day"), "day");
    // Instagram's buckets: Today · Yesterday · This week · This month · Earlier.
    const title =
      days <= 0
        ? "Today"
        : days === 1
          ? "Yesterday"
          : days <= 7
            ? "This week"
            : days <= 30
              ? "This month"
              : "Earlier";
    const last = sections[sections.length - 1];
    if (last && last.title === title) last.data.push(item);
    else sections.push({ title, data: [item] });
  }

  return sections;
}
