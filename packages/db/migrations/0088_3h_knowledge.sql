-- Step 3h-b: lessons across the organisation and the Library (docs/knowledge-and-archive.md sections
-- 13 to 15, 17, 19 and 20; docs/architecture.md sections 3.15 and 4.1; decisions E74 to E78).
--
--   register_entry  gains, for lessons, `tags`, `scope` (`project` or `organisation`: who may learn
--                   from it), who chose that and when, the stage the project was in when the lesson
--                   was confirmed (Knowledge's four bars), and `moment_key`, which keeps a moment of
--                   section 13.3 from drafting the same lesson twice. A lesson's `fields` gain
--                   `costOrSaving`, typed by a manager and never drafted: a row of origin `deputy`
--                   cannot hold one. Every lesson confirmed before this step stays in its project.
--   knowledge_item  the Library: guides, terms, contacts, client questions and template files, each
--                   with a keeper and, for the kinds kept true, a review date. Every member reads and
--                   adds; the keeper and the organisation's owners and admins change and retire; a
--                   guest reads nothing.
--   knowledge_link  a Library item's links to a project's records, passages and files. Every member
--                   who reads the item reads that the link exists; the server shows its target only to
--                   those who read it under its own rules. A link is added only by someone who reads its
--                   target. It names the target's project as `target_project_id`: the row is the
--                   Library's, not the project's, so it keeps the Library's rules.
--   lesson_offer    a lesson of another project offered to this one, with its score, what matched, and
--                   the managers' answer. The project's managers only.
--
-- Functions: app.org_lessons (the organisation's copy of each shared lesson, to members only, with no
-- owner, person named, source or link), app.lesson_offers (the candidates for a project, to its
-- managers), app.set_lesson_scope, app.answer_lesson_offer, app.lesson_to_risk, and for search
-- app.search_library. Scoring which lessons fit is done by packages/domain/src/lessonMatch.ts, so the
-- words that say why come from the same code that matched.

-- Helpers.

-- The tags as kept: folded to lower case and trimmed by the server, each 1 to 40 characters, each once.
create function app.tags_ok(t text[]) returns boolean
language sql immutable parallel safe set search_path = pg_catalog as $$
  select coalesce(cardinality(t) <= 10
    and (select bool_and(length(x) between 1 and 40 and x = lower(btrim(x))) from unnest(t) x) is not false
    and cardinality(t) = (select count(distinct x) from unnest(t) x), false)
$$;

-- Tags as one text, for search.
create function app.tags_text(t text[]) returns text
language sql immutable parallel safe set search_path = pg_catalog as $$
  select coalesce(string_agg(x, ' '), '') from unnest(coalesce(t, '{}')) x
$$;

-- A lesson's cost or saving: none, or a kind, a positive amount in the smallest unit, a currency and a
-- line of how it was worked out (packages/domain/src/lessons.ts, CostOrSavingSchema).
create function app.cost_or_saving_ok(j jsonb) returns boolean
language sql immutable parallel safe set search_path = pg_catalog as $$
  select j is null or jsonb_typeof(j) = 'null' or (
    jsonb_typeof(j) = 'object'
    and not exists (select 1 from jsonb_object_keys(j) k where k not in ('kind', 'amountMinor', 'currency', 'how'))
    and coalesce(j->>'kind' in ('cost', 'saving'), false)
    and jsonb_typeof(j->'amountMinor') = 'number' and (j->>'amountMinor') ~ '^[1-9][0-9]{0,14}$'
    and coalesce((j->>'currency') ~ '^[A-Z]{3}$', false)
    and (j->'how' is null or jsonb_typeof(j->'how') = 'null' or (jsonb_typeof(j->'how') = 'string' and length(btrim(j->>'how')) between 1 and 200)))
$$;

-- Whether the caller reads the organisation's knowledge: every member, owners, admins and portfolio
-- leads included; never a guest.
create function app.reads_knowledge() returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select coalesce(app.org_role() in ('owner', 'admin', 'portfolio_lead', 'member'), false)
$$;

-- Lessons: tags, who may learn from them, the stage they were confirmed in, and the moment they came from.

alter table register_entry
  add column tags text[] not null default '{}',
  add column scope text not null default 'project',
  add column scope_set_by uuid references app_user(id),
  add column scope_set_at timestamptz,
  add column confirmed_stage stage,
  add column moment_key text,
  add constraint register_entry_tags check (app.tags_ok(tags)),
  add constraint register_entry_scope check (scope in ('project', 'organisation') and (kind = 'lesson' or scope = 'project')),
  add constraint register_entry_scope_set check ((scope_set_by is null) = (scope_set_at is null) and (kind = 'lesson' or scope_set_at is null)),
  add constraint register_entry_confirmed_stage check (confirmed_stage is null or (kind = 'lesson' and state <> 'draft')),
  add constraint register_entry_moment check (moment_key is null or (kind = 'lesson' and length(moment_key) between 1 and 200)),
  add constraint register_entry_cost check (app.cost_or_saving_ok(fields->'costOrSaving') and (kind = 'lesson' or not fields ? 'costOrSaving')),
  -- A cost or saving is typed by a manager: Deputy's drafts have no field for it, and none is stored on one.
  add constraint register_entry_cost_not_drafted check (origin <> 'deputy' or fields->'costOrSaving' is null or jsonb_typeof(fields->'costOrSaving') = 'null');
create unique index register_entry_moment_idx on register_entry(project_id, moment_key) where moment_key is not null;
create index register_entry_org_lessons_idx on register_entry(org_id) where kind = 'lesson' and state = 'confirmed' and scope = 'organisation';

-- What a lesson keeps beside the register's own rules: the stage the project was in when it was
-- confirmed, and who said who may learn from it and when. A draft is kept to its project until a
-- manager confirms it and says otherwise; the database's own writes keep what they set. It runs as the
-- writer, so it can tell the database's own writes from a person's, as app.register_state does.
create function app.lesson_row() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
declare
  v_owner boolean := current_user = (select pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid = tg_relid);
  v_scope_act boolean := current_setting('app.register_act', true) = 'scope';
begin
  if new.kind <> 'lesson' then
    new.scope := 'project';
    new.scope_set_by := null;
    new.scope_set_at := null;
    new.confirmed_stage := null;
    return new;
  end if;
  if new.state = 'confirmed' and (tg_op = 'INSERT' or old.state = 'draft') then
    if not (v_owner and tg_op = 'INSERT' and new.confirmed_stage is not null) then
      select p.phase into new.confirmed_stage from public.project p where p.id = new.project_id;
    end if;
  elsif new.state = 'draft' then
    new.confirmed_stage := null;
  elsif tg_op = 'UPDATE' then
    new.confirmed_stage := old.confirmed_stage;
  end if;
  if tg_op = 'INSERT' then
    if v_owner then
      if new.scope_set_at is not null and new.scope_set_by is null then new.scope_set_at := null; end if;
      return new;
    end if;
    if new.state = 'draft' then
      new.scope := 'project';
      new.scope_set_by := null;
      new.scope_set_at := null;
    else
      new.scope_set_by := app.user_id();
      new.scope_set_at := now();
    end if;
    return new;
  end if;
  if new.scope is distinct from old.scope or v_scope_act then
    new.scope_set_by := coalesce(app.user_id(), old.scope_set_by);
    new.scope_set_at := case when new.scope_set_by is null then null else now() end;
  else
    new.scope_set_by := old.scope_set_by;
    new.scope_set_at := old.scope_set_at;
  end if;
  return new;
end $$;
create trigger register_entry_lesson before insert or update on register_entry for each row execute function app.lesson_row();

-- Lessons confirmed before this step stay in their project; their stage is the project's now, the best
-- the record holds.
alter table register_entry disable trigger user;
update register_entry e set confirmed_stage = p.phase from project p where p.id = e.project_id and e.kind = 'lesson' and e.state <> 'draft';
alter table register_entry enable trigger user;

-- The history of who may learn from a lesson: a change of scope is its own event in the audit trail.
create or replace function app.audit_registers() returns trigger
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
      when v_act = 'scope' then 'scope'
      when v_act like 'proposal:%' then 'apply'
      else 'change' end;
    details := jsonb_build_object('state', rec.state, 'origin', rec.origin, 'version', rec.version,
      'proposal', case when v_act like 'proposal:%' then substr(v_act, 10) end);
    if tg_table_name = 'register_entry' then
      details := details || jsonb_build_object('kind', rec.kind, 'status', rec.status, 'number', rec.number,
        'scope', case when rec.kind = 'lesson' then rec.scope end);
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

-- The Library.

-- The fields each kind adds, as packages/domain/src/knowledge.ts checks them.
create function app.knowledge_fields_ok(p_kind text, f jsonb) returns boolean
language sql immutable parallel safe set search_path = pg_catalog as $$
  select jsonb_typeof(f) = 'object' and case p_kind
    when 'guide' then f = '{}'::jsonb
    when 'term' then
      not exists (select 1 from jsonb_object_keys(f) k where k not in ('english', 'arabic'))
      and coalesce(length(btrim(f->>'english')) between 1 and 120, false) and coalesce(length(btrim(f->>'arabic')) between 1 and 120, false)
    when 'contact' then
      not exists (select 1 from jsonb_object_keys(f) k where k not in ('organisation', 'roleTitle', 'email', 'phone', 'askAbout'))
      and coalesce(length(btrim(f->>'organisation')) between 1 and 200, false)
      and coalesce(length(btrim(f->>'askAbout')) between 1 and 200, false)
      and (f->>'roleTitle' is null or length(btrim(f->>'roleTitle')) between 1 and 200)
      and (f->>'email' is null or (length(f->>'email') <= 254 and f->>'email' ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'))
      and (f->>'phone' is null or f->>'phone' ~ '^[+0-9 ()-]{5,40}$')
    when 'client_question' then
      not exists (select 1 from jsonb_object_keys(f) k where k not in ('client')) and coalesce(length(btrim(f->>'client')) between 1 and 200, false)
    when 'template_file' then
      not exists (select 1 from jsonb_object_keys(f) k where k not in ('fileKey', 'fileName', 'contentType', 'sizeBytes', 'sha256'))
      and coalesce(length(f->>'fileKey') between 1 and 500, false) and coalesce(length(btrim(f->>'fileName')) between 1 and 255, false)
      and coalesce(length(btrim(f->>'contentType')) between 1 and 120, false)
      and jsonb_typeof(f->'sizeBytes') = 'number' and coalesce((f->>'sizeBytes') ~ '^[1-9][0-9]{0,7}$', false)
      and coalesce(f->>'sha256' ~ '^[0-9a-f]{64}$', false)
    else false end
$$;

create table knowledge_item (
  id uuid primary key,
  org_id uuid not null references organisation(id) on delete cascade,
  kind text not null check (kind in ('guide', 'term', 'contact', 'client_question', 'template_file')),
  title text not null check (length(btrim(title)) between 1 and 300),
  body text not null default '',
  fields jsonb not null default '{}' check (octet_length(fields::text) <= 4000),
  tags text[] not null default '{}' check (app.tags_ok(tags)),
  -- Who keeps it true; the author until they hand it on.
  keeper_id uuid not null references app_user(id),
  -- Guides, contacts and client questions read "Due for a check" once it passes.
  review_on date,
  last_checked_on date,
  status text not null default 'published' check (status in ('published', 'retired')),
  created_by uuid not null references app_user(id),
  created_at timestamptz not null default now(),
  updated_by uuid not null references app_user(id),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  unique (org_id, id),
  constraint knowledge_item_body check (case kind
    when 'guide' then length(btrim(body)) between 1 and 8000
    when 'term' then length(btrim(body)) between 1 and 500
    when 'contact' then body = ''
    when 'client_question' then length(btrim(body)) between 1 and 2000
    else length(body) <= 500 end),
  constraint knowledge_item_fields check (app.knowledge_fields_ok(kind, fields)),
  constraint knowledge_item_review check (kind in ('guide', 'contact', 'client_question') or (review_on is null and last_checked_on is null))
);
create index knowledge_item_org_idx on knowledge_item(org_id, kind, status);
-- What an item is found by: its title, its words, its fields' words and its tags, as project memory finds words.
create index knowledge_item_search_idx on knowledge_item using gin (
  app.search_vector(title || ' ' || body || ' ' || app.jsonb_strings(fields - 'fileKey' - 'sha256' - 'contentType') || ' ' || app.tags_text(tags)));

-- An item keeps its kind, its author and when it was made; its version moves on every change; its
-- keeper is always a member of its organisation, never a guest.
create function app.knowledge_item_row() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if not exists (select 1 from public.membership m where m.org_id = new.org_id and m.user_id = new.keeper_id and m.role <> 'guest') then
    raise exception 'a keeper is a member of the organisation' using errcode = '23514';
  end if;
  if tg_op = 'INSERT' then
    new.version := 1;
    new.created_at := now();
    new.updated_at := now();
    return new;
  end if;
  if new.kind <> old.kind or new.created_by <> old.created_by or new.created_at <> old.created_at or new.org_id <> old.org_id then
    raise exception 'an item keeps its kind and its author' using errcode = '23514';
  end if;
  if (to_jsonb(new) - 'version' - 'updated_at' - 'updated_by') is distinct from (to_jsonb(old) - 'version' - 'updated_at' - 'updated_by') then
    new.version := old.version + 1;
    new.updated_at := now();
  else
    new.version := old.version;
    new.updated_at := old.updated_at;
  end if;
  return new;
end $$;
create trigger knowledge_item_row before insert or update on knowledge_item for each row execute function app.knowledge_item_row();

-- Whether the caller changes an item: its keeper, and the organisation's owners and admins.
create function app.edits_knowledge(p_item uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select app.reads_knowledge() and exists (
    select 1 from public.knowledge_item k
    where k.id = p_item and k.org_id = app.org_id() and (k.keeper_id = app.user_id() or app.org_role() in ('owner', 'admin')))
$$;

create table knowledge_link (
  id uuid primary key,
  org_id uuid not null,
  item_id uuid not null,
  target_type text not null check (target_type in ('register_entry', 'decision', 'change_request', 'plan_task', 'source_document', 'passage', 'outgoing')),
  target_id uuid not null,
  target_project_id uuid not null,
  created_by uuid not null references app_user(id),
  created_at timestamptz not null default now(),
  foreign key (org_id, item_id) references knowledge_item(org_id, id) on delete cascade,
  foreign key (org_id, target_project_id) references project(org_id, id) on delete cascade,
  unique (org_id, id),
  unique (item_id, target_type, target_id)
);
create index knowledge_link_item_idx on knowledge_link(item_id);

-- The project a record of an organisation belongs to; null when there is none.
create function app.knowledge_record_project(p_type text, p_id uuid, p_org uuid) returns uuid
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v uuid;
begin
  if p_type not in ('register_entry', 'decision', 'change_request', 'plan_task', 'source_document', 'passage', 'outgoing') then
    return null;
  end if;
  if p_type = 'passage' then
    select d.project_id into v from public.passage pa join public.source_document d on d.id = pa.document_id where pa.id = p_id and pa.org_id = p_org;
  else
    execute format('select project_id from public.%I where id = $1 and org_id = $2', p_type) into v using p_id, p_org;
  end if;
  return v;
end $$;

-- The project a link's target belongs to, in the caller's organisation, whoever asks; null when there
-- is no such record. Says only that a record exists, never what it holds.
create function app.knowledge_target_project(p_type text, p_id uuid) returns uuid
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select app.knowledge_record_project(p_type, p_id, app.org_id())
$$;

-- Whether the caller reads a link's target under its own rules. Runs as the caller, so each table's
-- row-level security decides: a document only when its text is theirs to read, a sent document also
-- when it is shared with them.
create function app.reads_knowledge_target(p_type text, p_id uuid) returns boolean
language sql stable security invoker set search_path = pg_catalog, public, pg_temp as $$
  select coalesce(case p_type
    when 'register_entry' then exists (select 1 from public.register_entry e where e.id = p_id)
    when 'decision' then exists (select 1 from public.decision d where d.id = p_id)
    when 'change_request' then exists (select 1 from public.change_request c where c.id = p_id)
    when 'plan_task' then exists (select 1 from public.plan_task t where t.id = p_id)
    when 'source_document' then app.document_access(p_id) = 'content'
    when 'passage' then exists (select 1 from public.passage p where p.id = p_id)
    when 'outgoing' then exists (select 1 from public.outgoing o where o.id = p_id)
      or exists (select 1 from app.shared_outgoing(app.knowledge_target_project('outgoing', p_id)) s where s.id = p_id)
    else false end, false)
$$;

-- A link names the project of its target, which must exist in the organisation.
create function app.knowledge_link_row() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  new.target_project_id := app.knowledge_record_project(new.target_type, new.target_id, new.org_id);
  if new.target_project_id is null then
    raise exception 'a link points at a record of the organisation' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger knowledge_link_row before insert on knowledge_link for each row execute function app.knowledge_link_row();

-- Lessons offered.

create table lesson_offer (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  -- A lesson of another project, shared with the organisation.
  lesson_id uuid not null references register_entry(id) on delete cascade,
  score smallint not null check (score between 2 and 6),
  -- What matched, as keys the app words: the client, a term and the record it was found in, the approach.
  why jsonb not null check (jsonb_typeof(why) = 'array' and jsonb_array_length(why) between 1 and 5 and octet_length(why::text) <= 4000),
  offered_on date not null,
  answer text not null check (answer in ('useful', 'not_relevant', 'made_risk')),
  answered_by uuid not null references app_user(id),
  answered_at timestamptz not null default now(),
  -- The draft risk "Make it a risk" made in this project.
  risk_id uuid,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, risk_id) references register_entry(project_id, id),
  unique (org_id, id),
  unique (project_id, lesson_id),
  check ((answer = 'made_risk') = (risk_id is not null))
);
create index lesson_offer_risk_idx on lesson_offer(risk_id) where risk_id is not null;

-- The organisation's lessons (section 13.2): to every member of the organisation, never to a guest,
-- each confirmed lesson a manager shared with the organisation, with its words, its cost or saving,
-- its tags, the project's day it was recorded on and the stage it was confirmed in, and its project's name, code,
-- clients and how its work runs. Never its owner, the people named in it, its sources or its links.
-- `p_words` finds lessons by their words and tags; `p_filters` narrows by `tag`, `client`, `project`,
-- `lesson` or leaves out `notProject`.
create function app.org_lessons(p_words text, p_filters jsonb)
returns table (id uuid, project_id uuid, project_name text, project_code text, clients text[], approach text, approach_chosen boolean,
  cadence text, title text, what_happened text, learned text, next_time text, cost_or_saving jsonb, tags text[], recorded_on date,
  stage stage, rank real)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  with q as (select app.search_query(p_words) as tsq, coalesce(p_filters, '{}'::jsonb) as f)
  select e.id, p.id, p.name, p.code,
         coalesce((select array_agg(pa.name order by pa.name) from public.party pa where pa.project_id = p.id and pa.kind = 'client'), '{}'),
         p.approach::text, p.approach_chosen_at is not null,
         (select s.cadence from public.agile_setup s where s.project_id = p.id),
         e.title, e.fields->>'whatHappened', e.fields->>'learned', e.fields->>'nextTime',
         case when jsonb_typeof(e.fields->'costOrSaving') = 'object' then e.fields->'costOrSaving' end,
         e.tags, e.raised_on, e.confirmed_stage,
         case when q.tsq is null then 0
              else ts_rank(app.search_vector(e.title || ' ' || app.jsonb_strings(e.fields - 'costOrSaving') || ' ' || app.tags_text(e.tags)), q.tsq) end
  from public.register_entry e
  join public.project p on p.id = e.project_id and p.org_id = e.org_id
  cross join q
  where app.reads_knowledge() and e.org_id = app.org_id()
    and e.kind = 'lesson' and e.state = 'confirmed' and e.scope = 'organisation'
    and (q.tsq is null or app.search_vector(e.title || ' ' || app.jsonb_strings(e.fields - 'costOrSaving') || ' ' || app.tags_text(e.tags)) @@ q.tsq)
    and (q.f->>'tag' is null or q.f->>'tag' = any (e.tags))
    and (q.f->>'project' is null or p.id::text = q.f->>'project')
    and (q.f->>'notProject' is null or p.id::text <> q.f->>'notProject')
    and (q.f->>'lesson' is null or e.id::text = q.f->>'lesson')
    and (q.f->>'client' is null or exists (
      select 1 from public.party pa where pa.project_id = p.id and pa.kind = 'client' and app.fold(pa.name) = app.fold(q.f->>'client')))
  order by 17 desc, e.raised_on desc, e.id
$$;

-- The lessons of other projects a project's managers may be offered, with the answer this project
-- gave each, if any. Nothing for anyone else. Which of them fit, and why, is worked out by the server
-- with packages/domain/src/lessons.ts from these and the project's own records, read as the caller.
create function app.lesson_offers(p_project uuid)
returns table (id uuid, project_id uuid, project_name text, project_code text, clients text[], title text, what_happened text,
  learned text, next_time text, tags text[], recorded_on date, answer text, answered_at timestamptz, risk_id uuid)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select l.id, l.project_id, l.project_name, l.project_code, l.clients, l.title, l.what_happened, l.learned, l.next_time, l.tags,
         l.recorded_on, o.answer, o.answered_at, o.risk_id
  from app.org_lessons(null, jsonb_build_object('notProject', p_project)) l
  left join public.lesson_offer o on o.project_id = p_project and o.lesson_id = l.id
  where app.manages_project(p_project)
$$;

-- The checks every answer to an offer shares: the caller manages the project, the lesson is one of
-- another project shared with the organisation, it has not been answered here, and the score and
-- what matched are given.
create function app.check_lesson_offer(p_project uuid, p_lesson uuid, p_score integer, p_why jsonb) returns void
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if not app.manages_project(p_project) then
    raise exception 'only the managers answer a lesson offered' using errcode = '42501';
  end if;
  if not exists (select 1 from app.lesson_offers(p_project) l where l.id = p_lesson) then
    raise exception 'the lesson is not offered to this project' using errcode = '23514';
  end if;
  if exists (select 1 from public.lesson_offer o where o.project_id = p_project and o.lesson_id = p_lesson) then
    raise exception 'the lesson is already answered here' using errcode = '23505';
  end if;
  if p_score is null or p_score < 2 or p_why is null then
    raise exception 'an offer keeps its score and what matched' using errcode = '23514';
  end if;
end $$;

-- "Useful" or "Not for this project": kept, and a lesson answered is not offered here again.
create function app.answer_lesson_offer(p_project uuid, p_lesson uuid, p_answer text, p_score integer, p_why jsonb, p_today date) returns uuid
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_id uuid := app.uuidv7();
begin
  perform app.check_lesson_offer(p_project, p_lesson, p_score, p_why);
  if p_answer not in ('useful', 'not_relevant') then
    raise exception 'a risk is made with app.lesson_to_risk' using errcode = '22023';
  end if;
  insert into public.lesson_offer (id, org_id, project_id, lesson_id, score, why, offered_on, answer, answered_by)
  values (v_id, app.org_id(), p_project, p_lesson, p_score, p_why, p_today, p_answer, app.user_id());
  return v_id;
end $$;

-- "Make it a risk": a draft risk in this project, its title and early sign from the lesson's words,
-- for a manager to confirm as every draft is; the offer keeps which risk it became.
create function app.lesson_to_risk(p_project uuid, p_lesson uuid, p_score integer, p_why jsonb, p_today date) returns uuid
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  l record;
  v_risk uuid := app.uuidv7();
begin
  perform app.check_lesson_offer(p_project, p_lesson, p_score, p_why);
  select o.title, o.what_happened into l from app.lesson_offers(p_project) o where o.id = p_lesson;
  insert into public.register_entry (id, org_id, project_id, kind, title, status, raised_on, fields, refs, state, origin, sharing, created_by)
  values (v_risk, app.org_id(), p_project, 'risk', l.title, 'open', p_today,
          jsonb_build_object('likelihood', null, 'impact', null, 'cause', null, 'effect', null, 'response', null,
                             'earlySign', left(nullif(btrim(coalesce(l.what_happened, '')), ''), 1000)),
          '[]'::jsonb, 'draft', 'entry', 'internal', app.user_id());
  insert into public.lesson_offer (id, org_id, project_id, lesson_id, score, why, offered_on, answer, answered_by, risk_id)
  values (app.uuidv7(), app.org_id(), p_project, p_lesson, p_score, p_why, p_today, 'made_risk', app.user_id(), v_risk);
  return v_risk;
end $$;

-- Who may learn from a lesson, said by the project manager or co-manager, at the version they read.
-- Kept in the entry's history. Returns the new version, or null when the lesson changed elsewhere.
create function app.set_lesson_scope(p_entry uuid, p_version integer, p_scope text) returns integer
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  e record;
  v integer;
begin
  select r.kind, r.project_id, r.state into e from public.register_entry r where r.id = p_entry and r.org_id = app.org_id();
  if not found or e.kind <> 'lesson' or not app.manages_project(e.project_id) then
    raise exception 'only the managers say who may learn from a lesson' using errcode = '42501';
  end if;
  if p_scope is null or p_scope not in ('project', 'organisation') then
    raise exception 'a lesson is kept to its project or shared with the organisation' using errcode = '22023';
  end if;
  if e.state = 'set_aside' then
    raise exception 'a row set aside stays as it was' using errcode = '42501';
  end if;
  perform set_config('app.register_act', 'scope', true);
  update public.register_entry set scope = p_scope where id = p_entry and version = p_version returning version into v;
  perform set_config('app.register_act', '', true);
  return v;
end $$;

-- What search needs of the Library (docs/knowledge-and-archive.md section 11): the published items
-- the caller reads that the words find, best first. Runs as the caller, so a guest finds nothing.
create function app.search_library(p_words text)
returns table (id uuid, kind text, title text, body text, tags text[], review_on date, rank real)
language sql stable security invoker set search_path = pg_catalog, public, pg_temp as $$
  select k.id, k.kind, k.title, k.body, k.tags, k.review_on,
         ts_rank(app.search_vector(k.title || ' ' || k.body || ' ' || app.jsonb_strings(k.fields - 'fileKey' - 'sha256' - 'contentType') || ' ' || app.tags_text(k.tags)), q) as rank
  from public.knowledge_item k, app.search_query(p_words) q
  where q is not null and k.status = 'published'
    and app.search_vector(k.title || ' ' || k.body || ' ' || app.jsonb_strings(k.fields - 'fileKey' - 'sha256' - 'contentType') || ' ' || app.tags_text(k.tags)) @@ q
  order by rank desc, k.updated_at desc
  limit 50
$$;

-- Row-level security.

alter table knowledge_item enable row level security;
alter table knowledge_link enable row level security;
alter table lesson_offer enable row level security;

-- The Library: every member reads and adds; the keeper and the owners and admins change and retire.
create policy knowledge_item_select on knowledge_item for select using (org_id = app.org_id() and app.reads_knowledge());
create policy knowledge_item_insert on knowledge_item for insert with check (
  org_id = app.org_id() and app.reads_knowledge() and created_by = app.user_id() and keeper_id = app.user_id()
  and updated_by = app.user_id() and status = 'published');
create policy knowledge_item_update on knowledge_item for update
  using (org_id = app.org_id() and app.reads_knowledge() and (keeper_id = app.user_id() or app.org_role() in ('owner', 'admin')))
  with check (org_id = app.org_id() and app.reads_knowledge() and updated_by = app.user_id());

-- A link exists for everyone who reads its item; it is added only by someone who changes the item and
-- reads its target, and removed by someone who changes the item.
create policy knowledge_link_select on knowledge_link for select using (org_id = app.org_id() and app.reads_knowledge());
create policy knowledge_link_insert on knowledge_link for insert with check (
  org_id = app.org_id() and app.edits_knowledge(item_id) and created_by = app.user_id() and app.reads_knowledge_target(target_type, target_id));
create policy knowledge_link_delete on knowledge_link for delete using (org_id = app.org_id() and app.edits_knowledge(item_id));

-- Lessons offered and their answers: the project's managers only, written through the functions above.
create policy lesson_offer_select on lesson_offer for select using (org_id = app.org_id() and app.manages_project(project_id));

-- Privileges.
revoke execute on all functions in schema app from public;
grant execute on function
  app.tags_ok(text[]),
  app.tags_text(text[]),
  app.cost_or_saving_ok(jsonb),
  app.reads_knowledge(),
  app.knowledge_fields_ok(text, jsonb),
  app.edits_knowledge(uuid),
  app.knowledge_target_project(text, uuid),
  app.reads_knowledge_target(text, uuid),
  app.org_lessons(text, jsonb),
  app.lesson_offers(uuid),
  app.check_lesson_offer(uuid, uuid, integer, jsonb),
  app.answer_lesson_offer(uuid, uuid, text, integer, jsonb, date),
  app.lesson_to_risk(uuid, uuid, integer, jsonb, date),
  app.set_lesson_scope(uuid, integer, text),
  app.search_library(text)
  to almodeer_app;

grant select (tags, scope, scope_set_by, scope_set_at, confirmed_stage, moment_key) on register_entry to almodeer_app;
grant update (tags) on register_entry to almodeer_app;
grant select, insert on knowledge_item to almodeer_app;
grant update (title, body, fields, tags, keeper_id, review_on, last_checked_on, status, updated_by, updated_at, version) on knowledge_item to almodeer_app;
grant select, insert, delete on knowledge_link to almodeer_app;
grant select on lesson_offer to almodeer_app;
