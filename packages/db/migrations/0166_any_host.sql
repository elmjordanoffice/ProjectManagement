-- What running on any host needs of the database (docs/architecture.md section 10; decision E175).

-- Which migrations have been applied, for the server's own check that the database is ready for it: a load
-- balancer sends nobody to a server whose database is older than its code. It names files, never data.
create function app.migrations_applied() returns setof text
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select name from public.schema_migration
$$;
revoke execute on function app.migrations_applied() from public;
grant execute on function app.migrations_applied() to almodeer_app;

-- How often each address has asked to sign in, shared by every server. Kept in one server's memory, the
-- limit grew with the number of servers and was forgotten at each restart. Written by the sign-in service,
-- which also deletes what has run out.
create table auth.rate_limit (
  id uuid primary key,
  key text not null unique,
  count integer not null,
  last_request bigint not null
);
grant select, insert, update, delete on auth.rate_limit to almodeer_auth;
