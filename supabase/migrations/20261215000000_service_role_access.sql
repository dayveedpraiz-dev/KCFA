-- =====================================================================
-- Exact table access for the server's secret key (service_role)
--
-- Older Supabase projects granted service_role everything in `public` by
-- default; newer projects grant nothing. KCFA relied on the old default,
-- so on a new project the server got "permission denied" (HTTP 403) when
-- creating the first admin. Spell out exactly what the server needs, so
-- both kinds of project behave the same:
--   * /admin/setup and adding admins: read and save admin_users;
--   * the vote confirmation: read a nominee's name.
-- Everything else (submitting votes, payment accounts, approvals) goes
-- through SECURITY DEFINER functions that already have their own grants.
-- Safe to run more than once.
-- =====================================================================

grant usage on schema public to service_role;

revoke all on all tables in schema public from service_role;

grant select on public.categories, public.contestants, public.competition_settings to service_role;
grant select, insert, update on public.admin_users to service_role;
