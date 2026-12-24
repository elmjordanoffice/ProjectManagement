-- An answer on a task can be given without a connection, and is recorded once the device has one again (docs/architecture.md
-- section 7). `checked_on` holds the day it was given, as with every answer; this holds the moment. It says which of two answers is the
-- newer one whatever order they came in, knows an answer that is sent twice, and lets the history say that this one was recorded later.
alter table commitment_checkin add column given_at timestamptz,
  add constraint commitment_checkin_given_check check (given_at is null or given_at <= created_at);

-- Beside app.check_in and app.expect_landing, in the same transaction: only the answer that was recorded just now, by whoever gave it.
create function app.checkin_given(p_checkin uuid, p_given timestamptz) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  update public.commitment_checkin c set given_at = least(p_given, c.created_at)
  where c.id = p_checkin and c.org_id = app.org_id() and c.created_by = app.user_id() and c.created_at = now() and p_given is not null;
  if not found then
    raise exception 'check-in not found' using errcode = 'P0002';
  end if;
end $$;
revoke execute on function app.checkin_given(uuid, timestamptz) from public;
grant execute on function app.checkin_given(uuid, timestamptz) to almodeer_app;
