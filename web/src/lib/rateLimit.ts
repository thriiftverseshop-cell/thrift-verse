import type { NextRequest } from 'next/server'

/**
 * Per-IP fixed-window rate limiter for the ONNX inference routes.
 *
 * Scope, stated plainly: this counter lives in the function instance's memory.
 * Fluid reuses instances, so it does catch the case that actually matters here
 * - one client hammering the endpoint in a loop - but it is NOT a distributed
 * limit. Traffic spread across instances gets a separate budget per instance,
 * and a scale-to-zero resets the window. A shared store (Redis/Upstash) is the
 * real fix if abuse ever shows up in the logs.
 *
 * It is here because /api/thrift-buddy and /api/search/semantic each load a
 * ~23MB model and run inference in-process. Unlike a normal route, the cost of
 * an unwanted request is measured in CPU-seconds, so even a leaky ceiling is
 * worth having.
 */

type Window = { count: number; resetAt: number }

const windows = new Map<string, Window>()

/** Bound the map so a spray of spoofed IPs cannot grow it without limit. */
const MAX_TRACKED_KEYS = 10_000

function sweep(now: number) {
  for (const [key, window] of windows) {
    if (window.resetAt <= now) windows.delete(key)
  }
}

/**
 * Vercel sets x-forwarded-for; the client-controlled portion is the first
 * entry, so this is a best-effort identifier, not an authenticated one.
 */
export function clientKey(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for')
  if (forwarded) return forwarded.split(',')[0].trim()
  return request.headers.get('x-real-ip') ?? 'unknown'
}

export interface RateLimitResult {
  ok: boolean
  /** Seconds until the window resets - sent as Retry-After on a 429. */
  retryAfter: number
}

export function rateLimit(
  key: string,
  { limit, windowMs }: { limit: number; windowMs: number }
): RateLimitResult {
  const now = Date.now()
  const existing = windows.get(key)

  if (!existing || existing.resetAt <= now) {
    if (windows.size >= MAX_TRACKED_KEYS) sweep(now)
    windows.set(key, { count: 1, resetAt: now + windowMs })
    return { ok: true, retryAfter: 0 }
  }

  existing.count += 1
  if (existing.count > limit) {
    return { ok: false, retryAfter: Math.ceil((existing.resetAt - now) / 1000) }
  }
  return { ok: true, retryAfter: 0 }
}
