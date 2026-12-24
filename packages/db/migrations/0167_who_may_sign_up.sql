-- Who may open an account on a private copy (docs/architecture.md section 10; decision E177). The sign-in
-- service asks whether an address has an invitation that is still open, and learns nothing else about it.
create function app.has_open_invitation(p_email text) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select exists (
    select 1 from public.invitation i
    where i.email = lower(p_email) and i.accepted_at is null and i.revoked_at is null and i.expires_at > now())
$$;
revoke execute on function app.has_open_invitation(text) from public;
grant execute on function app.has_open_invitation(text) to almodeer_auth;
