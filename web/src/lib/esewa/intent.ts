import { generateEsewaSignature } from './utils';

// ============================================================
// eSewa Intent (app-to-app) payment - server-side helpers
// ============================================================
// Intent hands the user off to the installed eSewa app via a deeplink, rather
// than collecting credentials in a web form. We sign + call eSewa's Book/Status
// APIs server-side (the Access Key never ships in the app).
//
// Verified against the RC sandbox:
//   Book   POST {BASE}/api/client/intent/payment/book
//   Status POST {BASE}/api/client/intent/payment/status
//   Signature: HMAC-SHA256 → base64 over "k1=v1,k2=v2,…" in signed_field_names order.

const ACCESS_KEY =
  process.env.ESEWA_INTENT_ACCESS_KEY ??
  'LB0REg8HUSw3MTYrI1s6JTE8Kyc6JyAqJiA3MQ=='; // RC/dev key from eSewa docs
const PRODUCT_CODE = process.env.ESEWA_INTENT_PRODUCT_CODE ?? 'INTENT';
const BASE_URL =
  process.env.ESEWA_INTENT_BASE_URL ?? 'https://rc-checkout.esewa.com.np';

/** Build the signed_field_names + signature for an ordered list of fields. */
function sign(fields: [string, string | number][]): {
  signedFieldNames: string;
  signature: string;
} {
  const message = fields.map(([k, v]) => `${k}=${v}`).join(',');
  return {
    signedFieldNames: fields.map(([k]) => k).join(','),
    signature: generateEsewaSignature(message, ACCESS_KEY),
  };
}

export interface IntentBookResult {
  success: boolean;
  bookingId?: string;
  deeplink?: string;
  correlationId?: string;
  error?: string;
}

/** Book an Intent payment; returns the deeplink the app opens. */
export async function bookIntentPayment(params: {
  amount: number;
  transactionUuid: string;
  callbackUrl: string;
  redirectUrl: string;
  customerId: string;
  remarks: string;
}): Promise<IntentBookResult> {
  const { signedFieldNames, signature } = sign([
    ['product_code', PRODUCT_CODE],
    ['amount', params.amount],
    ['transaction_uuid', params.transactionUuid],
  ]);

  try {
    const res = await fetch(`${BASE_URL}/api/client/intent/payment/book`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        product_code: PRODUCT_CODE,
        amount: params.amount,
        transaction_uuid: params.transactionUuid,
        signed_field_names: signedFieldNames,
        signature,
        callback_url: params.callbackUrl,
        redirect_url: params.redirectUrl,
        // eSewa requires a non-empty properties object.
        properties: { customer_id: params.customerId, remarks: params.remarks },
      }),
    });
    const json = await res.json();
    if (!res.ok || !json?.data?.deeplink) {
      return {
        success: false,
        error: json?.error_message ?? json?.message ?? 'Booking failed',
      };
    }
    return {
      success: true,
      bookingId: json.data.booking_id,
      deeplink: json.data.deeplink,
      correlationId: json.data.correlation_id,
    };
  } catch (e) {
    return {
      success: false,
      error: e instanceof Error ? e.message : 'Booking failed',
    };
  }
}

export interface IntentStatusResult {
  success: boolean;
  /** BOOKED (unpaid) | COMPLETE | PENDING | CANCELED | FULL_REFUND | … */
  status?: string;
  /** eSewa returns our transaction_uuid as `transaction_id`. */
  transactionUuid?: string;
  referenceCode?: string;
  error?: string;
}

/** Poll the status of a booked Intent payment. */
export async function checkIntentStatus(params: {
  bookingId: string;
  correlationId: string;
}): Promise<IntentStatusResult> {
  const { signedFieldNames, signature } = sign([
    ['product_code', PRODUCT_CODE],
    ['booking_id', params.bookingId],
    ['correlation_id', params.correlationId],
  ]);

  try {
    const res = await fetch(`${BASE_URL}/api/client/intent/payment/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        product_code: PRODUCT_CODE,
        booking_id: params.bookingId,
        correlation_id: params.correlationId,
        signed_field_names: signedFieldNames,
        signature,
      }),
    });
    const json = await res.json();
    if (!res.ok || !json?.data) {
      return {
        success: false,
        error: json?.error_message ?? json?.message ?? 'Status check failed',
      };
    }
    return {
      success: true,
      status: json.data.status,
      transactionUuid: json.data.transaction_id,
      referenceCode: json.data.reference_code ?? undefined,
    };
  } catch (e) {
    return {
      success: false,
      error: e instanceof Error ? e.message : 'Status check failed',
    };
  }
}
