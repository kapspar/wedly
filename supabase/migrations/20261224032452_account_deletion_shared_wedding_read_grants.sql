-- P0-M/N: the account deletion handler must verify shared-wedding ownership
-- before cancelling billing or deleting the account. Only grant the server role
-- the four columns used by that check; no browser/client grants are changed.
grant select (id, couple_id) on public.weddings to service_role;
grant select (wedding_id, role) on public.wedding_members to service_role;
