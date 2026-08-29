// NCM (Nepal Can Move) API client for the web app.
//
// Ported from the mobile app's `lib/ncm-helpers.ts`, with two deliberate
// differences:
//   1. `fetch` instead of axios: the web app has no axios dependency.
//   2. The token is read from `NCM_API_TOKEN`, NOT a NEXT_PUBLIC_ variable.
//      On mobile every env var is bundled into the client, but on the web a
//      public token would be readable by anyone viewing source, and it can
//      create real shipments. Every caller here is a server action or route
//      handler, and the non-public var name means a stray client import would
//      simply see `undefined` rather than leak the token.
//
// AUTH PATTERNS (same as mobile; these are NCM's, not ours):
//   - ALL v1 endpoints (GET and POST) → `Token <token>`
//   - v2 endpoints (branches)         → `Bearer <token>`

const NCM_API_BASE_URL =
  process.env.NCM_API_BASE_URL || 'https://demo.nepalcanmove.com/api'

function getNCMToken(): string | undefined {
  const token = process.env.NCM_API_TOKEN
  if (!token) {
    console.warn('⚠️ NCM_API_TOKEN is not set. NCM requests will fail')
  }
  return token
}

export type NCMDeliveryType =
  | 'Door2Door'
  | 'Branch2Door'
  | 'Branch2Branch'
  | 'Door2Branch'

export interface NCMBranch {
  pk: number
  code: string
  name: string
  phone: string
  phone2?: string | null
  branch_type: string
  areas_covered?: string | null
  district_name?: string | null
  province_name?: string | null
  geocode?: string | null
  address?: string | null
  surcharge?: string
}

export interface NCMCreateOrderParams {
  name: string // customer name
  phone: string // customer phone number
  phone2?: string // customer secondary phone
  cod_charge: string // cod amount including delivery
  address: string // general address of customer
  fbranch: string // From branch name
  branch: string // Destination branch name
  package?: string // Package name or type
  vref_id?: string // Vendor reference id
  instruction?: string // Delivery instruction
  delivery_type?: NCMDeliveryType
  weight?: string // Weight in kg
}

export interface NCMOrderResponse {
  Message: string
  orderid: number
  weight: number
  delivery_charge: number
  delivery_type: string
}

export interface NCMShippingRate {
  charge?: number
  [key: string]: unknown
}

interface NCMErrorResponse {
  Error?: Record<string, string[] | string>
  detail?: string
  message?: string
}

export type NCMResult<T> =
  | { success: true; data: T }
  | { success: false; error: string }

/** NCM reports field errors as `{ Error: { phone: ["..."] } }`. Flatten to one line. */
function parseNCMError(body: unknown, fallback: string): string {
  const data = body as NCMErrorResponse | null
  if (data?.Error && typeof data.Error === 'object') {
    const parts = Object.entries(data.Error).map(
      ([key, values]) =>
        `${key}: ${Array.isArray(values) ? values.join(', ') : values}`
    )
    if (parts.length) return parts.join('; ')
  }
  return data?.detail || data?.message || fallback
}

async function ncmRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST'
    auth: 'Token' | 'Bearer'
    body?: unknown
    query?: Record<string, string>
    /** Seconds to cache a GET for. Omit for no caching. */
    revalidate?: number
    fallbackError: string
  }
): Promise<NCMResult<T>> {
  const token = getNCMToken()
  if (!token) {
    return { success: false, error: 'Shipping is not configured. Please try again later.' }
  }

  const url = new URL(`${NCM_API_BASE_URL}${path}`)
  for (const [key, value] of Object.entries(options.query ?? {})) {
    url.searchParams.set(key, value)
  }

  try {
    const response = await fetch(url, {
      method: options.method ?? 'GET',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `${options.auth} ${token}`,
      },
      ...(options.body ? { body: JSON.stringify(options.body) } : {}),
      ...(options.revalidate !== undefined
        ? { next: { revalidate: options.revalidate } }
        : { cache: 'no-store' as const }),
      signal: AbortSignal.timeout(20_000),
    })

    const raw = await response.text()
    let parsed: unknown = null
    try {
      parsed = raw ? JSON.parse(raw) : null
    } catch {
      // NCM occasionally returns an HTML error page; keep `parsed` null.
    }

    if (!response.ok) {
      console.error(`NCM ${options.method ?? 'GET'} ${path} failed`, {
        status: response.status,
        body: raw.slice(0, 500),
      })
      return { success: false, error: parseNCMError(parsed, options.fallbackError) }
    }

    return { success: true, data: parsed as T }
  } catch (error) {
    console.error(`NCM ${options.method ?? 'GET'} ${path} threw`, error)
    return { success: false, error: options.fallbackError }
  }
}

/**
 * Fetch every NCM branch.
 *
 * Cached for an hour: the branch list changes a few times a year, and the
 * donation page renders it on every visit.
 */
export async function fetchNCMBranches(): Promise<NCMResult<NCMBranch[]>> {
  const result = await ncmRequest<NCMBranch[]>('/v2/branches', {
    auth: 'Bearer',
    revalidate: 3600,
    fallbackError: 'Failed to load NCM branches.',
  })

  if (!result.success) return result
  if (!Array.isArray(result.data)) {
    return { success: false, error: 'Unexpected response from NCM branches.' }
  }

  const sorted = [...result.data].sort((a, b) => a.name.localeCompare(b.name))
  return { success: true, data: sorted }
}

/** Create a shipment in NCM. This is not reversible: NCM has no cancel API. */
export async function createNCMOrder(
  params: NCMCreateOrderParams
): Promise<NCMResult<NCMOrderResponse>> {
  return ncmRequest<NCMOrderResponse>('/v1/order/create', {
    method: 'POST',
    auth: 'Token',
    body: params,
    fallbackError: 'Failed to create the NCM shipment.',
  })
}

/** Delivery charge between two branches, used to show donors what we cover. */
export async function getNCMDeliveryCharges(
  creation: string,
  destination: string,
  type: NCMDeliveryType = 'Branch2Branch'
): Promise<NCMResult<NCMShippingRate>> {
  return ncmRequest<NCMShippingRate>('/v1/shipping-rate', {
    auth: 'Token',
    query: { creation, destination, type },
    revalidate: 3600,
    fallbackError: 'Failed to fetch the delivery charge.',
  })
}
