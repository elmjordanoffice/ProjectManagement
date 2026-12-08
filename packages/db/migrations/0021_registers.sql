-- Step 3b: the project's registers (docs/spaces-and-registers.md, docs/architecture.md section 3.8).
-- One table of entries holds risks, assumptions, issues, dependencies, lessons and benefits, so the
-- risk register, the RAID log and the issue, assumption and dependency logs are queries over the same
-- rows (the views risk_register and raid_log), never copies. Beside it: the stakeholder register and
-- the managers' assessments, the responsibility matrix, the communication plan, the quality checks,
-- proposed changes waiting for a manager, links between records, dismissed gap checks, the budget with
-- its costs, the decision log and the change log.
--
-- What every register row shares (register_entry, stakeholder, raci_assignment, communication_item,
-- quality_check): a state (draft, confirmed or set aside, with who and when), where it came from, a
-- sharing mark, a version for conflicts, audit rows with ids, states and versions only, and live
-- updates through app.notify_plan. Code and Deputy write drafts; the project manager or co-manager
-- confirms, corrects or sets one aside. A change proposed to a confirmed row waits in
-- register_proposal and is applied only through app.apply_proposal, while the row is still at the
-- version the proposal read.
--
-- Who may do what (enforced here and tested in test/registers.test.ts, test/sponsor.test.ts and
-- test/decisions.test.ts):
--   drafts, rows set aside, proposals, gap checks:   the project manager and co-manager only
--   confirmed risks, assumptions, issues,
--     dependencies, lessons, benefits:               managers all; a team member those they own or are
--                                                    named in; the sponsor all, read-only
--   an entry's status, review date and note:         its owner who is a team member, through
--                                                    app.set_entry_status, which changes nothing else;
--                                                    the managers edit everything
--   responsibility matrix:                           managers edit; team members and the sponsor read
--                                                    every confirmed letter
--   stakeholder rows:                                managers; the sponsor through app.shared_stakeholders,
--                                                    without the ratings of our side's people
--   stakeholder assessments:                         managers only, append-only
--   communication items:                             managers all; a team member those they own or are
--                                                    named in; the sponsor all, read-only
--   quality checks:                                  managers record; a team member reads those of the
--                                                    subjects where they hold R or A; the sponsor all
--   budget lines, finance imports, costs:            managers only; no cost names a person
--   decisions:                                       managers; a team member or the sponsor those that
--                                                    involve them, never one on a client request;
--                                                    deciding is the project manager's, through
--                                                    app.decide_decision
--   change requests:                                 managers only
--   links between records:                           whoever reads both ends; managers make them
-- Client and vendor representatives, observers and the organisation's leaders without a project role
-- have no policy on any of these tables, so they read none of them.
--
-- The check-in behind an issue (register_entry.source_checkin_id) and behind a slip decision
-- (decision.checkin_id) has no select grant for the app role: the managers and the person whose
-- check-in it is read it through app.entry_checkin_source and app.decision_checkin_source. From this
-- step the sponsor reads no one else's check-in (decision E32): the check-in read policy and the task
-- history leave them out, apart from their own.
--
-- Left to later steps: the generated `search` columns and app.search_memory (project memory), the
-- carry-over of the four Phase 1b plans into the registers (section 3.8.1), the registers' counts in
-- app.readiness_evidence, and the rule that schedules a communication item (step 3c). Origin
-- `minutes` waits for step 3e and a benefit's realised and not realised wait for measuring in Phase 5,
-- both held back by named checks.

create type register_kind as enum ('risk', 'assumption', 'issue', 'dependency', 'lesson', 'benefit');
create type register_state as enum ('draft', 'confirmed', 'set_aside');
create type register_origin as enum ('contract', 'plan', 'team', 'deputy', 'checkin', 'decision', 'entry', 'minutes', 'manager');

-- Changes to tables of earlier steps that the new tables point at.
alter table commitment_checkin add constraint commitment_checkin_project_id_unique unique (project_id, id);
alter table plan_version add column composed boolean not null default false;

-- A person of the project on our side: the people who may own a register row.
create function app.on_our_side(p_person uuid, p_project uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select exists (
    select 1 from public.person pe join public.party pa on pa.id = pe.party_id
    where pe.id = p_person and pe.project_id = p_project and pa.kind in ('internal', 'sponsor'))
$$;

-- A JSON string that is a calendar date (YYYY-MM-DD), as a date; null for anything else.
create function app.jsonb_date(v jsonb) returns date
language plpgsql immutable set search_path = pg_catalog, public, pg_temp as $$
begin
  if jsonb_typeof(v) is distinct from 'string' or (v #>> '{}') !~ '^\d{4}-\d{2}-\d{2}$' then return null; end if;
  return (v #>> '{}')::date;
exception when others then
  return null;
end $$;

-- True when a JSON value is null, missing, or a calendar date.
create function app.jsonb_date_or_null(v jsonb) returns boolean
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select v is null or jsonb_typeof(v) = 'null' or app.jsonb_date(v) is not null
$$;

-- The entries of every kind: risks, assumptions, issues, dependencies, lessons and benefits. `number`
-- counts per project and kind (R4, A2, I1 …) and is given when the entry is first confirmed, so a
-- draft set aside leaves no gap. `fields` is what each kind adds, validated by the Zod schema for its
-- kind in packages/domain/src/registers.ts. `refs` are the sources a draft cites besides its contract
-- quotes (citation) and the records it is linked to (record_link): facts, answers and issues from the
-- reading, task comments and acceptances, each by id with a label, never a quote.
create table register_entry (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  kind register_kind not null,
  number integer check (number > 0),
  title text not null check (length(btrim(title)) between 1 and 300),
  description text check (length(description) <= 4000),
  owner_person_id uuid,
  named_person_ids uuid[] not null default '{}' check (cardinality(named_person_ids) <= 30),
  status text not null,
  raised_on date not null,
  review_on date,
  last_reviewed_on date,
  closed_on date,
  -- The owner's latest note, written with a status change or a review.
  note text check (length(btrim(note)) between 1 and 500),
  -- The check-in an issue was drafted from (origin `checkin` only). No select grant for the app role.
  source_checkin_id uuid,
  fields jsonb not null default '{}' check (jsonb_typeof(fields) = 'object' and octet_length(fields::text) <= 20000),
  refs jsonb not null default '[]' check (jsonb_typeof(refs) = 'array' and jsonb_array_length(refs) <= 12 and octet_length(refs::text) <= 8000),
  -- Deputy's reason, in at most two sentences. A manager's edit makes the entry theirs and drops it.
  why text check (length(btrim(why)) between 1 and 600),
  state register_state not null default 'draft',
  origin register_origin not null,
  -- The Phase 1b plan version and row an entry was carried over from (origin `plan`).
  origin_plan_version_id uuid,
  origin_plan_row text check (length(origin_plan_row) between 1 and 64),
  sharing text not null default 'internal' check (sharing in ('internal', 'external_safe')),
  confirmed_by uuid references app_user(id),
  confirmed_at timestamptz,
  set_aside_by uuid references app_user(id),
  set_aside_at timestamptz,
  set_aside_reason text check (length(btrim(set_aside_reason)) between 1 and 500),
  created_by uuid not null references app_user(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  -- A deleted person row takes its ownership with it; the gap checks then read the entry as having no owner.
  foreign key (project_id, owner_person_id) references person(project_id, id) on delete set null (owner_person_id),
  foreign key (project_id, source_checkin_id) references commitment_checkin(project_id, id) on delete set null (source_checkin_id),
  foreign key (org_id, origin_plan_version_id) references plan_version(org_id, id),
  unique (org_id, id),
  unique (project_id, id),
  unique (project_id, kind, number),
  constraint register_entry_status check (case kind
    when 'risk' then status in ('open', 'happened', 'closed')
    when 'assumption' then status in ('open', 'confirmed', 'proved_wrong')
    when 'issue' then status in ('open', 'resolved')
    when 'dependency' then status in ('open', 'met', 'dropped')
    when 'lesson' then status in ('open', 'applied')
    when 'benefit' then status in ('planned', 'realised', 'not_realised') end),
  -- A benefit is realised or not only once it is measured, after go-live (Phase 5).
  constraint register_entry_status_3b check (kind <> 'benefit' or status = 'planned'),
  constraint register_entry_origin_3b check (origin <> 'minutes'),
  constraint register_entry_dates check (
    (kind <> 'assumption' or app.jsonb_date_or_null(fields->'confirmBy'))
    and (kind <> 'dependency' or app.jsonb_date_or_null(fields->'neededBy'))
    and (kind <> 'benefit' or app.jsonb_date_or_null(fields->'targetDate'))),
  check (source_checkin_id is null or origin = 'checkin'),
  check (why is null or origin = 'deputy'),
  check (origin <> 'plan' or origin_plan_version_id is not null),
  check ((origin_plan_version_id is null) = (origin_plan_row is null)),
  check (state <> 'draft' or number is null),
  check (state <> 'confirmed' or (number is not null and confirmed_at is not null)),
  check ((confirmed_by is null) = (confirmed_at is null)),
  check ((state = 'set_aside') = (set_aside_at is not null)),
  check (set_aside_reason is null or state = 'set_aside'),
  check (closed_on is null or status not in ('open', 'planned')),
  check (closed_on is null or closed_on >= raised_on),
  check (last_reviewed_on is null or last_reviewed_on >= raised_on)
);
create index register_entry_project_idx on register_entry(project_id, kind, state);
create index register_entry_owner_idx on register_entry(owner_person_id);

-- The stakeholder register: a person on the project, or a named group of a party ("Qamar's clinic
-- staff"), with their role, influence and interest, and who on our side owns the relationship.
-- Influence and interest of our side's people are set and read by the managers only, and a Deputy
-- draft never rates them. A stakeholder row is always internal.
create table stakeholder (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  person_id uuid,
  party_id uuid not null,
  group_name text check (length(btrim(group_name)) between 1 and 200),
  role text check (length(btrim(role)) between 1 and 200),
  influence text check (influence in ('high', 'medium', 'low')),
  interest text check (interest in ('high', 'medium', 'low')),
  relationship_owner_id uuid,
  why text check (length(btrim(why)) between 1 and 600),
  state register_state not null default 'draft',
  origin register_origin not null,
  origin_plan_version_id uuid,
  origin_plan_row text check (length(origin_plan_row) between 1 and 64),
  sharing text not null default 'internal' check (sharing = 'internal'),
  confirmed_by uuid references app_user(id),
  confirmed_at timestamptz,
  set_aside_by uuid references app_user(id),
  set_aside_at timestamptz,
  set_aside_reason text check (length(btrim(set_aside_reason)) between 1 and 500),
  created_by uuid not null references app_user(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, person_id) references person(project_id, id) on delete cascade,
  foreign key (project_id, party_id) references party(project_id, id) on delete cascade,
  foreign key (project_id, relationship_owner_id) references person(project_id, id) on delete set null (relationship_owner_id),
  foreign key (org_id, origin_plan_version_id) references plan_version(org_id, id),
  unique (org_id, id),
  unique (project_id, id),
  constraint stakeholder_origin_3b check (origin <> 'minutes'),
  check ((person_id is null) <> (group_name is null)),
  check (why is null or origin = 'deputy'),
  check (origin <> 'plan' or origin_plan_version_id is not null),
  check ((origin_plan_version_id is null) = (origin_plan_row is null)),
  check (state <> 'confirmed' or confirmed_at is not null),
  check ((confirmed_by is null) = (confirmed_at is null)),
  check ((state = 'set_aside') = (set_aside_at is not null)),
  check (set_aside_reason is null or state = 'set_aside')
);
create index stakeholder_project_idx on stakeholder(project_id, state);
-- One live row per person.
create unique index stakeholder_person_idx on stakeholder(project_id, person_id) where person_id is not null and state <> 'set_aside';

-- The managers' assessment of a stakeholder: attitude, engagement now and wanted, what they need to
-- hear and how to engage them. Append-only: the newest row is the current assessment. Never drafted.
create table stakeholder_assessment (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  stakeholder_id uuid not null,
  attitude text not null check (attitude in ('supportive', 'neutral', 'opposed', 'unknown')),
  engagement_now text check (engagement_now in ('high', 'medium', 'low')),
  engagement_wanted text check (engagement_wanted in ('high', 'medium', 'low')),
  needs text check (length(btrim(needs)) between 1 and 1000),
  approach text check (length(btrim(approach)) between 1 and 1000),
  -- The approved Phase 1b stakeholder plan a first assessment was carried over from.
  origin_plan_version_id uuid,
  assessed_by uuid not null references app_user(id),
  assessed_at timestamptz not null default now(),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, stakeholder_id) references stakeholder(project_id, id) on delete cascade,
  foreign key (org_id, origin_plan_version_id) references plan_version(org_id, id),
  unique (org_id, id)
);
create index stakeholder_assessment_idx on stakeholder_assessment(stakeholder_id, assessed_at desc);

-- The responsibility matrix: one letter per subject and person. A subject is a deliverable (a link to
-- its confirmed fact), a Schedule task, or an activity named in words. A confirmed deliverable is a
-- row of the matrix with letters or without, so an empty row is not stored. `subject_key` is how
-- letters and quality checks meet on a subject.
create table raci_assignment (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  subject_kind text not null check (subject_kind in ('deliverable', 'task', 'activity')),
  deliverable_fact_id uuid,
  deliverable_fact_key text check (length(deliverable_fact_key) between 1 and 1000),
  deliverable_fact_hash char(64) check (deliverable_fact_hash ~ '^[0-9a-f]{64}$'),
  deliverable_fact_label text check (length(deliverable_fact_label) between 1 and 200),
  task_id uuid,
  activity text check (length(btrim(activity)) between 1 and 200),
  subject_key text not null generated always as (case subject_kind
    when 'deliverable' then 'deliverable:' || deliverable_fact_key
    when 'task' then 'task:' || task_id::text
    else 'activity:' || lower(btrim(activity)) end) stored,
  person_id uuid not null,
  letter text not null check (letter in ('R', 'A', 'C', 'I')),
  why text check (length(btrim(why)) between 1 and 600),
  state register_state not null default 'draft',
  origin register_origin not null,
  origin_plan_version_id uuid,
  origin_plan_row text check (length(origin_plan_row) between 1 and 64),
  sharing text not null default 'internal' check (sharing in ('internal', 'external_safe')),
  confirmed_by uuid references app_user(id),
  confirmed_at timestamptz,
  set_aside_by uuid references app_user(id),
  set_aside_at timestamptz,
  set_aside_reason text check (length(btrim(set_aside_reason)) between 1 and 500),
  created_by uuid not null references app_user(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, task_id) references plan_task(project_id, id) on delete cascade,
  -- A deleted person row takes its letters with it.
  foreign key (project_id, person_id) references person(project_id, id) on delete cascade,
  foreign key (org_id, origin_plan_version_id) references plan_version(org_id, id),
  unique (org_id, id),
  unique (project_id, id),
  constraint raci_assignment_origin_3b check (origin <> 'minutes'),
  check ((subject_kind = 'deliverable') = (deliverable_fact_id is not null)),
  check ((deliverable_fact_id is null) = (deliverable_fact_key is null) and (deliverable_fact_id is null) = (deliverable_fact_hash is null)
    and (deliverable_fact_id is null) = (deliverable_fact_label is null)),
  check ((subject_kind = 'task') = (task_id is not null)),
  check ((subject_kind = 'activity') = (activity is not null)),
  check (why is null or origin = 'deputy'),
  check (origin <> 'plan' or origin_plan_version_id is not null),
  check ((origin_plan_version_id is null) = (origin_plan_row is null)),
  check (state <> 'confirmed' or confirmed_at is not null),
  check ((confirmed_by is null) = (confirmed_at is null)),
  check ((state = 'set_aside') = (set_aside_at is not null)),
  check (set_aside_reason is null or state = 'set_aside')
);
create index raci_assignment_project_idx on raci_assignment(project_id, state);
create unique index raci_assignment_one_letter_idx on raci_assignment(project_id, subject_key, person_id) where state <> 'set_aside';

-- The communication plan: one message, regular or a notice. A notice is an item whose obligation runs
-- from an event under its step 3a rule, so it is read from the rule, not stored. Its audience is a
-- party or a group named in words; `named_person_ids` are the people it names (the delivery team of
-- the stand-up). Step 3c adds the rule that schedules an item, its report kind and its template.
create table communication_item (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  what text not null check (length(btrim(what)) between 1 and 300),
  audience_party_id uuid,
  audience_group text check (length(btrim(audience_group)) between 1 and 200),
  purpose text check (length(btrim(purpose)) between 1 and 600),
  frequency text check (length(btrim(frequency)) between 1 and 200),
  channel text check (length(btrim(channel)) between 1 and 200),
  owner_person_id uuid,
  named_person_ids uuid[] not null default '{}' check (cardinality(named_person_ids) <= 30),
  kind text check (kind in ('report', 'meeting', 'message')),
  language locale,
  obligation_fact_id uuid,
  obligation_fact_key text check (length(obligation_fact_key) between 1 and 1000),
  obligation_fact_hash char(64) check (obligation_fact_hash ~ '^[0-9a-f]{64}$'),
  obligation_fact_label text check (length(obligation_fact_label) between 1 and 200),
  why text check (length(btrim(why)) between 1 and 600),
  state register_state not null default 'draft',
  origin register_origin not null,
  origin_plan_version_id uuid,
  origin_plan_row text check (length(origin_plan_row) between 1 and 64),
  sharing text not null default 'internal' check (sharing in ('internal', 'external_safe')),
  confirmed_by uuid references app_user(id),
  confirmed_at timestamptz,
  set_aside_by uuid references app_user(id),
  set_aside_at timestamptz,
  set_aside_reason text check (length(btrim(set_aside_reason)) between 1 and 500),
  created_by uuid not null references app_user(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, audience_party_id) references party(project_id, id) on delete set null (audience_party_id),
  foreign key (project_id, owner_person_id) references person(project_id, id) on delete set null (owner_person_id),
  foreign key (org_id, origin_plan_version_id) references plan_version(org_id, id),
  unique (org_id, id),
  unique (project_id, id),
  constraint communication_item_origin_3b check (origin <> 'minutes'),
  check (audience_party_id is null or audience_group is null),
  check ((obligation_fact_id is null) = (obligation_fact_key is null) and (obligation_fact_id is null) = (obligation_fact_hash is null)
    and (obligation_fact_id is null) = (obligation_fact_label is null)),
  check (why is null or origin = 'deputy'),
  check (origin <> 'plan' or origin_plan_version_id is not null),
  check ((origin_plan_version_id is null) = (origin_plan_row is null)),
  check (state <> 'confirmed' or confirmed_at is not null),
  check ((confirmed_by is null) = (confirmed_at is null)),
  check ((state = 'set_aside') = (set_aside_at is not null)),
  check (set_aside_reason is null or state = 'set_aside')
);
create index communication_item_project_idx on communication_item(project_id, state);

-- The quality and acceptance checklist: one check on one deliverable or task, the acceptance
-- criterion it comes from, its status and its evidence (a step 3a acceptance, a source document or a
-- note). Only the managers record checks; whoever changes a check's status is the one who checked it.
create table quality_check (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  subject_kind text not null check (subject_kind in ('deliverable', 'task')),
  deliverable_fact_id uuid,
  deliverable_fact_key text check (length(deliverable_fact_key) between 1 and 1000),
  deliverable_fact_hash char(64) check (deliverable_fact_hash ~ '^[0-9a-f]{64}$'),
  deliverable_fact_label text check (length(deliverable_fact_label) between 1 and 200),
  task_id uuid,
  subject_key text not null generated always as (case subject_kind
    when 'deliverable' then 'deliverable:' || deliverable_fact_key
    else 'task:' || task_id::text end) stored,
  check_text text not null check (length(btrim(check_text)) between 1 and 600),
  criterion_fact_id uuid,
  criterion_fact_key text check (length(criterion_fact_key) between 1 and 1000),
  criterion_fact_hash char(64) check (criterion_fact_hash ~ '^[0-9a-f]{64}$'),
  criterion_fact_label text check (length(criterion_fact_label) between 1 and 200),
  status text not null default 'not_checked' check (status in ('not_checked', 'passed', 'failed', 'not_applicable')),
  evidence_acceptance_id uuid,
  evidence_document_id uuid,
  evidence_note text check (length(btrim(evidence_note)) between 1 and 500),
  checked_by uuid references app_user(id),
  checked_on date,
  why text check (length(btrim(why)) between 1 and 600),
  state register_state not null default 'draft',
  origin register_origin not null,
  sharing text not null default 'internal' check (sharing in ('internal', 'external_safe')),
  confirmed_by uuid references app_user(id),
  confirmed_at timestamptz,
  set_aside_by uuid references app_user(id),
  set_aside_at timestamptz,
  set_aside_reason text check (length(btrim(set_aside_reason)) between 1 and 500),
  created_by uuid not null references app_user(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, task_id) references plan_task(project_id, id) on delete cascade,
  foreign key (project_id, evidence_acceptance_id) references acceptance(project_id, id) on delete set null (evidence_acceptance_id),
  foreign key (org_id, evidence_document_id) references source_document(org_id, id) on delete set null (evidence_document_id),
  unique (org_id, id),
  unique (project_id, id),
  constraint quality_check_origin_3b check (origin <> 'minutes'),
  check ((subject_kind = 'deliverable') = (deliverable_fact_id is not null)),
  check ((deliverable_fact_id is null) = (deliverable_fact_key is null) and (deliverable_fact_id is null) = (deliverable_fact_hash is null)
    and (deliverable_fact_id is null) = (deliverable_fact_label is null)),
  check ((subject_kind = 'task') = (task_id is not null)),
  check ((criterion_fact_id is null) = (criterion_fact_key is null) and (criterion_fact_id is null) = (criterion_fact_hash is null)
    and (criterion_fact_id is null) = (criterion_fact_label is null)),
  check (evidence_acceptance_id is null or evidence_document_id is null),
  check ((status = 'not_checked') = (checked_on is null)),
  check (why is null or origin = 'deputy'),
  check (state <> 'confirmed' or confirmed_at is not null),
  check ((confirmed_by is null) = (confirmed_at is null)),
  check ((state = 'set_aside') = (set_aside_at is not null)),
  check (set_aside_reason is null or state = 'set_aside')
);
create index quality_check_project_idx on quality_check(project_id, subject_key);

-- A change proposed to a confirmed row of one of the five register tables, waiting for a manager:
-- the row and the version it was read at; the proposed columns (`changes`, validated by the server
-- with the same schema as the row) or setting the row aside; a reason in at most two sentences; its
-- references; where it came from (Deputy, code, or `plan` for the carry-over of the Phase 1b plans);
-- and what became of it.
create table register_proposal (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  subject_table text not null check (subject_table in ('register_entry', 'stakeholder', 'raci_assignment', 'communication_item', 'quality_check')),
  subject_id uuid not null,
  read_version integer not null check (read_version >= 1),
  action text not null check (action in ('change', 'set_aside')),
  changes jsonb check (jsonb_typeof(changes) = 'object' and octet_length(changes::text) <= 30000),
  reason text check (length(btrim(reason)) between 1 and 600),
  refs jsonb not null default '[]' check (jsonb_typeof(refs) = 'array' and jsonb_array_length(refs) <= 12 and octet_length(refs::text) <= 8000),
  origin text not null check (origin in ('deputy', 'code', 'plan')),
  origin_plan_version_id uuid,
  origin_plan_row text check (length(origin_plan_row) between 1 and 64),
  state text not null default 'open' check (state in ('open', 'applied', 'set_aside', 'stale')),
  decided_by uuid references app_user(id),
  decided_at timestamptz,
  created_by uuid not null references app_user(id),
  created_at timestamptz not null default now(),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (org_id, origin_plan_version_id) references plan_version(org_id, id),
  unique (org_id, id),
  check ((action = 'change') = (changes is not null)),
  check (origin <> 'deputy' or reason is not null),
  check ((origin = 'plan') = (origin_plan_version_id is not null)),
  check ((origin_plan_version_id is null) = (origin_plan_row is null)),
  check ((state = 'open') = (decided_at is null)),
  check ((decided_by is null) = (decided_at is null))
);
create index register_proposal_subject_idx on register_proposal(subject_table, subject_id);
create index register_proposal_project_idx on register_proposal(project_id, state);

-- The internal cost budget: lines with their planned amounts in the project currency's smallest unit,
-- and the Schedule task whose progress counts as each line's work done (every task no other line
-- counts, when empty). A line is a phase, a role or a supplier, never a person. Names are matched
-- ignoring case and spacing, as the finance import matches them, so no two lines read alike.
create table budget_line (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  name text not null check (length(btrim(name)) between 1 and 200),
  category text check (length(btrim(category)) between 1 and 100),
  role text check (length(btrim(role)) between 1 and 200),
  planned_minor bigint not null check (planned_minor >= 0),
  task_id uuid,
  origin text not null default 'typed' check (origin in ('typed', 'import')),
  created_by uuid not null references app_user(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, task_id) references plan_task(project_id, id) on delete set null (task_id),
  unique (org_id, id),
  unique (project_id, id)
);
create unique index budget_line_name_idx on budget_line(project_id, lower(regexp_replace(name, '\s', '', 'g')));
-- One line per task, so no work is counted twice.
create unique index budget_line_task_idx on budget_line(project_id, task_id) where task_id is not null;

-- A finance spreadsheet imported as costs: the file, the column mapping, how many rows were read and
-- kept, who imported it and when. Undone as one change: removing the import removes its costs.
create table cost_import (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  file_key text not null check (length(file_key) between 1 and 300),
  sha256 char(64) not null check (sha256 ~ '^[0-9a-f]{64}$'),
  file_name text not null check (length(file_name) between 1 and 255),
  mapping jsonb not null check (jsonb_typeof(mapping) = 'object' and octet_length(mapping::text) <= 4000),
  rows_read integer not null check (rows_read >= 0),
  rows_kept integer not null check (rows_kept >= 0),
  imported_by uuid not null references app_user(id),
  imported_at timestamptz not null default now(),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  unique (org_id, id),
  unique (project_id, id),
  check (rows_kept <= rows_read)
);

-- A cost on a budget line, typed by a manager or imported: an amount in the smallest unit (negative
-- for a credit), the day it was incurred, a description that names no one, and finance's reference.
-- There is no person column (decision E8).
create table cost_entry (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  line_id uuid not null,
  amount_minor bigint not null check (amount_minor <> 0),
  incurred_on date not null,
  description text not null check (length(btrim(description)) between 1 and 500),
  reference text check (length(btrim(reference)) between 1 and 100),
  source text not null default 'typed' check (source in ('typed', 'import')),
  import_id uuid,
  created_by uuid not null references app_user(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, line_id) references budget_line(project_id, id),
  foreign key (project_id, import_id) references cost_import(project_id, id) on delete cascade,
  unique (org_id, id),
  check ((source = 'import') = (import_id is not null))
);
create index cost_entry_line_idx on cost_entry(line_id, incurred_on);

-- A client request, or our own, from receipt to outcome: its number per project (CR1, CR2 …), the
-- request as received or our own description, who it came from and when, and the assessment date
-- with the contract rule that set it. The decision that classifies it names it (decision.
-- change_request_id), and so does its change request document (outgoing.change_request_id), so the
-- change log's status is read from them and never stored here.
create table change_request (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  number integer not null check (number > 0),
  origin text not null check (origin in ('client', 'our_side')),
  request text not null check (length(btrim(request)) between 1 and 4000),
  received_on date not null,
  from_person_id uuid,
  assess_by date,
  assess_rule_id uuid,
  created_by uuid not null references app_user(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, from_person_id) references person(project_id, id) on delete set null (from_person_id),
  foreign key (project_id, assess_rule_id) references due_rule(project_id, id) on delete set null (assess_rule_id),
  unique (org_id, id),
  unique (project_id, id),
  unique (project_id, number),
  check (assess_by is null or assess_by >= received_on)
);

-- The decision log (docs/living-plans.md section 10): the question and its context, what it came from
-- (a client request, a slipping task and its check-in, an issue of the log or of the reading), the
-- people involved, options with where each came from and its consequence, and, once the project
-- manager decides through app.decide_decision, the choice, the reason, who agreed, the evidence as it
-- stood, and the date to look back on; later, how it turned out. A decided decision is frozen except
-- for its outcome and its look-back date. Project memory's `search` column comes with memory.
create table decision (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  kind text not null check (kind in ('general', 'request', 'slip')),
  question text not null check (length(btrim(question)) between 1 and 500),
  context text check (length(context) <= 4000),
  change_request_id uuid,
  task_id uuid,
  -- The check-in a slip comes from. No select grant for the app role (app.decision_checkin_source).
  checkin_id uuid,
  issue_id uuid,
  finding_id uuid,
  replaces_id uuid,
  involved_person_ids uuid[] not null default '{}' check (cardinality(involved_person_ids) <= 30),
  agreed_with_person_ids uuid[] not null default '{}' check (cardinality(agreed_with_person_ids) <= 30),
  decide_by date,
  options jsonb not null default '[]' check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) <= 8 and octet_length(options::text) <= 100000),
  deputy_reading jsonb check (jsonb_typeof(deputy_reading) = 'object' and octet_length(deputy_reading::text) <= 20000),
  raised_on date not null,
  status text not null default 'open' check (status in ('open', 'decided')),
  chosen_option text check (length(chosen_option) between 1 and 64),
  reason text check (length(btrim(reason)) between 1 and 2000),
  evidence jsonb check (jsonb_typeof(evidence) = 'object' and octet_length(evidence::text) <= 100000),
  decided_by uuid references app_user(id),
  decided_on date,
  decided_at timestamptz,
  new_due_on date,
  look_back_on date,
  outcome text check (outcome in ('as_expected', 'better', 'worse', 'mixed')),
  outcome_note text check (length(btrim(outcome_note)) between 1 and 2000),
  outcome_by uuid references app_user(id),
  outcome_on date,
  created_by uuid not null references app_user(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, change_request_id) references change_request(project_id, id),
  foreign key (project_id, task_id) references plan_task(project_id, id) on delete set null (task_id),
  foreign key (project_id, checkin_id) references commitment_checkin(project_id, id) on delete set null (checkin_id),
  foreign key (project_id, issue_id) references register_entry(project_id, id) on delete set null (issue_id),
  foreign key (org_id, finding_id) references finding(org_id, id) on delete set null (finding_id),
  foreign key (project_id, replaces_id) references decision(project_id, id) on delete set null (replaces_id),
  unique (org_id, id),
  unique (project_id, id),
  check ((kind = 'request') = (change_request_id is not null)),
  check (checkin_id is null or kind = 'slip'),
  check (new_due_on is null or kind = 'slip'),
  check (deputy_reading is null or kind = 'request'),
  check (replaces_id is null or replaces_id <> id),
  check ((status = 'decided') = (decided_at is not null)),
  check (status = 'open'
    or (chosen_option is not null and reason is not null and evidence is not null and decided_by is not null and decided_on is not null)),
  check (status = 'decided'
    or (chosen_option is null and reason is null and evidence is null and decided_by is null and decided_on is null and new_due_on is null and outcome is null)),
  check (decided_on is null or decided_on >= raised_on),
  check ((outcome is null) = (outcome_on is null) and (outcome is null) = (outcome_by is null)),
  check (outcome_note is null or outcome is not null)
);
create index decision_project_idx on decision(project_id, status);
create index decision_change_request_idx on decision(change_request_id) where change_request_id is not null;
-- A decision is replaced once at most.
create unique index decision_replaced_once_idx on decision(replaces_id) where replaces_id is not null;

-- Links between records, each way: threatens, became, depends on, raised in, affects, related. An end
-- is a register entry, a stakeholder, a decision, a change request, a Schedule task, or a deliverable
-- (by a link to its confirmed fact). Both ends are in the link's project, and a link goes when either
-- end is deleted. A commitment is linked through its task. Step 3e adds transcript segments and minutes.
create table record_link (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  from_type text not null check (from_type in ('register_entry', 'stakeholder', 'decision', 'change_request', 'plan_task', 'deliverable')),
  from_id uuid,
  from_fact_id uuid,
  from_fact_key text check (length(from_fact_key) between 1 and 1000),
  from_fact_hash char(64) check (from_fact_hash ~ '^[0-9a-f]{64}$'),
  from_fact_label text check (length(from_fact_label) between 1 and 200),
  to_type text not null check (to_type in ('register_entry', 'stakeholder', 'decision', 'change_request', 'plan_task', 'deliverable')),
  to_id uuid,
  to_fact_id uuid,
  to_fact_key text check (length(to_fact_key) between 1 and 1000),
  to_fact_hash char(64) check (to_fact_hash ~ '^[0-9a-f]{64}$'),
  to_fact_label text check (length(to_fact_label) between 1 and 200),
  relation text not null check (relation in ('threatens', 'became', 'depends_on', 'raised_in', 'affects', 'related')),
  created_by uuid not null references app_user(id),
  created_at timestamptz not null default now(),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  unique (org_id, id),
  check ((from_type = 'deliverable') = (from_id is null) and (from_type = 'deliverable') = (from_fact_id is not null)),
  check ((from_fact_id is null) = (from_fact_key is null) and (from_fact_id is null) = (from_fact_hash is null) and (from_fact_id is null) = (from_fact_label is null)),
  check ((to_type = 'deliverable') = (to_id is null) and (to_type = 'deliverable') = (to_fact_id is not null)),
  check ((to_fact_id is null) = (to_fact_key is null) and (to_fact_id is null) = (to_fact_hash is null) and (to_fact_id is null) = (to_fact_label is null)),
  check (from_id is null or to_id is null or from_id <> to_id)
);
create unique index record_link_once_idx on record_link(project_id, from_type, coalesce(from_id::text, from_fact_key), relation, to_type, coalesce(to_id::text, to_fact_key));
create index record_link_from_idx on record_link(from_id);
create index record_link_to_idx on record_link(to_id);

-- A gap check a manager dismissed (docs/spaces-and-registers.md section 7.1), with the key of what it
-- is about, a fingerprint of what the check saw, the reason and who gave it. It stays quiet while the
-- fingerprint matches; when the facts change the check returns showing the earlier reason, and a new
-- dismissal replaces the fingerprint and the reason.
create table gap_check_answer (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  check_code text not null check (check_code in ('no_accountable', 'two_accountable', 'risk_without_owner', 'assumption_unconfirmed',
    'risk_without_response', 'entry_without_owner', 'entry_without_date', 'deliverable_without_criteria', 'accepted_with_open_checks',
    'party_not_reached', 'benefit_incomplete', 'line_over_budget')),
  subject_key text not null check (length(subject_key) between 1 and 300),
  fingerprint char(64) not null check (fingerprint ~ '^[0-9a-f]{64}$'),
  reason text not null check (length(btrim(reason)) between 1 and 500),
  answered_by uuid not null references app_user(id),
  answered_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  unique (org_id, id),
  unique (project_id, check_code, subject_key)
);

-- Changes to existing tables.

-- Change requests leave the project as outgoing documents, each naming its request and the decision
-- that treated it as a change. Reports and minutes stay held back for steps 3c and 3e.
alter table outgoing
  add column change_request_id uuid,
  add column decision_id uuid,
  add foreign key (project_id, change_request_id) references change_request(project_id, id),
  add foreign key (project_id, decision_id) references decision(project_id, id),
  drop constraint outgoing_kind_3a,
  add constraint outgoing_kind_3b check (kind in ('payment_request', 'change_request')),
  add constraint outgoing_change_request check ((kind = 'change_request') = (change_request_id is not null and decision_id is not null));
-- One live document per change request.
create unique index outgoing_change_request_idx on outgoing(change_request_id) where status <> 'cancelled' and change_request_id is not null;

-- Register entries, stakeholders, communication items and decisions quote the contract like facts do.
alter table citation drop constraint citation_subject_type_check;
alter table citation add constraint citation_subject_type_check check (subject_type in
  ('contract_item', 'finding', 'question', 'contract_setup', 'due_rule', 'register_entry', 'stakeholder', 'communication_item', 'decision'));

-- The job queue learns step 3b's Deputy jobs, and a small payload of ids, times and versions (never
-- project text): draft_registers keeps there the time of the newest evidence a run was given.
alter table job add column payload jsonb check (jsonb_typeof(payload) = 'object' and octet_length(payload::text) <= 1024);
alter table job drop constraint job_kind_check;
alter table job add constraint job_kind_check check (kind in ('parse_document', 'read_documents', 'draft_plan', 'challenge_plan', 'draft_kickoff',
  'draft_progress', 'brief_topic', 'draft_registers', 'check_request', 'decision_options'));

-- What Deputy did learns step 3b's jobs: draft_registers is about the project (its own id), because
-- one run drafts into many registers; check_request and decision_options are about a decision. Their
-- checked answers are kept in `proposal`.
alter table assistant_action drop constraint assistant_action_task_check;
alter table assistant_action add constraint assistant_action_task_check check (task in ('read_documents', 'draft_plan', 'challenge_plan',
  'draft_kickoff', 'draft_progress', 'brief_topic', 'check_request', 'decision_options', 'draft_report', 'draft_minutes', 'draft_registers'));
alter table assistant_action drop constraint assistant_action_subject_type_check;
alter table assistant_action add constraint assistant_action_subject_type_check check (subject_type in ('extraction_run', 'plan_run',
  'kickoff_draft', 'progress_draft', 'meeting_brief', 'decision', 'outgoing', 'project'));
alter table assistant_action drop constraint assistant_action_3a;
alter table assistant_action add constraint assistant_action_3b check (
  task in ('read_documents', 'draft_plan', 'challenge_plan', 'draft_kickoff', 'draft_progress', 'brief_topic',
    'check_request', 'decision_options', 'draft_registers')
  and subject_type in ('extraction_run', 'plan_run', 'kickoff_draft', 'progress_draft', 'meeting_brief', 'decision', 'project')
  and (task not in ('check_request', 'decision_options') or subject_type = 'decision')
  and (task <> 'draft_registers' or (subject_type = 'project' and subject_id = project_id))
  and (subject_type not in ('decision', 'project') or task in ('check_request', 'decision_options', 'draft_registers'))
  and (proposal is null or task in ('check_request', 'decision_options', 'draft_registers')));

-- Helpers for the policies.

-- What the current person may read of a project's registers: 'manager' for the project manager and
-- co-manager; 'team' or 'sponsor' for those members of our organisation; null for everyone else
-- (client and vendor representatives, observers, any organisation guest, and the organisation's
-- leaders without a project role).
create function app.register_role(p uuid) returns text
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select case
    when app.manages_project(p) then 'manager'
    when not app.can_see_project(p) or app.org_role() is not distinct from 'guest' then null
    when app.project_role(p) = 'team' then 'team'
    when app.project_role(p) = 'sponsor' then 'sponsor'
  end
$$;

-- Whether the current person owns a row or is named in it.
create function app.names_me(p_owner uuid, p_named uuid[]) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select coalesce(app.is_me(p_owner), false) or exists (
    select 1 from public.person pe
    where pe.id = any (coalesce(p_named, '{}')) and pe.org_id = app.org_id() and pe.user_id = app.user_id())
$$;

-- Whether the current person holds R or A, in a confirmed letter, on a subject of the matrix.
create function app.holds_ra(p_project uuid, p_subject_key text) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select exists (
    select 1 from public.raci_assignment r join public.person pe on pe.id = r.person_id
    where r.project_id = p_project and r.org_id = app.org_id() and r.subject_key = p_subject_key
      and r.state = 'confirmed' and r.letter in ('R', 'A') and pe.user_id = app.user_id())
$$;

-- Whether the current person reads one end of a link. Runs as the caller, so each end is read under
-- its own row-level security; a deliverable is read by whoever reads the responsibility matrix.
create function app.reads_link_end(p_type text, p_id uuid, p_project uuid) returns boolean
language sql stable set search_path = pg_catalog, public, pg_temp as $$
  select case p_type
    when 'register_entry' then exists (select 1 from public.register_entry e where e.id = p_id)
    when 'stakeholder' then exists (select 1 from public.stakeholder s where s.id = p_id)
    when 'decision' then exists (select 1 from public.decision d where d.id = p_id)
    when 'change_request' then exists (select 1 from public.change_request c where c.id = p_id)
    when 'plan_task' then exists (select 1 from public.plan_task t where t.id = p_id)
    when 'deliverable' then app.register_role(p_project) is not null
    else false end
$$;

-- Triggers.

-- State, who confirmed and who set aside, the version, and who a row becomes when a manager changes
-- it, for the five register tables. A row starts as a draft or confirmed; a draft is confirmed or set
-- aside; a confirmed row is set aside with a reason; a row set aside stays as it was. Confirming and
-- setting aside are recorded as the person doing it, now. An entry a manager changes becomes theirs
-- and loses Deputy's reasoning. The version moves on every change of content. The database's own
-- functions, and the cascades that remove a project or a person, run as the table owner and are
-- trusted with what they set.
create function app.register_state() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
declare
  v_user uuid := app.user_id();
  v_owner boolean := current_user = (select pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid = tg_relid);
begin
  if tg_op = 'INSERT' then
    -- The database's own writes keep what they set: app.restore_tasks puts rows back as they were.
    if v_owner then
      if new.state <> 'draft' and new.confirmed_by is not null then new.confirmed_at := coalesce(new.confirmed_at, now()); end if;
      if new.state = 'set_aside' then new.set_aside_at := coalesce(new.set_aside_at, now()); end if;
      return new;
    end if;
    if new.state = 'set_aside' then
      raise exception 'a row starts as a draft or confirmed' using errcode = '23514';
    end if;
    if new.state = 'confirmed' then
      new.confirmed_by := coalesce(v_user, new.confirmed_by);
      new.confirmed_at := coalesce(new.confirmed_at, now());
    else
      new.confirmed_by := null;
      new.confirmed_at := null;
    end if;
    new.set_aside_by := null;
    new.set_aside_at := null;
    new.set_aside_reason := null;
    new.version := 1;
    return new;
  end if;
  if old.state = 'set_aside' and not v_owner then
    raise exception 'a row set aside stays as it was' using errcode = '42501';
  end if;
  if old.state = 'confirmed' and new.state = 'draft' then
    raise exception 'a confirmed row does not go back to a draft' using errcode = '23514';
  end if;
  if new.origin is distinct from old.origin and new.origin <> 'manager' and not v_owner then
    raise exception 'a row changed by a manager becomes theirs' using errcode = '23514';
  end if;
  if new.origin = 'manager' and old.origin is distinct from 'manager' then
    new.why := null;
  end if;
  if new.state = 'confirmed' and old.state = 'draft' then
    new.confirmed_by := coalesce(v_user, new.confirmed_by);
    new.confirmed_at := now();
  else
    new.confirmed_by := old.confirmed_by;
    new.confirmed_at := old.confirmed_at;
  end if;
  if new.state = 'set_aside' and old.state <> 'set_aside' then
    if old.state = 'confirmed' and new.set_aside_reason is null then
      raise exception 'a confirmed row is set aside with a reason' using errcode = '23514';
    end if;
    new.set_aside_by := coalesce(v_user, new.set_aside_by);
    new.set_aside_at := now();
  elsif new.state <> 'set_aside' then
    new.set_aside_by := null;
    new.set_aside_at := null;
    new.set_aside_reason := null;
  else
    new.set_aside_by := old.set_aside_by;
    new.set_aside_at := old.set_aside_at;
  end if;
  -- A generated column is not yet computed in a trigger before the write, so it is left out.
  if (to_jsonb(new) - 'version' - 'updated_at' - 'subject_key') is distinct from (to_jsonb(old) - 'version' - 'updated_at' - 'subject_key') then
    new.version := old.version + 1;
    new.updated_at := now();
  else
    new.version := old.version;
    new.updated_at := old.updated_at;
  end if;
  return new;
end $$;

-- The version of the budget, cost, decision, change request and gap check rows moves on every change
-- of content, so a write made from an older read is refused as changed elsewhere.
create function app.bump_version() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
begin
  if tg_op = 'INSERT' then
    new.version := 1;
  elsif (to_jsonb(new) - 'version' - 'updated_at') is distinct from (to_jsonb(old) - 'version' - 'updated_at') then
    new.version := old.version + 1;
    new.updated_at := now();
  else
    new.version := old.version;
  end if;
  return new;
end $$;

-- An entry's number, given when it is first confirmed and kept after. The lock makes two managers
-- confirming at the same time wait for each other.
create function app.register_number() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if tg_op = 'UPDATE' and old.number is not null then
    new.number := old.number;
  elsif new.state = 'confirmed' then
    perform pg_advisory_xact_lock(hashtextextended(new.project_id::text || 'register_entry:' || new.kind::text, 0));
    select coalesce(max(e.number), 0) + 1 into new.number from public.register_entry e where e.project_id = new.project_id and e.kind = new.kind;
  else
    new.number := null;
  end if;
  return new;
end $$;

-- Change request 1, 2, 3 … per project.
create function app.change_request_number() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.project_id::text || 'change_request', 0));
  select coalesce(max(c.number), 0) + 1 into new.number from public.change_request c where c.project_id = new.project_id;
  return new;
end $$;

-- The people a register row names. An owner, a relationship owner and the people named in an entry
-- or a message are people of the project on our side; a stakeholder row about a person is on that
-- person's party, and a Deputy draft never rates someone on our side; a decision involves people of
-- the project, and comes from an issue of its own project. Only what changes is checked, so a person
-- who has since left does not block an edit of something else.
create function app.check_register_people() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_kind party_kind;
begin
  if tg_table_name in ('register_entry', 'communication_item') then
    if new.owner_person_id is not null and (tg_op = 'INSERT' or new.owner_person_id is distinct from old.owner_person_id)
       and not app.on_our_side(new.owner_person_id, new.project_id) then
      raise exception 'an owner is a person of the project on our side' using errcode = '23514';
    end if;
    if exists (
      select 1 from unnest(new.named_person_ids) n
      where (tg_op = 'INSERT' or n <> all (old.named_person_ids)) and not app.on_our_side(n, new.project_id)) then
      raise exception 'the people named are people of the project on our side' using errcode = '23514';
    end if;
  elsif tg_table_name = 'stakeholder' then
    select pa.kind into v_kind from public.party pa where pa.id = new.party_id and pa.project_id = new.project_id;
    if new.person_id is not null and not exists (
      select 1 from public.person pe where pe.id = new.person_id and pe.party_id = new.party_id) then
      raise exception 'a stakeholder row about a person is on their party' using errcode = '23514';
    end if;
    if new.relationship_owner_id is not null and (tg_op = 'INSERT' or new.relationship_owner_id is distinct from old.relationship_owner_id)
       and not app.on_our_side(new.relationship_owner_id, new.project_id) then
      raise exception 'a relationship owner is a person of the project on our side' using errcode = '23514';
    end if;
    if new.origin = 'deputy' and v_kind in ('internal', 'sponsor') and (new.influence is not null or new.interest is not null) then
      raise exception 'Deputy rates no one on our side' using errcode = '23514';
    end if;
  elsif tg_table_name = 'decision' then
    if exists (
      select 1 from unnest(new.involved_person_ids || new.agreed_with_person_ids) n
      where not exists (select 1 from public.person pe where pe.id = n and pe.project_id = new.project_id)
        and (tg_op = 'INSERT' or n <> all (old.involved_person_ids || old.agreed_with_person_ids))) then
      raise exception 'the people of a decision are people of the project' using errcode = '23514';
    end if;
    if new.finding_id is not null and (tg_op = 'INSERT' or new.finding_id is distinct from old.finding_id) and not exists (
      select 1 from public.finding f where f.id = new.finding_id and f.project_id = new.project_id) then
      raise exception 'a decision comes from an issue of its own project' using errcode = '23514';
    end if;
  end if;
  return new;
end $$;

-- Whoever changes a quality check's status is the one who checked it. A check put back by
-- app.restore_tasks keeps who checked it.
create function app.check_quality_recorder() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
declare
  v_owner boolean := current_user = (select pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid = tg_relid);
begin
  if tg_op = 'INSERT' and v_owner then
    return new;
  end if;
  if app.user_id() is not null and (tg_op = 'INSERT' or new.status is distinct from old.status) then
    new.checked_by := case when new.status = 'not_checked' then null else app.user_id() end;
  end if;
  return new;
end $$;

-- A decided decision is frozen, apart from its outcome and its look-back date, and is never deleted.
-- The cascades that remove its task, its check-in, its issue or the whole project run as the table
-- owner and only clear those links.
create function app.freeze_decision() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
declare
  v_owner boolean := current_user = (select pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid = tg_relid);
  v_loose constant text[] := array['outcome', 'outcome_note', 'outcome_by', 'outcome_on', 'look_back_on', 'version', 'updated_at'];
  v_links constant text[] := array['task_id', 'checkin_id', 'issue_id', 'finding_id', 'replaces_id'];
begin
  if tg_op = 'DELETE' then
    if old.status = 'decided' and not (v_owner and not exists (select 1 from public.project p where p.id = old.project_id)) then
      raise exception 'a decided decision is kept' using errcode = '42501';
    end if;
    return old;
  end if;
  if old.status = 'decided' then
    if (to_jsonb(new) - v_loose - case when v_owner then v_links else '{}'::text[] end)
       is distinct from (to_jsonb(old) - v_loose - case when v_owner then v_links else '{}'::text[] end) then
      raise exception 'a decided decision changes only its outcome and its look-back date' using errcode = '42501';
    end if;
  elsif new.status = 'decided' and not v_owner then
    raise exception 'only the project manager decides, through app.decide_decision' using errcode = '42501';
  end if;
  if new.outcome is distinct from old.outcome then
    new.outcome_by := app.user_id();
  end if;
  return new;
end $$;

-- Whether one end of a link exists in a project: a row of its table, or a deliverable's confirmed fact.
create function app.link_end_exists(p_type text, p_id uuid, p_fact uuid, p_project uuid) returns boolean
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_found boolean;
begin
  if p_type = 'deliverable' then
    return exists (select 1 from public.contract_item ci where ci.id = p_fact and ci.project_id = p_project and ci.kind = 'deliverable');
  end if;
  if p_type not in ('register_entry', 'stakeholder', 'decision', 'change_request', 'plan_task') then
    return false;
  end if;
  execute format('select exists (select 1 from public.%I where id = $1 and project_id = $2)', p_type) into v_found using p_id, p_project;
  return v_found;
end $$;

-- Both ends of a link exist in the link's project, as app.check_citation does for quotes.
create function app.check_record_link() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if not app.link_end_exists(new.from_type, new.from_id, new.from_fact_id, new.project_id)
     or not app.link_end_exists(new.to_type, new.to_id, new.to_fact_id, new.project_id) then
    raise exception 'a link joins records of its own project' using errcode = '23514';
  end if;
  return new;
end $$;

-- What goes with a record when it is deleted: the links to it and the changes proposed to it.
create function app.delete_record_links() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  delete from public.record_link
  where (from_type = tg_table_name and from_id = old.id) or (to_type = tg_table_name and to_id = old.id);
  delete from public.register_proposal where subject_table = tg_table_name and subject_id = old.id;
  return old;
end $$;

-- A proposed change names a row of its project and proposes only the columns app.apply_proposal
-- applies (packages/domain PROPOSABLE_COLUMNS).
create function app.check_register_proposal() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_found boolean;
  v_allowed text[];
begin
  execute format('select exists (select 1 from public.%I where id = $1 and project_id = $2)', new.subject_table)
    into v_found using new.subject_id, new.project_id;
  if not v_found then
    raise exception 'a proposal is about a row of its project' using errcode = '23514';
  end if;
  v_allowed := app.proposable_columns(new.subject_table);
  if new.changes is not null and (
       not exists (select 1 from jsonb_object_keys(new.changes))
       or exists (select 1 from jsonb_object_keys(new.changes) k where k <> all (v_allowed))) then
    raise exception 'a proposal changes columns a proposal may change' using errcode = '23514';
  end if;
  return new;
end $$;

create function app.proposable_columns(p_table text) returns text[]
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select case p_table
    when 'register_entry' then array['title', 'description', 'owner_person_id', 'named_person_ids', 'status', 'review_on', 'closed_on', 'fields']
    when 'stakeholder' then array['role', 'influence', 'interest', 'relationship_owner_id']
    when 'raci_assignment' then array['letter']
    when 'communication_item' then array['what', 'audience_party_id', 'audience_group', 'purpose', 'frequency', 'channel', 'owner_person_id',
      'named_person_ids', 'kind', 'language']
    when 'quality_check' then array['check_text', 'status', 'evidence_acceptance_id', 'evidence_document_id', 'evidence_note', 'checked_on']
  end
$$;

create trigger register_entry_number before insert or update of state on register_entry for each row execute function app.register_number();
create trigger change_request_number before insert on change_request for each row execute function app.change_request_number();

create trigger register_entry_state before insert or update on register_entry for each row execute function app.register_state();
create trigger stakeholder_state before insert or update on stakeholder for each row execute function app.register_state();
create trigger raci_assignment_state before insert or update on raci_assignment for each row execute function app.register_state();
create trigger communication_item_state before insert or update on communication_item for each row execute function app.register_state();
create trigger quality_check_state before insert or update on quality_check for each row execute function app.register_state();

create trigger budget_line_version before insert or update on budget_line for each row execute function app.bump_version();
create trigger cost_entry_version before insert or update on cost_entry for each row execute function app.bump_version();
create trigger change_request_version before insert or update on change_request for each row execute function app.bump_version();
create trigger decision_version before insert or update on decision for each row execute function app.bump_version();
create trigger gap_check_answer_version before insert or update on gap_check_answer for each row execute function app.bump_version();

create trigger register_entry_people before insert or update on register_entry for each row execute function app.check_register_people();
create trigger stakeholder_people before insert or update on stakeholder for each row execute function app.check_register_people();
create trigger communication_item_people before insert or update on communication_item for each row execute function app.check_register_people();
create trigger decision_people before insert or update on decision for each row execute function app.check_register_people();
create trigger quality_check_recorder before insert or update on quality_check for each row execute function app.check_quality_recorder();
create trigger decision_freeze before update or delete on decision for each row execute function app.freeze_decision();
create trigger record_link_check before insert or update on record_link for each row execute function app.check_record_link();
create trigger register_proposal_check before insert on register_proposal for each row execute function app.check_register_proposal();

create trigger register_entry_links after delete on register_entry for each row execute function app.delete_record_links();
create trigger stakeholder_links after delete on stakeholder for each row execute function app.delete_record_links();
create trigger raci_assignment_links after delete on raci_assignment for each row execute function app.delete_record_links();
create trigger communication_item_links after delete on communication_item for each row execute function app.delete_record_links();
create trigger quality_check_links after delete on quality_check for each row execute function app.delete_record_links();
create trigger decision_links after delete on decision for each row execute function app.delete_record_links();
create trigger change_request_links after delete on change_request for each row execute function app.delete_record_links();
create trigger plan_task_record_links after delete on plan_task for each row execute function app.delete_record_links();

create trigger register_entry_citations after delete on register_entry for each row execute function app.delete_citations();
create trigger stakeholder_citations after delete on stakeholder for each row execute function app.delete_citations();
create trigger communication_item_citations after delete on communication_item for each row execute function app.delete_citations();
create trigger decision_citations after delete on decision for each row execute function app.delete_citations();

-- The views of the one table of entries. They run as the reader (security_invoker), so row-level
-- security decides what each person sees, and they list confirmed entries only: a draft never counts
-- as an entry. A change made through one shows in the other, because both read the same rows.
create view risk_register with (security_invoker = true) as
  select e.id, e.org_id, e.project_id, e.number, e.title, e.description, e.owner_person_id, e.named_person_ids, e.status,
    e.raised_on, e.review_on, e.last_reviewed_on, e.closed_on, e.note, e.sharing, e.origin,
    e.fields->'likelihood' as likelihood, e.fields->'impact' as impact, e.fields->>'cause' as cause, e.fields->>'effect' as effect,
    e.fields->>'response' as response, e.fields->>'earlySign' as early_sign, e.version
  from register_entry e
  where e.kind = 'risk' and e.state = 'confirmed';

create view raid_log with (security_invoker = true) as
  select e.id, e.org_id, e.project_id, e.kind, e.number, e.title, e.owner_person_id, e.named_person_ids, e.status,
    e.status = 'open' as open,
    -- The date that matters for each kind: review on, verify by, needed by.
    case e.kind
      when 'assumption' then app.jsonb_date(e.fields->'confirmBy')
      when 'dependency' then app.jsonb_date(e.fields->'neededBy')
      else e.review_on end as due_on,
    e.raised_on, e.closed_on, e.sharing, e.version
  from register_entry e
  where e.kind in ('risk', 'assumption', 'issue', 'dependency') and e.state = 'confirmed';

-- Functions that cross the row-level rules on purpose, each with its own checks. Each locks the row,
-- checks the organisation and the person's role, then the state and the row version. A row of
-- another organisation is not found; a person of the organisation without the role is refused.

-- The owner's one tap (docs/spaces-and-registers.md section 6.2): an entry's status, its review date,
-- its last reviewed date and the owner's note, and nothing else. The closing date follows the status:
-- the project's today when the entry leaves its open status, none when it reopens. A null leaves a
-- value as it was. The owner may use it when their project role is team member, the managers always;
-- the sponsor reads entries and changes none. Returns the entry's new version.
create function app.set_entry_status(p_id uuid, p_version integer, p_status text, p_review_on date, p_reviewed_on date, p_note text,
  p_today date) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  e public.register_entry;
  v_role text;
  v_status text;
  v_open text;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_version integer;
begin
  select * into e from public.register_entry where id = p_id and org_id = app.org_id() for update;
  v_role := coalesce(app.register_role(e.project_id), 'none');
  -- Not found for anyone who cannot read the entry, as its read policy decides.
  if e.id is null or e.state <> 'confirmed'
     or not (v_role in ('manager', 'sponsor') or (v_role = 'team' and app.names_me(e.owner_person_id, e.named_person_ids))) then
    raise exception 'entry not found' using errcode = 'P0002';
  end if;
  if not (v_role = 'manager' or (v_role = 'team' and app.is_me(e.owner_person_id))) then
    raise exception 'only the owner sets an entry''s status' using errcode = '42501';
  end if;
  if p_today is null then raise exception 'the project date is required' using errcode = '23502'; end if;
  v_status := coalesce(p_status, e.status);
  v_open := case e.kind when 'benefit' then 'planned' else 'open' end;
  if v_note is not null and length(v_note) > 500 then raise exception 'a note is at most 500 characters' using errcode = '23514'; end if;
  if p_reviewed_on is not null and (p_reviewed_on > p_today or p_reviewed_on < e.raised_on) then
    raise exception 'a review is recorded on a day that has come' using errcode = '23514';
  end if;
  if p_review_on is not null and p_review_on < coalesce(p_reviewed_on, e.last_reviewed_on, e.raised_on) then
    raise exception 'the next review comes after the last one' using errcode = '23514';
  end if;
  if e.version <> p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  perform set_config('app.register_act', 'status', true);
  update public.register_entry
  set status = v_status,
      review_on = coalesce(p_review_on, review_on),
      last_reviewed_on = coalesce(p_reviewed_on, last_reviewed_on),
      note = coalesce(v_note, note),
      closed_on = case when v_status = v_open then null when e.status = v_open then p_today else closed_on end
  where id = e.id
  returning version into v_version;
  perform set_config('app.register_act', '', true);
  return v_version;
end $$;

-- Applies a proposed change, only while its row is still at the version the proposal read and still
-- confirmed; otherwise the proposal is marked stale and nothing is applied. Setting a row aside needs
-- the manager's reason. The managers only. Returns 'applied' or 'stale'.
create function app.apply_proposal(p_id uuid, p_reason text) returns text
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  p public.register_proposal;
  v_version integer;
  v_state register_state;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_columns text[];
begin
  select * into p from public.register_proposal where id = p_id and org_id = app.org_id() for update;
  if p.id is null or not app.manages_project(p.project_id) then
    raise exception 'proposal not found' using errcode = 'P0002';
  end if;
  if p.state <> 'open' then raise exception 'notOpen' using errcode = '22023'; end if;
  if p.action = 'set_aside' and (v_reason is null or length(v_reason) > 500) then
    raise exception 'a confirmed row is set aside with a reason' using errcode = '23514';
  end if;
  execute format('select version, state from public.%I where id = $1 and project_id = $2 for update', p.subject_table)
    into v_version, v_state using p.subject_id, p.project_id;
  if v_version is distinct from p.read_version or v_state is distinct from 'confirmed' then
    update public.register_proposal set state = 'stale', decided_by = app.user_id(), decided_at = now() where id = p.id;
    return 'stale';
  end if;
  perform set_config('app.register_act', 'proposal:' || p.id, true);
  if p.action = 'set_aside' then
    execute format('update public.%I set state = ''set_aside'', set_aside_reason = $1 where id = $2', p.subject_table) using v_reason, p.subject_id;
  else
    select array_agg(k order by k) into v_columns
    from jsonb_object_keys(p.changes) k where k = any (app.proposable_columns(p.subject_table));
    execute format('update public.%1$I t set (%2$s) = (select %3$s from jsonb_populate_record(t, $1) r) where t.id = $2',
      p.subject_table,
      (select string_agg(quote_ident(c), ', ') from unnest(v_columns) c),
      (select string_agg('r.' || quote_ident(c), ', ') from unnest(v_columns) c))
      using p.changes, p.subject_id;
  end if;
  perform set_config('app.register_act', '', true);
  update public.register_proposal set state = 'applied', decided_by = app.user_id(), decided_at = now() where id = p.id;
  return 'applied';
end $$;

-- The stakeholder register as the sponsor reads it, and nobody else: the confirmed rows, with the
-- influence and interest of our side's people and groups left empty, and no assessment.
create function app.shared_stakeholders(p_project uuid)
returns table (id uuid, person_id uuid, name text, party_id uuid, party_name text, our_side boolean, group_name text, role text,
  influence text, interest text, relationship_owner_id uuid, relationship_owner_name text, origin register_origin, version integer)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select s.id, s.person_id, coalesce(pe.name, s.group_name), s.party_id, pa.name, pa.kind in ('internal', 'sponsor'), s.group_name, s.role,
    case when pa.kind in ('internal', 'sponsor') then null else s.influence end,
    case when pa.kind in ('internal', 'sponsor') then null else s.interest end,
    s.relationship_owner_id, ro.name, s.origin, s.version
  from public.stakeholder s
  join public.party pa on pa.id = s.party_id
  left join public.person pe on pe.id = s.person_id
  left join public.person ro on ro.id = s.relationship_owner_id
  where s.project_id = p_project and s.org_id = app.org_id() and s.state = 'confirmed'
    and app.register_role(p_project) = 'sponsor'
  order by pa.kind in ('internal', 'sponsor'), pa.name, coalesce(pe.name, s.group_name)
$$;

-- The check-in an issue was drafted from: to the managers, and to the person whose check-in it is
-- once the issue is confirmed. Anyone else who reads the issue reads it without its source.
create function app.entry_checkin_source(p_entry uuid)
returns table (checkin_id uuid, task_id uuid, person_id uuid, confidence confidence, note text, checked_on date)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select c.id, c.task_id, c.person_id, c.confidence, c.note, c.checked_on
  from public.register_entry e
  join public.commitment_checkin c on c.id = e.source_checkin_id and c.project_id = e.project_id
  where e.id = p_entry and e.org_id = app.org_id()
    and (app.manages_project(e.project_id) or (e.state = 'confirmed' and app.can_see_project(e.project_id) and app.is_me(c.person_id)))
$$;

-- The check-in a slip decision comes from, on the same terms.
create function app.decision_checkin_source(p_decision uuid)
returns table (checkin_id uuid, task_id uuid, person_id uuid, confidence confidence, note text, checked_on date)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select c.id, c.task_id, c.person_id, c.confidence, c.note, c.checked_on
  from public.decision d
  join public.commitment_checkin c on c.id = d.checkin_id and c.project_id = d.project_id
  where d.id = p_decision and d.org_id = app.org_id()
    and (app.manages_project(d.project_id) or (app.can_see_project(d.project_id) and app.is_me(c.person_id)))
$$;

-- Deciding (docs/living-plans.md section 10.5): the project manager only, on an open decision at the
-- version they read, choosing one of its options, with a reason of 1 to 2,000 characters, who agreed,
-- the look-back date, a slip's new due date, and the evidence as it stands, which is kept. Returns
-- the decision's new version.
create function app.decide_decision(p_id uuid, p_version integer, p_option text, p_reason text, p_agreed_with uuid[], p_look_back_on date,
  p_new_due_on date, p_evidence jsonb, p_today date) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  d public.decision;
  v_reason text := btrim(coalesce(p_reason, ''));
  v_version integer;
begin
  select * into d from public.decision where id = p_id and org_id = app.org_id() for update;
  if d.id is null or not app.can_see_project(d.project_id) then raise exception 'decision not found' using errcode = 'P0002'; end if;
  if not app.is_project_manager(d.project_id) then
    raise exception 'only the project manager decides' using errcode = '42501';
  end if;
  if d.status <> 'open' then raise exception 'alreadyDecided' using errcode = '22023'; end if;
  if length(v_reason) not between 1 and 2000 then
    raise exception 'a decision is made with its reason' using errcode = '23514';
  end if;
  if p_today is null then raise exception 'the project date is required' using errcode = '23502'; end if;
  if p_evidence is null or jsonb_typeof(p_evidence) <> 'object' then
    raise exception 'a decision keeps its evidence' using errcode = '23514';
  end if;
  if not exists (select 1 from jsonb_array_elements(d.options) o where o->>'id' = p_option) then
    raise exception 'unknownOption' using errcode = '22023';
  end if;
  if p_new_due_on is not null and d.kind <> 'slip' then
    raise exception 'only a slip moves a due date' using errcode = '23514';
  end if;
  if d.version <> p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  update public.decision
  set status = 'decided', chosen_option = p_option, reason = v_reason, evidence = p_evidence,
      agreed_with_person_ids = coalesce(p_agreed_with, '{}'), look_back_on = p_look_back_on, new_due_on = p_new_due_on,
      decided_by = app.user_id(), decided_on = p_today, decided_at = now()
  where id = d.id
  returning version into v_version;
  return v_version;
end $$;

-- From this step the sponsor reads no one else's check-in, only their own on a commitment they own
-- (decision E32; docs/architecture.md section 4.1).
drop policy commitment_checkin_select on commitment_checkin;
create policy commitment_checkin_select on commitment_checkin for select using (
  org_id = app.org_id()
  and ((app.sees_plan(project_id) and app.project_role(project_id) is distinct from 'sponsor')
       or app.is_me(person_id)
       or app.in_my_party(person_id, project_id)));

-- A task's history leaves out, for the sponsor, that someone else checked in.
create or replace function app.task_history(p_task uuid)
returns table (at timestamptz, actor_id uuid, actor_name text, action text, details jsonb)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select e.at, e.actor_user_id, u.name, e.action, e.details
  from public.audit_event e
  left join public.app_user u on u.id = e.actor_user_id
  join public.plan_task pt on pt.id = p_task and pt.org_id = app.org_id() and app.sees_plan(pt.project_id)
  where e.org_id = app.org_id()
    and (e.subject_id = p_task or e.details->>'task' = p_task::text)
    and (e.action <> 'commitment.check_in' or app.project_role(pt.project_id) is distinct from 'sponsor'
         or app.is_me((e.details->>'person')::uuid))
  order by e.at desc
  limit 100
$$;

-- Who reads the versions of the Phase 1b plans drawn from the registers (docs/architecture.md section
-- 3.8.1). A frozen copy holds every confirmed row, so it is read by whoever reads every row: team
-- members read no version of the stakeholder register, the risk register or the communication plan,
-- and the sponsor reads no stakeholder register version that was not composed from the register.
create function app.reads_plan_version(p_document uuid, p_composed boolean) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select coalesce((
    select case app.project_role(d.project_id)
      when 'team' then d.kind not in ('stakeholders', 'risks', 'communication')
      when 'sponsor' then d.kind <> 'stakeholders' or p_composed
      else true end
    from public.plan_document d where d.id = p_document), false)
$$;
drop policy plan_version_select_approved on plan_version;
create policy plan_version_select_approved on plan_version for select using (
  org_id = app.org_id() and status in ('approved', 'superseded') and app.sees_plan(project_id) and app.reads_plan_version(document_id, composed));

-- Deleting tasks saves, and putting them back restores, what step 3b keeps about them (0017 keeps
-- every table that refers to a task in plan_trash, and a database test lists them): the letters of
-- the matrix and the quality checks on a deleted task, which go with it, and the links to it; and,
-- for rows that stay, which task a budget line counts, which task and check-in a decision came from,
-- which check-in an issue was drafted from, and which delivery a quality check rests on. Everything
-- else is as in 0017.
create or replace function app.delete_tasks(p_project uuid, p_tasks jsonb) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_ids uuid[];
  v_all uuid[];
  v_checkins uuid[];
  v_acceptances uuid[];
  v_found integer;
  v_current integer;
  v_trash uuid := app.uuidv7();
begin
  if not app.manages_project(p_project) then
    raise exception 'only the project manager deletes tasks' using errcode = '42501';
  end if;
  select array_agg(distinct (x->>'id')::uuid) into v_ids from jsonb_array_elements(p_tasks) x;
  if v_ids is null or cardinality(v_ids) <> jsonb_array_length(p_tasks) or cardinality(v_ids) > 2000 then
    raise exception 'each task once' using errcode = '22023';
  end if;
  perform 1 from public.plan_task t where t.id = any(v_ids) for update;
  select count(*), count(*) filter (where t.version = (x->>'version')::integer) into v_found, v_current
  from jsonb_array_elements(p_tasks) x
  join public.plan_task t on t.id = (x->>'id')::uuid and t.project_id = p_project and t.org_id = app.org_id();
  if v_found <> cardinality(v_ids) then raise exception 'task not found' using errcode = 'P0002'; end if;
  if v_current <> cardinality(v_ids) then raise exception 'version_conflict' using errcode = '40001'; end if;

  with recursive under(id) as (
    select id from public.plan_task where id = any(v_ids)
    union
    select c.id from public.plan_task c join under u on c.parent_id = u.id
  )
  select array_agg(id) into v_all from under;
  -- A payment request keeps the delivery it was made for, so a milestone that released one stays.
  if exists (select 1 from public.outgoing o join public.acceptance a on a.id = o.acceptance_id where a.task_id = any(v_all)) then
    raise exception 'payment_requested' using errcode = 'P0001';
  end if;
  select coalesce(array_agg(k.id), '{}') into v_checkins from public.commitment_checkin k where k.task_id = any(v_all);
  select coalesce(array_agg(a.id), '{}') into v_acceptances from public.acceptance a where a.task_id = any(v_all);

  delete from public.plan_trash where org_id = app.org_id() and deleted_at < now() - interval '1 day';
  insert into public.plan_trash (id, org_id, project_id, deleted_by, task_ids, saved)
  values (v_trash, app.org_id(), p_project, app.user_id(), v_ids, jsonb_build_object(
    'plan_task', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from public.plan_task t where t.id = any(v_all)),
    'task_link', (select coalesce(jsonb_agg(to_jsonb(l)), '[]') from public.task_link l
                  where l.predecessor_id = any(v_all) or l.successor_id = any(v_all)),
    'task_assignment', (select coalesce(jsonb_agg(to_jsonb(a)), '[]') from public.task_assignment a where a.task_id = any(v_all)),
    'task_comment', (select coalesce(jsonb_agg(to_jsonb(c)), '[]') from public.task_comment c where c.task_id = any(v_all)),
    'task_comment_mention', (select coalesce(jsonb_agg(to_jsonb(m)), '[]') from public.task_comment_mention m
                             join public.task_comment c on c.id = m.comment_id where c.task_id = any(v_all)),
    'task_attachment', (select coalesce(jsonb_agg(to_jsonb(f)), '[]') from public.task_attachment f where f.task_id = any(v_all)),
    'progress_draft', (select coalesce(jsonb_agg(to_jsonb(d)), '[]') from public.progress_draft d where d.task_id = any(v_all)),
    'commitment_checkin', (select coalesce(jsonb_agg(to_jsonb(k)), '[]') from public.commitment_checkin k where k.task_id = any(v_all)),
    'acceptance', (select coalesce(jsonb_agg(to_jsonb(a)), '[]') from public.acceptance a where a.task_id = any(v_all)),
    'due_rule', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'anchor_task_id', d.anchor_task_id)), '[]')
                 from public.due_rule d where d.anchor_task_id = any(v_all)),
    'raci_assignment', (select coalesce(jsonb_agg(to_jsonb(r) - 'subject_key'), '[]') from public.raci_assignment r where r.task_id = any(v_all)),
    'quality_check', (select coalesce(jsonb_agg(to_jsonb(q) - 'subject_key'), '[]') from public.quality_check q where q.task_id = any(v_all)),
    'register_proposal', (select coalesce(jsonb_agg(to_jsonb(p)), '[]') from public.register_proposal p
                          where (p.subject_table = 'raci_assignment' and p.subject_id in (select r.id from public.raci_assignment r where r.task_id = any(v_all)))
                             or (p.subject_table = 'quality_check' and p.subject_id in (select q.id from public.quality_check q where q.task_id = any(v_all)))),
    'record_link', (select coalesce(jsonb_agg(to_jsonb(l)), '[]') from public.record_link l
                    where (l.from_type = 'plan_task' and l.from_id = any(v_all)) or (l.to_type = 'plan_task' and l.to_id = any(v_all))),
    'budget_line', (select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'task_id', b.task_id)), '[]')
                    from public.budget_line b where b.task_id = any(v_all)),
    'decision', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'task_id', d.task_id, 'checkin_id', d.checkin_id)), '[]')
                 from public.decision d where d.task_id = any(v_all) or d.checkin_id = any(v_checkins)),
    'register_entry', (select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'source_checkin_id', e.source_checkin_id)), '[]')
                       from public.register_entry e where e.source_checkin_id = any(v_checkins)),
    'quality_check_evidence', (select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'evidence_acceptance_id', q.evidence_acceptance_id)), '[]')
                               from public.quality_check q where q.evidence_acceptance_id = any(v_acceptances) and (q.task_id is null or q.task_id <> all (v_all)))));
  delete from public.plan_task where id = any(v_ids);
  return v_trash;
end $$;

create or replace function app.restore_tasks(p_trash uuid) returns table (task_id uuid, version integer)
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  r public.plan_trash;
begin
  select * into r from public.plan_trash x where x.id = p_trash and x.org_id = app.org_id() and x.deleted_by = app.user_id() for update;
  if r.id is null then raise exception 'nothing to restore' using errcode = 'P0002'; end if;
  if not app.manages_project(r.project_id) then
    raise exception 'only the project manager restores tasks' using errcode = '42501';
  end if;
  if exists (
    select 1 from jsonb_populate_recordset(null::public.plan_task, r.saved->'plan_task') t
    where t.parent_id is not null
      and not exists (select 1 from jsonb_populate_recordset(null::public.plan_task, r.saved->'plan_task') s where s.id = t.parent_id)
      and not exists (select 1 from public.plan_task p where p.id = t.parent_id)
  ) then
    raise exception 'version_conflict' using errcode = '40001';
  end if;

  insert into public.plan_task select * from jsonb_populate_recordset(null::public.plan_task, r.saved->'plan_task');
  insert into public.task_link
    select * from jsonb_populate_recordset(null::public.task_link, r.saved->'task_link') l
    where exists (select 1 from public.plan_task p where p.id = l.predecessor_id)
      and exists (select 1 from public.plan_task p where p.id = l.successor_id);
  insert into public.task_assignment
    select * from jsonb_populate_recordset(null::public.task_assignment, r.saved->'task_assignment') a
    where exists (select 1 from public.person pe where pe.id = a.person_id);
  insert into public.task_comment
    select * from jsonb_populate_recordset(null::public.task_comment, r.saved->'task_comment') c
    where exists (select 1 from public.app_user u where u.id = c.author_id);
  insert into public.task_comment_mention
    select * from jsonb_populate_recordset(null::public.task_comment_mention, r.saved->'task_comment_mention') m
    where exists (select 1 from public.person pe where pe.id = m.person_id)
      and exists (select 1 from public.task_comment c where c.id = m.comment_id);
  insert into public.task_attachment
    select * from jsonb_populate_recordset(null::public.task_attachment, r.saved->'task_attachment') f
    where f.comment_id is null or exists (select 1 from public.task_comment c where c.id = f.comment_id);
  insert into public.progress_draft
    select * from jsonb_populate_recordset(null::public.progress_draft, r.saved->'progress_draft') d
    where exists (select 1 from public.person pe where pe.id = d.person_id);
  insert into public.commitment_checkin
    select * from jsonb_populate_recordset(null::public.commitment_checkin, r.saved->'commitment_checkin') k
    where exists (select 1 from public.person pe where pe.id = k.person_id)
      and (k.draft_id is null or exists (select 1 from public.progress_draft d where d.id = k.draft_id));
  -- A delivery comes back with its review rule only if that rule still exists.
  insert into public.acceptance
    select (jsonb_populate_record(a, jsonb_build_object('review_rule_id',
             case when exists (select 1 from public.due_rule d where d.id = a.review_rule_id) then a.review_rule_id end))).*
    from jsonb_populate_recordset(null::public.acceptance, r.saved->'acceptance') a
    where exists (select 1 from public.party pa where pa.id = a.party_id);
  -- A rule counts from its task again, unless someone has since pointed it elsewhere.
  update public.due_rule d set anchor_task_id = s.anchor_task_id
    from jsonb_to_recordset(r.saved->'due_rule') as s(id uuid, anchor_task_id uuid)
    where d.id = s.id and d.anchor_task_id is null;
  -- The matrix's letters and the quality checks on the tasks, unless a letter was given again since.
  insert into public.raci_assignment (id, org_id, project_id, subject_kind, deliverable_fact_id, deliverable_fact_key, deliverable_fact_hash,
      deliverable_fact_label, task_id, activity, person_id, letter, why, state, origin, origin_plan_version_id, origin_plan_row, sharing,
      confirmed_by, confirmed_at, set_aside_by, set_aside_at, set_aside_reason, created_by, created_at, updated_at, version)
    select a.id, a.org_id, a.project_id, a.subject_kind, a.deliverable_fact_id, a.deliverable_fact_key, a.deliverable_fact_hash,
      a.deliverable_fact_label, a.task_id, a.activity, a.person_id, a.letter, a.why, a.state, a.origin, a.origin_plan_version_id, a.origin_plan_row,
      a.sharing, a.confirmed_by, a.confirmed_at, a.set_aside_by, a.set_aside_at, a.set_aside_reason, a.created_by, a.created_at, a.updated_at, a.version
    from jsonb_populate_recordset(null::public.raci_assignment, r.saved->'raci_assignment') a
    where exists (select 1 from public.person pe where pe.id = a.person_id)
    on conflict do nothing;
  insert into public.quality_check (id, org_id, project_id, subject_kind, deliverable_fact_id, deliverable_fact_key, deliverable_fact_hash,
      deliverable_fact_label, task_id, check_text, criterion_fact_id, criterion_fact_key, criterion_fact_hash, criterion_fact_label, status,
      evidence_acceptance_id, evidence_document_id, evidence_note, checked_by, checked_on, why, state, origin, sharing, confirmed_by,
      confirmed_at, set_aside_by, set_aside_at, set_aside_reason, created_by, created_at, updated_at, version)
    select q.id, q.org_id, q.project_id, q.subject_kind, q.deliverable_fact_id, q.deliverable_fact_key, q.deliverable_fact_hash,
      q.deliverable_fact_label, q.task_id, q.check_text, q.criterion_fact_id, q.criterion_fact_key, q.criterion_fact_hash, q.criterion_fact_label,
      q.status, case when exists (select 1 from public.acceptance a where a.id = q.evidence_acceptance_id) then q.evidence_acceptance_id end,
      case when exists (select 1 from public.source_document sd where sd.id = q.evidence_document_id) then q.evidence_document_id end,
      q.evidence_note, q.checked_by, q.checked_on, q.why, q.state, q.origin, q.sharing, q.confirmed_by, q.confirmed_at, q.set_aside_by,
      q.set_aside_at, q.set_aside_reason, q.created_by, q.created_at, q.updated_at, q.version
    from jsonb_populate_recordset(null::public.quality_check, r.saved->'quality_check') q;
  insert into public.register_proposal
    select * from jsonb_populate_recordset(null::public.register_proposal, r.saved->'register_proposal') p
    where (p.subject_table = 'raci_assignment' and exists (select 1 from public.raci_assignment a where a.id = p.subject_id))
       or (p.subject_table = 'quality_check' and exists (select 1 from public.quality_check q where q.id = p.subject_id));
  -- Links to the tasks, while their other end is still there.
  insert into public.record_link
    select * from jsonb_populate_recordset(null::public.record_link, r.saved->'record_link') l
    where app.link_end_exists(l.from_type, l.from_id, l.from_fact_id, l.project_id)
      and app.link_end_exists(l.to_type, l.to_id, l.to_fact_id, l.project_id)
    on conflict do nothing;
  -- Rows that stayed point at the task, the check-in or the delivery again, unless someone has since pointed them elsewhere.
  update public.budget_line b set task_id = s.task_id
    from jsonb_to_recordset(r.saved->'budget_line') as s(id uuid, task_id uuid)
    where b.id = s.id and b.task_id is null
      and not exists (select 1 from public.budget_line o where o.project_id = b.project_id and o.task_id = s.task_id);
  update public.decision d set task_id = coalesce(d.task_id, s.task_id),
      checkin_id = coalesce(d.checkin_id, case when exists (select 1 from public.commitment_checkin k where k.id = s.checkin_id) then s.checkin_id end)
    from jsonb_to_recordset(r.saved->'decision') as s(id uuid, task_id uuid, checkin_id uuid)
    where d.id = s.id;
  update public.register_entry e set source_checkin_id = s.source_checkin_id
    from jsonb_to_recordset(r.saved->'register_entry') as s(id uuid, source_checkin_id uuid)
    where e.id = s.id and e.source_checkin_id is null and exists (select 1 from public.commitment_checkin k where k.id = s.source_checkin_id);
  update public.quality_check q set evidence_acceptance_id = s.evidence_acceptance_id
    from jsonb_to_recordset(r.saved->'quality_check_evidence') as s(id uuid, evidence_acceptance_id uuid)
    where q.id = s.id and q.evidence_acceptance_id is null and q.evidence_document_id is null
      and exists (select 1 from public.acceptance a where a.id = s.evidence_acceptance_id);
  delete from public.plan_trash x where x.id = p_trash;
  return query select t.id, t.version from public.plan_task t where t.id = any(r.task_ids);
end $$;

-- Row-level security.
alter table register_entry enable row level security;
alter table stakeholder enable row level security;
alter table stakeholder_assessment enable row level security;
alter table raci_assignment enable row level security;
alter table communication_item enable row level security;
alter table quality_check enable row level security;
alter table register_proposal enable row level security;
alter table budget_line enable row level security;
alter table cost_import enable row level security;
alter table cost_entry enable row level security;
alter table change_request enable row level security;
alter table decision enable row level security;
alter table record_link enable row level security;
alter table gap_check_answer enable row level security;

-- Entries: drafts and rows set aside reach the managers only; confirmed entries reach a team member
-- who owns them or is named in them, and the sponsor. Only the managers write; an owner sets a
-- status through app.set_entry_status. Nothing is deleted: a row is set aside.
create policy register_entry_select on register_entry for select using (
  org_id = app.org_id() and (app.manages_project(project_id) or (state = 'confirmed' and (
    app.register_role(project_id) = 'sponsor'
    or (app.register_role(project_id) = 'team' and app.names_me(owner_person_id, named_person_ids))))));
create policy register_entry_insert on register_entry for insert with check (
  org_id = app.org_id() and app.manages_project(project_id) and created_by = app.user_id());
create policy register_entry_update on register_entry for update
  using (org_id = app.org_id() and app.manages_project(project_id))
  with check (org_id = app.org_id() and app.manages_project(project_id));

-- Stakeholder rows and assessments are the managers'. The sponsor reads rows through
-- app.shared_stakeholders; no one else reads any.
create policy stakeholder_select on stakeholder for select using (org_id = app.org_id() and app.manages_project(project_id));
create policy stakeholder_insert on stakeholder for insert with check (
  org_id = app.org_id() and app.manages_project(project_id) and created_by = app.user_id());
create policy stakeholder_update on stakeholder for update
  using (org_id = app.org_id() and app.manages_project(project_id))
  with check (org_id = app.org_id() and app.manages_project(project_id));

create policy stakeholder_assessment_select on stakeholder_assessment for select using (org_id = app.org_id() and app.manages_project(project_id));
create policy stakeholder_assessment_insert on stakeholder_assessment for insert with check (
  org_id = app.org_id() and app.manages_project(project_id) and assessed_by = app.user_id()
  and exists (select 1 from stakeholder s where s.id = stakeholder_id and s.project_id = stakeholder_assessment.project_id and s.state = 'confirmed'));

-- The matrix: team members and the sponsor read every confirmed letter. A letter is removed by deleting it.
create policy raci_assignment_select on raci_assignment for select using (
  org_id = app.org_id() and (app.manages_project(project_id) or (state = 'confirmed' and app.register_role(project_id) in ('team', 'sponsor'))));
create policy raci_assignment_insert on raci_assignment for insert with check (
  org_id = app.org_id() and app.manages_project(project_id) and created_by = app.user_id());
create policy raci_assignment_update on raci_assignment for update
  using (org_id = app.org_id() and app.manages_project(project_id))
  with check (org_id = app.org_id() and app.manages_project(project_id));
create policy raci_assignment_delete on raci_assignment for delete using (org_id = app.org_id() and app.manages_project(project_id));

create policy communication_item_select on communication_item for select using (
  org_id = app.org_id() and (app.manages_project(project_id) or (state = 'confirmed' and (
    app.register_role(project_id) = 'sponsor'
    or (app.register_role(project_id) = 'team' and app.names_me(owner_person_id, named_person_ids))))));
create policy communication_item_insert on communication_item for insert with check (
  org_id = app.org_id() and app.manages_project(project_id) and created_by = app.user_id());
create policy communication_item_update on communication_item for update
  using (org_id = app.org_id() and app.manages_project(project_id))
  with check (org_id = app.org_id() and app.manages_project(project_id));

-- Quality checks: a team member reads those of the subjects where they hold R or A.
create policy quality_check_select on quality_check for select using (
  org_id = app.org_id() and (app.manages_project(project_id) or (state = 'confirmed' and (
    app.register_role(project_id) = 'sponsor'
    or (app.register_role(project_id) = 'team' and app.holds_ra(project_id, subject_key))))));
create policy quality_check_insert on quality_check for insert with check (
  org_id = app.org_id() and app.manages_project(project_id) and created_by = app.user_id());
create policy quality_check_update on quality_check for update
  using (org_id = app.org_id() and app.manages_project(project_id))
  with check (org_id = app.org_id() and app.manages_project(project_id));

-- Proposals: the managers only. Applied through app.apply_proposal; set aside directly.
create policy register_proposal_select on register_proposal for select using (org_id = app.org_id() and app.manages_project(project_id));
create policy register_proposal_insert on register_proposal for insert with check (
  org_id = app.org_id() and app.manages_project(project_id) and created_by = app.user_id() and state = 'open' and decided_at is null);
create policy register_proposal_update on register_proposal for update
  using (org_id = app.org_id() and app.manages_project(project_id) and state = 'open')
  with check (org_id = app.org_id() and app.manages_project(project_id) and state = 'set_aside' and decided_by = app.user_id());

create policy budget_line_select on budget_line for select using (org_id = app.org_id() and app.manages_project(project_id));
create policy budget_line_insert on budget_line for insert with check (
  org_id = app.org_id() and app.manages_project(project_id) and created_by = app.user_id());
create policy budget_line_update on budget_line for update
  using (org_id = app.org_id() and app.manages_project(project_id))
  with check (org_id = app.org_id() and app.manages_project(project_id));
create policy budget_line_delete on budget_line for delete using (org_id = app.org_id() and app.manages_project(project_id));

create policy cost_import_select on cost_import for select using (org_id = app.org_id() and app.manages_project(project_id));
create policy cost_import_insert on cost_import for insert with check (
  org_id = app.org_id() and app.manages_project(project_id) and imported_by = app.user_id());
create policy cost_import_delete on cost_import for delete using (org_id = app.org_id() and app.manages_project(project_id));

create policy cost_entry_select on cost_entry for select using (org_id = app.org_id() and app.manages_project(project_id));
create policy cost_entry_insert on cost_entry for insert with check (
  org_id = app.org_id() and app.manages_project(project_id) and created_by = app.user_id());
create policy cost_entry_update on cost_entry for update
  using (org_id = app.org_id() and app.manages_project(project_id))
  with check (org_id = app.org_id() and app.manages_project(project_id));
create policy cost_entry_delete on cost_entry for delete using (org_id = app.org_id() and app.manages_project(project_id));

create policy change_request_select on change_request for select using (org_id = app.org_id() and app.manages_project(project_id));
create policy change_request_insert on change_request for insert with check (
  org_id = app.org_id() and app.manages_project(project_id) and created_by = app.user_id());
create policy change_request_update on change_request for update
  using (org_id = app.org_id() and app.manages_project(project_id))
  with check (org_id = app.org_id() and app.manages_project(project_id));

-- Decisions: a team member or the sponsor reads those that involve them, never one on a client
-- request. Raised open; decided only through app.decide_decision; an open one may be deleted.
create policy decision_select on decision for select using (
  org_id = app.org_id() and (app.manages_project(project_id) or (
    kind <> 'request' and app.register_role(project_id) in ('team', 'sponsor')
    and app.names_me(null, involved_person_ids || agreed_with_person_ids))));
create policy decision_insert on decision for insert with check (
  org_id = app.org_id() and app.manages_project(project_id) and created_by = app.user_id() and status = 'open');
create policy decision_update on decision for update
  using (org_id = app.org_id() and app.manages_project(project_id))
  with check (org_id = app.org_id() and app.manages_project(project_id));
create policy decision_delete on decision for delete using (org_id = app.org_id() and app.manages_project(project_id) and status = 'open');

-- A link is read only by whoever reads both of its ends.
create policy record_link_select on record_link for select using (
  org_id = app.org_id() and app.reads_link_end(from_type, from_id, project_id) and app.reads_link_end(to_type, to_id, project_id));
create policy record_link_insert on record_link for insert with check (
  org_id = app.org_id() and app.manages_project(project_id) and created_by = app.user_id());
create policy record_link_delete on record_link for delete using (org_id = app.org_id() and app.manages_project(project_id));

create policy gap_check_answer_select on gap_check_answer for select using (org_id = app.org_id() and app.manages_project(project_id));
create policy gap_check_answer_insert on gap_check_answer for insert with check (
  org_id = app.org_id() and app.manages_project(project_id) and answered_by = app.user_id());
create policy gap_check_answer_update on gap_check_answer for update
  using (org_id = app.org_id() and app.manages_project(project_id))
  with check (org_id = app.org_id() and app.manages_project(project_id) and answered_by = app.user_id());
create policy gap_check_answer_delete on gap_check_answer for delete using (org_id = app.org_id() and app.manages_project(project_id));

-- Audit, written by triggers: ids, kinds, states and versions only. Never a title, a note, a
-- reason, an amount, a rating or a date.
create function app.audit_registers() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  rec record;
  action text;
  details jsonb := '{}';
  v_act text := nullif(current_setting('app.register_act', true), '');
begin
  if tg_op = 'DELETE' then rec := old; else rec := new; end if;
  -- A write that changes nothing but the row version is not an event.
  if tg_op = 'UPDATE' and (to_jsonb(new) - 'version' - 'updated_at') = (to_jsonb(old) - 'version' - 'updated_at') then
    return null;
  end if;
  if tg_table_name in ('register_entry', 'stakeholder', 'raci_assignment', 'communication_item', 'quality_check') then
    action := tg_table_name || '.' || case
      when tg_op = 'INSERT' then case when new.state = 'confirmed' then 'add' else 'draft' end
      when tg_op = 'DELETE' then 'delete'
      when new.state is distinct from old.state then case new.state when 'confirmed' then 'confirm' else 'set_aside' end
      when v_act = 'status' then 'status'
      when v_act like 'proposal:%' then 'apply'
      else 'change' end;
    details := jsonb_build_object('state', rec.state, 'origin', rec.origin, 'version', rec.version,
      'proposal', case when v_act like 'proposal:%' then substr(v_act, 10) end);
    if tg_table_name = 'register_entry' then
      details := details || jsonb_build_object('kind', rec.kind, 'status', rec.status, 'number', rec.number);
    elsif tg_table_name = 'raci_assignment' then
      details := details || jsonb_build_object('person', rec.person_id, 'task', rec.task_id);
    elsif tg_table_name = 'quality_check' then
      details := details || jsonb_build_object('status', rec.status, 'task', rec.task_id);
    end if;
  elsif tg_table_name = 'register_proposal' then
    action := 'register_proposal.' || case when tg_op = 'INSERT' then 'propose' else new.state end;
    details := jsonb_build_object('subject', rec.subject_table, 'row', rec.subject_id, 'read_version', rec.read_version,
      'action', rec.action, 'origin', rec.origin, 'state', rec.state);
  elsif tg_table_name = 'stakeholder_assessment' then
    action := 'stakeholder_assessment.add';
    details := jsonb_build_object('stakeholder', rec.stakeholder_id);
  elsif tg_table_name = 'budget_line' then
    action := 'budget_line.' || case tg_op when 'INSERT' then 'add' when 'DELETE' then 'delete' else 'change' end;
    details := jsonb_build_object('origin', rec.origin, 'task', rec.task_id, 'version', rec.version);
  elsif tg_table_name = 'cost_import' then
    action := 'cost_import.' || case tg_op when 'INSERT' then 'import' else 'undo' end;
    details := jsonb_build_object('rows_read', rec.rows_read, 'rows_kept', rec.rows_kept);
  elsif tg_table_name = 'cost_entry' then
    action := 'cost_entry.' || case tg_op when 'INSERT' then 'add' when 'DELETE' then 'delete' else 'change' end;
    details := jsonb_build_object('line', rec.line_id, 'source', rec.source, 'import', rec.import_id, 'version', rec.version);
  elsif tg_table_name = 'change_request' then
    action := 'change_request.' || case tg_op when 'INSERT' then 'record' else 'change' end;
    details := jsonb_build_object('origin', rec.origin, 'number', rec.number, 'version', rec.version);
  elsif tg_table_name = 'decision' then
    action := 'decision.' || case
      when tg_op = 'INSERT' then 'raise'
      when tg_op = 'DELETE' then 'delete'
      when new.status is distinct from old.status then 'decide'
      when new.outcome is distinct from old.outcome then 'outcome'
      else 'change' end;
    details := jsonb_build_object('kind', rec.kind, 'status', rec.status, 'outcome', rec.outcome, 'version', rec.version,
      'request', rec.change_request_id, 'task', rec.task_id, 'replaces', rec.replaces_id);
  elsif tg_table_name = 'record_link' then
    action := 'record_link.' || case tg_op when 'INSERT' then 'link' else 'unlink' end;
    details := jsonb_build_object('relation', rec.relation, 'from_type', rec.from_type, 'from', rec.from_id, 'to_type', rec.to_type, 'to', rec.to_id);
  elsif tg_table_name = 'gap_check_answer' then
    action := 'gap_check.' || case tg_op when 'DELETE' then 'reopen' else 'dismiss' end;
    details := jsonb_build_object('check', rec.check_code, 'version', rec.version);
  end if;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), rec.org_id, rec.project_id, app.user_id(), action, tg_table_name, rec.id, jsonb_strip_nulls(details));
  return null;
end $$;

create trigger register_entry_audit after insert or update on register_entry for each row execute function app.audit_registers();
create trigger stakeholder_audit after insert or update or delete on stakeholder for each row execute function app.audit_registers();
create trigger stakeholder_assessment_audit after insert on stakeholder_assessment for each row execute function app.audit_registers();
create trigger raci_assignment_audit after insert or update or delete on raci_assignment for each row execute function app.audit_registers();
create trigger communication_item_audit after insert or update on communication_item for each row execute function app.audit_registers();
create trigger quality_check_audit after insert or update on quality_check for each row execute function app.audit_registers();
create trigger register_proposal_audit after insert or update on register_proposal for each row execute function app.audit_registers();
create trigger budget_line_audit after insert or update or delete on budget_line for each row execute function app.audit_registers();
create trigger cost_import_audit after insert or delete on cost_import for each row execute function app.audit_registers();
create trigger cost_entry_audit after insert or update or delete on cost_entry for each row execute function app.audit_registers();
create trigger change_request_audit after insert or update on change_request for each row execute function app.audit_registers();
create trigger decision_audit after insert or update or delete on decision for each row execute function app.audit_registers();
create trigger record_link_audit after insert or delete on record_link for each row execute function app.audit_registers();
create trigger gap_check_answer_audit after insert or update or delete on gap_check_answer for each row execute function app.audit_registers();

-- Live updates: an open register refetches when someone else changes it. Ids only.
create trigger register_entry_notify after insert or update or delete on register_entry for each row execute function app.notify_plan();
create trigger stakeholder_notify after insert or update or delete on stakeholder for each row execute function app.notify_plan();
create trigger stakeholder_assessment_notify after insert on stakeholder_assessment for each row execute function app.notify_plan();
create trigger raci_assignment_notify after insert or update or delete on raci_assignment for each row execute function app.notify_plan();
create trigger communication_item_notify after insert or update or delete on communication_item for each row execute function app.notify_plan();
create trigger quality_check_notify after insert or update or delete on quality_check for each row execute function app.notify_plan();
create trigger register_proposal_notify after insert or update or delete on register_proposal for each row execute function app.notify_plan();
create trigger budget_line_notify after insert or update or delete on budget_line for each row execute function app.notify_plan();
create trigger cost_import_notify after insert or delete on cost_import for each row execute function app.notify_plan();
create trigger cost_entry_notify after insert or update or delete on cost_entry for each row execute function app.notify_plan();
create trigger change_request_notify after insert or update or delete on change_request for each row execute function app.notify_plan();
create trigger decision_notify after insert or update or delete on decision for each row execute function app.notify_plan();
create trigger record_link_notify after insert or delete on record_link for each row execute function app.notify_plan();
create trigger gap_check_answer_notify after insert or update or delete on gap_check_answer for each row execute function app.notify_plan();

-- Privileges. Who confirmed, who set aside, the numbers and the versions are the triggers'; a status
-- by an owner, an applied proposal and a decision are the functions'. The check-in behind an issue or
-- a slip has no select grant.
revoke execute on all functions in schema app from public;
grant execute on function
  app.on_our_side(uuid, uuid),
  app.jsonb_date(jsonb),
  app.jsonb_date_or_null(jsonb),
  app.register_role(uuid),
  app.names_me(uuid, uuid[]),
  app.holds_ra(uuid, text),
  app.reads_link_end(text, uuid, uuid),
  app.reads_plan_version(uuid, boolean),
  app.proposable_columns(text),
  app.set_entry_status(uuid, integer, text, date, date, text, date),
  app.apply_proposal(uuid, text),
  app.shared_stakeholders(uuid),
  app.entry_checkin_source(uuid),
  app.decision_checkin_source(uuid),
  app.decide_decision(uuid, integer, text, text, uuid[], date, date, jsonb, date),
  app.task_history(uuid),
  app.delete_tasks(uuid, jsonb),
  app.restore_tasks(uuid)
  to almodeer_app;

grant select (id, org_id, project_id, kind, number, title, description, owner_person_id, named_person_ids, status, raised_on, review_on,
  last_reviewed_on, closed_on, note, fields, refs, why, state, origin, origin_plan_version_id, origin_plan_row, sharing, confirmed_by,
  confirmed_at, set_aside_by, set_aside_at, set_aside_reason, created_by, created_at, updated_at, version) on register_entry to almodeer_app;
grant insert on register_entry to almodeer_app;
grant update (title, description, owner_person_id, named_person_ids, status, raised_on, review_on, last_reviewed_on, closed_on, note,
  fields, refs, why, state, origin, sharing, set_aside_reason, updated_at, version) on register_entry to almodeer_app;

grant select, insert on stakeholder to almodeer_app;
grant update (role, influence, interest, relationship_owner_id, why, state, origin, set_aside_reason, updated_at, version) on stakeholder to almodeer_app;
grant select, insert on stakeholder_assessment to almodeer_app;

grant select, insert, delete on raci_assignment to almodeer_app;
grant update (letter, deliverable_fact_id, deliverable_fact_hash, deliverable_fact_label, why, state, origin, sharing, set_aside_reason,
  updated_at, version) on raci_assignment to almodeer_app;

grant select, insert on communication_item to almodeer_app;
grant update (what, audience_party_id, audience_group, purpose, frequency, channel, owner_person_id, named_person_ids, kind, language,
  obligation_fact_id, obligation_fact_key, obligation_fact_hash, obligation_fact_label, why, state, origin, sharing, set_aside_reason,
  updated_at, version) on communication_item to almodeer_app;

grant select, insert on quality_check to almodeer_app;
grant update (check_text, deliverable_fact_id, deliverable_fact_hash, deliverable_fact_label, criterion_fact_id, criterion_fact_key,
  criterion_fact_hash, criterion_fact_label, status, evidence_acceptance_id, evidence_document_id, evidence_note, checked_on, why, state,
  origin, sharing, set_aside_reason, updated_at, version) on quality_check to almodeer_app;

grant select, insert on register_proposal to almodeer_app;
grant update (state, decided_by, decided_at) on register_proposal to almodeer_app;

grant select, insert, delete on budget_line to almodeer_app;
grant update (name, category, role, planned_minor, task_id, updated_at, version) on budget_line to almodeer_app;
grant select, insert, delete on cost_import to almodeer_app;
grant select, insert, delete on cost_entry to almodeer_app;
grant update (line_id, amount_minor, incurred_on, description, reference, updated_at, version) on cost_entry to almodeer_app;

grant select, insert on change_request to almodeer_app;
grant update (request, received_on, from_person_id, assess_by, assess_rule_id, updated_at, version) on change_request to almodeer_app;

grant select (id, org_id, project_id, kind, question, context, change_request_id, task_id, issue_id, finding_id, replaces_id,
  involved_person_ids, agreed_with_person_ids, decide_by, options, deputy_reading, raised_on, status, chosen_option, reason, evidence,
  decided_by, decided_on, decided_at, new_due_on, look_back_on, outcome, outcome_note, outcome_by, outcome_on, created_by, created_at,
  updated_at, version) on decision to almodeer_app;
grant insert, delete on decision to almodeer_app;
grant update (question, context, task_id, issue_id, finding_id, involved_person_ids, decide_by, options, deputy_reading, look_back_on,
  outcome, outcome_note, outcome_on, updated_at, version) on decision to almodeer_app;

grant select, insert, delete on record_link to almodeer_app;
grant select, insert, delete on gap_check_answer to almodeer_app;
grant update (fingerprint, reason, answered_by, answered_at, updated_at, version) on gap_check_answer to almodeer_app;

grant select on risk_register to almodeer_app;
grant update (title, description, owner_person_id, named_person_ids, status, review_on, last_reviewed_on, closed_on, note, sharing)
  on risk_register to almodeer_app;
grant select on raid_log to almodeer_app;
