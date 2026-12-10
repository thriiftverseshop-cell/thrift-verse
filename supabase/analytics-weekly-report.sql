-- =====================================================
-- Weekly analytics report — "Thriftverse Mobile App Analytics Tracking"
-- =====================================================
-- Read-only queries over public.analytics_events (migration 083). Run them
-- one at a time in the Supabase SQL editor; each stands alone.
--
-- The week is the last FULL Monday–Sunday in Nepal time. To report on
-- another week, change the `w` line at the top of a query, e.g.
--   select timestamptz '2026-12-01 00:00+05:45' as start, timestamptz '2026-12-08 00:00+05:45' as stop
--
-- Event names are the ones the app stores (lib/analytics/events.ts; the
-- doc's names via REPORT_NAMES): search_performed, wishlist_added,
-- purchase_completed, onboarding_completed, seller_onboarding_completed,
-- listing_edit_completed, seller_order_fulfilled …
--
-- People are counted by user_id when signed in, else by anonymous_id (one
-- per install), so a guest who later signs in can count twice in a week.
-- Purchases: the app sends each order once, but the backend `orders` table
-- is the source of truth for money — query H compares the two.
-- =====================================================


-- A1. Active users this week vs the week before, by role
with w as (
  select date_trunc('week', now() at time zone 'Asia/Kathmandu') at time zone 'Asia/Kathmandu' - interval '7 days' as start,
         date_trunc('week', now() at time zone 'Asia/Kathmandu') at time zone 'Asia/Kathmandu' as stop
)
select
  case when e.created_at >= w.start then 'this week' else 'week before' end as week,
  coalesce(e.active_role, 'unknown') as active_role,
  count(distinct coalesce(e.user_id::text, e.anonymous_id)) as people,
  count(distinct e.user_id) as signed_in,
  count(distinct e.session_id) as sessions,
  count(*) filter (where e.event_name = 'app_open') as app_opens
from public.analytics_events e, w
where e.created_at >= w.start - interval '7 days' and e.created_at < w.stop
group by 1, 2
order by 1 desc, people desc;


-- A2. Platform and app version split (spot users stuck on old builds)
with w as (
  select date_trunc('week', now() at time zone 'Asia/Kathmandu') at time zone 'Asia/Kathmandu' - interval '7 days' as start,
         date_trunc('week', now() at time zone 'Asia/Kathmandu') at time zone 'Asia/Kathmandu' as stop
)
select e.platform, e.app_version,
       count(distinct coalesce(e.user_id::text, e.anonymous_id)) as people,
       count(*) as events
from public.analytics_events e, w
where e.created_at >= w.start and e.created_at < w.stop
group by 1, 2
order by people desc;


-- A3. Most viewed screens and the screen people came from
with w as (
  select date_trunc('week', now() at time zone 'Asia/Kathmandu') at time zone 'Asia/Kathmandu' - interval '7 days' as start,
         date_trunc('week', now() at time zone 'Asia/Kathmandu') at time zone 'Asia/Kathmandu' as stop
)
select e.params->>'screen' as screen,
       count(*) as views,
       count(distinct coalesce(e.user_id::text, e.anonymous_id)) as people,
       mode() within group (order by e.params->>'previous_screen') as usually_from
from public.analytics_events e, w
where e.event_name = 'screen_view' and e.created_at >= w.start and e.created_at < w.stop
group by 1
order by views desc
limit 30;


-- A4. Role switches (influencer Buyer/Seller view, closet → store, influencer approved)
with w as (
  select date_trunc('week', now() at time zone 'Asia/Kathmandu') at time zone 'Asia/Kathmandu' - interval '7 days' as start,
         date_trunc('week', now() at time zone 'Asia/Kathmandu') at time zone 'Asia/Kathmandu' as stop
)
select e.event_name, e.params->>'previous_role' as previous_role,
       coalesce(e.params->>'new_role', e.params->>'role') as new_role,
       count(*) as times, count(distinct e.user_id) as users
from public.analytics_events e, w
where e.event_name in ('user_role_selected', 'user_role_changed')
  and e.created_at >= w.start and e.created_at < w.stop
group by 1, 2, 3
order by times desc;


-- B1. Top search terms, with how often they found nothing
with w as (
  select date_trunc('week', now() at time zone 'Asia/Kathmandu') at time zone 'Asia/Kathmandu' - interval '7 days' as start,
         date_trunc('week', now() at time zone 'Asia/Kathmandu') at time zone 'Asia/Kathmandu' as stop
)
select e.params->>'search_term' as search_term,
       count(*) as searches,
       count(distinct coalesce(e.user_id::text, e.anonymous_id)) as people,
       round(avg((e.params->>'result_count')::numeric), 1) as avg_results,
       count(*) filter (where (e.params->>'result_count')::numeric = 0) as zero_result_searches
from public.analytics_events e, w
where e.event_name = 'search_performed' and e.created_at >= w.start and e.created_at < w.stop
group by 1
order by searches desc
limit 50;


-- B2. Searches with no results — demand we don't have stock for
with w as (
  select date_trunc('week', now() at time zone 'Asia/Kathmandu') at time zone 'Asia/Kathmandu' - interval '7 days' as start,
         date_trunc('week', now() at time zone 'Asia/Kathmandu') at time zone 'Asia/Kathmandu' as stop
)
select e.params->>'search_term' as search_term, e.params->>'search_scope' as scope,
       count(*) as searches,
       count(distinct coalesce(e.user_id::text, e.anonymous_id)) as people
from public.analytics_events e, w
where e.event_name = 'search_no_results' and e.created_at >= w.start and e.created_at < w.stop
group by 1, 2
order by searches desc
limit 50;


-- B3. Search quality: searches, clicks on a result, refinements, click position
with w as (
  select date_trunc('week', now() at time zone 'Asia/Kathmandu') at time zone 'Asia/Kathmandu' - interval '7 days' as start,
         date_trunc('week', now() at time zone 'Asia/Kathmandu') at time zone 'Asia/Kathmandu' as stop
)
select
  count(*) filter (where e.event_name = 'search_performed') as searches,
  count(*) filter (where e.event_name = 'search_no_results') as no_results,
  count(*) filter (where e.event_name = 'search_result_selected') as results_opened,
  count(*) filter (where e.event_name = 'search_refined') as refined,
  round(avg((e.params->>'result_position')::numeric) filter (where e.event_name = 'search_result_selected'), 1) as avg_position_opened
from public.analytics_events e, w
where e.created_at >= w.start and e.created_at < w.stop;


-- B4. Filters and sorts people use, and how much they narrow results
with w as (
  select date_trunc('week', now() at time zone 'Asia/Kathmandu') at time zone 'Asia/Kathmandu' - interval '7 days' as start,
         date_trunc('week', now() at time zone 'Asia/Kathmandu') at time zone 'Asia/Kathmandu' as stop
)
select e.event_name,
       coalesce(e.params->>'filter_name', 'sort') as filter_name,
       coalesce(e.params->>'filter_value', e.params->>'sort_option') as value,
       count(*) as times,
       round(avg((e.params->>'results_before')::numeric)) as avg_results_before,
       round(avg((e.params->>'results_after')::numeric)) as avg_results_after
from public.analytics_events e, w
where e.event_name in ('filter_applied', 'filter_cleared', 'sort_selected', 'district_selected', 'category_selected')
  and e.created_at >= w.start and e.created_at < w.stop
group by 1, 2, 3
order by times desc
limit 60;


-- C1. Product demand by category: views, saves, shares, buy-now taps, purchases
with w as (
  select date_trunc('week', now() at time zone 'Asia/Kathmandu') at time zone 'Asia/Kathmandu' - interval '7 days' as start,
         date_trunc('week', now() at time zone 'Asia/Kathmandu') at time zone 'Asia/Kathmandu' as stop
)
select coalesce(e.params->>'category', 'unknown') as category,
       count(*) filter (where e.event_name = 'product_viewed') as views,
       count(*) filter (where e.event_name = 'wishlist_added') as saves,
       count(*) filter (where e.event_name = 'product_shared') as shares,
       count(*) filter (where e.event_name = 'buy_now') as buy_now_taps,
       count(*) filter (where e.event_name = 'purchase_completed') as purchases
from public.analytics_events e, w
where e.event_name in ('product_viewed', 'wishlist_added', 'product_shared', 'buy_now', 'purchase_completed')
  and e.created_at >= w.start and e.created_at < w.stop
group by 1
order by views desc;


-- C2. Most viewed products and brands
with w as (
  select date_trunc('week', now() at time zone 'Asia/Kathmandu') at time zone 'Asia/Kathmandu' - interval '7 days' as start,
         date_trunc('week', now() at time zone 'Asia/Kathmandu') at time zone 'Asia/Kathmandu' as stop
)
select e.params->>'item_id' as item_id,
       max(e.params->>'item_name') as item_name,
       max(e.params->>'brand') as brand,
       max((e.params->>'price')::numeric) as price,
       count(*) as views,
       count(distinct coalesce(e.user_id::text, e.anonymous_id)) as people,
       mode() within group (order by e.params->>'source') as usually_from
from public.analytics_events e, w
where e.event_name = 'product_viewed' and e.created_at >= w.start and e.created_at < w.stop
group by 1
order by views desc
limit 30;


-- D1. Buyer funnel this week (people who reached each step)
with w as (
  select date_trunc('week', now() at time zone 'Asia/Kathmandu') at time zone 'Asia/Kathmandu' - interval '7 days' as start,
         date_trunc('week', now() at time zone 'Asia/Kathmandu') at time zone 'Asia/Kathmandu' as stop
),
steps(step, name) as (
  values (1, 'product_viewed'), (2, 'wishlist_added'), (3, 'buy_now'), (4, 'checkout_started'),
         (5, 'payment_started'), (6, 'purchase_completed')
)
select s.step, s.name,
       count(distinct coalesce(e.user_id::text, e.anonymous_id)) as people,
       count(e.id) as events
from steps s
cross join w
left join public.analytics_events e
  on e.event_name = s.name and e.created_at >= w.start and e.created_at < w.stop
group by s.step, s.name
order by s.step;


-- D2. Purchases and failures by payment method
with w as (
  select date_trunc('week', now() at time zone 'Asia/Kathmandu') at time zone 'Asia/Kathmandu' - interval '7 days' as start,
         date_trunc('week', now() at time zone 'Asia/Kathmandu') at time zone 'Asia/Kathmandu' as stop
)
select coalesce(e.params->>'payment_method', 'unknown') as payment_method,
       count(*) filter (where e.event_name = 'purchase_completed') as purchases,
       sum((e.params->>'value')::numeric) filter (where e.event_name = 'purchase_completed') as value_npr,
       count(*) filter (where e.event_name = 'payment_failed') as payment_failed,
       count(*) filter (where e.event_name = 'payment_cancelled') as payment_cancelled,
       count(*) filter (where e.event_name = 'checkout_failed') as checkout_failed
from public.analytics_events e, w
where e.event_name in ('purchase_completed', 'payment_failed', 'payment_cancelled', 'checkout_failed')
  and e.created_at >= w.start and e.created_at < w.stop
group by 1
order by purchases desc;


-- D3. Why checkouts and payments fail
with w as (
  select date_trunc('week', now() at time zone 'Asia/Kathmandu') at time zone 'Asia/Kathmandu' - interval '7 days' as start,
         date_trunc('week', now() at time zone 'Asia/Kathmandu') at time zone 'Asia/Kathmandu' as stop
)
select e.event_name, e.params->>'payment_method' as payment_method,
       coalesce(e.params->>'error_code', e.params->>'error_category', 'unknown') as reason,
       count(*) as times, count(distinct coalesce(e.user_id::text, e.anonymous_id)) as people
from public.analytics_events e, w
where e.event_name in ('checkout_failed', 'payment_failed')
  and e.created_at >= w.start and e.created_at < w.stop
group by 1, 2, 3
order by times desc;


-- E1. Seller activity: onboarding, listings, edits, stock, orders
with w as (
  select date_trunc('week', now() at time zone 'Asia/Kathmandu') at time zone 'Asia/Kathmandu' - interval '7 days' as start,
         date_trunc('week', now() at time zone 'Asia/Kathmandu') at time zone 'Asia/Kathmandu' as stop
)
select e.event_name,
       count(*) filter (where e.created_at >= w.start) as this_week,
       count(*) filter (where e.created_at < w.start) as week_before,
       count(distinct e.user_id) filter (where e.created_at >= w.start) as sellers_this_week
from public.analytics_events e, w
where e.event_name in ('seller_onboarding_started', 'seller_onboarding_completed', 'listing_started',
                       'listing_published', 'listing_edit_started', 'listing_edit_completed',
                       'inventory_updated', 'listing_deleted', 'seller_order_received',
                       'seller_order_opened', 'seller_order_fulfilled')
  and e.created_at >= w.start - interval '7 days' and e.created_at < w.stop
group by 1
order by 1;


-- E2. Onboarding: how many finish and how long it takes (signup and seller setup)
with w as (
  select date_trunc('week', now() at time zone 'Asia/Kathmandu') at time zone 'Asia/Kathmandu' - interval '7 days' as start,
         date_trunc('week', now() at time zone 'Asia/Kathmandu') at time zone 'Asia/Kathmandu' as stop
)
select e.event_name, coalesce(e.params->>'entry_source', e.params->>'method', e.params->>'account_type') as how,
       count(*) as times,
       round(percentile_cont(0.5) within group (order by (e.params->>'duration_sec')::numeric)::numeric) as median_seconds
from public.analytics_events e, w
where e.event_name in ('onboarding_started', 'onboarding_completed', 'sign_up',
                       'seller_onboarding_started', 'seller_onboarding_completed')
  and e.created_at >= w.start and e.created_at < w.stop
group by 1, 2
order by 1, times desc;


-- F1. Influencers: link clicks, purchases they brought, shares
with w as (
  select date_trunc('week', now() at time zone 'Asia/Kathmandu') at time zone 'Asia/Kathmandu' - interval '7 days' as start,
         date_trunc('week', now() at time zone 'Asia/Kathmandu') at time zone 'Asia/Kathmandu' as stop
)
select e.params->>'creator_id' as creator_id,
       p.username,
       count(*) filter (where e.event_name = 'referral_link_clicked') as link_clicks,
       count(*) filter (where e.event_name = 'referral_purchase') as purchases,
       sum((e.params->>'value')::numeric) filter (where e.event_name = 'referral_purchase') as purchase_value_npr,
       count(*) filter (where e.event_name in ('product_shared', 'store_shared', 'reel_shared')) as shares
from public.analytics_events e
cross join w
left join public.profiles p on p.id::text = e.params->>'creator_id'
where e.params ? 'creator_id'
  and e.event_name in ('referral_link_clicked', 'referral_purchase', 'product_shared', 'store_shared', 'reel_shared')
  and e.created_at >= w.start and e.created_at < w.stop
group by 1, 2
order by purchases desc, link_clicks desc;


-- G1. Failed requests by endpoint (app-side errors the team should look at)
with w as (
  select date_trunc('week', now() at time zone 'Asia/Kathmandu') at time zone 'Asia/Kathmandu' - interval '7 days' as start,
         date_trunc('week', now() at time zone 'Asia/Kathmandu') at time zone 'Asia/Kathmandu' as stop
)
select e.params->>'endpoint' as endpoint, e.params->>'status_code' as status,
       e.params->>'error_category' as category,
       count(*) as failures,
       count(distinct coalesce(e.user_id::text, e.anonymous_id)) as people,
       string_agg(distinct e.app_version, ', ') as app_versions
from public.analytics_events e, w
where e.event_name in ('api_failed', 'upload_failed', 'error_shown')
  and e.created_at >= w.start and e.created_at < w.stop
group by 1, 2, 3
order by failures desc
limit 40;


-- H1. Do app purchases match backend orders? (per day)
-- app_orders: distinct order ids the app reported; db_orders: orders created
-- in the backend. A big gap means events are being lost (or orders placed on
-- the website, which doesn't send these events).
with w as (
  select date_trunc('week', now() at time zone 'Asia/Kathmandu') at time zone 'Asia/Kathmandu' - interval '7 days' as start,
         date_trunc('week', now() at time zone 'Asia/Kathmandu') at time zone 'Asia/Kathmandu' as stop
),
app as (
  select (e.created_at at time zone 'Asia/Kathmandu')::date as day,
         count(distinct e.params->>'transaction_id') as app_orders,
         count(*) as app_events
  from public.analytics_events e, w
  where e.event_name = 'purchase_completed' and e.created_at >= w.start and e.created_at < w.stop
  group by 1
),
db as (
  select (o.created_at at time zone 'Asia/Kathmandu')::date as day, count(*) as db_orders
  from public.orders o, w
  where o.created_at >= w.start and o.created_at < w.stop
  group by 1
)
select coalesce(app.day, db.day) as day,
       coalesce(app.app_orders, 0) as app_orders,
       coalesce(app.app_events, 0) as app_events,
       coalesce(db.db_orders, 0) as db_orders
from app full join db on db.day = app.day
order by 1;
