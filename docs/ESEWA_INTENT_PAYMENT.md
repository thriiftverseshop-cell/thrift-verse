# eSewa Intent (App-to-App) Payment — How Thriftverse Does It

## What we use

We use **eSewa Intent**, eSewa's app-to-app deeplink checkout
(official docs: https://developer.esewa.com.np/pages/Intent).

This is **not** the classic ePay web form (rc-epay HTML form where the user
types credentials into a WebView). With Intent, our backend "books" the payment
with eSewa, gets back a **deeplink**, and the mobile app opens that deeplink —
which **launches the installed eSewa app automatically** with the amount
pre-filled. The user confirms with their PIN/biometrics inside eSewa, and eSewa
redirects them back into Thriftverse.

Two flows share the same plumbing:

1. **Product order checkout** (buyer pays for a product)
2. **ThriftCoin top-up** (buyer buys coins with eSewa)

## Architecture at a glance

```
Expo app (thriftverse/)                 Next.js web (thriftverse/web/)              eSewa
─────────────────────────              ────────────────────────────────            ─────
checkout/step3  ── push ──▶ checkout/esewa-payment (launcher modal)
                                │
                                ├─ GET /api/esewa/intent/book ──▶ recompute amount,
                                │                                 store payment_metadata,
                                │                                 sign (HMAC-SHA256) ────▶ POST /api/client/intent/payment/book
                                │                                                          ◀── { deeplink, booking_id, correlation_id }
                                ◀── { deeplink, bookingId, correlationId }
                                │
                                └─ Linking.openURL(deeplink)  ───────────────────────────▶ eSewa app opens, user pays
                                                                                           │
   payment/callback  ◀── redirect_url deeplink (thriftverse://payment/callback) ──────────┘
        │                (fallback: AppState foreground listener / manual button)
        │
        └─ polls GET /api/esewa/intent/status ──▶ sign + POST /api/client/intent/payment/status
                                                  on SUCCESS: create order (or credit coins)
           ◀── { status: SUCCESS, orderId }
        └─ route to receipt /purchase/:orderId?from=checkout
```

**Security model:** the eSewa **Access Key never ships in the app**. All
signing and all calls to eSewa's Book/Status APIs happen server-side in the
Next.js app. The server also **recomputes the amount from the product in the
database** — it never trusts the price sent by the client.

## The signature

Every Book/Status request is signed with **HMAC-SHA256, base64-encoded**, over
the message `"k1=v1,k2=v2,…"` in `signed_field_names` order:

- Book signs: `product_code, amount, transaction_uuid`
- Status signs: `product_code, booking_id, correlation_id`

Implementation: `generateEsewaSignature()` in
[web/src/lib/esewa/utils.ts](../web/src/lib/esewa/utils.ts), used by
[web/src/lib/esewa/intent.ts](../web/src/lib/esewa/intent.ts).

## File map

### Mobile (Expo app, `thriftverse/`)

| File | Role |
|---|---|
| `app/checkout/step3.tsx` | Payment-method step; when the user picks eSewa it pushes the launcher modal. |
| `app/checkout/esewa-payment.tsx` | **Launcher modal.** Calls `bookEsewaIntent()`, stores the pending booking, opens the eSewa deeplink via `Linking.openURL`. Has "I've completed payment" (manual fallback) and "Open eSewa again" buttons. An `AppState` listener pushes the confirm screen when the app returns to the foreground. |
| `app/payment/callback.tsx` | **Confirm screen.** eSewa's `redirect_url` deeplink lands here. Polls the backend status endpoint (6 attempts × 2.5 s). On SUCCESS it creates/routes to the receipt (`/purchase/:orderId?from=checkout`) or credits coins; on FAILED/CANCELED/REVERTED it toasts and goes back. |
| `lib/payments/esewaIntent.ts` | Client API layer: `bookEsewaIntent()`, `bookEsewaCoinTopup()`, `checkEsewaIntentStatus()`, plus the **module-scope pending-intent store** (the eSewa redirect can't carry our booking ids, so the launcher stashes `{bookingId, correlationId, productId/coins}` in memory for the callback screen to read). |
| `app/thriftcoin/buy.tsx` | ThriftCoin top-up entry point (uses `bookEsewaCoinTopup`). |

### Web backend (Next.js, `thriftverse/web/`)

| File | Role |
|---|---|
| `src/lib/esewa/intent.ts` | Server-side eSewa client: `bookIntentPayment()` and `checkIntentStatus()` — signs and calls `{BASE}/api/client/intent/payment/book` and `/status`. |
| `src/lib/esewa/utils.ts` | HMAC-SHA256 signing + (legacy) ePay-form helpers. |
| `src/app/api/esewa/intent/book/route.ts` | **Book endpoint for product orders.** Recomputes amount server-side (product price × qty + shipping 170/120 − offer discount), inserts a `payment_metadata` row keyed by `transaction_uuid` (Supabase service-role), books with eSewa, returns the deeplink. Validates that the app's `redirectUrl` is an app scheme (`thriftverse://`, `exp://`, `exps://`), else falls back to the web bridge page. |
| `src/app/api/esewa/intent/coin/book/route.ts` | Book endpoint for ThriftCoin top-ups. Requires the buyer's Supabase access token (`Authorization: Bearer`); coins/fee/amount are computed server-side. |
| `src/app/api/esewa/intent/status/route.ts` | **Status + settlement endpoint.** Asks eSewa for the booking status. On `SUCCESS`: if the `transaction_uuid` matches a `coin_purchases` row → `credit_thriftcoin_purchase` RPC (idempotent); otherwise → `createOrderFromPayment()` (idempotent) and returns the `orderId`. |
| `src/app/api/esewa/intent/callback/route.ts` | Server-to-server notification from eSewa. Currently **logs the raw payload only** (payload format is undocumented); order creation is driven by the status poll. Always returns 200 so eSewa doesn't retry. |
| `src/app/payment/app-return/page.tsx` | Minimal web "returning to app…" bridge page — the fallback `redirect_url` when no app deeplink was provided. |

### Database (Supabase)

- `payment_metadata` — checkout snapshot keyed by `transaction_uuid` (product,
  buyer, address, amounts, offer code), written at Book time so the order can
  be created after payment without trusting the client.
- `coin_purchases` — pending coin top-ups keyed by `transaction_uuid`.
- RPCs: `credit_thriftcoin_purchase` (idempotent credit),
  `createOrderFromPayment` action (idempotent order creation).

## Status lifecycle

`BOOKED` (unpaid) → `PENDING` → `SUCCESS` | `FAILED` | `CANCELED` | `REVERTED`

The app keeps polling on `BOOKED`/`PENDING` (settlement isn't instant), settles
on `SUCCESS`, and bails out with a toast on the terminal failure states.

## Return-to-app: three layers of redundancy

1. **eSewa's `redirect_url` deeplink** — we pass
   `ExpoLinking.createURL("payment/callback")`, which resolves to
   `thriftverse://payment/callback` in a dev/standalone build or `exp://…` in
   Expo Go, so eSewa reopens our app directly on the confirm screen.
2. **AppState foreground listener** in the launcher modal — when the app comes
   back to the foreground with a pending intent and no confirm screen mounted,
   it pushes `payment/callback` itself (the deeplink doesn't always auto-fire,
   especially in Expo Go).
3. **Manual "I've completed payment" button** — last-resort user action.

A `confirmActive` flag prevents layer 2 from pushing a second confirm screen
when layer 1 already navigated there.

## Environment variables

### Web (`thriftverse/web/.env`)

| Variable | Production value | Sandbox/RC value | Notes |
|---|---|---|---|
| `ESEWA_INTENT_BASE_URL` | `https://checkout.esewa.com.np` | `https://rc-checkout.esewa.com.np` | eSewa Intent API host. |
| `ESEWA_INTENT_PRODUCT_CODE` | `NP-ES-THRIFT` | `INTENT` | Our merchant product code. |
| `ESEWA_INTENT_ACCESS_KEY` | *(secret — from eSewa)* | RC/dev key from eSewa docs | HMAC signing key. **Server-only, never expose to the client.** Code falls back to the public RC dev key if unset. |
| `NEXT_PUBLIC_APP_URL` | `https://www.thriftverse.shop` | `http://localhost:3000` | Used to build callback/redirect URLs. |

Legacy (commented out, from the old ePay web-form flow — kept for reference):
`ESEWA_MERCHANT_CODE`, `ESEWA_SECRET_KEY`,
`ESEWA_GATEWAY_URL=https://rc-epay.esewa.com.np/api/epay/main/v2/form`.

### Mobile (`thriftverse/.env`)

| Variable | Value | Notes |
|---|---|---|
| `EXPO_PUBLIC_WEB_URL` | `https://www.thriftverse.shop` | Base URL of the Next.js backend the app calls. In dev, set it to a **Cloudflare tunnel URL** exposing your local Next.js (e.g. `https://….trycloudflare.com`) so the phone — and eSewa's servers — can reach it. |

The app's deeplink scheme is `"thriftverse"` (set in `app.json`).

## Running it locally

The phone and eSewa's servers must be able to reach your Next.js backend over
HTTPS, so local dev uses a Cloudflare quick tunnel:

```bash
# 1. Start the web backend
cd thriftverse/web
npm run dev                      # Next.js on http://localhost:3000

# 2. Expose it publicly (new terminal)
cloudflared tunnel --url http://localhost:3000
# → prints https://<random-words>.trycloudflare.com

# 3. Point the app at the tunnel
#    thriftverse/.env → EXPO_PUBLIC_WEB_URL=https://<random-words>.trycloudflare.com

# 4. Run the app (restart Expo after changing .env)
cd thriftverse
npm start                        # expo start --go   (Expo Go)
# or: npm run android / npm run ios for a dev build
```

For sandbox testing, switch the web `.env` to the RC values
(`rc-checkout.esewa.com.np` / `INTENT` / RC access key) and use eSewa's test
app/credentials. The whole flow works in **Expo Go** — it only needs
`Linking` + `fetch` (no native eSewa SDK is used).

## Known gaps / next steps

- The server-to-server callback (`/api/esewa/intent/callback`) only logs; order
  creation currently depends on the app polling status. Wiring
  signature-verified order creation into the callback would settle payments
  even if the user's app dies before polling.
- The pending-intent store is in-memory (module scope). If the OS kills the app
  while the user is inside eSewa, the booking ids are lost and the callback
  screen bails to Orders; the payment still settles on eSewa's side but the
  receipt navigation is skipped.
