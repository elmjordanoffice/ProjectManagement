-- Phase 1b: the plan set (docs/plan-set.md). The charter, scope statement, schedule, stakeholder
-- register, responsibility matrix, risk register and communication plan, each kept as numbered
-- versions; the second opinion on each version and the manager's answers; the two kickoff drafts;
-- and the manager's readiness marks.
--
-- Who may do what (enforced here and tested in test/plans.test.ts):
--   read every version, draft, edit, ask for a second opinion, answer it:  manager, co-manager
--   approve a version, move the project to another stage:                  the project manager only
--   read approved versions (and the ones they replaced):                   team member, sponsor
--   see the second opinion, the kickoff drafts and Deputy's runs:          manager, co-manager
--   mark a readiness item:                                                 manager, co-manager
--   see readiness (counts and approved plans only, never contract text):  our side of the project:
--     its members other than client and vendor representatives, and the organisation's owners,
--     admins and portfolio leads. Readiness is the manager's own checklist, not the client's.
-- Plans quote confirmed facts. Team members and the sponsor therefore see a fact once the project
-- manager approves a plan that holds it, and not before.

create type plan_kind as enum ('charter', 'scope', 'schedule', 'stakeholders', 'responsibilities', 'risks', 'communication');
create type plan_version_status as enum ('draft', 'approved', 'superseded');
create type plan_run_kind as enum ('draft', 'challenge', 'kickoff');
create type challenge_origin as enum ('check', 'deputy');
create type challenge_response as enum ('open', 'accepted', 'adjusted', 'dismissed');
create type kickoff_kind as enum ('kickoff_outline', 'client_email');
create type readiness_mark_status as enum ('ready', 'not_applicable');

-- The project manager alone: approvals and stage moves are theirs, not the co-manager's.
create function app.is_project_manager(p uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select coalesce(app.can_see_project(p) and app.project_role(p) = 'manager', false)
$$;

create function app.sees_readiness(p uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select coalesce(app.can_see_project(p) and app.org_role() <> 'guest'
    and coalesce(app.project_role(p)::text, '') not in ('client_rep', 'vendor_rep'), false)
$$;

-- One plan of each kind per project. `current_version_id` is the newest version, draft or
-- approved; `approved_version_id` is the version in force.
create table plan_document (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  kind plan_kind not null,
  current_version_id uuid,
  approved_version_id uuid,
  created_by uuid not null references app_user(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  unique (project_id, kind),
  unique (org_id, id)
);

-- Deputy's work on the plan set: drafting a plan, a second opinion, or a kickoff draft. Usage and
-- the outcome only; never the text sent or received.
create table plan_run (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  kind plan_run_kind not null,
  document_id uuid,
  plan_version_id uuid,
  -- The version's row version when the second opinion was asked for: a later edit makes it stale.
  seen_version integer,
  kickoff_kind kickoff_kind,
  language locale not null,
  status run_status not null default 'queued',
  model text,
  effort text,
  prompt_version text,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  cache_read_tokens integer not null default 0,
  cache_write_tokens integer not null default 0,
  error_code text check (error_code is null or error_code ~ '^[a-z_]{1,40}$'),
  requested_by uuid not null references app_user(id),
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (org_id, document_id) references plan_document(org_id, id) on delete cascade,
  unique (org_id, id),
  check ((kind = 'kickoff') = (kickoff_kind is not null)),
  check (kind = 'kickoff' or document_id is not null),
  check ((kind = 'challenge') = (plan_version_id is not null and seen_version is not null))
);
create index plan_run_project_idx on plan_run(project_id, created_at desc);
create index plan_run_version_idx on plan_run(plan_version_id, created_at desc) where kind = 'challenge';

-- A numbered version of a plan. `content` follows the plan kind's schema (packages/domain/src/plans.ts);
-- `summary` is what readiness needs from it, worked out by the server whenever it is saved.
-- Only a draft changes; approving freezes it.
create table plan_version (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  document_id uuid not null,
  number integer not null check (number >= 1),
  content jsonb not null check (jsonb_typeof(content) = 'object'),
  summary jsonb not null check (jsonb_typeof(summary) = 'object'),
  status plan_version_status not null default 'draft',
  run_id uuid,
  created_by uuid not null references app_user(id),
  approved_by uuid references app_user(id),
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (org_id, document_id) references plan_document(org_id, id) on delete cascade,
  foreign key (org_id, run_id) references plan_run(org_id, id),
  unique (document_id, number),
  unique (org_id, id),
  check ((status = 'draft') = (approved_at is null)),
  check ((approved_by is null) = (approved_at is null)),
  check (octet_length(content::text) <= 400000)
);
create index plan_version_document_idx on plan_version(document_id, number desc);
-- At most one draft and one approved version of a plan at a time.
create unique index plan_version_one_draft on plan_version(document_id) where status = 'draft';
create unique index plan_version_one_approved on plan_version(document_id) where status = 'approved';

alter table plan_document
  add foreign key (org_id, current_version_id) references plan_version(org_id, id),
  add foreign key (org_id, approved_version_id) references plan_version(org_id, id);
alter table plan_run
  add foreign key (org_id, plan_version_id) references plan_version(org_id, id) on delete cascade;

-- An approved version's content, summary and number never change, whoever asks.
create function app.freeze_plan_version() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
begin
  if old.status <> 'draft' and (new.content is distinct from old.content or new.summary is distinct from old.summary
     or new.number is distinct from old.number or new.document_id is distinct from old.document_id) then
    raise exception 'an approved version cannot change' using errcode = '42501';
  end if;
  if old.status = 'superseded' and new.status <> 'superseded' then
    raise exception 'a replaced version stays replaced' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger plan_version_freeze before update on plan_version for each row execute function app.freeze_plan_version();

-- A point raised by the second opinion: one of Almodeer's checks (`code`, worded by the app) or one
-- of Deputy's points (its own words). The manager's answer is kept with it.
create table plan_challenge (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  run_id uuid not null,
  plan_version_id uuid not null,
  ordinal integer not null default 0,
  origin challenge_origin not null,
  section text not null check (section ~ '^[a-z]{1,40}$'),
  entry_id text check (entry_id is null or length(entry_id) between 1 and 64),
  code text check (code is null or code ~ '^[a-z_]{1,40}$'),
  subject text check (subject is null or length(subject) <= 1000),
  weakness text check (weakness is null or length(weakness) between 1 and 600),
  why text check (why is null or length(why) between 1 and 1000),
  usually text check (usually is null or length(usually) between 1 and 1000),
  fix text check (fix is null or length(fix) between 1 and 1000),
  refs jsonb not null default '[]' check (jsonb_typeof(refs) = 'array'),
  response challenge_response not null default 'open',
  reason text check (reason is null or length(reason) between 1 and 1000),
  responded_by uuid references app_user(id),
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (org_id, run_id) references plan_run(org_id, id) on delete cascade,
  foreign key (org_id, plan_version_id) references plan_version(org_id, id) on delete cascade,
  check ((origin = 'check') = (code is not null)),
  check (origin = 'check' or (weakness is not null and why is not null and fix is not null)),
  check ((response = 'open') = (responded_at is null)),
  check ((responded_by is null) = (responded_at is null)),
  -- Adjusting says how; dismissing says why.
  check (response not in ('adjusted', 'dismissed') or reason is not null)
);
create index plan_challenge_version_idx on plan_challenge(plan_version_id, run_id);

-- The two kickoff drafts. Almodeer sends neither: "sent" records that the manager sent the email
-- from their own mail, after which it no longer changes.
create table kickoff_draft (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  kind kickoff_kind not null,
  content jsonb not null check (jsonb_typeof(content) = 'object' and octet_length(content::text) <= 100000),
  run_id uuid,
  created_by uuid not null references app_user(id),
  sent_by uuid references app_user(id),
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (org_id, run_id) references plan_run(org_id, id),
  unique (project_id, kind),
  check ((sent_by is null) = (sent_at is null)),
  check (kind = 'client_email' or sent_at is null)
);

create function app.freeze_sent_email() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
begin
  if old.sent_at is not null and (new.content is distinct from old.content or new.sent_at is distinct from old.sent_at) then
    raise exception 'a sent email cannot change' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger kickoff_draft_freeze before update on kickoff_draft for each row execute function app.freeze_sent_email();

-- What the manager confirms about readiness that Almodeer cannot see, or that does not apply.
create table readiness_mark (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  key text not null check (key ~ '^[a-zA-Z]{1,40}$'),
  status readiness_mark_status not null,
  note text not null check (length(note) between 1 and 600),
  marked_by uuid not null references app_user(id),
  marked_at timestamptz not null default now(),
  version integer not null default 1,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  unique (project_id, key)
);

-- Deputy's plan-set jobs join the queue.
alter table job drop constraint job_kind_check;
alter table job add constraint job_kind_check check (kind in ('parse_document', 'read_documents', 'draft_plan', 'challenge_plan', 'draft_kickoff'));

-- Approving a version. The project manager only; refused while a point of the latest second
-- opinion is unanswered or still being worked out, and refused without a second opinion unless
-- the manager confirms. The version approved before it is marked replaced. Returns the plan's new
-- row version, or raises 'version_conflict' when the version changed since it was read.
create function app.approve_plan(p_version uuid, p_row_version integer, p_without_review boolean) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v record;
  latest record;
  open_points integer;
  v_doc_version integer;
begin
  select pv.id, pv.org_id, pv.project_id, pv.document_id, pv.status, pv.version into v
  from public.plan_version pv where pv.id = p_version and pv.org_id = app.org_id();
  if v.id is null or not app.manages_project(v.project_id) then
    raise exception 'plan not found' using errcode = 'P0002';
  end if;
  if not app.is_project_manager(v.project_id) then
    raise exception 'only the project manager approves plans' using errcode = '42501';
  end if;
  if v.status <> 'draft' then
    raise exception 'only a draft is approved' using errcode = '22023';
  end if;
  if v.version <> p_row_version then
    raise exception 'version_conflict' using errcode = '40001';
  end if;
  select r.id, r.status into latest from public.plan_run r
  where r.plan_version_id = v.id and r.kind = 'challenge' order by r.created_at desc, r.id desc limit 1;
  if latest.id is null then
    if not coalesce(p_without_review, false) then
      raise exception 'review_missing' using errcode = '22023';
    end if;
  else
    if latest.status in ('queued', 'running') then
      raise exception 'review_running' using errcode = '22023';
    end if;
    select count(*) into open_points from public.plan_challenge c where c.run_id = latest.id and c.response = 'open';
    if open_points > 0 then
      raise exception 'review_open' using errcode = '22023', detail = open_points::text;
    end if;
  end if;
  update public.plan_version set status = 'superseded', updated_at = now()
  where document_id = v.document_id and status = 'approved';
  update public.plan_version set status = 'approved', approved_by = app.user_id(), approved_at = now(), updated_at = now(), version = version + 1
  where id = v.id;
  update public.plan_document set approved_version_id = v.id, current_version_id = v.id, updated_at = now(), version = version + 1
  where id = v.document_id
  returning version into v_doc_version;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), v.org_id, v.project_id, app.user_id(), 'plan.approve', 'plan_version', v.id,
    jsonb_build_object('document', v.document_id, 'reviewed', latest.id is not null));
  return v_doc_version;
end $$;

-- Moving the project to another stage: the project manager only. Returns the project's new row version.
create function app.set_stage(p_project uuid, p_stage stage, p_row_version integer) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  pr record;
  v_version integer;
begin
  select p.id, p.org_id, p.phase, p.version into pr from public.project p where p.id = p_project and p.org_id = app.org_id();
  if pr.id is null or not app.can_see_project(pr.id) then
    raise exception 'project not found' using errcode = 'P0002';
  end if;
  if not app.is_project_manager(pr.id) then
    raise exception 'only the project manager moves the project' using errcode = '42501';
  end if;
  if pr.version <> p_row_version then
    raise exception 'version_conflict' using errcode = '40001';
  end if;
  if pr.phase = p_stage then return pr.version; end if;
  update public.project set phase = p_stage, updated_at = now(), version = version + 1 where id = pr.id returning version into v_version;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), pr.org_id, pr.id, app.user_id(), 'project.stage', 'project', pr.id, jsonb_build_object('from', pr.phase, 'to', p_stage));
  return v_version;
end $$;

-- What readiness is judged on: counts, and the summaries of approved plans. No text from the
-- contract, so it is the same for everyone on our side of the project, including those who cannot
-- read the documents. Null for anyone else.
create function app.readiness_evidence(p uuid) returns jsonb
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  -- The latest completed reading is the one under review; earlier readings were replaced by it.
  with latest as (
    select r.id from public.extraction_run r
    where r.project_id = p and r.org_id = app.org_id() and r.status = 'succeeded'
    order by r.finished_at desc nulls last, r.id desc limit 1),
  items as (
    select i.review_status from public.contract_item i
    where i.project_id = p and i.org_id = app.org_id() and (i.run_id = (select id from latest) or i.origin = 'manual'))
  select case when not app.sees_readiness(p) then null else jsonb_build_object(
    'reading', jsonb_build_object(
      'finished', exists (select 1 from latest),
      'proposed', (select count(*) from items where review_status = 'proposed'),
      'confirmed', (select count(*) from items where review_status in ('confirmed', 'corrected'))),
    'findings', jsonb_build_object(
      'open', (select count(*) from public.finding f where f.run_id = (select id from latest) and f.status = 'open'),
      'total', (select count(*) from public.finding f where f.run_id = (select id from latest))),
    'questions', jsonb_build_object(
      'open', (select count(*) from public.question q where q.run_id = (select id from latest) and q.status = 'open'),
      'total', (select count(*) from public.question q where q.run_id = (select id from latest))),
    'sponsorNamed', exists (select 1 from public.project_member m where m.project_id = p and m.org_id = app.org_id() and m.role = 'sponsor'),
    'clientEmailSent', exists (select 1 from public.kickoff_draft k where k.project_id = p and k.org_id = app.org_id() and k.kind = 'client_email' and k.sent_at is not null),
    'approved', coalesce((
      select jsonb_object_agg(d.kind, v.summary)
      from public.plan_document d join public.plan_version v on v.id = d.approved_version_id
      where d.project_id = p and d.org_id = app.org_id()), '{}'::jsonb))
  end
$$;

-- Row-level security.
alter table plan_document enable row level security;
alter table plan_run enable row level security;
alter table plan_version enable row level security;
alter table plan_challenge enable row level security;
alter table kickoff_draft enable row level security;
alter table readiness_mark enable row level security;

create policy plan_document_select on plan_document for select using (org_id = app.org_id() and app.sees_plan(project_id));
create policy plan_document_insert on plan_document for insert with check (
  org_id = app.org_id() and app.manages_project(project_id) and created_by = app.user_id()
  and current_version_id is null and approved_version_id is null);
-- Pointing at a new draft is an edit; pointing at an approved version happens only in app.approve_plan.
create policy plan_document_update on plan_document for update
  using (org_id = app.org_id() and app.manages_project(project_id))
  with check (org_id = app.org_id() and app.manages_project(project_id));

create policy plan_version_select_manager on plan_version for select using (org_id = app.org_id() and app.manages_project(project_id));
create policy plan_version_select_approved on plan_version for select using (
  org_id = app.org_id() and status in ('approved', 'superseded') and app.sees_plan(project_id));
create policy plan_version_insert on plan_version for insert with check (
  org_id = app.org_id() and app.manages_project(project_id) and created_by = app.user_id() and status = 'draft');
create policy plan_version_update on plan_version for update
  using (org_id = app.org_id() and app.manages_project(project_id) and status = 'draft')
  with check (org_id = app.org_id() and app.manages_project(project_id) and status = 'draft');

create policy plan_run_select on plan_run for select using (org_id = app.org_id() and app.manages_project(project_id));
create policy plan_run_insert on plan_run for insert with check (
  org_id = app.org_id() and app.manages_project(project_id) and requested_by = app.user_id() and status = 'queued');
create policy plan_run_update on plan_run for update
  using (org_id = app.org_id() and app.manages_project(project_id))
  with check (org_id = app.org_id() and app.manages_project(project_id));

create policy plan_challenge_select on plan_challenge for select using (org_id = app.org_id() and app.manages_project(project_id));
create policy plan_challenge_insert on plan_challenge for insert with check (
  org_id = app.org_id() and app.manages_project(project_id) and response = 'open');
create policy plan_challenge_update on plan_challenge for update
  using (org_id = app.org_id() and app.manages_project(project_id))
  with check (org_id = app.org_id() and app.manages_project(project_id) and (responded_by is null or responded_by = app.user_id()));

create policy kickoff_draft_select on kickoff_draft for select using (org_id = app.org_id() and app.manages_project(project_id));
create policy kickoff_draft_insert on kickoff_draft for insert with check (
  org_id = app.org_id() and app.manages_project(project_id) and created_by = app.user_id() and sent_at is null);
create policy kickoff_draft_update on kickoff_draft for update
  using (org_id = app.org_id() and app.manages_project(project_id))
  with check (org_id = app.org_id() and app.manages_project(project_id) and (sent_by is null or sent_by = app.user_id()));

create policy readiness_mark_select on readiness_mark for select using (org_id = app.org_id() and app.sees_readiness(project_id));
create policy readiness_mark_insert on readiness_mark for insert with check (
  org_id = app.org_id() and app.manages_project(project_id) and marked_by = app.user_id());
create policy readiness_mark_update on readiness_mark for update
  using (org_id = app.org_id() and app.manages_project(project_id))
  with check (org_id = app.org_id() and app.manages_project(project_id) and marked_by = app.user_id());
create policy readiness_mark_delete on readiness_mark for delete using (org_id = app.org_id() and app.manages_project(project_id));

-- Audit: drafts, new versions, edits, second opinions, answers, kickoff drafts and readiness marks.
-- Ids, kinds and states only; never a plan's words or a reason's text.
create function app.audit_plans() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  rec record;
  action text;
  details jsonb := '{}';
begin
  if tg_op = 'DELETE' then rec := old; else rec := new; end if;
  if tg_table_name = 'plan_version' then
    if tg_op = 'INSERT' then
      action := 'plan.draft';
      details := jsonb_build_object('document', new.document_id, 'number', new.number, 'run', new.run_id);
    elsif new.content is distinct from old.content then
      action := 'plan.edit';
      details := jsonb_build_object('document', new.document_id, 'number', new.number);
    else
      return null;
    end if;
  elsif tg_table_name = 'plan_run' then
    action := 'plan_run.' || new.kind;
    details := jsonb_build_object('document', new.document_id, 'version', new.plan_version_id, 'kickoff', new.kickoff_kind);
  elsif tg_table_name = 'plan_challenge' then
    if tg_op = 'INSERT' or new.response is not distinct from old.response then return null; end if;
    action := 'plan_challenge.' || case new.response when 'open' then 'reopen' when 'accepted' then 'accept' when 'adjusted' then 'adjust' else 'dismiss' end;
    details := jsonb_build_object('version', new.plan_version_id, 'origin', new.origin);
  elsif tg_table_name = 'kickoff_draft' then
    if tg_op = 'UPDATE' and new.sent_at is not null and old.sent_at is null then
      action := 'kickoff_draft.sent';
    elsif tg_op = 'INSERT' or new.content is distinct from old.content then
      action := 'kickoff_draft.' || case when tg_op = 'INSERT' then 'draft' else 'edit' end;
    else
      return null;
    end if;
    details := jsonb_build_object('kind', new.kind);
  elsif tg_table_name = 'readiness_mark' then
    action := 'readiness.' || case when tg_op = 'DELETE' then 'clear' else 'mark' end;
    details := jsonb_build_object('key', rec.key, 'status', rec.status);
  end if;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), rec.org_id, rec.project_id, app.user_id(), action, tg_table_name, rec.id, details);
  return null;
end $$;

create trigger plan_version_audit after insert or update on plan_version for each row execute function app.audit_plans();
create trigger plan_run_audit after insert on plan_run for each row execute function app.audit_plans();
create trigger plan_challenge_audit after update on plan_challenge for each row execute function app.audit_plans();
create trigger kickoff_draft_audit after insert or update on kickoff_draft for each row execute function app.audit_plans();
create trigger readiness_mark_audit after insert or update or delete on readiness_mark for each row execute function app.audit_plans();

-- Live updates: the same channel as the Project plan, so an open plan page refetches when someone
-- else edits, approves or answers. Ids only.
create trigger plan_document_notify after insert or update on plan_document for each row execute function app.notify_plan();
create trigger plan_version_notify after insert or update on plan_version for each row execute function app.notify_plan();
create trigger plan_run_notify after insert or update on plan_run for each row execute function app.notify_plan();
create trigger plan_challenge_notify after insert or update on plan_challenge for each row execute function app.notify_plan();
create trigger kickoff_draft_notify after insert or update on kickoff_draft for each row execute function app.notify_plan();
create trigger readiness_mark_notify after insert or update or delete on readiness_mark for each row execute function app.notify_plan();

-- notify_plan only knew the project's calendar columns; a stage move is news too.
create or replace function app.notify_plan() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  rec record;
begin
  if tg_op = 'DELETE' then rec := old; else rec := new; end if;
  if tg_table_name = 'project' then
    if new.working_weekdays is not distinct from old.working_weekdays and new.holidays is not distinct from old.holidays
       and new.time_zone is not distinct from old.time_zone and new.phase is not distinct from old.phase then return null; end if;
    perform pg_notify('almodeer_plan', json_build_object('org', rec.org_id, 'project', rec.id)::text);
  else
    perform pg_notify('almodeer_plan', json_build_object('org', rec.org_id, 'project', rec.project_id)::text);
  end if;
  return null;
end $$;

-- Privileges.
revoke execute on all functions in schema app from public;
grant execute on function app.is_project_manager(uuid), app.sees_readiness(uuid), app.approve_plan(uuid, integer, boolean), app.set_stage(uuid, stage, integer),
  app.readiness_evidence(uuid) to almodeer_app;
grant select, insert on plan_document, plan_version, plan_run, plan_challenge, kickoff_draft to almodeer_app;
grant select, insert, delete on readiness_mark to almodeer_app;
grant update (current_version_id, updated_at, version) on plan_document to almodeer_app;
grant update (content, summary, run_id, updated_at, version) on plan_version to almodeer_app;
grant update (status, model, effort, prompt_version, input_tokens, output_tokens, cache_read_tokens, cache_write_tokens,
  error_code, started_at, finished_at, updated_at, version) on plan_run to almodeer_app;
grant update (response, reason, responded_by, responded_at, updated_at, version) on plan_challenge to almodeer_app;
grant update (content, run_id, sent_by, sent_at, updated_at, version) on kickoff_draft to almodeer_app;
grant update (status, note, marked_by, marked_at, version) on readiness_mark to almodeer_app;
