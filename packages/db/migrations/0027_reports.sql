-- Step 3c, second part: reports (docs/reports-and-sponsor.md section 12; docs/architecture.md sections
-- 3.9 and 4.1). A report is an outgoing document of kind `report`, with its `report` row, and follows
-- step 3a's lifecycle: drafted and edited by the managers, approved, reopened, cancelled and marked
-- sent by the project manager alone, through the existing functions.
--
-- What a report's content holds, so the approval fingerprint (the SHA-256 of `outgoing.content`)
-- covers everything approved, and so the database can check it:
--   kind:               'report';
--   blocks:             the blocks it holds, in order, each an object with its `key` (the list is
--                       app.report_block_keys());
--   figures:            an object with one entry per figure, by the figure's key, each with the
--                       `value` shown and whether it was `edited` by hand;
--   entries:            the ids of the register entries it holds;
--   includedOnPurpose:  the block keys and entry ids the project manager chose to include on purpose.
-- Each figure has its `report_figure` row, which keeps where it came from. app.approve_outgoing
-- refuses a report whose content's figures differ from its rows (figuresChanged), that holds a block
-- its audience never gets (notForAudience), a block it does not know (unknownBlock), an entry that is
-- not a confirmed entry of the project (unknownEntry), or a flagged block or entry not included on
-- purpose (flaggedNotIncluded): for a client, the status and forecast, expected milestone dates, work
-- finished and due, the budget and decisions, and every entry not marked safe to share outside; for
-- the team, decisions, payments and every such entry. The same entry rule holds for any document
-- addressed to a party outside the organisation. A client report goes to a client party, and no
-- other report to a party (audienceParty).
--
-- Sharing in the app. Marking a report sent records who it went to (`recipients`, frozen names and
-- parties, required) and refuses a tick the report's contents forbid (shareRefused): the team while
-- it holds budget figures, entries not marked safe to share outside, decisions, payments or what the
-- project manager needs from the sponsor; observers while it holds budget figures, such entries or
-- what the project manager needs. What was included on purpose for the report's own audience does not
-- count against that audience, except budget figures, which never reach the team or observers.
-- app.report_share_refusals gives the screen the same reasons. Marking sent also marks the rule's
-- date done.
--
-- Live links store the SHA-256 of a 32-byte random token, shown once; each serves the frozen version
-- whose approval fingerprint it was made for, while that is still the document's latest approval and
-- until it expires (1 to 90 days, 30 by default) or is revoked. app.report_by_link reads it with no
-- session, counts the open and audits it with ids only.
--
-- Also here: organisation templates and the logo (owners and admins), saved custom reports (run under
-- each reader's access), comments (read and written only by our organisation's managers, team members
-- and sponsors who can read the subject), the report rules of the communication plan, the worker's
-- sweep (app.report_rules_to_sweep), and Deputy's report jobs.

create type report_kind as enum ('weekly_status', 'monthly', 'steering_pack', 'sponsor_summary', 'client_progress', 'milestone_closure');
create type report_audience as enum ('client', 'sponsor', 'team');
create type document_language as enum ('en', 'ar', 'both');
-- Every locale is a document language, so a locale is written to a column of the wider type as it is.
create cast (locale as document_language) with inout as assignment;

-- The blocks a report may hold (docs/reports-and-sponsor.md sections 12.2 and 12.3).
create function app.report_block_keys() returns text[]
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select array['heading', 'summary', 'points', 'status', 'milestones', 'milestones_expected', 'stages', 'work', 'budget', 'risks', 'issues',
    'decisions', 'changes', 'we_owe', 'you_owe', 'deliveries', 'payments', 'final_payments', 'coming_up', 'needs_from_sponsor',
    'changed_since', 'milestone', 'follow_ups', 'handover', 'still_open', 'lessons', 'benefits', 'custom']
$$;

-- The block keys of a content, in order; null when `blocks` is not a list of objects with a key.
create function app.report_blocks(c jsonb) returns text[]
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select case
    when c->'blocks' is null then '{}'::text[]
    when jsonb_typeof(c->'blocks') <> 'array' then null
    when exists (select 1 from jsonb_array_elements(c->'blocks') b where jsonb_typeof(b) is distinct from 'object' or jsonb_typeof(b->'key') is distinct from 'string')
      then null
    else array(select b->>'key' from jsonb_array_elements(c->'blocks') b) end
$$;

-- The block keys and entry ids a content lists as included on purpose; none when it lists none.
create function app.included_on_purpose(c jsonb) returns text[]
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select case when jsonb_typeof(c->'includedOnPurpose') = 'array'
    then array(select v #>> '{}' from jsonb_array_elements(c->'includedOnPurpose') v where jsonb_typeof(v) = 'string')
    else '{}'::text[] end
$$;

-- The measures whose figures are budget figures: the budget summary's, and the custom report
-- catalogue's budget measures.
create function app.budget_measure(m text) returns boolean
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select coalesce(m in ('budget_summary', 'budget', 'spent', 'work_done_value'), false)
$$;

-- Who a report went to, frozen: one to fifty people, each with a name and their party's name, and
-- the person's and party's ids when they were picked from the project.
create function app.valid_recipients(r jsonb) returns boolean
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select jsonb_typeof(r) = 'array' and jsonb_array_length(r) between 1 and 50 and octet_length(r::text) <= 20000
    and not exists (
      select 1 from jsonb_array_elements(r) x
      where jsonb_typeof(x) is distinct from 'object'
         or exists (select 1 from jsonb_object_keys(x) k where k not in ('name', 'party', 'personId', 'partyId'))
         or jsonb_typeof(x->'name') is distinct from 'string' or length(btrim(x->>'name')) not between 1 and 200
         or jsonb_typeof(x->'party') is distinct from 'string' or length(btrim(x->>'party')) not between 1 and 200
         or (x ? 'personId' and coalesce(x->>'personId', '') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')
         or (x ? 'partyId' and coalesce(x->>'partyId', '') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'))
$$;

-- The named fields a template holds, by their names in double braces ("org.logo", "chart.forecast",
-- "status.word.en"): which of them Almodeer fills is checked by the server on upload.
create function app.valid_template_fields(f text[]) returns boolean
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select cardinality(f) between 1 and 300 and not exists (select 1 from unnest(f) x where x !~ '^[a-z][a-z_]{0,39}(\.[a-z][a-z_]{0,39}){0,3}$')
$$;

-- A custom report's query description from the fixed catalogue (packages/domain/src/reportCatalogue.ts):
-- up to three measures, up to two dimensions and up to five filters, with a period. Validated against
-- the catalogue by code; here only its shape.
create function app.valid_report_query(q jsonb) returns boolean
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select jsonb_typeof(q) = 'object' and octet_length(q::text) <= 8000
    and jsonb_typeof(q->'measures') = 'array' and jsonb_array_length(q->'measures') between 1 and 3
    and coalesce(jsonb_typeof(q->'dimensions') = 'array' and jsonb_array_length(q->'dimensions') <= 2, q->'dimensions' is null)
    and coalesce(jsonb_typeof(q->'filters') = 'array' and jsonb_array_length(q->'filters') <= 5, q->'filters' is null)
    and q ? 'period'
$$;

-- Organisation templates: Word and PowerPoint files only, checked by content on upload; PDF templates
-- are refused (decision E16). Minutes templates wait for step 3e.
create table report_template (
  id uuid primary key,
  org_id uuid not null references organisation(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 200),
  file_key text not null check (length(file_key) between 1 and 300),
  sha256 char(64) not null check (sha256 ~ '^[0-9a-f]{64}$'),
  file_type text not null check (file_type in ('docx', 'pptx', 'potx')),
  fields text[] not null check (app.valid_template_fields(fields)),
  used_for text not null default 'report' check (used_for in ('report', 'minutes')),
  language document_language not null,
  status text not null default 'active' check (status in ('active', 'retired')),
  uploaded_by uuid not null references app_user(id),
  uploaded_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  unique (org_id, id),
  constraint report_template_used_for_3c check (used_for = 'report')
);
create index report_template_org_idx on report_template(org_id, status);

-- The organisation's logo: the stored file's key, its SHA-256 and its type, checked by content on
-- upload (PNG or JPEG, at most 1 MB, 64 to 2,000 pixels on its longer side). A replaced file is kept
-- in storage, because an approved report's content names the logo it used.
alter table organisation
  add column logo_key text check (length(logo_key) between 1 and 300),
  add column logo_sha256 char(64) check (logo_sha256 ~ '^[0-9a-f]{64}$'),
  add column logo_type text check (logo_type in ('image/png', 'image/jpeg')),
  add constraint organisation_logo check ((logo_key is null) = (logo_sha256 is null) and (logo_key is null) = (logo_type is null));

-- A rule of the calendar may now schedule a report. A report rule names who prepares it, the party
-- it is for, its language and the communication item it schedules; the meeting kind waits for
-- step 3d's meeting rules.
alter table due_rule
  drop constraint due_rule_kind_3a,
  add constraint due_rule_kind_3c check (kind in ('duty', 'report')),
  add column owner_person_id uuid,
  add column audience_party_id uuid,
  add column meeting_with meeting_with,
  add column language document_language,
  add column communication_item_id uuid,
  add foreign key (project_id, owner_person_id) references person(project_id, id) on delete set null (owner_person_id),
  add foreign key (project_id, audience_party_id) references party(project_id, id) on delete set null (audience_party_id),
  add foreign key (project_id, communication_item_id) references communication_item(project_id, id) on delete set null (communication_item_id),
  add constraint due_rule_meeting_with check (meeting_with is null or kind = 'meeting'),
  add constraint due_rule_schedules check (kind in ('report', 'meeting') or (audience_party_id is null and language is null and communication_item_id is null));
-- A communication item is scheduled by one live rule at most; the item's rule is read through this link.
create unique index due_rule_item_idx on due_rule(communication_item_id) where communication_item_id is not null and status <> 'stopped';

-- A communication item scheduled as a report names the report kind and the template it is prepared with.
alter table communication_item
  add column report_kind report_kind,
  add column template_id uuid,
  add foreign key (org_id, template_id) references report_template(org_id, id),
  add constraint communication_item_report check ((report_kind is null or kind = 'report') and (template_id is null or report_kind is not null));

-- Outgoing documents accept reports, in English, Arabic or both side by side, with the rule and date
-- that scheduled one, its period, and who it went to. A report rule's date is prepared once.
alter table outgoing
  alter column language type document_language using language::text::document_language,
  add column rule_id uuid,
  add column occurs_on date,
  add column period_from date,
  add column period_to date,
  add column recipients jsonb,
  add foreign key (project_id, rule_id) references due_rule(project_id, id),
  drop constraint outgoing_kind_3b,
  add constraint outgoing_kind_3c check (kind in ('payment_request', 'change_request', 'report')),
  add constraint outgoing_language_3c check (language <> 'both' or kind = 'report'),
  add constraint outgoing_rule check ((rule_id is null) = (occurs_on is null) and (rule_id is null or kind = 'report')),
  add constraint outgoing_period check ((period_from is null and period_to is null) or (kind = 'report' and period_from is not null and period_to is not null
    and period_from <= period_to)),
  add constraint outgoing_recipients check (recipients is null or (sent_at is not null and app.valid_recipients(recipients)));
create unique index outgoing_rule_date_idx on outgoing(rule_id, occurs_on) where rule_id is not null;

-- A report: its document, its kind and audience, the template it is exported with, and the
-- communication item that scheduled it. The audience fits the kind (docs/reports-and-sponsor.md
-- section 12.2). Its languages and period are its document's. Changes only while the document is a draft.
create table report (
  outgoing_id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  kind report_kind not null,
  audience report_audience not null,
  template_id uuid,
  communication_item_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, outgoing_id) references outgoing(project_id, id) on delete cascade,
  foreign key (org_id, template_id) references report_template(org_id, id),
  foreign key (project_id, communication_item_id) references communication_item(project_id, id) on delete set null (communication_item_id),
  unique (org_id, outgoing_id),
  unique (project_id, outgoing_id),
  constraint report_audience_kind check (case kind
    when 'weekly_status' then audience in ('team', 'sponsor')
    when 'monthly' then audience in ('sponsor', 'team')
    when 'steering_pack' then audience in ('client', 'sponsor')
    when 'sponsor_summary' then audience = 'sponsor'
    when 'client_progress' then audience = 'client'
    when 'milestone_closure' then audience in ('client', 'sponsor') end)
);

-- One figure of a report: its key, label and unit, where it came from (the measure and the records it
-- counted), the value as computed and, once a manager changes it, the value as edited and who edited
-- it when. The value shown is the edited one when there is one.
create table report_figure (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  report_id uuid not null,
  key text not null check (key ~ '^[a-z][a-z0-9_]*(\.[a-z0-9_]+){0,4}$' and length(key) <= 120),
  label text not null check (length(btrim(label)) between 1 and 300),
  unit text not null check (unit ~ '^[a-z_]{1,24}$'),
  source jsonb not null check (jsonb_typeof(source) = 'object' and jsonb_typeof(source->'measure') = 'string' and octet_length(source::text) <= 20000),
  computed jsonb check (octet_length(computed::text) <= 4000),
  edited jsonb check (octet_length(edited::text) <= 4000),
  edited_by uuid references app_user(id),
  edited_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, report_id) references report(project_id, outgoing_id) on delete cascade,
  unique (org_id, id),
  unique (report_id, key),
  check ((edited is null) = (edited_by is null) and (edited is null) = (edited_at is null))
);

-- A live link to a report: the SHA-256 of its token, the approval fingerprint it serves, when it
-- expires, and its opens, written only by app.report_by_link.
create table report_link (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  report_id uuid not null,
  token_hash char(64) not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  approval_hash char(64) not null check (approval_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  revoked_by uuid references app_user(id),
  created_by uuid not null references app_user(id),
  created_at timestamptz not null default now(),
  open_count integer not null default 0 check (open_count >= 0),
  first_opened_at timestamptz,
  last_opened_at timestamptz,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, report_id) references report(project_id, outgoing_id) on delete cascade,
  unique (org_id, id),
  check (expires_at between created_at + interval '1 day' and created_at + interval '90 days'),
  check ((revoked_at is null) = (revoked_by is null)),
  check ((open_count = 0) = (first_opened_at is null) and (first_opened_at is null) = (last_opened_at is null)),
  check (last_opened_at is null or last_opened_at >= first_opened_at)
);
create index report_link_report_idx on report_link(report_id);

-- A custom report saved by a manager: its name, the words as typed, the query description and the
-- catalogue's version, and the Deputy action that turned the words into it, when Deputy did. Run
-- under the access of whoever opens it.
create table saved_report (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  owner_id uuid not null references app_user(id),
  name text not null check (length(btrim(name)) between 1 and 200),
  request text check (length(btrim(request)) between 1 and 1000),
  query jsonb not null check (app.valid_report_query(query)),
  catalogue_version smallint not null check (catalogue_version >= 1),
  action_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, action_id) references assistant_action(project_id, id) on delete set null (action_id),
  unique (org_id, id)
);
create index saved_report_project_idx on saved_report(project_id);

-- A comment on the status, a register entry, a decision or a report, with the comment it replies to.
-- Internal: never read by a guest, an observer or a link holder. Only added, never changed.
create table comment (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  subject_type text not null check (subject_type in ('status_snapshot', 'register_entry', 'decision', 'report')),
  subject_id uuid not null,
  reply_to_id uuid,
  author_id uuid not null references app_user(id),
  body text not null check (length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, reply_to_id) references comment(project_id, id) on delete cascade,
  unique (org_id, id),
  unique (project_id, id)
);
create index comment_subject_idx on comment(subject_type, subject_id, created_at);

-- The job queue learns the report jobs. A prepare_report job is about its rule and names the rule's
-- date and version; one is queued or running at a time for each date.
alter table job drop constraint job_kind_check;
alter table job add constraint job_kind_check check (kind in ('parse_document', 'read_documents', 'draft_plan', 'challenge_plan', 'draft_kickoff',
  'draft_progress', 'brief_topic', 'draft_registers', 'check_request', 'decision_options', 'prepare_report', 'draft_report', 'custom_report_query'));
alter table job add constraint job_prepare_report check (
  kind <> 'prepare_report' or (app.jsonb_date(payload->'on') is not null and jsonb_typeof(payload->'version') = 'number'));
create unique index job_prepare_report_idx on job (subject_id, (payload->>'on')) where kind = 'prepare_report' and status in ('queued', 'running');

-- What Deputy did learns step 3c's tasks: draft_report is about the report's document;
-- custom_report_query is about the project itself, because a question can be asked without being
-- saved. Their checked answers are kept in `proposal`.
alter table assistant_action drop constraint assistant_action_task_check;
alter table assistant_action add constraint assistant_action_task_check check (task in ('read_documents', 'draft_plan', 'challenge_plan',
  'draft_kickoff', 'draft_progress', 'brief_topic', 'check_request', 'decision_options', 'draft_report', 'draft_minutes', 'draft_registers',
  'custom_report_query'));
alter table assistant_action drop constraint assistant_action_3b;
alter table assistant_action add constraint assistant_action_3c check (
  task in ('read_documents', 'draft_plan', 'challenge_plan', 'draft_kickoff', 'draft_progress', 'brief_topic',
    'check_request', 'decision_options', 'draft_registers', 'draft_report', 'custom_report_query')
  and subject_type in ('extraction_run', 'plan_run', 'kickoff_draft', 'progress_draft', 'meeting_brief', 'decision', 'project', 'outgoing')
  and (task not in ('check_request', 'decision_options') or subject_type = 'decision')
  and (task not in ('draft_registers', 'custom_report_query') or (subject_type = 'project' and subject_id = project_id))
  and (task <> 'draft_report' or subject_type = 'outgoing')
  and (subject_type not in ('decision', 'project', 'outgoing') or task in ('check_request', 'decision_options', 'draft_registers', 'draft_report', 'custom_report_query'))
  and (proposal is null or task in ('check_request', 'decision_options', 'draft_registers', 'draft_report', 'custom_report_query')));

-- Helpers.

-- Whether the current person manages a project of the organisation: they read its templates.
create function app.manages_any_project() returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select app.org_role() is not null and exists (
    select 1 from public.project_member pm
    where pm.org_id = app.org_id() and pm.user_id = app.user_id() and pm.role in ('manager', 'co_manager'))
$$;

-- Whether the current person reads a report: while they manage its project, or once it is sent and
-- shared with their role, as a member of the organisation.
create function app.reads_report(p_report uuid, p_project uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select exists (
    select 1 from public.outgoing o
    where o.id = p_report and o.project_id = p_project and o.org_id = app.org_id() and o.kind = 'report'
      and (app.manages_project(p_project)
           or (o.status = 'sent' and app.org_role() <> 'guest' and app.project_role(p_project) = any (o.shared_with_roles))))
$$;

-- Whether a snapshot is one of a project's, for a comment on the status.
create function app.snapshot_of(p_snapshot uuid, p_project uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select exists (select 1 from public.status_snapshot s where s.id = p_snapshot and s.project_id = p_project and s.org_id = app.org_id())
$$;

-- Whether the current person reads the comments on a subject: a member of our organisation whose
-- project role is manager, co-manager, team or sponsor, while they can read the subject: the status
-- as app.project_status admits them, a register entry or a decision under its own policy (this runs
-- as the caller, so row-level security decides), a report as app.reads_report does.
create function app.reads_comment_subject(p_type text, p_id uuid, p_project uuid) returns boolean
language sql stable set search_path = pg_catalog, public, pg_temp as $$
  select coalesce(app.register_role(p_project) is not null and case p_type
    when 'status_snapshot' then app.snapshot_of(p_id, p_project)
    when 'register_entry' then exists (select 1 from public.register_entry e where e.id = p_id and e.project_id = p_project)
    when 'decision' then exists (select 1 from public.decision d where d.id = p_id and d.project_id = p_project)
    when 'report' then app.reads_report(p_id, p_project)
    else false end, false)
$$;

-- What a report holds that keeps a role from reading it in the app, by role and reason (docs/reports-
-- and-sponsor.md section 12.5): budget figures, register entries not marked safe to share outside,
-- decisions, payments, and what the project manager needs from the sponsor for the team; budget
-- figures, such entries and what the project manager needs for observers. What was included on
-- purpose for the report's own audience does not count against it, apart from budget figures. The
-- sponsor reads everything a report can hold. Not granted: app.report_share_refusals and
-- app.mark_outgoing_sent read it.
create function app.share_refusals(p_report uuid) returns table (role project_role, reason text)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  with h as (
    select r.audience, coalesce(app.report_blocks(o.content), '{}') as blocks, app.included_on_purpose(o.content) as included,
      coalesce(app.report_blocks(o.content), '{}') && array['budget']
        or exists (select 1 from public.report_figure f where f.report_id = o.id and app.budget_measure(f.source->>'measure')) as budget,
      array(select e.id::text from public.register_entry e
            where e.project_id = o.project_id and e.sharing = 'internal'
              and e.id::text in (select jsonb_array_elements_text(case when jsonb_typeof(o.content->'entries') = 'array' then o.content->'entries' else '[]' end)))
        as internal
    from public.outgoing o join public.report r on r.outgoing_id = o.id
    where o.id = p_report),
  refused as (
    select 'team'::project_role as role, 'budget' as reason from h where h.budget
    union all
    select 'team', 'internal_entries' from h where exists (select 1 from unnest(h.internal) i where not (h.audience = 'team' and i = any (h.included)))
    union all
    select 'team', case when b = 'final_payments' then 'payments' else b end from h, unnest(h.blocks) b
    where b in ('decisions', 'payments', 'final_payments', 'needs_from_sponsor') and not (h.audience = 'team' and b <> 'needs_from_sponsor' and b = any (h.included))
    union all
    select 'observer', 'budget' from h where h.budget
    union all
    select 'observer', 'internal_entries' from h where cardinality(h.internal) > 0
    union all
    select 'observer', 'needs_from_sponsor' from h where 'needs_from_sponsor' = any (h.blocks))
  select distinct f.role, f.reason from refused f order by 1, 2
$$;

-- The same reasons, for the project manager's sheet, so a tick refused on screen is the one the
-- database refuses.
create function app.report_share_refusals(p_report uuid) returns table (role project_role, reason text)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select s.role, s.reason from app.share_refusals(p_report) s
  where exists (select 1 from public.outgoing o where o.id = p_report and o.org_id = app.org_id() and app.manages_project(o.project_id))
$$;

-- Triggers.

-- A report row is a report document's, and an outgoing report document has its report row by the
-- end of the transaction that made it. Its template is the organisation's, for reports and active.
create function app.check_report() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  -- The cascades that remove a project clear the row's links as they go.
  if not exists (select 1 from public.project p where p.id = new.project_id) then return new; end if;
  if not exists (select 1 from public.outgoing o where o.id = new.outgoing_id and o.project_id = new.project_id and o.kind = 'report') then
    raise exception 'a report row belongs to a report document' using errcode = '23514';
  end if;
  if new.template_id is not null and (tg_op = 'INSERT' or new.template_id is distinct from old.template_id) and not exists (
       select 1 from public.report_template t where t.id = new.template_id and t.org_id = new.org_id and t.used_for = 'report' and t.status = 'active') then
    raise exception 'templateRetired' using errcode = '22023';
  end if;
  return new;
end $$;

create function app.check_report_row() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if exists (select 1 from public.outgoing o where o.id = new.id) and not exists (select 1 from public.report r where r.outgoing_id = new.id) then
    raise exception 'a report document has its report row' using errcode = '23514';
  end if;
  return null;
end $$;

-- A communication item's template is a report template of its organisation, while it is active.
create function app.check_item_template() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if new.template_id is not null and (tg_op = 'INSERT' or new.template_id is distinct from old.template_id) and not exists (
       select 1 from public.report_template t where t.id = new.template_id and t.org_id = new.org_id and t.used_for = 'report' and t.status = 'active') then
    raise exception 'templateRetired' using errcode = '22023';
  end if;
  return new;
end $$;

-- A report rule's owner is a person of the project on our side, and its communication item is a
-- report of the communication plan. A document's rule is a report rule.
create function app.check_report_rule() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if tg_table_name = 'due_rule' then
    if new.owner_person_id is not null and (tg_op = 'INSERT' or new.owner_person_id is distinct from old.owner_person_id)
       and not app.on_our_side(new.owner_person_id, new.project_id) then
      raise exception 'an owner is a person of the project on our side' using errcode = '23514';
    end if;
    if new.communication_item_id is not null and (tg_op = 'INSERT' or new.communication_item_id is distinct from old.communication_item_id)
       and not exists (select 1 from public.communication_item ci where ci.id = new.communication_item_id and ci.kind = 'report') then
      raise exception 'a report rule schedules a report of the communication plan' using errcode = '23514';
    end if;
  elsif new.rule_id is not null and (tg_op = 'INSERT' or new.rule_id is distinct from old.rule_id)
        and not exists (select 1 from public.due_rule r where r.id = new.rule_id and r.kind = 'report') then
    raise exception 'a report is scheduled by a report rule' using errcode = '23514';
  end if;
  return new;
end $$;

-- Whether a report's document is a draft, whoever asks.
create function app.report_is_draft(p_report uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select exists (select 1 from public.outgoing o where o.id = p_report and o.status = 'draft')
$$;

-- A report and its figures change only while the document is a draft; the cascades that remove a
-- project remove them too. A figure's edit is recorded as the person who made it, now. Runs as the
-- writer, so the table owner's own writes keep what they set.
create function app.freeze_report() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
declare
  rec jsonb := to_jsonb(case when tg_op = 'DELETE' then old else new end);
  v_report uuid := (rec->>case tg_table_name when 'report' then 'outgoing_id' else 'report_id' end)::uuid;
  v_owner boolean := current_user = (select pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid = tg_relid);
begin
  if v_owner and not exists (select 1 from public.project p where p.id = (rec->>'project_id')::uuid) then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if tg_table_name = 'report' and tg_op = 'DELETE' then
    raise exception 'a report is cancelled, not deleted' using errcode = '42501';
  end if;
  if not app.report_is_draft(v_report) then
    raise exception 'only a draft report changes' using errcode = '42501';
  end if;
  if tg_table_name = 'report_figure' and tg_op <> 'DELETE' and not v_owner then
    if new.edited is null then
      new.edited_by := null;
      new.edited_at := null;
    elsif tg_op = 'INSERT' or new.edited is distinct from old.edited then
      new.edited_by := app.user_id();
      new.edited_at := now();
    else
      new.edited_by := old.edited_by;
      new.edited_at := old.edited_at;
    end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;

-- Only a draft changes (migration 0013). A report's rule, date and period change with its draft, and
-- once sent, who it went to is kept with how it was sent.
create or replace function app.freeze_outgoing() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
begin
  if old.status <> 'draft' and (new.kind, new.title, new.language, new.content, new.to_party_id, new.acceptance_id,
       new.trigger_fact_id, new.trigger_fact_key, new.trigger_fact_hash, new.trigger_fact_label, new.trigger_on, new.trigger_note,
       new.org_id, new.project_id, new.sequence, new.created_by, new.rule_id, new.occurs_on, new.period_from, new.period_to)
     is distinct from (old.kind, old.title, old.language, old.content, old.to_party_id, old.acceptance_id,
       old.trigger_fact_id, old.trigger_fact_key, old.trigger_fact_hash, old.trigger_fact_label, old.trigger_on, old.trigger_note,
       old.org_id, old.project_id, old.sequence, old.created_by, old.rule_id, old.occurs_on, old.period_from, old.period_to) then
    raise exception 'only a draft document changes' using errcode = '42501';
  end if;
  if old.status in ('sent', 'cancelled') and new.status is distinct from old.status then
    raise exception 'a sent or cancelled document keeps its status' using errcode = '42501';
  end if;
  if old.status = 'cancelled' and (to_jsonb(new) - 'version' - 'updated_at') is distinct from (to_jsonb(old) - 'version' - 'updated_at') then
    raise exception 'a cancelled document does not change' using errcode = '42501';
  end if;
  if old.status = 'sent' and (new.sent_by, new.sent_at, new.sent_on, new.shared_with_roles, new.approved_by, new.approved_at, new.recipients)
     is distinct from (old.sent_by, old.sent_at, old.sent_on, old.shared_with_roles, old.approved_by, old.approved_at, old.recipients) then
    raise exception 'a sent document keeps how it was sent' using errcode = '42501';
  end if;
  if old.invoice_received_on is not null
     and (new.invoice_received_on, new.due_on) is distinct from (old.invoice_received_on, old.due_on) then
    raise exception 'the invoice receipt is recorded once' using errcode = '42501';
  end if;
  if old.outcome is not null and (new.outcome, new.outcome_on, new.outcome_by) is distinct from (old.outcome, old.outcome_on, old.outcome_by) then
    raise exception 'the outcome is recorded once' using errcode = '42501';
  end if;
  return new;
end $$;

-- Approving a report (app.approve_outgoing makes the approval, so this runs whoever the function runs
-- as): it says it is a report, goes to the party its audience takes, uses an active template, holds
-- only blocks it knows and its audience may get, states each figure as its row has it, and holds no
-- flagged block the project manager did not include on purpose.
create function app.check_report_approval() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  r public.report;
  c jsonb := new.content;
  v_party party_kind;
  v_blocks text[] := app.report_blocks(new.content);
  v_included text[] := app.included_on_purpose(new.content);
  v_shown jsonb;
  v_rows jsonb;
  v_budget boolean;
begin
  select * into r from public.report where outgoing_id = new.id;
  if r.outgoing_id is null or c->>'kind' is distinct from 'report' then
    raise exception 'a report is approved with its report row, and says it is a report' using errcode = '23514';
  end if;
  select pa.kind into v_party from public.party pa where pa.id = new.to_party_id and pa.project_id = new.project_id;
  if (r.audience = 'client' and v_party is distinct from 'client') or (r.audience <> 'client' and new.to_party_id is not null) then
    raise exception 'audienceParty' using errcode = '22023';
  end if;
  if r.template_id is not null and not exists (select 1 from public.report_template t where t.id = r.template_id and t.status = 'active') then
    raise exception 'templateRetired' using errcode = '22023';
  end if;
  if v_blocks is null or exists (select 1 from unnest(v_blocks) b where b <> all (app.report_block_keys())) then
    raise exception 'unknownBlock' using errcode = '22023';
  end if;
  -- Each figure as shown: its value, and whether it was edited by hand to differ from the value computed.
  select coalesce(jsonb_object_agg(f.key, jsonb_build_object('value', coalesce(f.edited, f.computed, 'null'::jsonb),
           'edited', f.edited is not null and f.edited is distinct from coalesce(f.computed, 'null'::jsonb))), '{}')
  into v_rows from public.report_figure f where f.report_id = new.id;
  if c->'figures' is not null and jsonb_typeof(c->'figures') <> 'object' then
    raise exception 'figuresChanged' using errcode = '22023';
  end if;
  select coalesce(jsonb_object_agg(e.key, jsonb_build_object('value', coalesce(e.value->'value', 'null'::jsonb), 'edited', e.value->'edited')), '{}')
  into v_shown from jsonb_each(coalesce(c->'figures', '{}')) e;
  if v_shown is distinct from v_rows then raise exception 'figuresChanged' using errcode = '22023'; end if;
  v_budget := 'budget' = any (v_blocks)
    or exists (select 1 from public.report_figure f where f.report_id = new.id and app.budget_measure(f.source->>'measure'));
  if (r.audience = 'team' and (v_budget or v_blocks && array['changes', 'needs_from_sponsor']))
     or (r.audience = 'client' and v_blocks && array['needs_from_sponsor', 'changed_since']) then
    raise exception 'notForAudience' using errcode = '22023';
  end if;
  if exists (
    select 1 from unnest(v_blocks) b
    where b = any (case r.audience
                     when 'client' then array['status', 'milestones_expected', 'work', 'budget', 'decisions']
                     when 'team' then array['decisions', 'payments', 'final_payments']
                     else '{}'::text[] end)
      and b <> all (v_included)) then
    raise exception 'flaggedNotIncluded' using errcode = '22023';
  end if;
  return new;
end $$;

-- Approving any document that names the register entries it holds: each is a confirmed entry of the
-- project, and an entry not marked safe to share outside is held only when the content lists it as
-- included on purpose, in a document addressed to a party outside the organisation or a report for
-- the team (docs/architecture.md section 4.1).
create function app.check_outgoing_entries() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_ids uuid[];
  v_included text[] := app.included_on_purpose(new.content);
begin
  if new.content->'entries' is null then return new; end if;
  if jsonb_typeof(new.content->'entries') <> 'array' or jsonb_array_length(new.content->'entries') > 200 or exists (
       select 1 from jsonb_array_elements(new.content->'entries') v
       where jsonb_typeof(v) <> 'string' or (v #>> '{}') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$') then
    raise exception 'unknownEntry' using errcode = '22023';
  end if;
  select array_agg(distinct (v #>> '{}')::uuid) into v_ids from jsonb_array_elements(new.content->'entries') v;
  if exists (select 1 from unnest(coalesce(v_ids, '{}')) i
             where not exists (select 1 from public.register_entry e where e.id = i and e.project_id = new.project_id and e.state = 'confirmed')) then
    raise exception 'unknownEntry' using errcode = '22023';
  end if;
  if (exists (select 1 from public.party pa where pa.id = new.to_party_id and pa.kind not in ('internal', 'sponsor'))
      or exists (select 1 from public.report r where r.outgoing_id = new.id and r.audience = 'team'))
     and exists (select 1 from public.register_entry e where e.id = any (coalesce(v_ids, '{}')) and e.sharing = 'internal' and e.id::text <> all (v_included)) then
    raise exception 'flaggedNotIncluded' using errcode = '22023';
  end if;
  return new;
end $$;

-- The project manager sent it from their own mail (migration 0013). Refused unless the latest
-- approval matches the document exactly. Records the date, who may read it in the app, who it went to
-- (required for a report), and for a payment request the invoice receipt and due date when they are
-- known. A report's ticks are refused as app.share_refusals sets out, and marking a report sent marks
-- its rule's date done.
drop function app.mark_outgoing_sent(uuid, integer, date, project_role[], date, date);
create function app.mark_outgoing_sent(p_id uuid, p_version integer, p_sent_on date, p_shared_roles project_role[],
  p_invoice_received_on date, p_due_on date, p_recipients jsonb default null) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  o public.outgoing;
  v_hash text;
  v_refused text;
  v_version integer;
begin
  select * into o from public.outgoing where id = p_id and org_id = app.org_id() for update;
  if o.id is null then raise exception 'document not found' using errcode = 'P0002'; end if;
  if not app.is_project_manager(o.project_id) then
    raise exception 'only the project manager marks a document sent' using errcode = '42501';
  end if;
  if o.status <> 'approved' then raise exception 'notApproved' using errcode = '22023'; end if;
  select a.content_hash into v_hash from public.outgoing_approval a
  where a.outgoing_id = o.id order by a.approved_at desc, a.id desc limit 1;
  if v_hash is distinct from o.content_hash::text then raise exception 'approvalStale' using errcode = '22023'; end if;
  if o.version <> p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  if p_sent_on is null then raise exception 'the date it was sent is required' using errcode = '23502'; end if;
  if p_recipients is not null and not app.valid_recipients(p_recipients) then raise exception 'badRecipients' using errcode = '22023'; end if;
  if o.kind = 'report' then
    if p_recipients is null then raise exception 'recipientsRequired' using errcode = '22023'; end if;
    select string_agg(s.role || ':' || s.reason, ', ' order by s.role, s.reason) into v_refused
    from app.share_refusals(o.id) s where s.role = any (coalesce(p_shared_roles, '{}'));
    if v_refused is not null then raise exception 'shareRefused' using errcode = '22023', detail = v_refused; end if;
  end if;
  if o.kind = 'payment_request' and p_invoice_received_on is not null then
    perform app.check_due_on(o.content, p_invoice_received_on, p_due_on);
  end if;
  update public.outgoing
  set status = 'sent', sent_by = app.user_id(), sent_at = now(), sent_on = p_sent_on,
      shared_with_roles = coalesce(p_shared_roles, '{}'), invoice_received_on = p_invoice_received_on, due_on = p_due_on,
      recipients = p_recipients, updated_at = now(), version = version + 1
  where id = o.id returning version into v_version;
  if o.rule_id is not null then
    delete from public.due_mark m where m.rule_id = o.rule_id and m.occurs_on = o.occurs_on and m.status <> 'done';
    insert into public.due_mark (id, org_id, project_id, rule_id, occurs_on, status, marked_by)
    values (app.uuidv7(), o.org_id, o.project_id, o.rule_id, o.occurs_on, 'done', app.user_id())
    on conflict (rule_id, occurs_on) do nothing;
  end if;
  return v_version;
end $$;

-- The sent documents shared with the caller (migration 0013), now with who each went to and, for a
-- report, its kind, audience and period.
drop function app.shared_outgoing(uuid);
create function app.shared_outgoing(p_project uuid)
returns table (id uuid, kind outgoing_kind, sequence integer, title text, language document_language, to_party_id uuid, sent_on date,
  sent_by_name text, invoice_received_on date, due_on date, outcome outgoing_outcome, outcome_on date, content jsonb, clauses jsonb,
  recipients jsonb, report_kind report_kind, audience report_audience, period_from date, period_to date)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select o.id, o.kind, o.sequence, o.title, o.language, o.to_party_id, o.sent_on,
    (select u.name from public.app_user u where u.id = o.sent_by), o.invoice_received_on, o.due_on,
    o.outcome, o.outcome_on, o.content #- '{basis,instalment}' #- '{due,term}',
    (select coalesce(jsonb_object_agg(c.id, p.clause_ref), '{}'::jsonb)
     from public.citation c join public.passage p on p.id = c.passage_id
     where c.org_id = o.org_id and c.project_id = o.project_id
       and c.id::text in (select app.outgoing_citation_ids(o.content))),
    o.recipients, r.kind, r.audience, o.period_from, o.period_to
  from public.outgoing o left join public.report r on r.outgoing_id = o.id
  where o.project_id = p_project and o.org_id = app.org_id() and o.status = 'sent'
    and ((app.org_role() <> 'guest' and app.project_role(p_project) = any (o.shared_with_roles))
         or app.guest_party(p_project) = o.to_party_id)
  order by o.kind, o.sequence
$$;

-- A live link for an approved or sent report, made by the project manager: the server draws 32
-- random bytes and passes them here once, as base64url text; only their SHA-256 is kept, with the
-- fingerprint of the approval it serves. Expires after 1 to 90 days, 30 by default.
create function app.make_report_link(p_report uuid, p_token text, p_days integer default 30)
returns table (link_id uuid, expires_at timestamptz)
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  o public.outgoing;
  v_hash text;
  v_id uuid := app.uuidv7();
  v_expires timestamptz;
begin
  select * into o from public.outgoing x where x.id = p_report and x.org_id = app.org_id() and x.kind = 'report';
  if o.id is null or not app.manages_project(o.project_id) then raise exception 'report not found' using errcode = 'P0002'; end if;
  if not app.is_project_manager(o.project_id) then raise exception 'only the project manager makes a live link' using errcode = '42501'; end if;
  if o.status not in ('approved', 'sent') then raise exception 'notApproved' using errcode = '22023'; end if;
  select a.content_hash into v_hash from public.outgoing_approval a where a.outgoing_id = o.id order by a.approved_at desc, a.id desc limit 1;
  if v_hash is distinct from o.content_hash::text then raise exception 'approvalStale' using errcode = '22023'; end if;
  if coalesce(p_token, '') !~ '^[A-Za-z0-9_-]{43}$' then raise exception 'badToken' using errcode = '22023'; end if;
  if p_days is null or p_days not between 1 and 90 then raise exception 'linkDays' using errcode = '22023'; end if;
  v_expires := now() + make_interval(days => p_days);
  insert into public.report_link (id, org_id, project_id, report_id, token_hash, approval_hash, expires_at, created_by, created_at)
  values (v_id, o.org_id, o.project_id, o.id, encode(sha256(convert_to(p_token, 'UTF8')), 'hex'), v_hash, v_expires, app.user_id(), now());
  return query select v_id, v_expires;
end $$;

-- The project manager revokes a link at any time. Returns when it was revoked.
create function app.revoke_report_link(p_link uuid) returns timestamptz
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  l public.report_link;
begin
  select * into l from public.report_link x where x.id = p_link and x.org_id = app.org_id() for update;
  if l.id is null or not app.manages_project(l.project_id) then raise exception 'link not found' using errcode = 'P0002'; end if;
  if not app.is_project_manager(l.project_id) then raise exception 'only the project manager revokes a live link' using errcode = '42501'; end if;
  if l.revoked_at is null then
    update public.report_link set revoked_at = now(), revoked_by = app.user_id() where id = l.id;
    return now();
  end if;
  return l.revoked_at;
end $$;

-- The /r/[token] page, which needs no session: the frozen, approved report a live link serves, with
-- each quote it cites as its clause number only, and the names it is shown with. Served only while
-- the link is neither revoked nor expired and its fingerprint is still the document's and its latest
-- approval's; each open is counted and audited with ids only, never the reader's address. A known
-- link that no longer serves gives the organisation's name alone, for "Ask {organisation} for a new
-- one"; an unknown token gives nothing.
create function app.report_by_link(p_token text)
returns table (available boolean, org_name text, project_name text, party_name text, title text, report_kind report_kind,
  audience report_audience, language document_language, period_from date, period_to date, content jsonb, clauses jsonb,
  approved_by_name text, approved_at timestamptz, sent_on date, expires_at timestamptz)
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  l public.report_link;
  o public.outgoing;
  a public.outgoing_approval;
begin
  if coalesce(p_token, '') !~ '^[A-Za-z0-9_-]{43}$' then return; end if;
  select * into l from public.report_link x where x.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex') for update;
  if l.id is null then return; end if;
  select * into o from public.outgoing x where x.id = l.report_id;
  select * into a from public.outgoing_approval x where x.outgoing_id = o.id order by x.approved_at desc, x.id desc limit 1;
  if l.revoked_at is not null or l.expires_at <= now() or o.status not in ('approved', 'sent')
     or a.content_hash is distinct from l.approval_hash or o.content_hash is distinct from l.approval_hash then
    return query select false, g.name, null::text, null::text, null::text, null::report_kind, null::report_audience, null::document_language,
      null::date, null::date, null::jsonb, null::jsonb, null::text, null::timestamptz, null::date, null::timestamptz
    from public.organisation g where g.id = l.org_id;
    return;
  end if;
  update public.report_link x
  set open_count = x.open_count + 1, first_opened_at = coalesce(x.first_opened_at, now()), last_opened_at = now()
  where x.id = l.id;
  return query
  select true, g.name, pr.name, pa.name, o.title, r.kind, r.audience, o.language, o.period_from, o.period_to, o.content,
    (select coalesce(jsonb_object_agg(c.id, p.clause_ref), '{}'::jsonb)
     from public.citation c join public.passage p on p.id = c.passage_id
     where c.org_id = o.org_id and c.project_id = o.project_id and c.id::text in (select app.outgoing_citation_ids(o.content))),
    u.name, a.approved_at, o.sent_on, l.expires_at
  from public.organisation g
  join public.project pr on pr.id = o.project_id
  join public.report r on r.outgoing_id = o.id
  left join public.party pa on pa.id = o.to_party_id
  left join public.app_user u on u.id = a.approved_by
  where g.id = o.org_id;
end $$;

-- The worker's sweep (docs/reports-and-sponsor.md section 12.9): ids only, for the worker's own
-- connection, which acts for no one. Each active report rule whose confirming manager still manages
-- the project, with its project, organisation and version. A signed-in caller gets nothing.
create function app.report_rules_to_sweep() returns table (rule_id uuid, project_id uuid, org_id uuid, confirmed_by uuid, version integer)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select r.id, r.project_id, r.org_id, r.confirmed_by, r.version
  from public.due_rule r
  where app.user_id() is null and r.kind = 'report' and r.status = 'active'
    and exists (
      select 1 from public.project_member pm join public.membership m on m.org_id = pm.org_id and m.user_id = pm.user_id
      where pm.project_id = r.project_id and pm.user_id = r.confirmed_by and pm.role in ('manager', 'co_manager') and m.role <> 'guest')
  order by r.org_id, r.project_id, r.id
$$;

-- The organisation's owners and admins set its logo, or remove it. Returns the organisation's new version.
create function app.set_organisation_logo(p_key text, p_sha256 text, p_type text) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_version integer;
begin
  if app.org_role() is distinct from 'owner' and app.org_role() is distinct from 'admin' then
    raise exception 'only the organisation''s owners and admins change its logo' using errcode = '42501';
  end if;
  update public.organisation
  set logo_key = p_key, logo_sha256 = p_sha256, logo_type = p_type, updated_at = now(), version = version + 1
  where id = app.org_id() returning version into v_version;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), app.org_id(), null, app.user_id(), case when p_key is null then 'organisation.logo_remove' else 'organisation.logo' end,
    'organisation', app.org_id(), jsonb_strip_nulls(jsonb_build_object('type', p_type)));
  return v_version;
end $$;

-- Whether a comment's subject is a row of its project, and the comment it replies to is on the same
-- subject, whoever asks.
create function app.comment_subject_in(p_type text, p_id uuid, p_project uuid, p_reply_to uuid) returns text
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select case
    when not case p_type
      when 'status_snapshot' then exists (select 1 from public.status_snapshot s where s.id = p_id and s.project_id = p_project)
      when 'register_entry' then exists (select 1 from public.register_entry e where e.id = p_id and e.project_id = p_project)
      when 'decision' then exists (select 1 from public.decision d where d.id = p_id and d.project_id = p_project)
      when 'report' then exists (select 1 from public.report r where r.outgoing_id = p_id and r.project_id = p_project)
      else false end then 'subject'
    when p_reply_to is not null and not exists (
      select 1 from public.comment c where c.id = p_reply_to and c.subject_type = p_type and c.subject_id = p_id) then 'reply'
  end
$$;

-- A comment is about a subject of its own project, in reply to a comment on the same subject, and is
-- written as its author, now. Comments are only added; a subject removed takes its comments with it,
-- as a project removed does. Runs as the writer, so the table owner's own writes keep what they set.
create function app.check_comment() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
declare
  v_wrong text := app.comment_subject_in(new.subject_type, new.subject_id, new.project_id, new.reply_to_id);
begin
  if v_wrong = 'subject' then raise exception 'a comment is about a subject of its own project' using errcode = '23514'; end if;
  if v_wrong = 'reply' then raise exception 'a reply is on the same subject' using errcode = '23514'; end if;
  if current_user <> (select pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid = tg_relid) then
    new.author_id := app.user_id();
    new.created_at := now();
  end if;
  return new;
end $$;

create function app.freeze_comment() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
begin
  if tg_op = 'DELETE' and (current_setting('app.subject_removed', true) = old.subject_id::text
                           or not exists (select 1 from public.project p where p.id = old.project_id)) then
    return old;
  end if;
  raise exception 'comments are only added' using errcode = '42501';
end $$;

-- An open decision deleted takes its comments with it.
create function app.delete_comments() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  perform set_config('app.subject_removed', old.id::text, true);
  delete from public.comment c where c.subject_type = tg_table_name and c.subject_id = old.id;
  perform set_config('app.subject_removed', '', true);
  return old;
end $$;

create trigger report_check before insert or update on report for each row execute function app.check_report();
create trigger report_freeze before insert or update or delete on report for each row execute function app.freeze_report();
create trigger report_figure_freeze before insert or update or delete on report_figure for each row execute function app.freeze_report();
create constraint trigger outgoing_report_row after insert on outgoing deferrable initially deferred
  for each row when (new.kind = 'report') execute function app.check_report_row();
create trigger outgoing_report_rule before insert or update of rule_id on outgoing for each row execute function app.check_report_rule();
create trigger due_rule_report before insert or update on due_rule for each row execute function app.check_report_rule();
create trigger communication_item_template before insert or update of template_id on communication_item for each row execute function app.check_item_template();
create trigger outgoing_report_approval before update of status on outgoing
  for each row when (old.status = 'draft' and new.status = 'approved' and new.kind = 'report') execute function app.check_report_approval();
create trigger outgoing_entries_approval before update of status on outgoing
  for each row when (old.status = 'draft' and new.status = 'approved') execute function app.check_outgoing_entries();
create trigger report_template_version before insert or update on report_template for each row execute function app.bump_version();
create trigger report_version before insert or update on report for each row execute function app.bump_version();
create trigger report_figure_version before insert or update on report_figure for each row execute function app.bump_version();
create trigger saved_report_version before insert or update on saved_report for each row execute function app.bump_version();
create trigger comment_check before insert on comment for each row execute function app.check_comment();
create trigger comment_freeze before update or delete on comment for each row execute function app.freeze_comment();
create trigger decision_comments after delete on decision for each row execute function app.delete_comments();

-- Row-level security.
alter table report enable row level security;
alter table report_figure enable row level security;
alter table report_link enable row level security;
alter table report_template enable row level security;
alter table saved_report enable row level security;
alter table comment enable row level security;

-- Reports, their figures and their links are the managers', as outgoing documents are. Everyone else
-- reads a sent report through app.shared_outgoing, and a link holder through app.report_by_link.
create policy report_select on report for select using (org_id = app.org_id() and app.manages_project(project_id));
create policy report_insert on report for insert with check (org_id = app.org_id() and app.manages_project(project_id));
create policy report_update on report for update
  using (org_id = app.org_id() and app.manages_project(project_id))
  with check (org_id = app.org_id() and app.manages_project(project_id));

create policy report_figure_select on report_figure for select using (org_id = app.org_id() and app.manages_project(project_id));
create policy report_figure_insert on report_figure for insert with check (org_id = app.org_id() and app.manages_project(project_id));
create policy report_figure_update on report_figure for update
  using (org_id = app.org_id() and app.manages_project(project_id))
  with check (org_id = app.org_id() and app.manages_project(project_id));
create policy report_figure_delete on report_figure for delete using (org_id = app.org_id() and app.manages_project(project_id));

create policy report_link_select on report_link for select using (org_id = app.org_id() and app.manages_project(project_id));

-- Templates are uploaded and retired by the organisation's owners and admins, and read by them and by
-- the organisation's project managers and co-managers, who pick one at export.
create policy report_template_select on report_template for select using (
  org_id = app.org_id() and (app.org_role() in ('owner', 'admin') or app.manages_any_project()));
create policy report_template_insert on report_template for insert with check (
  org_id = app.org_id() and app.org_role() in ('owner', 'admin') and uploaded_by = app.user_id() and status = 'active');
create policy report_template_update on report_template for update
  using (org_id = app.org_id() and app.org_role() in ('owner', 'admin'))
  with check (org_id = app.org_id() and app.org_role() in ('owner', 'admin'));

-- Saved custom reports: everyone on our side of the project opens them; the managers save them.
create policy saved_report_select on saved_report for select using (org_id = app.org_id() and app.register_role(project_id) is not null);
create policy saved_report_insert on saved_report for insert with check (
  org_id = app.org_id() and app.manages_project(project_id) and owner_id = app.user_id());
create policy saved_report_update on saved_report for update
  using (org_id = app.org_id() and app.manages_project(project_id))
  with check (org_id = app.org_id() and app.manages_project(project_id));
create policy saved_report_delete on saved_report for delete using (org_id = app.org_id() and app.manages_project(project_id));

-- Comments: read and written only by those who read the subject, as app.reads_comment_subject sets.
create policy comment_select on comment for select using (
  org_id = app.org_id() and app.reads_comment_subject(subject_type, subject_id, project_id));
create policy comment_insert on comment for insert with check (
  org_id = app.org_id() and author_id = app.user_id() and app.reads_comment_subject(subject_type, subject_id, project_id));

-- Audit, written by triggers: ids, kinds, states and versions only. Never a figure, a word, a name,
-- a token or a reader's address.
create function app.audit_reports() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  rec record;
  action text;
  details jsonb := '{}';
  v_project uuid;
  v_subject uuid;
begin
  if tg_op = 'DELETE' then rec := old; else rec := new; end if;
  if tg_op = 'UPDATE' and (to_jsonb(new) - 'version' - 'updated_at') = (to_jsonb(old) - 'version' - 'updated_at') then
    return null;
  end if;
  if tg_table_name = 'report' then
    v_project := rec.project_id;
    v_subject := rec.outgoing_id;
    action := 'report.' || case tg_op when 'INSERT' then 'compose' else 'change' end;
    details := jsonb_build_object('kind', rec.kind, 'audience', rec.audience, 'version', rec.version);
  elsif tg_table_name = 'report_figure' then
    v_project := rec.project_id;
    v_subject := rec.id;
    action := 'report_figure.' || case
      when tg_op = 'INSERT' then 'add'
      when tg_op = 'DELETE' then 'remove'
      when new.edited is distinct from old.edited then 'edit'
      else 'compose' end;
    details := jsonb_build_object('report', rec.report_id, 'version', rec.version);
  elsif tg_table_name = 'report_link' then
    v_project := rec.project_id;
    v_subject := rec.id;
    action := 'report_link.' || case
      when tg_op = 'INSERT' then 'make'
      when new.revoked_at is not null and old.revoked_at is null then 'revoke'
      else 'open' end;
    details := jsonb_build_object('report', rec.report_id);
  elsif tg_table_name = 'report_template' then
    v_subject := rec.id;
    action := 'report_template.' || case
      when tg_op = 'INSERT' then 'upload'
      when new.status is distinct from old.status then 'retire'
      else 'change' end;
    details := jsonb_build_object('type', rec.file_type, 'status', rec.status, 'version', rec.version);
  elsif tg_table_name = 'saved_report' then
    v_project := rec.project_id;
    v_subject := rec.id;
    action := 'saved_report.' || case tg_op when 'INSERT' then 'save' when 'DELETE' then 'delete' else 'change' end;
    details := jsonb_build_object('version', rec.version);
  elsif tg_table_name = 'comment' then
    v_project := rec.project_id;
    v_subject := rec.id;
    action := 'comment.add';
    details := jsonb_build_object('subject_type', rec.subject_type, 'subject', rec.subject_id, 'reply_to', rec.reply_to_id);
  end if;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), rec.org_id, v_project, app.user_id(), action, tg_table_name, v_subject, jsonb_strip_nulls(details));
  return null;
end $$;

create trigger report_audit after insert or update on report for each row execute function app.audit_reports();
create trigger report_figure_audit after insert or update or delete on report_figure for each row execute function app.audit_reports();
create trigger report_link_audit after insert or update on report_link for each row execute function app.audit_reports();
create trigger report_template_audit after insert or update on report_template for each row execute function app.audit_reports();
create trigger saved_report_audit after insert or update or delete on saved_report for each row execute function app.audit_reports();
create trigger comment_audit after insert on comment for each row execute function app.audit_reports();

-- Live updates: an open report, its history or a thread fetches again. Ids only.
create trigger report_notify after insert or update on report for each row execute function app.notify_plan();
create trigger report_figure_notify after insert or update or delete on report_figure for each row execute function app.notify_plan();
create trigger report_link_notify after insert or update on report_link for each row execute function app.notify_plan();
create trigger saved_report_notify after insert or update or delete on saved_report for each row execute function app.notify_plan();
create trigger comment_notify after insert on comment for each row execute function app.notify_plan();

-- Privileges. A report's approval, sending, links and recipients are the functions'; a figure's
-- editor, a comment's author and time are the triggers'. The token's hash has no select grant. The
-- checks on recipients, template fields and saved queries run as whoever writes the row.
revoke execute on all functions in schema app from public;
grant execute on function
  app.valid_recipients(jsonb),
  app.valid_template_fields(text[]),
  app.valid_report_query(jsonb),
  app.reads_comment_subject(text, uuid, uuid),
  app.comment_subject_in(text, uuid, uuid, uuid),
  app.report_is_draft(uuid),
  app.snapshot_of(uuid, uuid),
  app.reads_report(uuid, uuid),
  app.manages_any_project(),
  app.report_share_refusals(uuid),
  app.mark_outgoing_sent(uuid, integer, date, project_role[], date, date, jsonb),
  app.shared_outgoing(uuid),
  app.make_report_link(uuid, text, integer),
  app.revoke_report_link(uuid),
  app.report_by_link(text),
  app.report_rules_to_sweep(),
  app.set_organisation_logo(text, text, text)
  to almodeer_app;

grant select, insert on report to almodeer_app;
grant update (kind, audience, template_id, communication_item_id, updated_at, version) on report to almodeer_app;
grant select, insert, delete on report_figure to almodeer_app;
grant update (label, unit, source, computed, edited, updated_at, version) on report_figure to almodeer_app;
grant select (id, org_id, project_id, report_id, approval_hash, expires_at, revoked_at, revoked_by, created_by, created_at, open_count,
  first_opened_at, last_opened_at) on report_link to almodeer_app;
grant select, insert on report_template to almodeer_app;
grant update (name, status, updated_at, version) on report_template to almodeer_app;
grant select, insert, delete on saved_report to almodeer_app;
grant update (name, request, query, catalogue_version, action_id, updated_at, version) on saved_report to almodeer_app;
grant select, insert on comment to almodeer_app;

grant update (rule_id, occurs_on, period_from, period_to) on outgoing to almodeer_app;
grant update (kind, owner_person_id, audience_party_id, language, communication_item_id) on due_rule to almodeer_app;
grant update (report_kind, template_id) on communication_item to almodeer_app;
