import { NextRequest, NextResponse } from 'next/server';

// ============================================================
// Mobile eSewa Intent — Callback (server-to-server notification)
// ============================================================
// eSewa POSTs here after an Intent transaction settles. Order creation is
// currently driven by the app's status poll (/api/esewa/intent/status), which
// uses the verified status-API contract. This endpoint's job for now is to
// CAPTURE the exact callback payload (its content-type and fields aren't
// documented) so we can wire signature-verified, app-independent order creation
// next. It logs the raw body + best-effort parses and always 200s so eSewa
// doesn't retry.

export async function POST(request: NextRequest) {
  const contentType = request.headers.get('content-type') ?? '(none)';
  let raw = '';
  try {
    raw = await request.text();
  } catch (e) {
    console.error('eSewa Intent callback: failed to read body', e);
  }

  // Best-effort parse for visibility, regardless of how eSewa encodes it.
  let parsed: unknown = null;
  try {
    parsed = JSON.parse(raw);
  } catch {
    try {
      parsed = Object.fromEntries(new URLSearchParams(raw));
    } catch {
      parsed = null;
    }
  }

  console.log('eSewa Intent callback received', {
    contentType,
    raw,
    parsed,
    query: Object.fromEntries(request.nextUrl.searchParams),
  });

  return NextResponse.json({ received: true });
}

// Some gateways probe the callback with GET; accept it so logs capture that too.
export async function GET(request: NextRequest) {
  console.log('eSewa Intent callback GET', {
    query: Object.fromEntries(request.nextUrl.searchParams),
  });
  return NextResponse.json({ received: true });
}
