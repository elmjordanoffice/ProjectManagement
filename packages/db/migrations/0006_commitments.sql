-- Phase 2: commitments and daily use (docs/commitments.md).
-- A commitment is an assigned task of the Project plan seen as a promise: who owes it (the people
-- assigned), who waits on it (the people on the tasks that wait for it, or a party it is owed to),
-- by when, and how sure its owners are. This migration adds what the plan did not hold: the party
-- a task is owed to, the owners' confidence check-ins, Deputy's progress drafts, meeting briefs and
-- the project manager's private people prompts.
--
-- Who may do what (enforced here and tested in test/commitments.test.ts):
--   check in on a commitment:          its owner; the manager or co-manager for an owner who has
--                                       no account (the check-in records who made it)
--   see check-ins:                     whoever sees the plan; a client or vendor representative
--                                       sees only those of their own party's people
--   see and act on a progress draft:   the owner it was drafted for; the manager and co-manager see it
--   meeting briefs:                    manager, co-manager
--   people prompts:                    the project manager who holds them, and no one else: not the
--                                       co-manager, not the organisation's owners, admins or
--                                       portfolio leads, not the person concerned. No exception.
-- Check-ins are never changed or deleted: the history of confidence is honest.

create type confidence as enum ('sure', 'likely', 'at_risk', 'will_miss');
create type meeting_with as enum ('client', 'sponsor', 'team', 'vendor');
create type people_prompt_kind as enum ('overloaded', 'quiet', 'conversation');
create type people_prompt_status as enum ('open', 'talked', 'not_now');

-- The party outside the team a task is owed to, such as the client for a contract milestone.
alter table plan_task
  add column owed_to_party_id uuid,
  add foreign key (project_id, owed_to_party_id) references party(project_id, id) on delete set null (owed_to_party_id);

-- Deputy's draft of an owner's progress, from their comments since their last check-in.
-- `evidence_key` names the last comment and check-in it was drafted from, so the same evidence is
-- drafted once.
create table progress_draft (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  task_id uuid not null,
  person_id uuid not null,
  evidence_key text not null check (evidence_key ~ '^[0-9a-z:-]{1,120}$'),
  status run_status not null default 'queued',
  percent smallint check (percent is null or percent between 0 and 100),
  note text check (note is null or length(btrim(note)) between 1 and 400),
  cited uuid[] not null default '{}',
  outcome text check (outcome is null or outcome in ('confirmed', 'set_aside')),
  model text,
  prompt_version text,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  cache_read_tokens integer not null default 0,
  cache_write_tokens integer not null default 0,
  error_code text check (error_code is null or error_code ~ '^[a-z_]{1,40}$'),
  requested_by uuid not null references app_user(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, task_id) references plan_task(project_id, id) on delete cascade,
  foreign key (project_id, person_id) references person(project_id, id) on delete cascade,
  unique (task_id, person_id, evidence_key),
  unique (org_id, id),
  check (status = 'succeeded' or (note is null and percent is null)),
  check (outcome is null or status = 'succeeded')
);
create index progress_draft_task_idx on progress_draft(task_id, person_id, created_at desc);

-- An owner's confidence that a commitment lands on its due date, with what they reported.
-- `checked_on` is the project's date when it was made (the plan's "today").
create table commitment_checkin (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  task_id uuid not null,
  person_id uuid not null,
  confidence confidence not null,
  percent_complete smallint check (percent_complete is null or percent_complete between 0 and 100),
  note text check (note is null or length(btrim(note)) between 1 and 500),
  -- 'draft': Deputy's progress draft, confirmed as drafted. 'owner': written, or changed from the
  -- draft, by whoever checked in. `draft_id` names the draft the owner started from.
  note_source text check (note_source is null or note_source in ('owner', 'draft')),
  draft_id uuid,
  checked_on date not null,
  created_by uuid not null references app_user(id),
  created_at timestamptz not null default now(),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, task_id) references plan_task(project_id, id) on delete cascade,
  foreign key (project_id, person_id) references person(project_id, id) on delete cascade,
  foreign key (org_id, draft_id) references progress_draft(org_id, id),
  check ((note is null) = (note_source is null)),
  check (draft_id is null or note is not null)
);
create index commitment_checkin_task_idx on commitment_checkin(task_id, person_id, checked_on desc, created_at desc);
create index commitment_checkin_project_idx on commitment_checkin(project_id, checked_on desc);

-- A one-page brief before a meeting. Its items are composed from current data whenever it is read;
-- what is stored is the meeting and Deputy's choice of the one difficult topic.
create table meeting_brief (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  meets_on date not null,
  with_kind meeting_with not null,
  party_id uuid,
  title text check (title is null or length(btrim(title)) between 1 and 200),
  topic_status run_status,
  -- { ref, why, opening }: the item Deputy chose and its words. Only when the topic succeeded.
  topic jsonb check (topic is null or jsonb_typeof(topic) = 'object'),
  -- The brief's items when Deputy chose, so a later change shows the choice may be out of date.
  topic_fingerprint text check (topic_fingerprint is null or topic_fingerprint ~ '^[0-9a-f]{64}$'),
  topic_language locale,
  topic_model text,
  topic_prompt_version text,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  cache_read_tokens integer not null default 0,
  cache_write_tokens integer not null default 0,
  topic_error text check (topic_error is null or topic_error ~ '^[a-z_]{1,40}$'),
  topic_requested_by uuid references app_user(id),
  created_by uuid not null references app_user(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, party_id) references party(project_id, id) on delete cascade,
  unique (org_id, id),
  check ((with_kind in ('client', 'vendor')) = (party_id is not null)),
  check ((topic is null) or topic_status = 'succeeded'),
  check ((topic_status is null) = (topic_requested_by is null))
);
create index meeting_brief_project_idx on meeting_brief(project_id, meets_on);

-- The project manager's private prompts about people: who may have too much on, who has gone
-- quiet, who is worth a conversation. `facts` holds what raised it (weeks, days, dates, task ids),
-- never a score; the app words it. `signal_key` keeps one prompt per signal.
create table people_prompt (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  owner_user_id uuid not null references app_user(id) on delete cascade,
  person_id uuid not null,
  kind people_prompt_kind not null,
  signal_key text not null check (signal_key ~ '^[a-z0-9:_-]{1,80}$'),
  facts jsonb not null check (jsonb_typeof(facts) = 'object' and octet_length(facts::text) <= 8000),
  status people_prompt_status not null default 'open',
  answered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, person_id) references person(project_id, id) on delete cascade,
  unique (owner_user_id, person_id, kind, signal_key),
  check ((status = 'open') = (answered_at is null))
);
create index people_prompt_owner_idx on people_prompt(owner_user_id, project_id, status);

-- Deputy's daily-use jobs join the queue.
alter table job drop constraint job_kind_check;
alter table job add constraint job_kind_check check (kind in ('parse_document', 'read_documents', 'draft_plan', 'challenge_plan', 'draft_kickoff',
  'draft_progress', 'brief_topic'));

-- A check-in, and the progress it reports. Only an owner of the commitment checks in, or the
-- manager or co-manager for an owner who has no account. A reported percent updates the task, as
-- app.update_task_progress would. A confirmed draft is marked as used. Returns the check-in's id and
-- the task's version.
create function app.check_in(p_task uuid, p_person uuid, p_confidence confidence, p_percent smallint, p_note text,
  p_draft uuid, p_today date)
returns table (checkin_id uuid, task_version integer)
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  t record;
  owner record;
  v_id uuid := app.uuidv7();
  v_version integer;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_source text;
begin
  select pt.id, pt.org_id, pt.project_id, pt.version, pt.percent_complete into t
  from public.plan_task pt where pt.id = p_task and pt.org_id = app.org_id();
  if t.id is null or not app.can_see_project(t.project_id) then
    raise exception 'task not found' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.plan_task c where c.parent_id = t.id) then
    raise exception 'a summary task rolls up its progress' using errcode = '22023';
  end if;
  select pe.id, pe.user_id into owner
  from public.person pe join public.task_assignment a on a.person_id = pe.id and a.task_id = t.id
  where pe.id = p_person;
  if owner.id is null then
    raise exception 'not an owner of this commitment' using errcode = '22023';
  end if;
  if owner.user_id is distinct from app.user_id()
     and not (owner.user_id is null and app.manages_project(t.project_id)) then
    raise exception 'only the owner checks in' using errcode = '42501';
  end if;
  if p_today is null then
    raise exception 'the project date is required' using errcode = '22023';
  end if;
  if p_draft is not null then
    if v_note is null then
      raise exception 'a confirmed draft carries its note' using errcode = '22023';
    end if;
    update public.progress_draft d set outcome = 'confirmed', updated_at = now(), version = d.version + 1
    where d.id = p_draft and d.task_id = t.id and d.person_id = owner.id and d.status = 'succeeded' and d.outcome is null
    returning case when d.note = v_note then 'draft' else 'owner' end into v_source;
    if not found then
      raise exception 'draft not available' using errcode = '22023';
    end if;
  elsif v_note is not null then
    v_source := 'owner';
  end if;
  insert into public.commitment_checkin (id, org_id, project_id, task_id, person_id, confidence, percent_complete, note, note_source,
    draft_id, checked_on, created_by)
  values (v_id, t.org_id, t.project_id, t.id, owner.id, p_confidence, p_percent, v_note, v_source, p_draft, p_today, app.user_id());
  if p_percent is not null and p_percent <> t.percent_complete then
    update public.plan_task
    set percent_complete = p_percent,
        status = case when p_percent = 100 then 'done'::task_status when p_percent = 0 then 'not_started'::task_status else 'in_progress'::task_status end,
        updated_at = now(), version = version + 1
    where id = t.id
    returning version into v_version;
  else
    v_version := t.version;
  end if;
  return query select v_id, v_version;
end $$;

-- What a client or vendor representative may see of the plan: the commitments between their party
-- and ours. Their own people's commitments ('owes'), those owed to their party ('owed'), and the
-- unfinished commitments their own wait on ('waits_on'). Confidence is shown only for their own
-- people: our side's confidence is internal until the project manager chooses to share it.
create function app.my_party_commitments(p_project uuid)
returns table (task_id uuid, name text, due date, percent smallint, status task_status, relation text, owners jsonb, waiting jsonb, version integer)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  with me as (
    select app.guest_party(p_project) as party where app.can_see_project(p_project)
  ),
  leaf as (
    select t.* from public.plan_task t
    where t.project_id = p_project and t.org_id = app.org_id()
      and not exists (select 1 from public.plan_task c where c.parent_id = t.id)
  ),
  owes as (
    select distinct l.id from leaf l
    join public.task_assignment a on a.task_id = l.id
    join public.person pe on pe.id = a.person_id
    where pe.party_id = (select party from me)
  ),
  owed as (
    select l.id from leaf l where l.owed_to_party_id = (select party from me) and l.id not in (select id from owes)
  ),
  waits as (
    select distinct k.predecessor_id as id from public.task_link k
    join owes o on o.id = k.successor_id
    join leaf l on l.id = k.predecessor_id
    where k.type in ('FS', 'SS') and l.status <> 'done'
      and k.predecessor_id not in (select id from owes) and k.predecessor_id not in (select id from owed)
  ),
  chosen as (
    select id, 'owes' as relation from owes
    union all select id, 'owed' from owed
    union all select id, 'waits_on' from waits
  ),
  base as (
    select b.tasks from public.plan_baseline b where b.project_id = p_project order by b.saved_at desc limit 1
  )
  select l.id, l.name,
    coalesce(l.deadline, ((select tasks from base) -> l.id::text ->> 'finish')::date),
    l.percent_complete, l.status, c.relation,
    (select coalesce(jsonb_agg(jsonb_build_object(
              'personId', pe.id, 'name', pe.name, 'partyName', pa.name,
              'confidence', case when pe.party_id = (select party from me) then ci.confidence end,
              'checkedOn', case when pe.party_id = (select party from me) then ci.checked_on end) order by pe.name), '[]'::jsonb)
       from public.task_assignment a
       join public.person pe on pe.id = a.person_id
       join public.party pa on pa.id = pe.party_id
       left join lateral (
         select x.confidence, x.checked_on from public.commitment_checkin x
         where x.task_id = l.id and x.person_id = pe.id order by x.checked_on desc, x.created_at desc limit 1) ci on true
       where a.task_id = l.id),
    (select coalesce(jsonb_agg(distinct jsonb_build_object('personId', pe.id, 'name', pe.name)), '[]'::jsonb)
       from public.task_link k
       join public.task_assignment a on a.task_id = k.successor_id
       join public.person pe on pe.id = a.person_id
       where k.predecessor_id = l.id and k.type in ('FS', 'SS')
         and pe.id not in (select a2.person_id from public.task_assignment a2 where a2.task_id = l.id)),
    l.version
  from chosen c join leaf l on l.id = c.id
  where (select party from me) is not null
  order by 3 nulls last, l.name
$$;

-- Row-level security.
alter table progress_draft enable row level security;
alter table commitment_checkin enable row level security;
alter table meeting_brief enable row level security;
alter table people_prompt enable row level security;

create function app.is_me(p_person uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select coalesce((select pe.user_id = app.user_id() from public.person pe where pe.id = p_person and pe.org_id = app.org_id()), false)
$$;

create function app.in_my_party(p_person uuid, p_project uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select coalesce((select pe.party_id = app.guest_party(p_project) from public.person pe where pe.id = p_person and pe.org_id = app.org_id()), false)
$$;

create policy commitment_checkin_select on commitment_checkin for select using (
  org_id = app.org_id() and (app.sees_plan(project_id) or app.in_my_party(person_id, project_id)));

create policy progress_draft_select on progress_draft for select using (
  org_id = app.org_id() and app.can_see_project(project_id) and (app.is_me(person_id) or app.manages_project(project_id)));
create policy progress_draft_insert on progress_draft for insert with check (
  org_id = app.org_id() and app.can_see_project(project_id) and app.is_me(person_id) and requested_by = app.user_id()
  and status = 'queued' and outcome is null);
create policy progress_draft_update on progress_draft for update
  using (org_id = app.org_id() and app.can_see_project(project_id) and app.is_me(person_id))
  with check (org_id = app.org_id() and app.can_see_project(project_id) and app.is_me(person_id));

create policy meeting_brief_select on meeting_brief for select using (org_id = app.org_id() and app.manages_project(project_id));
create policy meeting_brief_insert on meeting_brief for insert with check (
  org_id = app.org_id() and app.manages_project(project_id) and created_by = app.user_id());
create policy meeting_brief_update on meeting_brief for update
  using (org_id = app.org_id() and app.manages_project(project_id))
  with check (org_id = app.org_id() and app.manages_project(project_id));
create policy meeting_brief_delete on meeting_brief for delete using (org_id = app.org_id() and app.manages_project(project_id));

-- The project manager's own, and only while they manage the project. No role is exempt.
create policy people_prompt_select on people_prompt for select using (
  org_id = app.org_id() and owner_user_id = app.user_id() and app.is_project_manager(project_id));
create policy people_prompt_insert on people_prompt for insert with check (
  org_id = app.org_id() and owner_user_id = app.user_id() and app.is_project_manager(project_id) and status = 'open');
create policy people_prompt_update on people_prompt for update
  using (org_id = app.org_id() and owner_user_id = app.user_id() and app.is_project_manager(project_id))
  with check (org_id = app.org_id() and owner_user_id = app.user_id() and app.is_project_manager(project_id));

-- Audit, written by triggers. Ids and states only: never a note, a confidence level, Deputy's words,
-- or anything that would tell a reader of the audit log what a people prompt is about.
create function app.audit_commitments() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  rec record;
  action text;
  details jsonb := '{}';
begin
  if tg_op = 'DELETE' then rec := old; else rec := new; end if;
  if tg_table_name = 'commitment_checkin' then
    action := 'commitment.check_in';
    details := jsonb_build_object('task', new.task_id, 'person', new.person_id,
      'recorded_for', not app.is_me(new.person_id), 'draft', new.draft_id);
  elsif tg_table_name = 'progress_draft' then
    if tg_op = 'INSERT' then
      action := 'progress_draft.request';
    elsif new.outcome is distinct from old.outcome then
      action := 'progress_draft.' || case new.outcome when 'confirmed' then 'confirm' else 'set_aside' end;
    else
      return null;
    end if;
    details := jsonb_build_object('task', rec.task_id, 'person', rec.person_id);
  elsif tg_table_name = 'meeting_brief' then
    if tg_op = 'INSERT' then
      action := 'meeting_brief.prepare';
    elsif tg_op = 'DELETE' then
      action := 'meeting_brief.delete';
    elsif new.topic_status = 'queued' and old.topic_status is distinct from 'queued' then
      action := 'meeting_brief.topic';
    else
      return null;
    end if;
    details := jsonb_build_object('with', rec.with_kind);
  elsif tg_table_name = 'people_prompt' then
    if tg_op = 'INSERT' or new.status is not distinct from old.status then return null; end if;
    action := 'people_prompt.answer';
  end if;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), rec.org_id, rec.project_id, app.user_id(), action, tg_table_name, rec.id, details);
  return null;
end $$;

create trigger commitment_checkin_audit after insert on commitment_checkin for each row execute function app.audit_commitments();
create trigger progress_draft_audit after insert or update on progress_draft for each row execute function app.audit_commitments();
create trigger meeting_brief_audit after insert or update or delete on meeting_brief for each row execute function app.audit_commitments();
create trigger people_prompt_audit after update on people_prompt for each row execute function app.audit_commitments();

-- The plan's audit learns the new column.
create or replace function app.audit_plan() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  rec record;
  action text := tg_table_name || '.' || lower(tg_op);
  details jsonb := '{}';
  changed text[] := '{}';
begin
  if tg_op = 'DELETE' then rec := old; else rec := new; end if;
  if tg_table_name = 'plan_task' and tg_op = 'UPDATE' then
    if new.name is distinct from old.name then changed := array_append(changed, 'name'); end if;
    if new.duration is distinct from old.duration then changed := array_append(changed, 'duration'); end if;
    if new.mode is distinct from old.mode or new.manual_start is distinct from old.manual_start then changed := array_append(changed, 'dates'); end if;
    if new.constraint_type is distinct from old.constraint_type or new.constraint_date is distinct from old.constraint_date then changed := array_append(changed, 'constraint'); end if;
    if new.deadline is distinct from old.deadline then changed := array_append(changed, 'deadline'); end if;
    if new.percent_complete is distinct from old.percent_complete or new.status is distinct from old.status then changed := array_append(changed, 'progress'); end if;
    if new.parent_id is distinct from old.parent_id then changed := array_append(changed, 'outline');
    -- A change of position alone is recorded when the person moved this task (its version changes),
    -- not when it shifted because a task next to it was added or moved.
    elsif new.position is distinct from old.position and new.version <> old.version then changed := array_append(changed, 'order'); end if;
    if new.notes is distinct from old.notes then changed := array_append(changed, 'notes'); end if;
    if new.owed_to_party_id is distinct from old.owed_to_party_id then changed := array_append(changed, 'owed_to'); end if;
    if cardinality(changed) = 0 then return null; end if;
    details := jsonb_build_object('changed', to_jsonb(changed), 'percent', new.percent_complete, 'duration', new.duration);
  elsif tg_table_name = 'task_link' then
    details := jsonb_build_object('task', rec.successor_id, 'predecessor', rec.predecessor_id, 'type', rec.type, 'lag', rec.lag, 'unit', rec.lag_unit);
  elsif tg_table_name = 'task_assignment' then
    details := jsonb_build_object('task', rec.task_id, 'person', rec.person_id, 'allocation', rec.allocation);
  elsif tg_table_name = 'task_comment' then
    if tg_op = 'UPDATE' then return null; end if;
    details := jsonb_build_object('task', rec.task_id);
  end if;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), rec.org_id, rec.project_id, app.user_id(), action, tg_table_name, rec.id, details);
  return null;
end $$;

-- Live updates: a check-in, a finished draft or a brief's topic tells open pages to fetch again.
-- People prompts announce nothing: no other session should learn that one changed.
create trigger commitment_checkin_notify after insert on commitment_checkin for each row execute function app.notify_plan();
create trigger progress_draft_notify after insert or update on progress_draft for each row execute function app.notify_plan();
create trigger meeting_brief_notify after insert or update or delete on meeting_brief for each row execute function app.notify_plan();

-- Privileges. Check-ins are written only through app.check_in, and never changed or deleted.
revoke execute on all functions in schema app from public;
grant execute on function app.check_in(uuid, uuid, confidence, smallint, text, uuid, date), app.my_party_commitments(uuid),
  app.is_me(uuid), app.in_my_party(uuid, uuid) to almodeer_app;
grant select on commitment_checkin to almodeer_app;
grant select, insert on progress_draft to almodeer_app;
grant update (status, percent, note, cited, outcome, model, prompt_version, input_tokens, output_tokens, cache_read_tokens,
  cache_write_tokens, error_code, updated_at, version) on progress_draft to almodeer_app;
grant select, insert, delete on meeting_brief to almodeer_app;
grant update (meets_on, title, topic_status, topic, topic_fingerprint, topic_language, topic_model, topic_prompt_version, input_tokens,
  output_tokens, cache_read_tokens, cache_write_tokens, topic_error, topic_requested_by, updated_at, version) on meeting_brief to almodeer_app;
grant select, insert on people_prompt to almodeer_app;
grant update (status, answered_at, updated_at) on people_prompt to almodeer_app;
grant update (owed_to_party_id) on plan_task to almodeer_app;
