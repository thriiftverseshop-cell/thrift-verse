import AsyncStorage from "@react-native-async-storage/async-storage";
import { Events, getAnalyticsContext, track } from "./events";
import type { EventParams } from "./params";
import { activeReferral } from "./referral";

/**
 * A completed order, tracked once per order id. purchase_completed carries the
 * order id as transaction_id, so the events can be matched one-to-one with the
 * orders table; the id is also remembered on the device, so the receipt
 * reopening, a payment re-check or a retry never counts the same order twice.
 */

const STORAGE_KEY = "@thriftverse/analytics/purchases";
const REMEMBERED = 100;

export type PurchaseInput = {
  orderId: string;
  productIds: string[];
  sellerId: string | null | undefined;
  /** What the buyer paid, in rupees. */
  value: number | null | undefined;
  quantity: number;
  paymentMethod: NonNullable<EventParams["payment_method"]>;
  category?: string | null;
  brand?: string | null;
};

let memory: string[] | null = null;

async function rememberedIds(): Promise<string[]> {
  if (memory) return memory;
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    memory = Array.isArray(parsed) ? parsed.filter((id) => typeof id === "string") : [];
  } catch {
    memory = [];
  }
  return memory;
}

async function remember(orderId: string) {
  const ids = [...(await rememberedIds()).filter((id) => id !== orderId), orderId].slice(-REMEMBERED);
  memory = ids;
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // The in-memory list still stops repeats this session.
  }
}

// Two calls for one order racing each other (e.g. a double tap) count once.
const inFlight = new Set<string>();

/** Returns true when the order was tracked, false when it already had been. */
export async function trackPurchase(input: PurchaseInput): Promise<boolean> {
  const { orderId } = input;
  if (!orderId || inFlight.has(orderId)) return false;
  inFlight.add(orderId);
  try {
    if ((await rememberedIds()).includes(orderId)) return false;
    await remember(orderId);

    const order: EventParams = {
      order_id: orderId,
      transaction_id: orderId,
      item_ids: input.productIds.join(","),
      item_id: input.productIds[0],
      item_count: input.quantity,
      quantity: input.quantity,
      value: input.value ?? undefined,
      currency: "NPR",
      seller_id: input.sellerId ?? undefined,
      category: input.category ?? undefined,
      brand: input.brand ?? undefined,
      payment_method: input.paymentMethod,
    };
    track(Events.ORDER_PLACED, order);
    if (input.sellerId) track(Events.SELLER_ORDER_RECEIVED, { order_id: orderId, seller_id: input.sellerId });

    const referral = await activeReferral();
    // A creator buying through their own link isn't a referral.
    if (referral && referral.creatorId !== getAnalyticsContext().userId) {
      track(Events.REFERRAL_PURCHASE, {
        creator_id: referral.creatorId,
        campaign: referral.campaign ?? undefined,
        order_id: orderId,
        value: input.value ?? undefined,
        currency: "NPR",
      });
    }
    return true;
  } finally {
    inFlight.delete(orderId);
  }
}

/** Test hook: forget remembered orders. */
export function resetPurchaseMemoryForTests() {
  memory = null;
  inFlight.clear();
}
