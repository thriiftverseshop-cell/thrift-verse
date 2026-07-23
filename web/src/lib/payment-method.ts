// Single source of truth for order payment methods.
//
// The value stored in `orders.payment_method` is ALWAYS one of these canonical
// strings. Never write a raw literal ('cod', 'Cash on Delivery', …) — use
// PAYMENT_METHOD, and display via PAYMENT_METHOD_LABELS. A DB trigger
// (migration 037) also normalizes on write as a backstop.
//
// NOTE: coin-paid orders store PAYMENT_METHOD.COD with paid_with_thriftcoin =
// true — 'thriftcoin' is a checkout choice, not a stored payment_method value.
// Seller-manual orders additionally use 'Online' / 'Manual/Cash Received',
// which are a separate domain and intentionally not part of this enum.
export const PAYMENT_METHOD = {
  COD: 'COD',
  ESEWA: 'eSewa',
  FONEPAY: 'FonePay',
} as const

export type PaymentMethod =
  (typeof PAYMENT_METHOD)[keyof typeof PAYMENT_METHOD]

/**
 * Every value the `orders.payment_method` column accepts (DB CHECK constraint,
 * migration 039). This is a SUPERSET of PaymentMethod: it also includes the
 * seller-manual values ('Online', 'Manual/Cash Received'), which are a separate
 * domain from buyer checkout. 'thriftcoin' is intentionally absent — coin
 * orders store 'COD' with paid_with_thriftcoin = true. NULL is also allowed.
 * Keep this in lockstep with the CHECK constraint.
 */
export const ALL_ORDER_PAYMENT_METHODS = [
  'COD',
  'eSewa',
  'FonePay',
  'Online',
  'Manual/Cash Received',
] as const

export type OrderPaymentMethod = (typeof ALL_ORDER_PAYMENT_METHODS)[number]

/** Human-readable label for display. */
export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  [PAYMENT_METHOD.COD]: 'Cash on Delivery',
  [PAYMENT_METHOD.ESEWA]: 'eSewa',
  [PAYMENT_METHOD.FONEPAY]: 'FonePay',
}

/**
 * Prepaid gateways whose money is captured up front with NO auto-refund API,
 * so a cancel/refund requires a MANUAL admin payout (refund_due = true).
 * Coin orders auto-refund and are excluded via the paid_with_thriftcoin flag,
 * so they are deliberately absent here.
 */
export const PREPAID_MONEY_METHODS: readonly PaymentMethod[] = [
  PAYMENT_METHOD.ESEWA,
  PAYMENT_METHOD.FONEPAY,
]

/** Map any legacy / free-text value to a canonical value (null if unknown). */
export function normalizePaymentMethod(
  raw: string | null | undefined
): PaymentMethod | null {
  const v = (raw ?? '').trim().toLowerCase()
  if (v === 'cod' || v === 'cash on delivery') return PAYMENT_METHOD.COD
  if (v === 'esewa') return PAYMENT_METHOD.ESEWA
  if (v === 'fonepay') return PAYMENT_METHOD.FONEPAY
  return null
}

/** True when the order took real prepaid money that needs a manual refund. */
export function isPrepaidMoneyMethod(raw: string | null | undefined): boolean {
  const canonical = normalizePaymentMethod(raw)
  return canonical !== null && PREPAID_MONEY_METHODS.includes(canonical)
}

/** Display label for any stored value, falling back to the raw string. */
export function paymentMethodLabel(raw: string | null | undefined): string {
  const canonical = normalizePaymentMethod(raw)
  return canonical ? PAYMENT_METHOD_LABELS[canonical] : (raw ?? '—')
}
