-- Approved P0-G research evidence. Vendor-reported experience is stored separately.
create table public.vendor_tradition_research (
  vendor_id uuid not null references public.vendors(id) on delete cascade,
  tradition text not null check (tradition in ('tamil-hindu', 'tamil-catholic', 'tamil-christian')),
  evidence_url text not null check (evidence_url like 'https://%'),
  evidence_note text not null check (length(btrim(evidence_note)) > 0),
  primary key (vendor_id, tradition)
);

alter table public.vendor_tradition_research enable row level security;
revoke all on public.vendor_tradition_research from public, anon, authenticated;
grant select on public.vendor_tradition_research to anon, authenticated;

create policy "Read research for published listings"
on public.vendor_tradition_research for select to anon, authenticated
using (exists (
  select 1 from public.vendors v
  where v.id = vendor_id and v.is_published
));

create temporary table p0g_reviewed_evidence (
  vendor_id uuid not null,
  expected_slug text not null,
  tradition text not null,
  evidence_url text not null,
  evidence_note text not null,
  primary key (vendor_id, tradition)
) on commit drop;

insert into p0g_reviewed_evidence values
('071caf56-bbde-415e-8c2e-670f5b9663a7', 'impressions-by-annuj', 'tamil-hindu',
 'https://www.impressionsbyannuj.com/blog/2018/3/21/shironisha-mithun-tamil-hindu-wedding-toronto-canada',
 'The studio documents its photography coverage of an explicitly identified Tamil Hindu wedding.'),
('3a62f7e5-16cd-4794-8c9b-a0a0427cf6a9', 'geethams-event-decor', 'tamil-hindu',
 'https://www.impressionsbyannuj.com/blog/category/Tamil%2BHindu%2BWedding',
 'The photographer credits Geethams Event Decor Inc. for reception decor at a documented Tamil Hindu wedding. The evidence covers the reception.'),
('c609878b-4454-461f-874b-40dd048a8f47', 'ramya-j-images', 'tamil-hindu',
 'https://www.ramyajimages.ca/blog/vithusha-trishal-tamil-hindu-wedding-hindu-temple-society-canada-richmond-hill',
 'The photographer documents her coverage of an explicitly identified Tamil Hindu wedding at the Hindu Temple Society of Canada.'),
('ee29f3d0-48fb-418a-9f82-61ba7aca5ea9', 'purohit-surendharan-ravi-purohitam', 'tamil-hindu',
 'https://purohitam.ca/',
 'The officiant explicitly offers complete Hindu wedding rites customized to Tamil traditions.'),
('812d1f35-aec3-484d-8a1d-55d2e1379000', 'sde-weddings', 'tamil-hindu',
 'https://sdeweddings.com/toronto-tamil-christian-wedding-2-day-wedding-celebration/',
 'The studio documents covering the Tamil Hindu temple ceremony of a two-day interfaith wedding.'),
('812d1f35-aec3-484d-8a1d-55d2e1379000', 'sde-weddings', 'tamil-catholic',
 'https://sdeweddings.com/toronto-tamil-christian-wedding-2-day-wedding-celebration/',
 'The studio documents covering the Catholic parish ceremony of the same Tamil and Catholic interfaith wedding.');

do $$
begin
  if exists (
    select 1 from p0g_reviewed_evidence e
    left join public.vendors v
      on v.id = e.vendor_id and v.slug = e.expected_slug and v.is_published
    where v.id is null
  ) then
    raise exception 'A reviewed vendor is missing, unpublished, or has changed slug';
  end if;
end;
$$;

insert into public.vendor_tradition_research (vendor_id, tradition, evidence_url, evidence_note)
select vendor_id, tradition, evidence_url, evidence_note
from p0g_reviewed_evidence;

-- The invoker can see only rows allowed by the underlying RLS policies.
-- EXISTS ensures a vendor with both sources or both denominations appears once.
create or replace function public.vendors_with_tradition(p_tradition text)
returns setof public.vendors
language sql stable security invoker set search_path = ''
as $$
  select v.*
  from public.vendors v
  where v.is_published and (
    (v.is_claimed and exists (
      select 1 from public.vendor_wedding_experience e
      where e.vendor_id = v.id and e.traditions && (
        case p_tradition when 'tamil-christian' then array['tamil-christian', 'tamil-catholic']
        else array[p_tradition] end
      )
    ))
    or exists (
      select 1 from public.vendor_tradition_research r
      where r.vendor_id = v.id
        and (r.tradition = p_tradition or (p_tradition = 'tamil-christian' and r.tradition = 'tamil-catholic'))
    )
  )
$$;
