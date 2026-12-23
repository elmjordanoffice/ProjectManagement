-- The rehearsal room (docs/foresight.md section 7; docs/architecture.md section 3.16), Phase 4b.
--
--   rehearsal                  one rehearsal of a project: the day it was held, by whom, in which stage, whether
--                              Deputy was on, and what became of Deputy's ways (kept and dropped)
--   rehearsal_sign             code's signs (section 7.2): each by its key, numbered S1… as Deputy reads them, with
--                              its facts (ids, dates, amounts) and the sources it cites
--   rehearsal_way              Deputy's ways to fail, as code checked and ordered them (section 7.3, E98)
--   rehearsal_answer           a manager's answer to a way or a sign: made a risk, tried in the time machine (with the
--                              scenario, once kept), covered, or not likely here; the last two with a reason that is kept
--   rehearsal_dismissal        Today's offer to rehearse, dismissed in a stage (section 7.5)
--
-- Signs are found by code on the server (packages/domain/src/rehearsal.ts), over the critical path the
-- schedule engine works out, which the database cannot: app.start_rehearsal keeps a rehearsal and its
-- signs as the caller, a manager, in the caller's transaction. Every table is the managers' alone
-- (section 10): nobody else on the project, and no leader of the organisation, reads a row.
--
-- Readiness gains `rehearsalHeld` in Starting up (section 7.5): held once the managers have answered every
-- way of one rehearsal, or every sign when it has no way. It is listed while the project is in Starting up
-- with no task started, and after, once a rehearsal was held then, so a project already under way reads the
-- same readiness.
--
-- What Deputy did admits `rehearse_failures`, about the project, and `suggest_habit` (step 4b's private
-- review, migration 0105), whose row only the person who asked reads, as E86 set for `answer_question`.

create table rehearsal (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  held_on date not null,
  held_by uuid not null references app_user(id),
  stage stage not null,
  -- Held before any task of the Schedule had started: a rehearsal before kickoff, which Starting up's readiness counts.
  before_work boolean not null,
  -- Deputy was on when it was held: its ways are asked for. Off, the signs stand alone (section 7.3).
  deputy boolean not null,
  -- The language Deputy writes the ways in: the language of the manager who rehearsed.
  language locale not null default 'en',
  -- What became of the ways: `off` with Deputy off or no sign, `waiting` while Deputy works, `done` once checked, `failed`.
  ways_state text not null check (ways_state in ('off', 'waiting', 'done', 'failed')),
  kept smallint check (kept between 0 and 5),
  dropped smallint check (dropped between 0 and 20),
  -- Answered by the hand-written fixtures in tests and the demo, never by a model: labelled so wherever it shows.
  hand_written boolean not null default false,
  created_at timestamptz not null default now(),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  unique (org_id, id),
  unique (project_id, id),
  check (deputy or ways_state = 'off'),
  check ((ways_state = 'done') = (kept is not null and dropped is not null))
);
create index rehearsal_project_idx on rehearsal(project_id, held_on desc);

create table rehearsal_sign (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  rehearsal_id uuid not null,
  ref text not null check (ref ~ '^S[1-9][0-9]?$'),
  position smallint not null check (position between 1 and 60),
  key text not null check (key in ('party_task_on_critical_path', 'no_room_before_date', 'penalty_on_tight_date', 'assumption_under_critical_task',
    'dependency_soon', 'two_dates', 'holidays_missing', 'acceptance_without_silence_rule', 'one_person_many_critical', 'lesson_offered',
    'outside_view', 'forecast_after_date')),
  facts jsonb not null check (jsonb_typeof(facts) = 'object' and octet_length(facts::text) <= 8000),
  sources jsonb not null default '[]' check (jsonb_typeof(sources) = 'array' and jsonb_array_length(sources) <= 12 and octet_length(sources::text) <= 8000),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, rehearsal_id) references rehearsal(project_id, id) on delete cascade,
  unique (project_id, id),
  unique (rehearsal_id, ref),
  unique (rehearsal_id, position)
);

create table rehearsal_way (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  rehearsal_id uuid not null,
  -- Code's order, by how close each way is to happening (E98); Deputy's own order is not kept.
  position smallint not null check (position between 1 and 5),
  title text not null check (length(btrim(title)) between 1 and 200),
  how text not null check (length(btrim(how)) between 1 and 800),
  -- Two or three things to change, each with what it moves, what it cites, and the time machine change it matches.
  changes jsonb not null check (jsonb_typeof(changes) = 'array' and jsonb_array_length(changes) between 1 and 3 and octet_length(changes::text) <= 6000),
  signs text[] not null check (cardinality(signs) between 1 and 12),
  origin text not null default 'deputy' check (origin = 'deputy'),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, rehearsal_id) references rehearsal(project_id, id) on delete cascade,
  unique (project_id, id),
  unique (rehearsal_id, position)
);

create table rehearsal_answer (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  rehearsal_id uuid not null,
  way_id uuid,
  sign_id uuid,
  answer text not null check (answer in ('risk', 'tried', 'covered', 'not_likely')),
  reason text check (length(btrim(reason)) between 1 and 500),
  -- The draft risk "Make it a risk" made.
  risk_id uuid,
  -- The time machine's scenario "Try it" opened (migration 0102's `scenario`), once a manager keeps it. A scenario
  -- removed leaves the answer as it was given, tried, with no scenario kept.
  scenario_id uuid,
  answered_by uuid not null references app_user(id),
  -- The project's day it was answered on, which the room shows, and the moment.
  answered_on date not null,
  answered_at timestamptz not null default now(),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, rehearsal_id) references rehearsal(project_id, id) on delete cascade,
  foreign key (project_id, way_id) references rehearsal_way(project_id, id) on delete cascade,
  foreign key (project_id, sign_id) references rehearsal_sign(project_id, id) on delete cascade,
  foreign key (project_id, risk_id) references register_entry(project_id, id) on delete set null (risk_id),
  foreign key (project_id, scenario_id) references scenario(project_id, id) on delete set null (scenario_id),
  unique (way_id),
  unique (sign_id),
  check ((way_id is null) <> (sign_id is null)),
  check ((answer in ('covered', 'not_likely')) = (reason is not null)),
  check (risk_id is null or answer = 'risk'),
  check (scenario_id is null or answer = 'tried')
);
create index rehearsal_answer_rehearsal_idx on rehearsal_answer(rehearsal_id);

create table rehearsal_dismissal (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  stage stage not null check (stage in ('initiating', 'planning')),
  dismissed_by uuid not null references app_user(id),
  dismissed_at timestamptz not null default now(),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  unique (project_id, stage)
);

-- Whether any task of the project's Schedule has started: past kickoff, the rehearsal is about the rest of the project.
-- Told only to someone who sees the project, in their own organisation; anyone else reads no.
create function app.work_started(p_project uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select app.can_see_project(p_project) and exists (select 1 from public.plan_task t where t.project_id = p_project and t.status <> 'not_started')
$$;

-- Keeps a rehearsal and the signs code found, as the caller, a manager of the project. `p_signs` is an
-- array of { key, facts, sources } in code's order; they are numbered S1… in that order. With Deputy off,
-- or no sign, the ways are `off`; otherwise they wait for Deputy. Returns the rehearsal's id.
create function app.start_rehearsal(p_project uuid, p_today date, p_deputy boolean, p_language locale, p_signs jsonb) returns uuid
language plpgsql volatile security invoker set search_path = pg_catalog, public, pg_temp as $$
declare
  v_id uuid := app.uuidv7();
  v_stage stage;
  v_n integer;
begin
  if not app.manages_project(p_project) then
    raise exception 'only the managers rehearse the project' using errcode = '42501';
  end if;
  if jsonb_typeof(p_signs) <> 'array' or jsonb_array_length(p_signs) > 60 then
    raise exception 'signs are a list of at most 60' using errcode = '22023';
  end if;
  select p.phase into v_stage from public.project p where p.id = p_project;
  v_n := jsonb_array_length(p_signs);
  insert into public.rehearsal (id, org_id, project_id, held_on, held_by, stage, before_work, deputy, language, ways_state)
  values (v_id, app.org_id(), p_project, p_today, app.user_id(), v_stage, not app.work_started(p_project), p_deputy, p_language,
          case when p_deputy and v_n > 0 then 'waiting' else 'off' end);
  insert into public.rehearsal_sign (id, org_id, project_id, rehearsal_id, ref, position, key, facts, sources)
  select app.uuidv7(), app.org_id(), p_project, v_id, 'S' || s.n, s.n, s.v->>'key', s.v->'facts', coalesce(s.v->'sources', '[]'::jsonb)
  from jsonb_array_elements(p_signs) with ordinality as s(v, n);
  return v_id;
end $$;

-- A manager's answer to one way or one sign of the latest rehearsal (earlier ones are read-only), kept
-- with who and when: `risk` makes a draft risk titled as the way or the sign, linked to the tasks and
-- entries its signs name, for a manager to confirm as any draft; `tried` keeps the scenario the time
-- machine saved, if any; `covered` and `not_likely` keep their reason. Answering again replaces the answer
-- (a draft risk already made stays). Returns the answer's id.
create function app.answer_rehearsal(p_item uuid, p_answer text, p_reason text, p_title text, p_scenario uuid, p_today date) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_rehearsal uuid;
  v_project uuid;
  v_way boolean;
  v_signs text[];
  v_risk uuid;
  v_id uuid;
  v_task uuid;
  v_entry uuid;
begin
  select w.rehearsal_id, w.project_id, true, w.signs into v_rehearsal, v_project, v_way, v_signs
  from public.rehearsal_way w where w.id = p_item and w.org_id = app.org_id();
  if not found then
    select s.rehearsal_id, s.project_id, false, array[s.ref] into v_rehearsal, v_project, v_way, v_signs
    from public.rehearsal_sign s where s.id = p_item and s.org_id = app.org_id();
  end if;
  if v_rehearsal is null or not app.manages_project(v_project) then
    raise exception 'only the managers answer the rehearsal' using errcode = '42501';
  end if;
  if exists (select 1 from public.rehearsal r where r.project_id = v_project and r.id > v_rehearsal) then
    raise exception 'an earlier rehearsal is read-only' using errcode = '42501';
  end if;
  if p_answer not in ('risk', 'tried', 'covered', 'not_likely') then
    raise exception 'unknown answer' using errcode = '22023';
  end if;
  if p_answer = 'risk' then
    if p_title is null or length(btrim(p_title)) not between 1 and 300 then
      raise exception 'a risk needs its title' using errcode = '22023';
    end if;
    select a.risk_id into v_risk from public.rehearsal_answer a where (a.way_id = p_item or a.sign_id = p_item) and a.risk_id is not null;
    if v_risk is null then
      v_risk := app.uuidv7();
      insert into public.register_entry (id, org_id, project_id, kind, title, status, raised_on, fields, refs, state, origin, sharing, created_by)
      values (v_risk, app.org_id(), v_project, 'risk', btrim(p_title), 'open', p_today,
              jsonb_build_object('likelihood', null, 'impact', null, 'cause', null, 'effect', null, 'response', null, 'earlySign', null),
              '[]'::jsonb, 'draft', 'entry', 'internal', app.user_id());
      -- Linked to the records its signs name: the tasks it threatens, and the register entries it relates to.
      for v_task in
        select distinct t.v::uuid from public.rehearsal_sign s, jsonb_array_elements_text(coalesce(s.facts->'taskIds', '[]'::jsonb)) t(v)
        where s.rehearsal_id = v_rehearsal and s.ref = any (v_signs)
          and exists (select 1 from public.plan_task pt where pt.project_id = v_project and pt.id = t.v::uuid)
      loop
        insert into public.record_link (id, org_id, project_id, from_type, from_id, to_type, to_id, relation, created_by)
        values (app.uuidv7(), app.org_id(), v_project, 'register_entry', v_risk, 'plan_task', v_task, 'threatens', app.user_id());
      end loop;
      for v_entry in
        select distinct e.v::uuid from public.rehearsal_sign s, jsonb_array_elements_text(coalesce(s.facts->'entryIds', '[]'::jsonb)) e(v)
        where s.rehearsal_id = v_rehearsal and s.ref = any (v_signs)
          and exists (select 1 from public.register_entry re where re.project_id = v_project and re.id = e.v::uuid and re.state = 'confirmed')
      loop
        insert into public.record_link (id, org_id, project_id, from_type, from_id, to_type, to_id, relation, created_by)
        values (app.uuidv7(), app.org_id(), v_project, 'register_entry', v_risk, 'register_entry', v_entry, 'related', app.user_id());
      end loop;
    end if;
  end if;
  delete from public.rehearsal_answer a where a.way_id = p_item or a.sign_id = p_item;
  v_id := app.uuidv7();
  insert into public.rehearsal_answer (id, org_id, project_id, rehearsal_id, way_id, sign_id, answer, reason, risk_id, scenario_id, answered_by, answered_on)
  values (v_id, app.org_id(), v_project, v_rehearsal, case when v_way then p_item end, case when not v_way then p_item end, p_answer,
          case when p_answer in ('covered', 'not_likely') then nullif(btrim(p_reason), '') end,
          case when p_answer = 'risk' then v_risk end, case when p_answer = 'tried' then p_scenario end, app.user_id(), p_today);
  return v_id;
end $$;

-- Keeps on an answer `tried` the scenario a manager saved from "Try it in the time machine" (section 7.4):
-- the answer to that way or sign on the latest rehearsal (earlier ones are read-only), with no scenario
-- kept yet, and a scenario of the same project. Anything else is left as it is; returns whether it kept it.
create function app.rehearsal_scenario(p_item uuid, p_scenario uuid) returns boolean
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_project uuid;
begin
  select w.project_id into v_project from public.rehearsal_way w where w.id = p_item and w.org_id = app.org_id();
  if not found then
    select s.project_id into v_project from public.rehearsal_sign s where s.id = p_item and s.org_id = app.org_id();
  end if;
  if v_project is null or not app.manages_project(v_project) then
    raise exception 'only the managers answer the rehearsal' using errcode = '42501';
  end if;
  update public.rehearsal_answer a set scenario_id = p_scenario
  where (a.way_id = p_item or a.sign_id = p_item) and a.answer = 'tried' and a.scenario_id is null
    and not exists (select 1 from public.rehearsal r where r.project_id = a.project_id and r.id > a.rehearsal_id)
    and exists (select 1 from public.scenario s where s.id = p_scenario and s.project_id = a.project_id);
  return found;
end $$;

-- Whether a rehearsal of the project is held (section 7.5): every way of one rehearsal answered, or every
-- sign when Deputy gave it no way (off, failed, or no way kept). One waiting for Deputy is not held yet.
-- Told only to someone who sees the project, in their own organisation; anyone else reads no.
create function app.rehearsal_held(p_project uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select app.can_see_project(p_project) and exists (
    select 1 from public.rehearsal r
    where r.project_id = p_project and r.ways_state <> 'waiting'
      and case when exists (select 1 from public.rehearsal_way w where w.rehearsal_id = r.id)
               then not exists (select 1 from public.rehearsal_way w where w.rehearsal_id = r.id
                                  and not exists (select 1 from public.rehearsal_answer a where a.way_id = w.id))
               else not exists (select 1 from public.rehearsal_sign s where s.rehearsal_id = r.id
                                  and not exists (select 1 from public.rehearsal_answer a where a.sign_id = s.id)) end)
$$;

-- Readiness (migrations 0023 and 0045) with `rehearsal`: whether one is held, listed while the project is in Starting up
-- before any work has started, and after that once a rehearsal was held then. A project already under way, such as the
-- demo's, reads the readiness it read before. A yes or no, like the rest a count, for everyone who reads readiness.
alter function app.readiness_evidence(uuid, date) rename to readiness_evidence_3f;
revoke execute on function app.readiness_evidence_3f(uuid, date) from almodeer_app;

create function app.readiness_evidence(p uuid, p_today date default null) returns jsonb
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  with b as (select app.readiness_evidence_3f(p, p_today) as e)
  select case
    when b.e is null then null
    when ((select pr.phase from public.project pr where pr.id = p) = 'initiating' and not app.work_started(p))
      or exists (select 1 from public.rehearsal r where r.project_id = p and r.stage = 'initiating' and r.before_work)
      then b.e || jsonb_build_object('rehearsal', jsonb_build_object('held', app.rehearsal_held(p)))
    else b.e
  end
  from b
$$;

-- The queue and What Deputy did.
alter table job drop constraint job_kind_check;
alter table job add constraint job_kind_check check (kind in ('parse_document', 'read_documents', 'draft_plan', 'challenge_plan', 'draft_kickoff',
  'draft_progress', 'brief_topic', 'draft_registers', 'check_request', 'decision_options', 'prepare_report', 'draft_report', 'custom_report_query',
  'suggest_approach', 'answer_question', 'read_archive_text', 'make_thumbnail', 'export_archive', 'rehearse_failures'));
insert into job_subject_table (kind, table_name) values ('rehearse_failures', 'rehearsal');

alter table assistant_action drop constraint assistant_action_task_check;
alter table assistant_action add constraint assistant_action_task_check check (task in ('read_documents', 'draft_plan', 'challenge_plan',
  'draft_kickoff', 'draft_progress', 'brief_topic', 'check_request', 'decision_options', 'draft_report', 'draft_minutes', 'draft_registers',
  'custom_report_query', 'suggest_approach', 'answer_question', 'rehearse_failures', 'suggest_habit'));
alter table assistant_action drop constraint assistant_action_3h;
alter table assistant_action add constraint assistant_action_4b check (
  task in ('read_documents', 'draft_plan', 'challenge_plan', 'draft_kickoff', 'draft_progress', 'brief_topic',
    'check_request', 'decision_options', 'draft_registers', 'draft_report', 'custom_report_query', 'suggest_approach', 'answer_question',
    'rehearse_failures', 'suggest_habit')
  and subject_type in ('extraction_run', 'plan_run', 'kickoff_draft', 'progress_draft', 'meeting_brief', 'decision', 'project', 'outgoing', 'organisation')
  and (task not in ('check_request', 'decision_options') or subject_type = 'decision')
  and (task not in ('draft_registers', 'custom_report_query', 'suggest_approach', 'rehearse_failures', 'suggest_habit')
       or (subject_type = 'project' and subject_id = project_id))
  and (task <> 'draft_report' or subject_type = 'outgoing')
  and (task <> 'answer_question'
       or (subject_type = 'project' and subject_id = project_id)
       or (subject_type = 'organisation' and subject_id = org_id and project_id is null))
  and ((project_id is null) = (subject_type = 'organisation'))
  and (subject_type not in ('decision', 'project', 'outgoing', 'organisation')
       or task in ('check_request', 'decision_options', 'draft_registers', 'draft_report', 'custom_report_query', 'suggest_approach', 'answer_question',
                   'rehearse_failures', 'suggest_habit'))
  and (proposal is null
       or task in ('check_request', 'decision_options', 'draft_registers', 'draft_report', 'custom_report_query', 'suggest_approach', 'answer_question',
                   'rehearse_failures', 'suggest_habit')));

-- Restrictive: a suggest_habit row is its asker's alone, a manager and an admin included (E105).
create policy assistant_action_habit_asker_only on assistant_action as restrictive for all
  using (task <> 'suggest_habit' or requested_by = app.user_id())
  with check (task <> 'suggest_habit' or requested_by = app.user_id());

-- Row-level security: the managers of the project, and nobody else.
alter table rehearsal enable row level security;
alter table rehearsal_sign enable row level security;
alter table rehearsal_way enable row level security;
alter table rehearsal_answer enable row level security;
alter table rehearsal_dismissal enable row level security;

create policy rehearsal_select on rehearsal for select using (org_id = app.org_id() and app.manages_project(project_id));
create policy rehearsal_insert on rehearsal for insert with check (org_id = app.org_id() and app.manages_project(project_id) and held_by = app.user_id());
-- Deputy's job, running as the manager who rehearsed, records what became of the ways.
create policy rehearsal_update on rehearsal for update using (org_id = app.org_id() and app.manages_project(project_id))
  with check (org_id = app.org_id() and app.manages_project(project_id));
create policy rehearsal_sign_select on rehearsal_sign for select using (org_id = app.org_id() and app.manages_project(project_id));
create policy rehearsal_sign_insert on rehearsal_sign for insert with check (org_id = app.org_id() and app.manages_project(project_id));
create policy rehearsal_way_select on rehearsal_way for select using (org_id = app.org_id() and app.manages_project(project_id));
create policy rehearsal_way_insert on rehearsal_way for insert with check (org_id = app.org_id() and app.manages_project(project_id));
create policy rehearsal_answer_select on rehearsal_answer for select using (org_id = app.org_id() and app.manages_project(project_id));
create policy rehearsal_dismissal_select on rehearsal_dismissal for select using (org_id = app.org_id() and app.manages_project(project_id));
create policy rehearsal_dismissal_insert on rehearsal_dismissal for insert with check (
  org_id = app.org_id() and app.manages_project(project_id) and dismissed_by = app.user_id());

-- Privileges.
revoke execute on all functions in schema app from public;
grant execute on function
  app.start_rehearsal(uuid, date, boolean, locale, jsonb),
  app.answer_rehearsal(uuid, text, text, text, uuid, date),
  app.rehearsal_scenario(uuid, uuid),
  app.rehearsal_held(uuid),
  app.work_started(uuid),
  app.readiness_evidence(uuid, date)
  to almodeer_app;
grant select, insert on rehearsal to almodeer_app;
grant update (ways_state, kept, dropped, hand_written) on rehearsal to almodeer_app;
grant select, insert on rehearsal_sign to almodeer_app;
grant select, insert on rehearsal_way to almodeer_app;
grant select on rehearsal_answer to almodeer_app;
grant select, insert on rehearsal_dismissal to almodeer_app;

-- An archived project is read-only: every new table with a project's id gets the guard.
select app.install_archive_guards();
