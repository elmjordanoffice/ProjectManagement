-- Phase 3a: contract dates and money (docs/living-plans.md, gate 3a).
-- The contract's calendar is kept as rules, never as computed dates: a rule says how a date follows
-- from a confirmed fact, a task of the Project plan, a date someone typed, or an event, and the app
-- computes the dates whenever it reads them. Deliveries owed to a party are recorded with the
-- client's answer. Payment requests are outgoing documents composed by code: approved, exported and
-- marked sent by the project manager alone, with the database checking the amount again on approval.
-- Every Deputy job leaves one row in an append-only log of what Deputy did.
--
-- Who may do what (enforced here and tested in test/living-contract.test.ts):
--   about the contract (fee, VAT, payment term):   the project manager confirms; the co-manager reads
--   contract dates, rules and marks:               manager, co-manager
--   keep a fact off the calendar:                  the project manager only
--   record a delivery, or an answer received
--     outside the app:                             manager, co-manager
--   ask the client to answer in the app, count a
--     silent delivery as accepted:                 the project manager only
--   answer in the app:                             the client representative of the party the
--                                                  delivery is owed to, once they are asked
--   draft an outgoing document:                    manager, co-manager
--   approve, reopen, cancel, mark sent, record
--     the invoice receipt and the outcome:         the project manager only
--   what Deputy did:                               manager, co-manager; the team and the sponsor
--                                                  their own
-- The tables of contract dates, deliveries and documents are read by the manager and co-manager
-- alone, because their rows carry the reading's facts and quotes (docs/living-plans.md 13). Everyone
-- else is served by two functions that leave those out:
--   app.shared_outgoing:      the sent documents shared with the caller's role or addressed to their
--                             party, with each quote as its clause number only;
--   app.my_party_acceptances: the deliveries the client representative was asked to answer.
-- Organisation owners, admins and portfolio leads without a project role read none of these tables,
-- only the counts in readiness; observers read only the sent documents shared with them.
--
-- The enums hold the values of gate 3b too, because a value added with `alter type ... add value`
-- cannot be used in the transaction that adds it. Named checks keep gate 3a to its own values.

create type due_kind as enum ('duty', 'report', 'meeting');
create type due_mode as enum ('once', 'repeats', 'on_event', 'ongoing');
create type due_unit as enum ('calendar_days', 'working_days', 'weeks', 'months', 'hours');
create type due_direction as enum ('before', 'after');
create type due_anchor as enum ('fact', 'task_start', 'task_finish', 'date');
create type due_event as enum ('delivery', 'request', 'other');
create type due_mark_status as enum ('done', 'not_needed');
create type acceptance_status as enum ('delivered', 'defects', 'accepted', 'deemed');
create type acceptance_evidence as enum ('in_app', 'letter', 'email', 'signed_form', 'minutes', 'other');
create type outgoing_kind as enum ('payment_request', 'change_request', 'report', 'minutes');
create type outgoing_status as enum ('draft', 'approved', 'sent', 'cancelled');
create type outgoing_outcome as enum ('paid', 'signed', 'declined', 'withdrawn');
create type assistant_event as enum ('approved', 'rejected', 'superseded');

-- A link to a confirmed fact is four columns: its id, its key (which finds it again in a new
-- reading), a fingerprint of its fields (which shows it changed) and its label. All four or none.

-- About the contract: what the project manager confirmed once. The fee and VAT quotes are citations
-- with subject_type 'contract_setup', stored before the row that points at them. The fee is in minor
-- units (halalas), never a float.
create table contract_setup (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null unique,
  client_party_id uuid not null,
  fee_minor bigint check (fee_minor > 0),
  currency char(3) check (currency ~ '^[A-Z]{3}$'),
  minor_digits smallint check (minor_digits between 0 and 3),
  vat_basis text check (vat_basis in ('excluded', 'included', 'not_stated')),
  -- The quotes the fee and the VAT basis rest on now. Confirming again points at new quotes; the
  -- earlier ones stay, because documents already composed cite them by id.
  fee_citation_id uuid references citation(id),
  vat_citation_id uuid references citation(id),
  pay_fact_id uuid,
  pay_fact_key text check (length(pay_fact_key) between 1 and 1000),
  pay_fact_hash char(64) check (pay_fact_hash ~ '^[0-9a-f]{64}$'),
  pay_fact_label text check (length(pay_fact_label) between 1 and 200),
  confirmed_by uuid not null references app_user(id),
  confirmed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, client_party_id) references party(project_id, id),
  unique (org_id, id),
  check ((fee_minor is null) = (currency is null) and (fee_minor is null) = (minor_digits is null)),
  -- A fee or a VAT basis read from the contract rests on its quote; "not stated" has nothing to quote.
  check ((fee_minor is null) = (fee_citation_id is null)),
  check ((vat_citation_id is not null) = coalesce(vat_basis in ('excluded', 'included'), false)),
  check ((pay_fact_id is null) = (pay_fact_key is null) and (pay_fact_id is null) = (pay_fact_hash is null)
    and (pay_fact_id is null) = (pay_fact_label is null))
);

-- A rule of the contract's calendar. It stores how a date follows from its source, never the date.
-- `confirmed_on` is the project's date when the rule's dates, as they stand, were confirmed, and
-- `confirmed_by` the manager who confirmed them: dates before it are "Earlier". A change that leaves
-- the dates as they were (the label, who owes it, the reminder) keeps both, so a date already missed
-- stays missed.
-- A rule from a clause (source 'clause') keeps its sentence as a citation with subject_type 'due_rule',
-- stored before the rule, and `citation_id` names the sentence it rests on now: every date names its
-- source, and an edited rule leaves no doubt which sentence that is.
create table due_rule (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  kind due_kind not null default 'duty',
  mode due_mode,
  label text not null check (length(btrim(label)) between 1 and 200),
  owed_by text not null check (owed_by in ('client', 'supplier', 'both', 'other')),
  source text not null check (source in ('fact', 'clause', 'manager')),
  fact_fact_id uuid,
  fact_fact_key text check (length(fact_fact_key) between 1 and 1000),
  fact_fact_hash char(64) check (fact_fact_hash ~ '^[0-9a-f]{64}$'),
  fact_fact_label text check (length(fact_fact_label) between 1 and 200),
  citation_id uuid references citation(id),
  anchor due_anchor,
  anchor_fact_id uuid,
  anchor_fact_key text check (length(anchor_fact_key) between 1 and 1000),
  anchor_fact_hash char(64) check (anchor_fact_hash ~ '^[0-9a-f]{64}$'),
  anchor_fact_label text check (length(anchor_fact_label) between 1 and 200),
  anchor_task_id uuid,
  anchor_on date,
  offset_n integer check (offset_n between 0 and 3650),
  offset_unit due_unit,
  offset_direction due_direction,
  every_n smallint check (every_n between 1 and 52),
  every_unit due_unit check (every_unit in ('weeks', 'months')),
  first_on date,
  until_on date,
  event_kind due_event,
  on_silence text not null default 'nothing' check (on_silence in ('nothing', 'deemed_accepted')),
  silence_fact_id uuid,
  silence_fact_key text check (length(silence_fact_key) between 1 and 1000),
  silence_fact_hash char(64) check (silence_fact_hash ~ '^[0-9a-f]{64}$'),
  silence_fact_label text check (length(silence_fact_label) between 1 and 200),
  remind_days smallint not null default 5 check (remind_days between 0 and 60),
  status text not null default 'active' check (status in ('active', 'stopped', 'off_calendar')),
  note text check (length(note) <= 500),
  confirmed_by uuid not null references app_user(id),
  confirmed_on date not null,
  confirmed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  -- A deleted task leaves the rule without an anchor, shown as "Needs a new anchor".
  foreign key (project_id, anchor_task_id) references plan_task(project_id, id) on delete set null (anchor_task_id),
  unique (org_id, id),
  unique (project_id, id),
  constraint due_rule_kind_3a check (kind = 'duty'),
  check ((status = 'off_calendar') = (mode is null)),
  check (status <> 'off_calendar' or (note is not null and length(btrim(note)) > 0)),
  check (mode is distinct from 'once'
    or (anchor is not null and offset_n is not null and offset_unit is not null and offset_direction is not null)),
  check (anchor is distinct from 'fact' or anchor_fact_id is not null),
  check (anchor is distinct from 'date' or anchor_on is not null),
  check (mode is distinct from 'repeats' or (every_n is not null and every_unit is not null and first_on is not null)),
  check (mode is distinct from 'on_event'
    or (event_kind is not null and offset_n is not null and offset_unit is not null and offset_direction is not null)),
  check (offset_unit is distinct from 'hours' or mode = 'on_event'),
  check (on_silence = 'nothing' or (event_kind = 'delivery' and silence_fact_id is not null)),
  check (source <> 'fact' or fact_fact_id is not null),
  check ((citation_id is not null) = (source = 'clause')),
  check (until_on is null or first_on is null or until_on >= first_on),
  check ((fact_fact_id is null) = (fact_fact_key is null) and (fact_fact_id is null) = (fact_fact_hash is null)
    and (fact_fact_id is null) = (fact_fact_label is null)),
  check ((anchor_fact_id is null) = (anchor_fact_key is null) and (anchor_fact_id is null) = (anchor_fact_hash is null)
    and (anchor_fact_id is null) = (anchor_fact_label is null)),
  check ((silence_fact_id is null) = (silence_fact_key is null) and (silence_fact_id is null) = (silence_fact_hash is null)
    and (silence_fact_id is null) = (silence_fact_label is null))
);
create index due_rule_project_idx on due_rule(project_id);
-- One live rule per fact: confirming a fact's rule again replaces nothing silently.
create unique index due_rule_fact_idx on due_rule(project_id, fact_fact_key) where status <> 'stopped' and fact_fact_key is not null;

-- A date of a rule marked done or not needed. Undo removes the mark.
create table due_mark (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  rule_id uuid not null,
  occurs_on date not null,
  status due_mark_status not null,
  note text check (length(note) <= 500),
  marked_by uuid not null references app_user(id),
  marked_at timestamptz not null default now(),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, rule_id) references due_rule(project_id, id) on delete cascade,
  unique (rule_id, occurs_on),
  unique (org_id, id)
);
create index due_mark_project_idx on due_mark(project_id);

-- The delivery of a milestone owed to a party, and the answer to it. `review_due` is computed by the
-- server from the review rule and the project's calendar. A new delivery starts a new round.
create table acceptance (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  task_id uuid not null unique,
  party_id uuid not null,
  round smallint not null default 1 check (round between 1 and 50),
  delivered_on date not null,
  review_rule_id uuid,
  review_due date,
  status acceptance_status not null default 'delivered',
  shared_at timestamptz,
  shared_by uuid references app_user(id),
  accepted_on date,
  evidence acceptance_evidence,
  evidence_note text check (length(evidence_note) <= 500),
  defects_on date,
  defects_note text check (length(defects_note) <= 2000),
  answered_by uuid references app_user(id),
  answered_at timestamptz,
  deemed_on date,
  -- The acceptance criterion that made silence count, as it stood when the delivery was counted.
  deemed_fact_id uuid,
  deemed_fact_key text check (length(deemed_fact_key) between 1 and 1000),
  deemed_fact_hash char(64) check (deemed_fact_hash ~ '^[0-9a-f]{64}$'),
  deemed_fact_label text check (length(deemed_fact_label) between 1 and 200),
  -- The instalment this acceptance releases, picked by the manager.
  pay_fact_id uuid,
  pay_fact_key text check (length(pay_fact_key) between 1 and 1000),
  pay_fact_hash char(64) check (pay_fact_hash ~ '^[0-9a-f]{64}$'),
  pay_fact_label text check (length(pay_fact_label) between 1 and 200),
  recorded_by uuid not null references app_user(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, task_id) references plan_task(project_id, id) on delete cascade,
  foreign key (project_id, party_id) references party(project_id, id),
  foreign key (project_id, review_rule_id) references due_rule(project_id, id) on delete set null (review_rule_id),
  unique (org_id, id),
  unique (project_id, id),
  check (review_due is null or review_due >= delivered_on),
  -- An answer comes after the delivery it answers.
  check (accepted_on is null or accepted_on >= delivered_on),
  check (defects_on is null or defects_on >= delivered_on),
  check (status <> 'accepted' or (accepted_on is not null and evidence is not null)),
  check (status <> 'deemed' or (deemed_on is not null and accepted_on is not distinct from deemed_on and deemed_fact_id is not null
    and review_due is not null and deemed_on > review_due)),
  check (status <> 'defects' or defects_on is not null),
  -- An answer belongs to its status: no acceptance date or evidence on a delivery still waiting.
  check (status in ('accepted', 'deemed') or (accepted_on is null and evidence is null and evidence_note is null)),
  check (status <> 'delivered' or (defects_on is null and defects_note is null)),
  check (status = 'deemed' or (deemed_on is null and deemed_fact_id is null)),
  check ((shared_by is null) = (shared_at is null)),
  check ((answered_by is null) = (answered_at is null)),
  check (evidence is distinct from 'in_app' or answered_by is not null),
  check ((deemed_fact_id is null) = (deemed_fact_key is null) and (deemed_fact_id is null) = (deemed_fact_hash is null)
    and (deemed_fact_id is null) = (deemed_fact_label is null)),
  check ((pay_fact_id is null) = (pay_fact_key is null) and (pay_fact_id is null) = (pay_fact_hash is null)
    and (pay_fact_id is null) = (pay_fact_label is null))
);
create index acceptance_project_idx on acceptance(project_id);
-- An instalment is released by one delivery at most: the client is never asked to pay it twice.
create unique index acceptance_instalment_idx on acceptance(project_id, pay_fact_key) where pay_fact_key is not null;

-- A document that leaves the project. Composed by code (payment requests) or drafted, edited as a
-- draft, approved by the project manager, exported or copied, and marked sent: Almodeer sends
-- nothing. `content` refers to quotes by citation and never holds their text. `content_hash` is the
-- fingerprint an approval must match.
create table outgoing (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  kind outgoing_kind not null,
  sequence integer not null check (sequence > 0),
  title text not null check (length(btrim(title)) between 1 and 300),
  language locale not null,
  to_party_id uuid,
  shared_with_roles project_role[] not null default '{}' check (shared_with_roles <@ array['team', 'sponsor', 'observer']::project_role[]),
  acceptance_id uuid,
  -- The instalment a payment request claims.
  trigger_fact_id uuid,
  trigger_fact_key text check (length(trigger_fact_key) between 1 and 1000),
  trigger_fact_hash char(64) check (trigger_fact_hash ~ '^[0-9a-f]{64}$'),
  trigger_fact_label text check (length(trigger_fact_label) between 1 and 200),
  -- A payment event the project manager entered, for an instalment no acceptance releases.
  trigger_on date,
  trigger_note text check (length(trigger_note) <= 500),
  content jsonb not null check (jsonb_typeof(content) = 'object' and octet_length(content::text) <= 100000),
  content_hash char(64) not null check (content_hash ~ '^[0-9a-f]{64}$'),
  status outgoing_status not null default 'draft',
  approved_by uuid references app_user(id),
  approved_at timestamptz,
  sent_by uuid references app_user(id),
  sent_at timestamptz,
  sent_on date,
  invoice_received_on date,
  due_on date,
  outcome outgoing_outcome,
  outcome_on date,
  outcome_by uuid references app_user(id),
  created_by uuid not null references app_user(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, to_party_id) references party(project_id, id),
  foreign key (project_id, acceptance_id) references acceptance(project_id, id) on delete restrict,
  unique (org_id, id),
  unique (project_id, id),
  unique (project_id, kind, sequence),
  constraint outgoing_kind_3a check (kind = 'payment_request'),
  check ((sent_by is null) = (sent_at is null) and (sent_by is null) = (sent_on is null)),
  check (status <> 'sent' or sent_at is not null),
  check (status <> 'approved' or approved_at is not null),
  check ((approved_by is null) = (approved_at is null)),
  check (kind <> 'payment_request'
    or (to_party_id is not null and trigger_fact_id is not null and (acceptance_id is null) <> (trigger_on is null))),
  check (kind = 'payment_request'
    or (acceptance_id is null and trigger_on is null and invoice_received_on is null and due_on is null)),
  check (due_on is null or invoice_received_on is not null),
  check (due_on is null or due_on >= invoice_received_on),
  check (outcome is null or status = 'sent'),
  check (outcome is null or (kind = 'payment_request' and outcome = 'paid')
    or (kind = 'change_request' and outcome in ('signed', 'declined', 'withdrawn'))),
  check ((outcome is null) = (outcome_on is null) and (outcome is null) = (outcome_by is null)),
  check ((trigger_fact_id is null) = (trigger_fact_key is null) and (trigger_fact_id is null) = (trigger_fact_hash is null)
    and (trigger_fact_id is null) = (trigger_fact_label is null))
);
create index outgoing_project_idx on outgoing(project_id, status);
-- One live payment request per acceptance: composing again on a second visit does nothing.
create unique index outgoing_acceptance_idx on outgoing(acceptance_id) where status <> 'cancelled' and acceptance_id is not null;
-- One live payment request per instalment, found by its key so a new reading cannot claim it again.
create unique index outgoing_instalment_idx on outgoing(project_id, trigger_fact_key) where status <> 'cancelled' and kind = 'payment_request';

-- Every approval of an outgoing document, with the fingerprint of exactly what was approved.
-- Append-only, and written only by app.approve_outgoing.
create table outgoing_approval (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  outgoing_id uuid not null,
  content_hash char(64) not null check (content_hash ~ '^[0-9a-f]{64}$'),
  approved_by uuid not null references app_user(id),
  approved_at timestamptz not null default now(),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, outgoing_id) references outgoing(project_id, id) on delete cascade,
  unique (org_id, id)
);
create index outgoing_approval_outgoing_idx on outgoing_approval(outgoing_id, approved_at desc);

-- What Deputy did: one row per job, written in the step that stores its result. Usage and outcome
-- only: never the text sent or received. `input_key` is a fingerprint of the input, which proves what
-- was sent without keeping it; a job that stopped before Deputy was asked sent nothing and has none. `proposal` is the checked answer as shown (gate 3b tasks), with
-- citations as passage ids and offsets. Append-only.
create table assistant_action (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  job_id uuid unique,
  task text not null check (task in ('read_documents', 'draft_plan', 'challenge_plan', 'draft_kickoff', 'draft_progress',
    'brief_topic', 'check_request', 'decision_options', 'draft_report', 'draft_minutes')),
  subject_type text not null check (subject_type in ('extraction_run', 'plan_run', 'kickoff_draft', 'progress_draft',
    'meeting_brief', 'decision', 'outgoing')),
  subject_id uuid not null,
  requested_by uuid not null references app_user(id),
  model text check (length(model) between 1 and 100),
  prompt_version text check (length(prompt_version) between 1 and 100),
  input_key char(64) check (input_key ~ '^[0-9a-f]{64}$'),
  status text not null check (status in ('succeeded', 'failed')),
  error text check (error ~ '^[a-z_]{1,40}$'),
  proposal jsonb check (jsonb_typeof(proposal) = 'object' and octet_length(proposal::text) <= 100000),
  kept integer not null default 0 check (kept >= 0),
  dropped integer not null default 0 check (dropped >= 0),
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  cache_read_tokens integer not null default 0,
  cache_write_tokens integer not null default 0,
  -- The project's Deputy authority setting at that moment, filled in by the database.
  authority deputy_authority not null,
  created_at timestamptz not null default now(),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  unique (org_id, id),
  unique (project_id, id),
  -- A job that succeeded asked Deputy, so it proves what it sent.
  check (status = 'failed' or input_key is not null),
  -- Gate 3a logs the jobs that already exist; their answers are stored where they are used, not here.
  constraint assistant_action_3a check (
    task in ('read_documents', 'draft_plan', 'challenge_plan', 'draft_kickoff', 'draft_progress', 'brief_topic')
    and subject_type in ('extraction_run', 'plan_run', 'kickoff_draft', 'progress_draft', 'meeting_brief')
    and proposal is null)
);
create index assistant_action_project_idx on assistant_action(project_id, created_at desc);
create index assistant_action_subject_idx on assistant_action(subject_type, subject_id);

-- What became of an answer: approved, rejected, or replaced by a later one. Append-only.
create table assistant_action_event (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  action_id uuid not null,
  event assistant_event not null,
  actor_user_id uuid not null references app_user(id),
  created_at timestamptz not null default now(),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, action_id) references assistant_action(project_id, id) on delete cascade,
  unique (org_id, id)
);
create index assistant_action_event_action_idx on assistant_action_event(action_id);

-- The fee, the VAT basis and a rule from a clause cite the contract like facts do.
alter table citation drop constraint citation_subject_type_check;
alter table citation add constraint citation_subject_type_check
  check (subject_type in ('contract_item', 'finding', 'question', 'contract_setup', 'due_rule'));
create trigger contract_setup_citations after delete on contract_setup for each row execute function app.delete_citations();
create trigger due_rule_citations after delete on due_rule for each row execute function app.delete_citations();

-- A quote a row rests on must be one of its own citations: about this very row, in its project. The
-- trigger's arguments name the columns that point at quotes.
create function app.check_own_citations() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_column text;
  v_id uuid;
begin
  foreach v_column in array tg_argv loop
    v_id := (to_jsonb(new) ->> v_column)::uuid;
    if v_id is not null and not exists (
      select 1 from public.citation c
      where c.id = v_id and c.org_id = new.org_id and c.project_id = new.project_id
        and c.subject_type = tg_table_name and c.subject_id = new.id) then
      raise exception 'the quote is not one of this row''s citations' using errcode = '23514';
    end if;
  end loop;
  return new;
end $$;
create trigger contract_setup_own_citations before insert or update on contract_setup
  for each row execute function app.check_own_citations('fee_citation_id', 'vat_citation_id');
create trigger due_rule_own_citations before insert or update on due_rule
  for each row execute function app.check_own_citations('citation_id');

-- Confirming a rule's dates again is done as oneself: whoever moves `confirmed_on` or `confirmed_by`
-- becomes the one who confirmed it, now. Pointing a rule's links at a new reading's ids changes
-- neither, so any manager opening the project may do that for a rule someone else confirmed.
create function app.check_rule_confirmation() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
begin
  if (new.confirmed_by, new.confirmed_on) is distinct from (old.confirmed_by, old.confirmed_on) then
    if new.confirmed_by is distinct from app.user_id() then
      raise exception 'a rule is confirmed by the person confirming it' using errcode = '42501';
    end if;
    new.confirmed_at := now();
  end if;
  return new;
end $$;
create trigger due_rule_confirmation before update on due_rule
  for each row execute function app.check_rule_confirmation();

-- The client of "About the contract" is a client party of the project: payment requests go to it.
create function app.check_client_party() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if not exists (
    select 1 from public.party p where p.id = new.client_party_id and p.project_id = new.project_id and p.kind = 'client') then
    raise exception 'the client of the contract is a client party' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger contract_setup_client_party before insert or update of client_party_id on contract_setup
  for each row execute function app.check_client_party();

-- An instalment is claimed once: by the delivery that releases it and that delivery's payment
-- request, or by a payment request for an event. A delivery may not pick an instalment another
-- live payment request claims, and a request may not claim an instalment that another delivery
-- releases. Both checks take the lock app.outgoing_sequence takes, one per project, so two people
-- recording at the same time cannot both pass.
create function app.check_instalment_claim() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.project_id::text || 'payment_request', 0));
  if tg_table_name = 'acceptance' then
    if exists (
      select 1 from public.outgoing o
      where o.project_id = new.project_id and o.kind = 'payment_request' and o.status <> 'cancelled'
        and o.trigger_fact_key = new.pay_fact_key and o.acceptance_id is distinct from new.id) then
      raise exception 'duplicate' using errcode = '23505';
    end if;
  elsif exists (
      select 1 from public.acceptance a
      where a.project_id = new.project_id and a.pay_fact_key = new.trigger_fact_key and a.id is distinct from new.acceptance_id) then
    raise exception 'duplicate' using errcode = '23505';
  end if;
  return new;
end $$;
create trigger acceptance_instalment_claim before insert or update of pay_fact_key on acceptance
  for each row when (new.pay_fact_key is not null) execute function app.check_instalment_claim();
create trigger outgoing_instalment_claim before insert or update of trigger_fact_key, status on outgoing
  for each row when (new.kind = 'payment_request' and new.status <> 'cancelled') execute function app.check_instalment_claim();

-- The fingerprint an approval must match: the text form of jsonb is canonical, so equal content
-- always gives the same fingerprint. Computed on every write, so it never disagrees with the content.
create function app.outgoing_hash() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
begin
  new.content_hash := encode(sha256(convert_to(new.content::text, 'UTF8')), 'hex');
  return new;
end $$;
create trigger outgoing_hash before insert or update on outgoing for each row execute function app.outgoing_hash();

-- Payment request 1, 2, 3... per project and kind. The lock makes two composers wait for each other.
create function app.outgoing_sequence() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.project_id::text || new.kind::text, 0));
  select coalesce(max(o.sequence), 0) + 1 into new.sequence
  from public.outgoing o where o.project_id = new.project_id and o.kind = new.kind;
  return new;
end $$;
create trigger outgoing_sequence before insert on outgoing for each row execute function app.outgoing_sequence();

-- Only a draft changes. An approved document goes back to draft before it is edited, and a sent or
-- cancelled one keeps what it had, apart from what the project manager records after sending.
create function app.freeze_outgoing() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
begin
  if old.status <> 'draft' and (new.kind, new.title, new.language, new.content, new.to_party_id, new.acceptance_id,
       new.trigger_fact_id, new.trigger_fact_key, new.trigger_fact_hash, new.trigger_fact_label, new.trigger_on, new.trigger_note,
       new.org_id, new.project_id, new.sequence, new.created_by)
     is distinct from (old.kind, old.title, old.language, old.content, old.to_party_id, old.acceptance_id,
       old.trigger_fact_id, old.trigger_fact_key, old.trigger_fact_hash, old.trigger_fact_label, old.trigger_on, old.trigger_note,
       old.org_id, old.project_id, old.sequence, old.created_by) then
    raise exception 'only a draft document changes' using errcode = '42501';
  end if;
  if old.status in ('sent', 'cancelled') and new.status is distinct from old.status then
    raise exception 'a sent or cancelled document keeps its status' using errcode = '42501';
  end if;
  if old.status = 'cancelled' and (to_jsonb(new) - 'version' - 'updated_at') is distinct from (to_jsonb(old) - 'version' - 'updated_at') then
    raise exception 'a cancelled document does not change' using errcode = '42501';
  end if;
  if old.status = 'sent' and (new.sent_by, new.sent_at, new.sent_on, new.shared_with_roles, new.approved_by, new.approved_at)
     is distinct from (old.sent_by, old.sent_at, old.sent_on, old.shared_with_roles, old.approved_by, old.approved_at) then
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
create trigger outgoing_freeze before update on outgoing for each row execute function app.freeze_outgoing();

-- An acceptance is frozen once its payment request is approved, and an accepted delivery is never
-- deleted, not even by deleting its milestone. Before approval, a change made directly (by the
-- manager or co-manager, not through the functions below) cannot forge what only the client or the
-- project manager may record: an answer in the app or a delivery counted as accepted. The request to
-- the client, who answered and the deemed fields have no column grants, so only the functions write
-- them. A new delivery starts a new round, and the earlier round's request and answer stay in the
-- audit trail.
create function app.freeze_acceptance() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
declare
  v_owner boolean := current_user = (select pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid = tg_relid);
  v_frozen boolean := exists (select 1 from public.outgoing o where o.acceptance_id = old.id and o.status in ('approved', 'sent'));
begin
  if tg_op = 'DELETE' then
    -- Removing a whole project (the demo is replaced this way) takes its acceptances with it. That
    -- cascade runs as the table owner after the project row is gone; the app cannot delete a project.
    if v_owner and not exists (select 1 from public.project p where p.id = old.project_id) then
      return old;
    end if;
    if v_frozen then
      raise exception 'an acceptance with an approved payment request does not change' using errcode = '42501';
    end if;
    -- Deleting the milestone cascades here as the table owner, past the delete policy, so the rule
    -- that only a delivery still waiting (or sent back with defects) may go is kept here too.
    if old.status not in ('delivered', 'defects') then
      raise exception 'an accepted delivery is not deleted' using errcode = '42501';
    end if;
    return old;
  end if;
  if v_frozen and (to_jsonb(new) - 'version' - 'updated_at') is distinct from (to_jsonb(old) - 'version' - 'updated_at') then
    raise exception 'an acceptance with an approved payment request does not change' using errcode = '42501';
  end if;
  -- The database's own functions run as the owner of this table and set exactly what they check.
  if v_owner then
    return new;
  end if;
  if new.status = 'deemed' and old.status <> 'deemed' then
    raise exception 'only the project manager counts a delivery as accepted' using errcode = '42501';
  end if;
  if new.evidence = 'in_app' and old.evidence is distinct from 'in_app' then
    raise exception 'only the client answers in the app' using errcode = '42501';
  end if;
  if new.round <> old.round then
    if new.round <> old.round + 1 or new.status <> 'delivered' then
      raise exception 'a new delivery is the next round, waiting for an answer' using errcode = '23514';
    end if;
    if old.status not in ('delivered', 'defects') then
      raise exception 'alreadyAnswered' using errcode = '22023';
    end if;
    new.shared_at := null;
    new.shared_by := null;
    new.answered_by := null;
    new.answered_at := null;
    new.accepted_on := null;
    new.evidence := null;
    new.evidence_note := null;
    new.defects_on := null;
    new.defects_note := null;
    return new;
  end if;
  -- The client's answer in the app, and a delivery the project manager counted as accepted, stay as given.
  if (old.answered_by is not null or old.status = 'deemed')
     and (new.status, new.accepted_on, new.evidence, new.evidence_note, new.defects_on, new.defects_note, new.delivered_on,
          new.review_rule_id, new.review_due)
     is distinct from (old.status, old.accepted_on, old.evidence, old.evidence_note, old.defects_on, old.defects_note, old.delivered_on,
          old.review_rule_id, old.review_due) then
    raise exception 'an answer given in the app or counted by the project manager stays as given' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger acceptance_freeze before update or delete on acceptance for each row execute function app.freeze_acceptance();

create function app.fill_action_authority() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  new.authority := (select p.deputy_authority from public.project p where p.id = new.project_id);
  return new;
end $$;
create trigger assistant_action_authority before insert on assistant_action for each row execute function app.fill_action_authority();

-- A JSON number as a numeric; null for anything else, so a stray string never passes as a figure.
create function app.jsonb_number(v jsonb) returns numeric
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select case when jsonb_typeof(v) = 'number' then (v #>> '{}')::numeric end
$$;

-- The amount a payment request must state, computed again from the contract, and whether it was
-- rounded: the instalment's percentage of the confirmed fee, or its fixed amount in the fee's
-- currency. The percentage is kept to four decimal places, as the app keeps it, and keeping it so is
-- a rounding too. Exact numeric arithmetic; PostgreSQL rounds a numeric half away from zero, which
-- is half up for an amount. Null when it cannot be computed.
create function app.payment_amount(p_id uuid, out minor bigint, out rounded boolean)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select round(x.exact)::bigint, x.exact <> round(x.exact) or coalesce(x.percentage <> round(x.percentage, 4), false)
  from (
    select
      case o.content->'basis'->>'method'
        when 'percentage' then cs.fee_minor::numeric * round(app.jsonb_number(ci.fields->'percentage'), 4) / 100
        when 'amount' then case when ci.fields->>'currency' = cs.currency::text
          then app.jsonb_number(ci.fields->'amount') * power(10::numeric, cs.minor_digits) end
      end as exact,
      case when o.content->'basis'->>'method' = 'percentage' then app.jsonb_number(ci.fields->'percentage') end as percentage
    from public.outgoing o
    join public.contract_setup cs on cs.project_id = o.project_id and cs.org_id = o.org_id
    join public.contract_item ci on ci.id = o.trigger_fact_id and ci.project_id = o.project_id
    where o.id = p_id) x
$$;

-- True when `p_ids` is a non-empty JSON array of citation ids, each a quote of the fact `p_fact` in
-- the project: a document may cite only what the figure or the date it states rests on.
create function app.cites_fact(p_ids jsonb, p_project uuid, p_fact uuid) returns boolean
language sql stable set search_path = pg_catalog, public, pg_temp as $$
  select case when jsonb_typeof(p_ids) = 'array' and p_fact is not null then
    jsonb_array_length(p_ids) > 0 and not exists (
      select 1 from jsonb_array_elements(p_ids) e
      where jsonb_typeof(e) <> 'string' or not exists (
        select 1 from public.citation c
        where c.id::text = e #>> '{}' and c.project_id = p_project and c.subject_type = 'contract_item' and c.subject_id = p_fact))
  else false end
$$;

-- The due date of a payment request runs from the client's receipt of the invoice. A period in
-- calendar days is checked here; working days need the project's calendar, which the server holds.
create function app.check_due_on(p_content jsonb, p_received date, p_due date) returns void
language plpgsql stable set search_path = pg_catalog, public, pg_temp as $$
begin
  if p_due is null then
    raise exception 'the due date comes with the invoice receipt' using errcode = '23502';
  end if;
  if p_due < p_received then
    raise exception 'the due date is before the invoice receipt' using errcode = '23514';
  end if;
  if p_content->'due'->>'unit' = 'calendar_days'
     and (jsonb_typeof(p_content->'due'->'days') is distinct from 'number'
          or (p_due - p_received) <> (p_content->'due'->>'days')::numeric) then
    raise exception 'the due date does not follow the payment period' using errcode = '23514';
  end if;
end $$;

-- The status functions. Each locks the row, checks the organisation and the person's role, then the
-- status and the row version, and returns the new row version. A row of another organisation is not
-- found; a person of the organisation without the role is refused.

-- The project manager asks the client to answer in the app. Until then the client sees nothing.
create function app.share_acceptance(p_id uuid, p_version integer) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  a public.acceptance;
  v_version integer;
begin
  select * into a from public.acceptance where id = p_id and org_id = app.org_id() for update;
  if a.id is null then raise exception 'acceptance not found' using errcode = 'P0002'; end if;
  if not app.is_project_manager(a.project_id) then
    raise exception 'only the project manager asks the client to answer' using errcode = '42501';
  end if;
  if a.status <> 'delivered' then raise exception 'alreadyAnswered' using errcode = '22023'; end if;
  if a.shared_at is not null then raise exception 'the client was already asked' using errcode = '22023'; end if;
  if a.version <> p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  update public.acceptance set shared_at = now(), shared_by = app.user_id(), updated_at = now(), version = version + 1
  where id = a.id returning version into v_version;
  return v_version;
end $$;

-- The client's representative accepts a delivery or lists its defects. It records their answer and
-- nothing else: the plan and the payment paperwork stay the project manager's.
create function app.answer_acceptance(p_id uuid, p_version integer, p_accept boolean, p_note text, p_today date) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  a public.acceptance;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_version integer;
begin
  select * into a from public.acceptance where id = p_id and org_id = app.org_id() for update;
  if a.id is null then raise exception 'acceptance not found' using errcode = 'P0002'; end if;
  if app.org_role() is distinct from 'guest' or app.project_role(a.project_id) is distinct from 'client_rep'
     or app.guest_party(a.project_id) is distinct from a.party_id then
    raise exception 'only the representative of the party it is owed to answers' using errcode = '42501';
  end if;
  if a.shared_at is null then raise exception 'notShared' using errcode = '22023'; end if;
  if a.status <> 'delivered' then raise exception 'alreadyAnswered' using errcode = '22023'; end if;
  if p_accept is null or p_today is null then
    raise exception 'the answer and the project date are required' using errcode = '23502';
  end if;
  if a.version <> p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  if p_accept then
    update public.acceptance
    set status = 'accepted', accepted_on = p_today, evidence = 'in_app', evidence_note = v_note,
        answered_by = app.user_id(), answered_at = now(), updated_at = now(), version = version + 1
    where id = a.id returning version into v_version;
  else
    update public.acceptance
    set status = 'defects', defects_on = p_today, defects_note = v_note,
        answered_by = app.user_id(), answered_at = now(), updated_at = now(), version = version + 1
    where id = a.id returning version into v_version;
  end if;
  return v_version;
end $$;

-- The project manager counts a delivery as accepted because the client did not answer in time. The
-- review rule must link the confirmed acceptance criterion that says silence counts, with its quote,
-- and the date must be after the review ended and no later than the project's today. Code never
-- picks the day.
create function app.record_deemed_acceptance(p_id uuid, p_version integer, p_deemed_on date, p_today date) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  a public.acceptance;
  r public.due_rule;
  v_floor date;
  v_version integer;
begin
  select * into a from public.acceptance where id = p_id and org_id = app.org_id() for update;
  if a.id is null then raise exception 'acceptance not found' using errcode = 'P0002'; end if;
  if not app.is_project_manager(a.project_id) then
    raise exception 'only the project manager counts a delivery as accepted' using errcode = '42501';
  end if;
  if a.status <> 'delivered' then raise exception 'alreadyAnswered' using errcode = '22023'; end if;
  if p_deemed_on is null or p_today is null then
    raise exception 'the date and the project date are required' using errcode = '23502';
  end if;
  if a.review_due is null or p_deemed_on <= a.review_due or p_deemed_on > p_today then
    raise exception 'reviewNotEnded' using errcode = '22023';
  end if;
  select * into r from public.due_rule where id = a.review_rule_id and project_id = a.project_id;
  -- The rule must still apply, as a review that runs after the delivery. Its criterion must be a
  -- confirmed fact of the current reading, or one the manager added, and it must be quoted.
  if r.id is null or r.status <> 'active' or r.on_silence <> 'deemed_accepted'
     or r.mode is distinct from 'on_event' or r.offset_direction is distinct from 'after'
     or not exists (
       select 1 from public.contract_item ci
       where ci.id = r.silence_fact_id and ci.project_id = a.project_id and ci.kind = 'acceptance_criterion'
         and ci.review_status in ('confirmed', 'corrected')
         and (ci.origin = 'manual' or ci.run_id = (
           select x.id from public.extraction_run x where x.project_id = a.project_id and x.status = 'succeeded'
           order by x.finished_at desc nulls last, x.id desc limit 1)))
     or not exists (
       select 1 from public.citation c
       where c.project_id = a.project_id and c.subject_type = 'contract_item' and c.subject_id = r.silence_fact_id) then
    raise exception 'deemedNeedsClause' using errcode = '22023';
  end if;
  -- The server computes the review's end from the rule and the project's calendar, and the managers
  -- may write it. It cannot be earlier than the rule allows: exactly its calendar days after the
  -- delivery, or at least as many days as its working days, weeks or months could take.
  v_floor := a.delivered_on + case r.offset_unit
    when 'weeks' then 7 * r.offset_n when 'months' then 28 * r.offset_n when 'hours' then 0 else r.offset_n end;
  if a.review_due < v_floor or (r.offset_unit = 'calendar_days' and a.review_due <> v_floor) then
    raise exception 'reviewNotEnded' using errcode = '22023';
  end if;
  if a.version <> p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  update public.acceptance
  set status = 'deemed', deemed_on = p_deemed_on, accepted_on = p_deemed_on,
      deemed_fact_id = r.silence_fact_id, deemed_fact_key = r.silence_fact_key, deemed_fact_hash = r.silence_fact_hash,
      deemed_fact_label = r.silence_fact_label, updated_at = now(), version = version + 1
  where id = a.id returning version into v_version;
  return v_version;
end $$;

-- The project manager approves a draft. A payment request must agree, as it stands now, with the
-- contract and with what happened, or the approval is refused:
--   amountMismatch: the fee, the instalment and its quotes, the VAT basis, the amount, or whether it
--   was rounded (docs/living-plans.md 6.2);
--   evidenceChanged: how the delivery was accepted or the event it claims for, the client it is
--   addressed to, or the payment period and its quotes.
-- A quote the document cites must be a citation of the fact it rests on. The approval keeps the
-- fingerprint of exactly what was approved.
create function app.approve_outgoing(p_id uuid, p_version integer) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  o public.outgoing;
  cs public.contract_setup;
  term public.contract_item;
  a public.acceptance;
  c jsonb;
  b jsonb;
  d jsonb;
  e jsonb;
  v_minor bigint;
  v_rounded boolean;
  v_days numeric;
  v_at timestamptz := clock_timestamp();
  v_version integer;
begin
  select * into o from public.outgoing where id = p_id and org_id = app.org_id() for update;
  if o.id is null then raise exception 'document not found' using errcode = 'P0002'; end if;
  if not app.is_project_manager(o.project_id) then
    raise exception 'only the project manager approves' using errcode = '42501';
  end if;
  if o.status <> 'draft' then raise exception 'notDraft' using errcode = '22023'; end if;
  if o.version <> p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  if o.kind = 'payment_request' then
    c := o.content;
    b := c->'basis';
    d := c->'due';
    e := c->'acceptance';
    select * into cs from public.contract_setup where project_id = o.project_id and org_id = o.org_id;
    select * into term from public.contract_item where id = o.trigger_fact_id and project_id = o.project_id;
    select x.minor, x.rounded into v_minor, v_rounded from app.payment_amount(o.id) x;
    -- The instalment is a confirmed payment term, quoted, and the document states the fee, the
    -- instalment, the VAT basis and the amount exactly as they are, citing the current quotes.
    if cs.fee_minor is null or v_minor is null
       or term.kind is distinct from 'payment_term' or not coalesce(term.review_status in ('confirmed', 'corrected'), false)
       or b->>'feeMinor' is distinct from cs.fee_minor::text
       or b->>'currency' is distinct from cs.currency::text
       or b->>'digits' is distinct from cs.minor_digits::text
       or b->>'feeCitationId' is distinct from cs.fee_citation_id::text
       or b->'instalment'->>'id' is distinct from o.trigger_fact_id::text
       or b->'instalment'->>'key' is distinct from o.trigger_fact_key
       or b->'instalment'->>'hash' is distinct from o.trigger_fact_hash::text
       or not app.cites_fact(b->'instalmentCitationIds', o.project_id, o.trigger_fact_id)
       or app.jsonb_number(b->'percentage') is distinct from app.jsonb_number(term.fields->'percentage')
       or c->'vat'->>'basis' is distinct from cs.vat_basis
       or c->'vat'->>'citationId' is distinct from cs.vat_citation_id::text
       or c->>'amountMinor' is distinct from v_minor::text
       or c->'rounded' is distinct from to_jsonb(v_rounded) then
      raise exception 'amountMismatch' using errcode = '22023';
    end if;
    if o.acceptance_id is not null then
      select * into a from public.acceptance where id = o.acceptance_id and project_id = o.project_id;
    end if;
    -- The payment period confirmed in "About the contract": a payment term that gives days to pay.
    select app.jsonb_number(p.fields->'daysToPay') into v_days from public.contract_item p
    where p.id = cs.pay_fact_id and p.project_id = o.project_id and p.kind = 'payment_term'
      and p.review_status in ('confirmed', 'corrected');
    -- What the document says happened is still so, as it says it: the delivery is accepted, by the
    -- client, the way the document tells, and releases this instalment; or the event is on the date
    -- the project manager entered, with their note. It goes to the client, and states the payment
    -- period with its term and quotes.
    if o.to_party_id is distinct from cs.client_party_id
       or v_days is null or app.jsonb_number(d->'days') is distinct from v_days
       or not coalesce(d->>'unit' in ('calendar_days', 'working_days'), false)
       or d->'term'->>'id' is distinct from cs.pay_fact_id::text
       or d->'term'->>'key' is distinct from cs.pay_fact_key
       or d->'term'->>'hash' is distinct from cs.pay_fact_hash::text
       or not app.cites_fact(d->'citationIds', o.project_id, cs.pay_fact_id)
       or (o.acceptance_id is not null and (
            a.status is null or a.status not in ('accepted', 'deemed')
            or a.party_id is distinct from cs.client_party_id
            or a.pay_fact_id is distinct from o.trigger_fact_id
            or c->'milestone'->>'taskId' is distinct from a.task_id::text
            or jsonb_typeof(c->'event') is distinct from 'null'
            or e->>'id' is distinct from a.id::text
            or e->>'status' is distinct from a.status::text
            or e->>'on' is distinct from to_char(a.accepted_on, 'YYYY-MM-DD')
            -- A delivery counted as accepted has no evidence of its own: the document says 'other'
            -- and cites the clause that makes silence count.
            or e->>'evidence' is distinct from coalesce(a.evidence::text, 'other')
            or e->>'answeredBy' is distinct from (select u.name from public.app_user u where u.id = a.answered_by)
            or case when a.status = 'deemed' then not app.cites_fact(e->'silenceCitationIds', o.project_id, a.deemed_fact_id)
                    else e->'silenceCitationIds' is distinct from '[]'::jsonb end))
       or (o.trigger_on is not null and (
            jsonb_typeof(e) is distinct from 'null'
            or c->'event'->>'on' is distinct from to_char(o.trigger_on, 'YYYY-MM-DD')
            or c->'event'->>'note' is distinct from coalesce(o.trigger_note, ''))) then
      raise exception 'evidenceChanged' using errcode = '22023';
    end if;
  end if;
  -- The clock time, not the transaction's, so approvals in one transaction keep their order.
  insert into public.outgoing_approval (id, org_id, project_id, outgoing_id, content_hash, approved_by, approved_at)
  values (app.uuidv7(), o.org_id, o.project_id, o.id, o.content_hash, app.user_id(), v_at);
  update public.outgoing set status = 'approved', approved_by = app.user_id(), approved_at = v_at, updated_at = now(), version = version + 1
  where id = o.id returning version into v_version;
  return v_version;
end $$;

-- Back to draft, to be changed and approved again. The approvals stay as history.
create function app.reopen_outgoing(p_id uuid, p_version integer) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  o public.outgoing;
  v_version integer;
begin
  select * into o from public.outgoing where id = p_id and org_id = app.org_id() for update;
  if o.id is null then raise exception 'document not found' using errcode = 'P0002'; end if;
  if not app.is_project_manager(o.project_id) then
    raise exception 'only the project manager reopens a document' using errcode = '42501';
  end if;
  if o.status <> 'approved' then raise exception 'notApproved' using errcode = '22023'; end if;
  if o.version <> p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  update public.outgoing set status = 'draft', updated_at = now(), version = version + 1
  where id = o.id returning version into v_version;
  return v_version;
end $$;

create function app.cancel_outgoing(p_id uuid, p_version integer) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  o public.outgoing;
  v_version integer;
begin
  select * into o from public.outgoing where id = p_id and org_id = app.org_id() for update;
  if o.id is null then raise exception 'document not found' using errcode = 'P0002'; end if;
  if not app.is_project_manager(o.project_id) then
    raise exception 'only the project manager cancels a document' using errcode = '42501';
  end if;
  if o.status not in ('draft', 'approved') then
    raise exception 'a sent or cancelled document is not cancelled' using errcode = '22023';
  end if;
  if o.version <> p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  update public.outgoing set status = 'cancelled', updated_at = now(), version = version + 1
  where id = o.id returning version into v_version;
  return v_version;
end $$;

-- The project manager sent it from their own mail. Refused unless the latest approval matches the
-- document exactly. Records the date, who may read it in the app, and for a payment request the
-- invoice receipt and due date when they are known.
create function app.mark_outgoing_sent(p_id uuid, p_version integer, p_sent_on date, p_shared_roles project_role[],
  p_invoice_received_on date, p_due_on date) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  o public.outgoing;
  v_hash text;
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
  if o.kind = 'payment_request' and p_invoice_received_on is not null then
    perform app.check_due_on(o.content, p_invoice_received_on, p_due_on);
  end if;
  update public.outgoing
  set status = 'sent', sent_by = app.user_id(), sent_at = now(), sent_on = p_sent_on,
      shared_with_roles = coalesce(p_shared_roles, '{}'), invoice_received_on = p_invoice_received_on, due_on = p_due_on,
      updated_at = now(), version = version + 1
  where id = o.id returning version into v_version;
  return v_version;
end $$;

-- The client received the invoice after the payment request was marked sent.
create function app.set_invoice_received(p_id uuid, p_version integer, p_on date, p_due_on date) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  o public.outgoing;
  v_version integer;
begin
  select * into o from public.outgoing where id = p_id and org_id = app.org_id() for update;
  if o.id is null then raise exception 'document not found' using errcode = 'P0002'; end if;
  if not app.is_project_manager(o.project_id) then
    raise exception 'only the project manager records the invoice receipt' using errcode = '42501';
  end if;
  if o.kind <> 'payment_request' or o.status <> 'sent' or o.invoice_received_on is not null then
    raise exception 'the invoice receipt is recorded once, on a sent payment request' using errcode = '22023';
  end if;
  if o.version <> p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  if p_on is null then raise exception 'the receipt date is required' using errcode = '23502'; end if;
  perform app.check_due_on(o.content, p_on, p_due_on);
  update public.outgoing set invoice_received_on = p_on, due_on = p_due_on, updated_at = now(), version = version + 1
  where id = o.id returning version into v_version;
  return v_version;
end $$;

-- Paid, or for a change request signed, declined or withdrawn (gate 3b). Recorded once, like the
-- invoice receipt: a recorded outcome is not overwritten.
create function app.set_outgoing_outcome(p_id uuid, p_version integer, p_outcome outgoing_outcome, p_on date) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  o public.outgoing;
  v_version integer;
begin
  select * into o from public.outgoing where id = p_id and org_id = app.org_id() for update;
  if o.id is null then raise exception 'document not found' using errcode = 'P0002'; end if;
  if not app.is_project_manager(o.project_id) then
    raise exception 'only the project manager records the outcome' using errcode = '42501';
  end if;
  if o.status <> 'sent' then raise exception 'only a sent document has an outcome' using errcode = '22023'; end if;
  if o.outcome is not null then raise exception 'the outcome is recorded once' using errcode = '22023'; end if;
  if o.version <> p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  if p_outcome is null or p_on is null then
    raise exception 'the outcome and its date are required' using errcode = '23502';
  end if;
  update public.outgoing set outcome = p_outcome, outcome_on = p_on, outcome_by = app.user_id(), updated_at = now(), version = version + 1
  where id = o.id returning version into v_version;
  return v_version;
end $$;

-- Readiness learns acceptance evidence and payments claimed: counts only, as before.
create or replace function app.readiness_evidence(p uuid) returns jsonb
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  -- The latest completed reading is the one under review; earlier readings were replaced by it.
  with latest as (
    select r.id from public.extraction_run r
    where r.project_id = p and r.org_id = app.org_id() and r.status = 'succeeded'
    order by r.finished_at desc nulls last, r.id desc limit 1),
  items as (
    select i.review_status from public.contract_item i
    where i.project_id = p and i.org_id = app.org_id() and (i.run_id = (select id from latest) or i.origin = 'manual')),
  accepted as (
    select a.id, a.status, a.pay_fact_id from public.acceptance a where a.project_id = p and a.org_id = app.org_id()),
  -- What should be claimed: each accepted delivery that releases an instalment, and each payment
  -- event the project manager entered.
  events as (
    select o.status from public.outgoing o
    where o.project_id = p and o.org_id = app.org_id() and o.kind = 'payment_request' and o.trigger_on is not null
      and o.status <> 'cancelled')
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
      where d.project_id = p and d.org_id = app.org_id()), '{}'::jsonb),
    'acceptances', jsonb_build_object(
      'recorded', (select count(*) from accepted),
      'waiting', (select count(*) from accepted where status in ('delivered', 'defects'))),
    'payments', jsonb_build_object(
      'due', (select count(*) from accepted where status in ('accepted', 'deemed') and pay_fact_id is not null)
        + (select count(*) from events),
      'sent', (select count(*) from accepted a where a.status in ('accepted', 'deemed') and a.pay_fact_id is not null
          and exists (select 1 from public.outgoing o where o.acceptance_id = a.id and o.status = 'sent'))
        + (select count(*) from events where status = 'sent')))
  end
$$;

-- Row-level security.
alter table contract_setup enable row level security;
alter table due_rule enable row level security;
alter table due_mark enable row level security;
alter table acceptance enable row level security;
alter table outgoing enable row level security;
alter table outgoing_approval enable row level security;
alter table assistant_action enable row level security;
alter table assistant_action_event enable row level security;

create policy contract_setup_select on contract_setup for select using (org_id = app.org_id() and app.manages_project(project_id));
create policy contract_setup_insert on contract_setup for insert with check (
  org_id = app.org_id() and app.is_project_manager(project_id) and confirmed_by = app.user_id());
create policy contract_setup_update on contract_setup for update
  using (org_id = app.org_id() and app.is_project_manager(project_id))
  with check (org_id = app.org_id() and app.is_project_manager(project_id) and confirmed_by = app.user_id());

-- The fee and VAT quotes are the project manager's to confirm, like the rest of "About the contract".
create policy citation_insert_contract_setup on citation as restrictive for insert with check (
  subject_type <> 'contract_setup' or app.is_project_manager(project_id));

-- Rules are confirmed by the manager or co-manager. They are stopped, never deleted. Keeping a fact
-- off the calendar sets aside something the contract binds a party to, so that decision, and
-- changing or stopping it later, is the project manager's alone (docs/living-plans.md 1.1).
create policy due_rule_select on due_rule for select using (org_id = app.org_id() and app.manages_project(project_id));
create policy due_rule_insert on due_rule for insert with check (
  org_id = app.org_id() and app.manages_project(project_id) and confirmed_by = app.user_id()
  and (status <> 'off_calendar' or app.is_project_manager(project_id)));
create policy due_rule_update on due_rule for update
  using (org_id = app.org_id() and app.manages_project(project_id) and (status <> 'off_calendar' or app.is_project_manager(project_id)))
  with check (org_id = app.org_id() and app.manages_project(project_id) and (status <> 'off_calendar' or app.is_project_manager(project_id)));

create policy due_mark_select on due_mark for select using (org_id = app.org_id() and app.manages_project(project_id));
create policy due_mark_insert on due_mark for insert with check (
  org_id = app.org_id() and app.manages_project(project_id) and marked_by = app.user_id());
create policy due_mark_delete on due_mark for delete using (org_id = app.org_id() and app.manages_project(project_id));

-- A delivery links the instalment and the acceptance criterion, whose keys and labels carry the
-- contract's words, so the table is the managers'. The client representative reads the deliveries
-- they were asked about through app.my_party_acceptances, without those links.
create policy acceptance_select on acceptance for select using (org_id = app.org_id() and app.manages_project(project_id));
-- A delivery is recorded waiting for its answer, for the party its milestone is owed to.
create policy acceptance_insert on acceptance for insert with check (
  org_id = app.org_id() and app.manages_project(project_id) and recorded_by = app.user_id()
  and status = 'delivered' and shared_at is null and answered_at is null and deemed_on is null
  and exists (select 1 from plan_task t where t.id = task_id and t.project_id = acceptance.project_id and t.owed_to_party_id = party_id));
create policy acceptance_update on acceptance for update
  using (org_id = app.org_id() and app.manages_project(project_id))
  with check (org_id = app.org_id() and app.manages_project(project_id));
create policy acceptance_delete on acceptance for delete using (
  org_id = app.org_id() and app.is_project_manager(project_id) and status in ('delivered', 'defects'));

-- A document links the facts it rests on, with keys and labels that carry the contract's words, so
-- the table is the managers'. The roles a sent document was shared with, and the party it is
-- addressed to, read it through app.shared_outgoing, without those links.
create policy outgoing_select on outgoing for select using (org_id = app.org_id() and app.manages_project(project_id));
create policy outgoing_insert on outgoing for insert with check (
  org_id = app.org_id() and app.manages_project(project_id) and created_by = app.user_id()
  and status = 'draft' and approved_at is null and sent_at is null and outcome is null and invoice_received_on is null);
-- Cancelled, not deleted.
create policy outgoing_update on outgoing for update
  using (org_id = app.org_id() and app.manages_project(project_id) and status = 'draft')
  with check (org_id = app.org_id() and app.manages_project(project_id) and status = 'draft');

create policy outgoing_approval_select on outgoing_approval for select using (org_id = app.org_id() and app.manages_project(project_id));

-- The citation ids an outgoing document refers to, wherever its content keeps them.
create function app.outgoing_citation_ids(p_content jsonb) returns setof text
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select v #>> '{}' from (
    select jsonb_path_query(p_content, 'lax $.basis.instalmentCitationIds[*]') as v
    union all select jsonb_path_query(p_content, 'lax $.basis.feeCitationId')
    union all select jsonb_path_query(p_content, 'lax $.vat.citationId')
    union all select jsonb_path_query(p_content, 'lax $.due.citationIds[*]')
    union all select jsonb_path_query(p_content, 'lax $.acceptance.silenceCitationIds[*]')) ids
  where jsonb_typeof(v) = 'string'
$$;

-- The sent documents shared with the caller: those whose roles the project manager ticked, and
-- those addressed to the caller's party (docs/living-plans.md 7 and 13). The links to the facts the
-- document rests on are left out of the content, because their keys and labels carry the reading's
-- words, and each quote it cites comes back as its clause number only: "Clause 8.1" without the words.
-- The name of the person who sent it comes with it, so the reader knows whose copy has the full text.
create function app.shared_outgoing(p_project uuid)
returns table (id uuid, kind outgoing_kind, sequence integer, title text, language locale, to_party_id uuid, sent_on date,
  sent_by_name text, invoice_received_on date, due_on date, outcome outgoing_outcome, outcome_on date, content jsonb, clauses jsonb)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select o.id, o.kind, o.sequence, o.title, o.language, o.to_party_id, o.sent_on,
    (select u.name from public.app_user u where u.id = o.sent_by), o.invoice_received_on, o.due_on,
    o.outcome, o.outcome_on, o.content #- '{basis,instalment}' #- '{due,term}',
    (select coalesce(jsonb_object_agg(c.id, p.clause_ref), '{}'::jsonb)
     from public.citation c join public.passage p on p.id = c.passage_id
     where c.org_id = o.org_id and c.project_id = o.project_id
       and c.id::text in (select app.outgoing_citation_ids(o.content)))
  from public.outgoing o
  where o.project_id = p_project and o.org_id = app.org_id() and o.status = 'sent'
    and ((app.org_role() <> 'guest' and app.project_role(p_project) = any (o.shared_with_roles))
         or app.guest_party(p_project) = o.to_party_id)
  order by o.kind, o.sequence
$$;

-- The deliveries the client representative was asked to answer, for their own party (docs/living-plans.md
-- 6.1). Without the review rule or the links to the instalment and the acceptance criterion; the notes
-- only when the answer was given in the app, because otherwise a manager wrote them.
create function app.my_party_acceptances(p_project uuid)
returns table (id uuid, task_id uuid, task_name text, round smallint, delivered_on date, review_due date, status acceptance_status,
  shared_at timestamptz, accepted_on date, evidence acceptance_evidence, evidence_note text, defects_on date, defects_note text,
  answered_by uuid, answered_at timestamptz, version integer)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select a.id, a.task_id, t.name, a.round, a.delivered_on, a.review_due, a.status, a.shared_at, a.accepted_on, a.evidence,
    case when a.answered_by is not null then a.evidence_note end, a.defects_on,
    case when a.answered_by is not null then a.defects_note end, a.answered_by, a.answered_at, a.version
  from public.acceptance a
  join public.plan_task t on t.id = a.task_id and t.project_id = a.project_id
  where a.project_id = p_project and a.org_id = app.org_id() and a.shared_at is not null
    and app.project_role(p_project) = 'client_rep' and app.guest_party(p_project) = a.party_id
  order by a.delivered_on, t.name
$$;

-- What Deputy did: the managers read all of it; the team and the sponsor read their own
-- (docs/living-plans.md section 13). Observers and guests ask Deputy nothing and read none of it.
create policy assistant_action_select on assistant_action for select using (
  org_id = app.org_id() and (app.manages_project(project_id)
    or (requested_by = app.user_id() and app.org_role() <> 'guest' and app.project_role(project_id) in ('team', 'sponsor'))));
create policy assistant_action_insert on assistant_action for insert with check (
  org_id = app.org_id() and requested_by = app.user_id() and app.can_see_project(project_id) and app.org_role() <> 'guest'
  and app.project_role(project_id) in ('manager', 'co_manager', 'team', 'sponsor'));

create policy assistant_action_event_select on assistant_action_event for select using (
  org_id = app.org_id() and exists (select 1 from assistant_action a where a.id = action_id));
create policy assistant_action_event_insert on assistant_action_event for insert with check (
  org_id = app.org_id() and actor_user_id = app.user_id()
  and (app.manages_project(project_id)
       or exists (select 1 from assistant_action a where a.id = action_id and a.requested_by = app.user_id())));

-- Audit, written by triggers: ids, enums and versions only. Never a label, a note, an amount or a date.
create function app.audit_living() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  rec record;
  action text;
  details jsonb := '{}';
begin
  if tg_op = 'DELETE' then rec := old; else rec := new; end if;
  -- A write that changes nothing but the row version is not an event.
  if tg_op = 'UPDATE' and (to_jsonb(new) - 'version' - 'updated_at') = (to_jsonb(old) - 'version' - 'updated_at') then
    return null;
  end if;
  if tg_table_name = 'contract_setup' then
    action := 'contract_setup.confirm';
    details := jsonb_build_object('version', rec.version);
  elsif tg_table_name = 'due_rule' then
    if tg_op = 'INSERT' then
      action := 'due_rule.confirm';
    elsif new.status = 'stopped' and old.status <> 'stopped' then
      action := 'due_rule.stop';
    elsif new.status = 'off_calendar' and old.status <> 'off_calendar' then
      action := 'due_rule.off_calendar';
    else
      action := 'due_rule.change';
    end if;
    details := jsonb_build_object('kind', rec.kind, 'status', rec.status, 'version', rec.version, 'task', rec.anchor_task_id);
  elsif tg_table_name = 'due_mark' then
    action := 'due_mark.' || case when tg_op = 'DELETE' then 'undo' else 'mark' end;
    details := jsonb_build_object('rule', rec.rule_id, 'status', rec.status);
  elsif tg_table_name = 'acceptance' then
    if tg_op = 'INSERT' then
      action := 'acceptance.deliver';
    elsif tg_op = 'DELETE' then
      action := 'acceptance.delete';
    elsif new.round <> old.round then
      action := 'acceptance.deliver_again';
    elsif new.shared_at is not null and old.shared_at is null then
      action := 'acceptance.share';
    elsif new.status is distinct from old.status then
      action := case
        when new.status = 'deemed' then 'acceptance.deem'
        when new.answered_by is not null and old.answered_by is null then 'acceptance.answer'
        else 'acceptance.record' end;
    else
      action := 'acceptance.change';
    end if;
    details := jsonb_build_object('status', rec.status, 'version', rec.version, 'task', rec.task_id, 'rule', rec.review_rule_id);
  elsif tg_table_name = 'outgoing' then
    if tg_op = 'INSERT' then
      action := 'outgoing.compose';
    elsif new.status is distinct from old.status then
      action := 'outgoing.' || case new.status when 'approved' then 'approve' when 'draft' then 'reopen' when 'cancelled' then 'cancel' else 'sent' end;
    elsif (new.outcome, new.outcome_on) is distinct from (old.outcome, old.outcome_on) then
      action := 'outgoing.outcome';
    elsif new.invoice_received_on is distinct from old.invoice_received_on then
      action := 'outgoing.invoice_received';
    else
      action := 'outgoing.edit';
    end if;
    details := jsonb_build_object('kind', rec.kind, 'status', rec.status, 'version', rec.version, 'acceptance', rec.acceptance_id);
  end if;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), rec.org_id, rec.project_id, app.user_id(), action, tg_table_name, rec.id, jsonb_strip_nulls(details));
  return null;
end $$;

create trigger contract_setup_audit after insert or update on contract_setup for each row execute function app.audit_living();
create trigger due_rule_audit after insert or update on due_rule for each row execute function app.audit_living();
create trigger due_mark_audit after insert or delete on due_mark for each row execute function app.audit_living();
create trigger acceptance_audit after insert or update or delete on acceptance for each row execute function app.audit_living();
create trigger outgoing_audit after insert or update on outgoing for each row execute function app.audit_living();

-- Live updates: an open calendar, task sheet or document page fetches again. Ids only.
create trigger contract_setup_notify after insert or update or delete on contract_setup for each row execute function app.notify_plan();
create trigger due_rule_notify after insert or update or delete on due_rule for each row execute function app.notify_plan();
create trigger due_mark_notify after insert or update or delete on due_mark for each row execute function app.notify_plan();
create trigger acceptance_notify after insert or update or delete on acceptance for each row execute function app.notify_plan();
create trigger outgoing_notify after insert or update or delete on outgoing for each row execute function app.notify_plan();

-- Privileges. The status columns of an outgoing document, and the request to the client, the client's
-- answer and the deemed acceptance, are written only by the functions above.
revoke execute on all functions in schema app from public;
grant execute on function
  app.share_acceptance(uuid, integer),
  app.answer_acceptance(uuid, integer, boolean, text, date),
  app.record_deemed_acceptance(uuid, integer, date, date),
  app.approve_outgoing(uuid, integer),
  app.reopen_outgoing(uuid, integer),
  app.cancel_outgoing(uuid, integer),
  app.mark_outgoing_sent(uuid, integer, date, project_role[], date, date),
  app.set_invoice_received(uuid, integer, date, date),
  app.set_outgoing_outcome(uuid, integer, outgoing_outcome, date),
  app.shared_outgoing(uuid),
  app.my_party_acceptances(uuid),
  app.readiness_evidence(uuid)
  to almodeer_app;

grant select, insert, update (client_party_id, fee_minor, currency, minor_digits, vat_basis, fee_citation_id, vat_citation_id,
  pay_fact_id, pay_fact_key, pay_fact_hash, pay_fact_label, confirmed_by, confirmed_at, updated_at, version) on contract_setup to almodeer_app;
grant select, insert, update (label, owed_by, mode, citation_id, anchor, anchor_fact_id, anchor_fact_key, anchor_fact_hash, anchor_fact_label,
  anchor_task_id, anchor_on, offset_n, offset_unit, offset_direction, every_n, every_unit, first_on, until_on, event_kind,
  on_silence, silence_fact_id, silence_fact_key, silence_fact_hash, silence_fact_label, fact_fact_id, fact_fact_key,
  fact_fact_hash, fact_fact_label, remind_days, status, note, confirmed_by, confirmed_on, updated_at, version) on due_rule to almodeer_app;
grant select, insert, delete on due_mark to almodeer_app;
grant select, insert, delete, update (delivered_on, round, review_rule_id, review_due, status, accepted_on, evidence,
  evidence_note, defects_on, defects_note, pay_fact_id, pay_fact_key, pay_fact_hash, pay_fact_label, updated_at, version)
  on acceptance to almodeer_app;
grant select, insert, update (title, language, content, to_party_id, trigger_fact_id, trigger_fact_key, trigger_fact_hash,
  trigger_fact_label, trigger_on, trigger_note, updated_at, version) on outgoing to almodeer_app;
grant select on outgoing_approval to almodeer_app;
grant select, insert on assistant_action, assistant_action_event to almodeer_app;
