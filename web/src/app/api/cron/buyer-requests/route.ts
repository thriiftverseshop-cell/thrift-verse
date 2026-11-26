import { FROM_EMAIL, resend } from '@/lib/email/client';
import {
  LIVE_STATUSES,
  MAX_RENEWALS,
  REMINDER_LEAD_HOURS,
  RETENTION_DAYS,
} from '@/lib/buyer-requests';
import { SITE_URL } from '@/lib/seo/site';
import { createServiceRoleClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';

/**
 * Daily upkeep for buyer requests:
 *  1. expire live requests past expires_at (public views also filter on the
 *     date, so a late run never shows a stale request),
 *  2. email a "still looking?" nudge ~24h before expiry (only to buyers who
 *     left an email; WhatsApp nudges are manual from the admin list),
 *  3. anonymise contact details RETENTION_DAYS after a request ends.
 *
 * Auth matches the other cron routes: ?secret= or Authorization: Bearer.
 * Schedule it once a day (Vercel cron or any external pinger).
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const REMINDER_BATCH = 50;
const ANON_BATCH = 200;

function isAuthorized(request: NextRequest): boolean {
  const secret = request.nextUrl.searchParams.get('secret');
  if (secret && secret === process.env.NCM_WEBHOOK_SECRET) return true;

  const auth = request.headers.get('authorization');
  return Boolean(
    auth && process.env.CRON_SECRET && auth === `Bearer ${process.env.CRON_SECRET}`
  );
}

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

async function handle(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = createServiceRoleClient();
  const now = new Date();
  const nowIso = now.toISOString();
  const summary = { expired: 0, reminded: 0, anonymised: 0 };

  // 1. Expire
  const { data: expired, error: expireError } = await supabase
    .from('buyer_requests')
    .update({ status: 'expired' })
    .in('status', [...LIVE_STATUSES])
    .lt('expires_at', nowIso)
    .select('id');
  if (expireError) console.error('buyer-requests cron: expire failed', expireError);
  summary.expired = expired?.length ?? 0;

  // 2. Nudge
  const windowEnd = new Date(now.getTime() + REMINDER_LEAD_HOURS * 60 * 60 * 1000).toISOString();
  const { data: due, error: dueError } = await supabase
    .from('buyer_requests')
    .select('id, title, email, buyer_name, manage_token, expires_at, renew_count')
    .in('status', ['open', 'contacted', 'sourcing'])
    .is('reminder_sent_at', null)
    .not('email', 'is', null)
    .gt('expires_at', nowIso)
    .lte('expires_at', windowEnd)
    .limit(REMINDER_BATCH);
  if (dueError) console.error('buyer-requests cron: reminder query failed', dueError);

  for (const row of due ?? []) {
    try {
      const link = `${SITE_URL}/request/manage/${row.manage_token}`;
      const canRenew = row.renew_count < MAX_RENEWALS;
      await resend.emails.send({
        from: FROM_EMAIL,
        to: row.email as string,
        subject: 'Still looking? Your Thriftverse request ends soon',
        html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;color:#2B211C">
          <p>Hi ${escapeHtml(row.buyer_name)},</p>
          <p>Your request for <b>${escapeHtml(row.title)}</b> closes tomorrow.</p>
          <p>${
            canRenew
              ? 'Still want it? Keep it open and we will keep looking.'
              : 'You can close it, or post a new request if you are still looking.'
          }</p>
          <p><a href="${link}" style="background:#2B211C;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;display:inline-block">Manage my request</a></p>
          <p style="color:#6b6b6b;font-size:13px">Thriftverse</p></div>`,
      });
      await supabase
        .from('buyer_requests')
        .update({ reminder_sent_at: nowIso })
        .eq('id', row.id);
      summary.reminded += 1;
    } catch (error) {
      // Left unmarked so tomorrow's run tries again.
      console.error('buyer-requests cron: reminder failed', row.id, error);
    }
  }

  // 3. Retention: wipe contact details long after the request ended.
  const cutoff = new Date(now.getTime() - RETENTION_DAYS * DAY_MS).toISOString();
  const wipe = {
    buyer_name: 'Removed',
    whatsapp_phone: '+9770000000000',
    email: null,
    city: null,
    user_id: null,
    image_urls: [] as string[],
    anonymised_at: nowIso,
  };
  const endedByExpiry = await supabase
    .from('buyer_requests')
    .update(wipe)
    .is('anonymised_at', null)
    .eq('status', 'expired')
    .lt('expires_at', cutoff)
    .select('id')
    .limit(ANON_BATCH);
  const endedByClose = await supabase
    .from('buyer_requests')
    .update(wipe)
    .is('anonymised_at', null)
    .in('status', ['closed', 'fulfilled', 'removed'])
    .lt('updated_at', cutoff)
    .select('id')
    .limit(ANON_BATCH);
  summary.anonymised = (endedByExpiry.data?.length ?? 0) + (endedByClose.data?.length ?? 0);

  console.log('buyer-requests cron:', summary);
  return NextResponse.json({ success: true, ...summary });
}

export async function GET(request: NextRequest) {
  return handle(request);
}

export async function POST(request: NextRequest) {
  return handle(request);
}
