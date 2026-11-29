import { after, NextRequest, NextResponse } from 'next/server';
import { sendPushNotification } from '@/lib/expo-push';
import { createServiceRoleClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

// ============================================================
// Push for notifications written by the database
// ============================================================
// Make-an-offer notifications (mobile migrations 067/068) are inserted into
// `notifications` by SECURITY DEFINER RPCs and triggers, which cannot send a
// push themselves. A Supabase Database Webhook on that table calls this route,
// and it sends the push through the same Expo sender the order flow uses.
//
// Only `price_offer_*` types push. Other DB-created notifications have never
// pushed and must not suddenly start; anything the website inserts itself
// (e.g. `new_order`) has already been pushed by the code that inserted it.
//
// Setup (Supabase dashboard -> Database -> Webhooks):
//   Table:  notifications       (events: INSERT)
//   Type:   HTTP Request -> POST
//   URL:    https://www.thriftverse.shop/api/push/notification
//   Header: x-webhook-secret: $PUSH_WEBHOOK_SECRET

interface NotificationRecord {
  id?: string;
  user_id?: string;
  type?: string;
  title?: string;
  body?: string;
  data?: Record<string, unknown> | null;
}

interface SupabaseWebhookPayload {
  type?: 'INSERT' | 'UPDATE' | 'DELETE';
  table?: string;
  record?: NotificationRecord | null;
}

const PUSHED_TYPE_PREFIX = 'price_offer_';

/** Expo push `data` is string-only; drop nulls and stringify the rest. */
function toPushData(record: NotificationRecord): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(record.data ?? {})) {
    if (value == null) continue;
    out[key] = typeof value === 'string' ? value : JSON.stringify(value);
  }
  if (record.id) out.notification_id = record.id;
  if (record.type) out.type = record.type;
  return out;
}

async function pushToUser(record: NotificationRecord): Promise<void> {
  try {
    const supabase = createServiceRoleClient();
    const { data: profile, error } = await supabase
      .from('profiles')
      .select('expo_push_tokens, config')
      .eq('id', record.user_id)
      .maybeSingle();

    if (error) {
      console.error('push/notification: profile lookup failed', error);
      return;
    }

    // Same rules as the new-order push in actions/orders.ts: a muted user
    // still gets the in-app row (already inserted), just no push.
    if (profile?.config?.notifications_muted) return;
    const tokens: string[] = profile?.expo_push_tokens ?? [];
    if (tokens.length === 0) return;

    await sendPushNotification({
      to: tokens,
      title: record.title || 'Thriftverse',
      body: record.body ?? '',
      // `href` (e.g. /offers/<id>) is what the app's tap handler opens.
      data: toPushData(record),
      channelId: 'default',
    });
  } catch (error) {
    console.error('push/notification: send failed', error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const expected = process.env.PUSH_WEBHOOK_SECRET;
    if (!expected) {
      console.error('PUSH_WEBHOOK_SECRET is not set; refusing to push');
      return NextResponse.json(
        { error: 'Push webhook is not configured' },
        { status: 503 }
      );
    }
    if (request.headers.get('x-webhook-secret') !== expected) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    let payload: SupabaseWebhookPayload;
    try {
      payload = (await request.json()) as SupabaseWebhookPayload;
    } catch {
      return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
    }

    const record = payload.record;
    if (
      payload.type !== 'INSERT' ||
      (payload.table && payload.table !== 'notifications') ||
      !record?.user_id ||
      !record.type?.startsWith(PUSHED_TYPE_PREFIX)
    ) {
      return NextResponse.json({ ok: true, pushed: false });
    }

    // Answer the webhook straight away (pg_net's default timeout is short);
    // the profile read and the Expo call run after the response is sent.
    after(() => pushToUser(record));

    return NextResponse.json({ ok: true, pushed: true });
  } catch (error) {
    console.error('push/notification: unexpected error', error);
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
