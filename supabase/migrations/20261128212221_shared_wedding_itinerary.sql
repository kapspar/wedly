alter table public.wedding_events
  add column event_end_time time,
  add column guest_visible boolean not null default false,
  add column itinerary_revision integer not null default 0,
  add constraint itinerary_end_requires_start check (event_end_time is null or event_time is not null);

create function public.bump_itinerary_revision()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  new.itinerary_revision := old.itinerary_revision + 1;
  return new;
end;
$$;
create trigger bump_itinerary_revision before update on public.wedding_events
for each row execute function public.bump_itinerary_revision();
revoke execute on function public.bump_itinerary_revision() from public, anon, authenticated;

create table public.wedding_itinerary_links (
  wedding_id uuid primary key references public.weddings(id) on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  expires_at timestamptz not null
);
alter table public.wedding_itinerary_links enable row level security;
revoke all on public.wedding_itinerary_links from public, anon, authenticated;

create function public.get_itinerary_link(p_wedding uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select l.token from public.wedding_itinerary_links l
  where l.wedding_id = p_wedding and l.expires_at > now()
    and auth.uid() is not null
    and (
      public.is_wedding_member(p_wedding)
      or exists(select 1 from public.weddings w where w.id=p_wedding and w.couple_id=auth.uid())
    )
$$;
revoke all on function public.get_itinerary_link(uuid) from public, anon, authenticated;
grant execute on function public.get_itinerary_link(uuid) to authenticated;

create function public.create_itinerary_link(p_wedding uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare result uuid;
begin
  if auth.uid() is null or not exists(
    select 1 from public.weddings w where w.id=p_wedding and w.couple_id=auth.uid()
  ) then return null; end if;

  insert into public.wedding_itinerary_links as l (wedding_id, expires_at)
  values(p_wedding, now() + interval '30 days')
  on conflict(wedding_id) do update set
    token = case when l.expires_at > now() then l.token else excluded.token end,
    expires_at = case when l.expires_at > now() then l.expires_at else excluded.expires_at end
  returning token into result;
  return result;
end;
$$;
revoke all on function public.create_itinerary_link(uuid) from public, anon, authenticated;
grant execute on function public.create_itinerary_link(uuid) to authenticated;

create function public.revoke_itinerary_link(p_wedding uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists(
    select 1 from public.weddings w where w.id=p_wedding and w.couple_id=auth.uid()
  ) then return false; end if;
  delete from public.wedding_itinerary_links where wedding_id=p_wedding;
  return true;
end;
$$;
revoke all on function public.revoke_itinerary_link(uuid) from public, anon, authenticated;
grant execute on function public.revoke_itinerary_link(uuid) to authenticated;

-- The capability returns only opted-in schedule fields and never returns IDs or private notes.
create function public.get_shared_itinerary(p_token uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce((
    select jsonb_agg(jsonb_build_object(
      'event_type', e.event_type, 'custom_label', e.custom_label, 'event_date', e.event_date,
      'event_time', e.event_time, 'event_end_time', e.event_end_time, 'venue_name', e.venue_name
    ) order by e.event_date nulls last, e.event_time nulls last, e.sort_order, e.id)
    from public.wedding_events e where e.wedding_id=l.wedding_id and e.guest_visible
  ), '[]'::jsonb)
  from public.wedding_itinerary_links l where l.token = p_token and l.expires_at > now()
$$;
revoke all on function public.get_shared_itinerary(uuid) from public, anon, authenticated;
grant execute on function public.get_shared_itinerary(uuid) to anon, authenticated;
