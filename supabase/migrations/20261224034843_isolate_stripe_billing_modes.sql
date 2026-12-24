-- P0-N, stage one: isolate sandbox identifiers and state without activating live checkout.
-- Existing rows are all sandbox records. No production data is converted to live.
alter table public.vendor_subscriptions add column livemode boolean not null default false;
alter table public.vendor_subscriptions drop constraint vendor_subscriptions_pkey;
alter table public.vendor_subscriptions add primary key (vendor_id, livemode);
alter table public.vendor_subscriptions drop constraint vendor_subscriptions_stripe_subscription_id_key;
alter table public.vendor_subscriptions add unique (stripe_subscription_id, livemode);

alter table public.vendor_checkout_reservations add column livemode boolean not null default false;
alter table public.vendor_checkout_reservations drop constraint vendor_checkout_reservations_pkey;
alter table public.vendor_checkout_reservations add primary key (vendor_id, livemode);

alter table public.stripe_webhook_events add column livemode boolean not null default false;
alter table public.stripe_webhook_events drop constraint stripe_webhook_events_pkey;
alter table public.stripe_webhook_events add primary key (event_id, livemode);

comment on column public.vendor_subscriptions.livemode is 'Stripe mode; every existing record is false (sandbox). Never relabel test subscriptions as paid.';
comment on column public.stripe_webhook_events.livemode is 'Scope event deduplication to the verified Stripe mode.';

-- Current application is still sandbox-only. Its existing paid gates and RPCs
-- must explicitly ignore live records until the separately reviewed launch.
-- P0-N: atomically reconcile a signature-verified test event and its subscription.
-- Lock the listing before checking the current billing record so delayed events
-- cannot race a replacement subscription. Only the backend service role may run.
create or replace function public.reconcile_vendor_stripe_test_event(
  p_event_id text, p_event_created timestamptz, p_vendor_id uuid, p_owner_id uuid,
  p_customer_id text, p_subscription_id text, p_price_id text, p_interval text,
  p_status text, p_cancel boolean, p_period_end timestamptz
) returns text
language plpgsql security invoker set search_path = ''
as $$
declare
  current_subscription public.vendor_subscriptions%rowtype;
begin
  if p_event_id is null or p_event_id !~ '^evt_' or p_event_created is null
    or p_vendor_id is null or p_owner_id is null
    or p_customer_id is null or p_customer_id !~ '^cus_'
    or p_subscription_id is null or p_subscription_id !~ '^sub_'
    or p_price_id is null or p_price_id !~ '^price_'
    or p_interval is null or p_interval not in ('month','year')
    or p_status is null or p_status not in ('incomplete','incomplete_expired','trialing','active','past_due','canceled','unpaid','paused')
    or p_cancel is null
  then raise exception 'Invalid Stripe reconciliation input'; end if;

  insert into public.stripe_webhook_events (event_id, livemode) values (p_event_id, false)
    on conflict (event_id, livemode) do nothing;
  if not found then return 'duplicate'; end if;

  perform 1 from public.vendors
    where id = p_vendor_id and is_claimed and claimed_by = p_owner_id for update;
  if not found then return 'skipped'; end if;

  select * into current_subscription from public.vendor_subscriptions
    where vendor_id = p_vendor_id and livemode = false for update;
  if found then
    if current_subscription.owner_id <> p_owner_id
      or (current_subscription.stripe_customer_id is not null and current_subscription.stripe_customer_id <> p_customer_id)
    then return 'skipped'; end if;

    if current_subscription.last_stripe_event_at > p_event_created then return 'stale'; end if;

    if current_subscription.stripe_subscription_id is not null then
      if current_subscription.stripe_subscription_id <> p_subscription_id then
        -- A brand new charge is permitted only after the previous subscription
        -- is terminal. A late event from that old subscription cannot remove
        -- or replace the new subscription. The customer and owner must match.
        if current_subscription.status not in ('canceled','incomplete_expired')
          or p_status in ('canceled','incomplete_expired')
        then return 'skipped'; end if;
      elsif current_subscription.status in ('canceled','incomplete_expired')
        and p_status not in ('canceled','incomplete_expired')
      then return 'skipped'; end if;
    end if;
  end if;

  insert into public.vendor_subscriptions as existing
    (vendor_id, livemode, owner_id, stripe_customer_id, stripe_subscription_id,
     stripe_price_id, billing_interval, status, cancel_at_period_end,
     current_period_end, last_stripe_event_at, updated_at)
  values
    (p_vendor_id,false,p_owner_id,p_customer_id,p_subscription_id,p_price_id,
     p_interval,p_status,p_cancel,p_period_end,p_event_created,now())
  on conflict (vendor_id, livemode) do update set
    owner_id=excluded.owner_id,
    stripe_customer_id=excluded.stripe_customer_id,
    stripe_subscription_id=excluded.stripe_subscription_id,
    stripe_price_id=excluded.stripe_price_id,
    billing_interval=excluded.billing_interval,
    status=excluded.status,
    cancel_at_period_end=excluded.cancel_at_period_end,
    current_period_end=excluded.current_period_end,
    last_stripe_event_at=excluded.last_stripe_event_at,
    updated_at=excluded.updated_at;
  return 'applied';
end;
$$;
revoke all on function public.reconcile_vendor_stripe_test_event(text,timestamptz,uuid,uuid,text,text,text,text,text,boolean,timestamptz) from public,anon,authenticated;
grant execute on function public.reconcile_vendor_stripe_test_event(text,timestamptz,uuid,uuid,text,text,text,text,text,boolean,timestamptz) to service_role;


CREATE OR REPLACE FUNCTION public.attach_vendor_photo(p_vendor_id uuid, p_owner_id uuid, p_slot integer, p_path text)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  photo_id uuid;
begin
  if p_slot is null or p_slot not between 0 and 17 or p_path is null
    or p_path !~ ('^' || p_vendor_id::text || '/[0-9a-f-]{36}\.(jpg|png|webp)$')
  then return null; end if;

  perform 1 from public.vendors
  where id = p_vendor_id and is_claimed and claimed_by = p_owner_id for update;
  if not found then return null; end if;

  if p_slot <> 0 then
    perform 1 from public.vendor_subscriptions
    where vendor_id = p_vendor_id and owner_id = p_owner_id
      and livemode = false and status = 'active' and nullif(stripe_subscription_id, '') is not null and current_period_end > clock_timestamp() for share;
    if not found then return null; end if;
  end if;

  insert into public.vendor_photos (vendor_id, storage_path, storage_bucket, sort_order)
  values (p_vendor_id, p_path, case when p_slot >= 3 then 'vendor-portfolio' else 'vendor-photos' end, p_slot)
  returning id into photo_id;
  return photo_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.reorder_vendor_portfolio(p_vendor_id uuid, p_owner_id uuid, p_current uuid[], p_order uuid[])
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  current_ids uuid[];
  current_slots integer[];
begin
  -- Serialize reorders for this vendor and hold ownership stable through commit.
  perform 1 from public.vendors
  where id = p_vendor_id and is_claimed and claimed_by = p_owner_id for update;
  if not found then return 'forbidden'; end if;

  perform 1 from public.vendor_subscriptions
  where vendor_id = p_vendor_id and owner_id = p_owner_id
    and livemode = false and status = 'active' and nullif(stripe_subscription_id, '') is not null and current_period_end > clock_timestamp() for share;
  if not found then return 'forbidden'; end if;

  select array_agg(p.id order by p.sort_order), array_agg(p.sort_order order by p.sort_order)
  into current_ids, current_slots
  from (
    select id, sort_order from public.vendor_photos
    where vendor_id = p_vendor_id and sort_order >= 3 for update
  ) p;

  if current_ids is null or current_ids is distinct from p_current
    or p_order is null or cardinality(p_order) <> cardinality(current_ids)
    or not (p_order @> current_ids)
  then return 'conflict'; end if;

  update public.vendor_photos photo
  set sort_order = current_slots[position.ordinality::int]
  from unnest(p_order) with ordinality as position(id, ordinality)
  where photo.id = position.id and photo.vendor_id = p_vendor_id;

  return 'ok';
end;
$function$;

CREATE OR REPLACE FUNCTION public.save_vendor_inquiry_lead(p_vendor uuid, p_owner uuid, p_inquiry uuid, p_stage text, p_notes text, p_follow_up date)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  perform 1 from public.vendors
  where id = p_vendor and claimed_by = p_owner and is_claimed for share;
  if not found then return 'denied'; end if;
  perform 1 from public.vendor_subscriptions
  where vendor_id = p_vendor and owner_id = p_owner and livemode = false and status = 'active'
    and nullif(stripe_subscription_id, '') is not null and current_period_end > clock_timestamp() for share;
  if not found then return 'denied'; end if;
  if not exists (select 1 from public.inquiries where id = p_inquiry and vendor_id = p_vendor)
  then return 'missing'; end if;

  insert into public.vendor_lead_pipeline(inquiry_id, vendor_id, owner_id, stage, notes, follow_up_date)
  values(p_inquiry, p_vendor, p_owner, p_stage, p_notes, p_follow_up)
  on conflict (inquiry_id, owner_id) do update set
    stage = excluded.stage, notes = excluded.notes, follow_up_date = excluded.follow_up_date, updated_at = now();
  return 'ok';
end;
$function$;

CREATE OR REPLACE FUNCTION public.reserve_vendor_checkout(p_vendor_id uuid, p_owner_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  v_token uuid;
begin
  insert into public.vendor_checkout_reservations
    (vendor_id, livemode, owner_id, reservation_token, expires_at, created_at)
  values
    (p_vendor_id, false, p_owner_id, gen_random_uuid(), now() + interval '35 minutes', now())
  on conflict (vendor_id, livemode) do update
    set owner_id = excluded.owner_id,
        reservation_token = excluded.reservation_token,
        expires_at = excluded.expires_at,
        stripe_session_id = null,
        created_at = excluded.created_at
    where public.vendor_checkout_reservations.expires_at <= now()
  returning reservation_token into v_token;
  return v_token; -- null when another unexpired checkout reservation exists
end;
$function$;

CREATE OR REPLACE FUNCTION public.prepare_account_deletion(p_user_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if p_user_id is null then raise exception 'Missing user'; end if;
  if exists(select 1 from public.admin_access where user_id=p_user_id) then
    raise exception 'Staff accounts cannot self-delete';
  end if;

  -- This version can cancel sandbox subscriptions only; fail closed if a real record ever exists.
  if exists (select 1 from public.vendor_subscriptions where owner_id=p_user_id and livemode)
    or exists (select 1 from public.vendor_checkout_reservations where owner_id=p_user_id and livemode)
  then raise exception 'Live billing requires support review'; end if;

  -- Subscription cancellation is performed and checked in the server route
  -- before this transaction. Clear remaining owner references.
  delete from public.vendor_subscriptions where owner_id=p_user_id;
  delete from public.vendor_checkout_reservations where owner_id=p_user_id;
  delete from public.vendor_photos
    where vendor_id in (select id from public.vendors where claimed_by=p_user_id);
  delete from public.vendor_availability
    where updated_by=p_user_id
      or vendor_id in (select id from public.vendors where claimed_by=p_user_id);
  delete from public.vendor_premium_profiles where owner_id=p_user_id
    or vendor_id in (select id from public.vendors where claimed_by=p_user_id);
  delete from public.vendor_lead_pipeline where owner_id=p_user_id
    or vendor_id in (select id from public.vendors where claimed_by=p_user_id);

  update public.vendors set claimed_by=null, is_claimed=false
    where claimed_by=p_user_id;

  -- Preserve legitimate moderation outcomes and third-party reviews but
  -- anonymize the reviewer/admin actor reference.
  update public.reviews set moderated_by=null where moderated_by=p_user_id;
  update public.reviews set response_moderated_by=null where response_moderated_by=p_user_id;
  update public.review_reports set handled_by=null where handled_by=p_user_id;
  update public.vendor_claims set reviewed_by=null where reviewed_by=p_user_id;
  update public.vendor_listing_requests set reviewed_by=null where reviewed_by=p_user_id;

  return true;
end;
$function$;
