-- The day that somebody gives to whoever waits for their work (docs/commitments.md section 5; E182 in docs/prd.md).
--
-- "Give them a date" on Commitments is said to the people who wait, and the panel names each of them before it is saved. The
-- answer keeps whom it was said to (`told`), and `app.told_days` gives the day to those people and to nobody else: the day
-- alone, never how sure its owner is, how much is done or what they wrote with it. A day the owner gave the project manager
-- in any other way was said to nobody else, so it holds no names, and nobody else reads it here; nor do the days given
-- before this migration.
--
-- Whoever is told works on our side and has a part in the project other than the sponsor's (`app.may_be_told`). The rule is
-- asked when a day is given and again whenever it is read, so somebody who becomes the sponsor or changes sides since reads
-- none. A day stands while it is its owner's last word, and goes with the answer when that is taken back (0145).
--
-- A day can now be given for work that isn't late yet, but is expected to miss its own. Where its owner says that it keeps it
-- after all, that is a yes and no longer recorded as "Will miss it" (`p_keeps`).
--
-- Tested in packages/db/test/told-days.test.ts.
alter table commitment_checkin add column told uuid[],
  add constraint commitment_checkin_told_check check (told is null or (expected_on is not null and cardinality(told) between 1 and 200));

-- As migration 0015, and what the owner says of a day by which the work isn't late.
drop function app.expect_landing(uuid, uuid, date, smallint, text, uuid, date);
create function app.expect_landing(p_task uuid, p_person uuid, p_expected date, p_percent smallint, p_note text, p_draft uuid, p_today date, p_keeps boolean default false)
returns table (checkin_id uuid, task_version integer)
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  r record;
begin
  if p_expected is null or p_today is null or p_expected < p_today then
    raise exception 'the expected date is today or later' using errcode = '22023';
  end if;
  select c.checkin_id, c.task_version into r
  from app.check_in(p_task, p_person, case when p_keeps then 'likely' else 'will_miss' end::confidence, p_percent, p_note, p_draft, p_today) c;
  update public.commitment_checkin set expected_on = p_expected where id = r.checkin_id;
  return query select r.checkin_id, r.task_version;
end $$;

-- Whether a day may be given to this person: they are of our own party, with an account that isn't a guest's and a part in the
-- project other than the sponsor's. Whoever doesn't read the plan is told of nobody that they are.
create function app.may_be_told(p_person uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select exists (
    select 1 from public.person pe
    join public.party pa on pa.id = pe.party_id and pa.kind = 'internal'
    join public.project_member pm on pm.project_id = pe.project_id and pm.user_id = pe.user_id and coalesce(pm.person_id, pe.id) = pe.id and pm.access_ended_at is null
    join public.membership m on m.org_id = pe.org_id and m.user_id = pe.user_id and m.role <> 'guest'
    where pe.id = p_person and pe.org_id = app.org_id() and pm.role in ('manager', 'co_manager', 'team')
      and app.sees_plan(pe.project_id))
$$;

-- Beside app.expect_landing, in the same transaction: only the day that was given just now, by whoever gave it.
create function app.tell_landing(p_checkin uuid, p_told uuid[]) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  c record;
begin
  select k.id, k.project_id, k.person_id, k.expected_on into c from public.commitment_checkin k
  where k.id = p_checkin and k.org_id = app.org_id() and k.created_by = app.user_id() and k.created_at = now();
  if c.id is null then
    raise exception 'check-in not found' using errcode = 'P0002';
  end if;
  if c.expected_on is null or coalesce(cardinality(p_told), 0) = 0
     or exists (select 1 from unnest(p_told) t(id) left join public.person pe on pe.id = t.id and pe.project_id = c.project_id
                where pe.id is null or pe.id = c.person_id or not app.may_be_told(pe.id)) then
    raise exception 'a day is given to people of our side who wait for it' using errcode = '22023';
  end if;
  update public.commitment_checkin set told = (select array_agg(distinct t.id) from unnest(p_told) t(id)) where id = c.id;
end $$;

-- The days that were given to the reader, one for each piece of work: the last of them, where more than one owner gave theirs.
create function app.told_days(p_project uuid) returns table (task_id uuid, expected_on date)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select k.task_id, max(k.expected_on) from public.commitment_checkin k
  where k.project_id = p_project and k.org_id = app.org_id() and k.told is not null
    and exists (select 1 from unnest(k.told) t(id) where app.is_me(t.id) and app.may_be_told(t.id))
    and not exists (select 1 from public.commitment_checkin l where l.task_id = k.task_id and l.person_id = k.person_id and (l.created_at, l.id) > (k.created_at, k.id))
  group by k.task_id
$$;

revoke all on function app.expect_landing(uuid, uuid, date, smallint, text, uuid, date, boolean), app.may_be_told(uuid), app.tell_landing(uuid, uuid[]), app.told_days(uuid) from public;
grant execute on function app.expect_landing(uuid, uuid, date, smallint, text, uuid, date, boolean), app.may_be_told(uuid), app.tell_landing(uuid, uuid[]), app.told_days(uuid) to almodeer_app;
