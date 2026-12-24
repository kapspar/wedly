-- PostgreSQL may check function EXECUTE privileges within trigger expressions
-- even when the current_user predicate is false. The server-only service role
-- must be able to execute the existing is_admin() predicate during vendor
-- unclaiming. Browser/anon grants and the protected-field trigger stay unchanged.
grant execute on function public.is_admin() to service_role;
