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

  insert into public.stripe_webhook_events (event_id) values (p_event_id)
    on conflict (event_id) do nothing;
  if not found then return 'duplicate'; end if;

  perform 1 from public.vendors
    where id = p_vendor_id and is_claimed and claimed_by = p_owner_id for update;
  if not found then return 'skipped'; end if;

  select * into current_subscription from public.vendor_subscriptions
    where vendor_id = p_vendor_id for update;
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
    (vendor_id, owner_id, stripe_customer_id, stripe_subscription_id,
     stripe_price_id, billing_interval, status, cancel_at_period_end,
     current_period_end, last_stripe_event_at, updated_at)
  values
    (p_vendor_id,p_owner_id,p_customer_id,p_subscription_id,p_price_id,
     p_interval,p_status,p_cancel,p_period_end,p_event_created,now())
  on conflict (vendor_id) do update set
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
