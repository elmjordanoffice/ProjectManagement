-- Background work takes turns, and Deputy keeps to what one person and one organisation may ask of it (docs/architecture.md section 5.6).
--
-- Every organisation shares one queue. It gave out its work in the order it came, so one person's six hundred questions stood before
-- everybody else's first, and before the contract that somebody else had just brought.

-- What waits behind what: a person's questions and drafts never stand before the contract they brought, their reports or their files.
create function app.job_lane(p_kind text) returns text
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select case
    when p_kind in ('parse_document', 'read_documents', 'suggest_approach') then 'reading'
    when p_kind in ('prepare_report', 'draft_report') then 'report'
    when p_kind in ('read_archive_text', 'make_thumbnail', 'message_thumbnail', 'export_archive', 'export_closure_pack') then 'file'
    else 'words'
  end
$$;

-- When each person's work of a kind was last taken up. The server alone reads it, through the function below.
create table job_turn (
  user_id uuid not null references app_user(id) on delete cascade,
  lane text not null check (lane in ('reading', 'report', 'file', 'words')),
  taken_at timestamptz not null,
  primary key (user_id, lane)
);
alter table job_turn enable row level security;

-- As migration 0003 has it, but for whose turn it is: of whoever has work waiting, the one whose last was taken up longest ago.
create or replace function app.claim_job(p_lease_seconds integer)
returns table (id uuid, org_id uuid, kind text, subject_id uuid, requested_by uuid, attempts integer)
language sql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
  with taken as (
    update public.job j
    set status = 'running', attempts = j.attempts + 1, locked_until = now() + make_interval(secs => p_lease_seconds), updated_at = now()
    where j.id = (
      select c.id from public.job c
      left join public.job_turn t on t.user_id = c.requested_by and t.lane = app.job_lane(c.kind)
      where (c.status = 'queued' and c.run_after <= now()) or (c.status = 'running' and c.locked_until < now())
      order by t.taken_at nulls first, c.run_after, c.id
      limit 1
      for update of c skip locked)
    returning j.id, j.org_id, j.kind, j.subject_id, j.requested_by, j.attempts
  ), turn as (
    insert into public.job_turn as jt (user_id, lane, taken_at)
    select x.requested_by, app.job_lane(x.kind), clock_timestamp() from taken x
    on conflict (user_id, lane) do update set taken_at = excluded.taken_at
  )
  select x.id, x.org_id, x.kind, x.subject_id, x.requested_by, x.attempts from taken x
$$;

-- How many of the caller's questions Deputy has yet to answer, in whichever organisation. Whoever asks holds the count until their
-- question is kept, so that of two sent at once one counts the other.
create function app.questions_waiting() returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('questions_waiting:' || app.user_id()::text, 0));
  return (select count(*) from public.job
          where requested_by = app.user_id() and kind in ('answer_question', 'custom_report_query') and status in ('queued', 'running'));
end $$;

-- What Deputy has used for an organisation on a day, in tokens as they are paid for (apps/server/src/deputyDay.ts).
create table deputy_day (
  org_id uuid not null references organisation(id) on delete cascade,
  day date not null,
  used bigint not null check (used >= 0),
  primary key (org_id, day)
);
alter table deputy_day enable row level security;

-- An organisation has no time zone of its own: its day is the one that most of its projects keep.
create function app.organisation_day(p_org uuid) returns date
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select (now() at time zone coalesce((select p.time_zone from public.project p where p.org_id = p_org group by p.time_zone order by count(*) desc, p.time_zone limit 1), 'UTC'))::date
$$;

-- Adds what Deputy just used, and says how much that makes today. The worker's alone.
create function app.deputy_uses(p_org uuid, p_more bigint) returns bigint
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_used bigint;
begin
  if app.user_id() is not null then raise exception 'only the worker says what Deputy used' using errcode = '42501'; end if;
  insert into public.deputy_day as d (org_id, day, used) values (p_org, app.organisation_day(p_org), p_more)
  on conflict (org_id, day) do update set used = d.used + excluded.used
  returning used into v_used;
  return v_used;
end $$;

-- How much Deputy has used today in the caller's organisation.
create function app.deputy_used() returns bigint
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select coalesce((select d.used from public.deputy_day d where d.org_id = app.org_id() and d.day = app.organisation_day(app.org_id()) and app.org_role() is not null), 0)
$$;

revoke execute on function app.job_lane(text), app.questions_waiting(), app.organisation_day(uuid), app.deputy_uses(uuid, bigint), app.deputy_used() from public;
grant execute on function app.questions_waiting(), app.deputy_uses(uuid, bigint), app.deputy_used() to almodeer_app;
