-- Preserve existing grants and enforce the paid-through deadline at write time.
create or replace function public.reorder_vendor_portfolio(
  p_vendor_id uuid, p_owner_id uuid, p_current uuid[], p_order uuid[]
) returns text language plpgsql security invoker set search_path = '' as $$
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
    and status = 'active' and nullif(stripe_subscription_id, '') is not null and current_period_end > clock_timestamp() for share;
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
$$;

create or replace function public.attach_vendor_photo(p_vendor_id uuid, p_owner_id uuid, p_slot integer, p_path text)
returns uuid language plpgsql security invoker set search_path = '' as $$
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
      and status = 'active' and nullif(stripe_subscription_id, '') is not null and current_period_end > clock_timestamp() for share;
    if not found then return null; end if;
  end if;

  insert into public.vendor_photos (vendor_id, storage_path, storage_bucket, sort_order)
  values (p_vendor_id, p_path, case when p_slot >= 3 then 'vendor-portfolio' else 'vendor-photos' end, p_slot)
  returning id into photo_id;
  return photo_id;
end;
$$;

create or replace function public.save_vendor_inquiry_lead(
  p_vendor uuid, p_owner uuid, p_inquiry uuid, p_stage text, p_notes text, p_follow_up date
) returns text language plpgsql security invoker set search_path = '' as $$
begin
  perform 1 from public.vendors
  where id = p_vendor and claimed_by = p_owner and is_claimed for share;
  if not found then return 'denied'; end if;
  perform 1 from public.vendor_subscriptions
  where vendor_id = p_vendor and owner_id = p_owner and status = 'active'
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
$$;
