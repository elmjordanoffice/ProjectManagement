-- Step 3b, second part: project memory, the carry-over of the four Phase 1b plans into the registers,
-- readiness read from the live registers, and Deputy's drafting runs (docs/spaces-and-registers.md
-- sections 8, 11, 13, 15 and 17; docs/architecture.md sections 3.8, 3.8.1 and 4.1).
--
-- Project memory is full-text search in Postgres. Arabic is folded by our own functions (hamza forms
-- to alif, alif maqsura to ya, ta marbuta to ha, marks and tatweel removed, Arabic-Indic digits to
-- Western digits) and cut by a light stemmer (one common prefix and one common suffix, each only when
-- three letters remain); English words use Postgres's English stemming. Postgres's own Arabic
-- stemmer is not used: it turns «بيانات» into «يانا». Each searched table keeps its vector in a GIN
-- index over app.search_vector of its words: passages, task comments, issues from the reading,
-- decisions, change requests, outgoing documents and register entries. The index is the stored
-- vector; a generated column is not used because the register tables' triggers compare whole rows
-- before a write, when a generated column reads as empty. Stakeholders are few and are searched by
-- name, group, role and party, never by an assessment or a rating. app.search_memory runs as the
-- caller, so row-level security filters every result; readers other than the managers find sent
-- documents through app.shared_outgoing and, for the sponsor only, stakeholder rows through
-- app.shared_stakeholders.
--
-- Fact keys: app.fact_key and app.fact_hash compute in SQL what packages/ai/src/verify.ts computes in
-- code (itemKey and factHash), so the carry-over and readiness name a deliverable as the server does.
-- A database test compares the two on English and Arabic facts.
--
-- The carry-over (docs/architecture.md section 3.8.1): app.carry_over_plans(project) turns each of
-- the four plans drawn from the registers into register rows by the state it is in, keeping each
-- row's sources and recording the version and row it came from (origin `plan`):
--   approved, with no open draft:  each row of the approved version becomes a confirmed row;
--   a draft, never approved:       each row of the draft becomes a draft;
--   approved, with an open draft:  the approved rows become confirmed rows; a draft row matched to an
--                                  approved row by its row id that differs becomes a proposal, one
--                                  that does not differ adds nothing; a draft row with no match
--                                  becomes a draft; an approved row the draft removed becomes a
--                                  proposal to set that row aside.
-- In every state risk ratings stay three-level, the matrix's people map by person id, an activity
-- becomes a deliverable or a Schedule task only when its title matches exactly, and a stakeholder
-- row's "what they need" and "how to engage" become its first assessment only when the row comes
-- from an approved version. No plan version changes. It runs here for every project, and a database
-- test runs it on a fixture project in each of the three states.
--
-- Readiness: app.readiness_evidence gains the registers' counts (counts only, as before) and takes
-- the project's date, which the date checks are read on.
--
-- Deputy's drafting runs: one queued, running or finished run per set of evidence (the fingerprint
-- kept in the job's payload), and app.register_draft_runs, through which either manager sees the
-- project's runs whoever asked for them.

-- Project memory.

-- Text reduced to what a search compares: compatibility forms to plain letters, Arabic marks and
-- tatweel removed, the forms of alif with hamza or madda to alif, alif maqsura to ya, ta marbuta to
-- ha, waw and ya with hamza to their letters, Arabic-Indic digits to Western digits, lower case.
create function app.fold(t text) returns text
language sql immutable parallel safe set search_path = pg_catalog as $$
  select lower(translate(
    regexp_replace(normalize(coalesce(t, ''), NFKC), '[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]', '', 'g'),
    'أإآٱىةؤئ٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹',
    'اااايهوي01234567890123456789'))
$$;

-- The light stemmer for one folded Arabic word: one common prefix, then one common suffix, each cut
-- only when at least three letters remain. Broken plurals («مواعيد», «موعد») are not joined.
create function app.arabic_light(w text) returns text
language plpgsql immutable parallel safe set search_path = pg_catalog as $$
declare
  a text;
begin
  if w is null or w !~ '[ء-ي]' then return w; end if;
  foreach a in array array['وال', 'بال', 'كال', 'فال', 'لل', 'ال', 'و'] loop
    if left(w, length(a)) = a and length(w) - length(a) >= 3 then
      w := substr(w, length(a) + 1);
      exit;
    end if;
  end loop;
  foreach a in array array['ات', 'ون', 'ين', 'ان', 'ها', 'يه', 'ه'] loop
    if right(w, length(a)) = a and length(w) - length(a) >= 3 then
      w := left(w, length(w) - length(a));
      exit;
    end if;
  end loop;
  return w;
end $$;

-- The string values inside a JSON value, joined by spaces, leaving out ids.
create function app.jsonb_strings(j jsonb) returns text
language sql immutable parallel safe set search_path = pg_catalog as $$
  select coalesce(string_agg(v #>> '{}', ' '), '')
  from jsonb_path_query(coalesce(j, 'null'::jsonb), 'strict $.**') v
  where jsonb_typeof(v) = 'string' and (v #>> '{}') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-'
$$;

-- What a text is found by: its English words stemmed by Postgres, and its Arabic words folded and
-- cut by the light stemmer.
create function app.search_vector(t text) returns tsvector
language sql immutable parallel safe set search_path = pg_catalog, public, pg_temp as $$
  select to_tsvector('english', regexp_replace(app.fold(t), '[\u0600-\u06FF]+', ' ', 'g'))
    || to_tsvector('simple', coalesce((
         select string_agg(app.arabic_light(w), ' ')
         from regexp_split_to_table(app.fold(t), '[^ء-ي0-9]+') w
         where w ~ '[ء-ي]'), ''))
$$;

-- What was typed, as a query: every word must match, each as the start of a word, so most other forms
-- of a word are found. English stop words are left out. Null when nothing searchable was typed.
create function app.search_query(p text) returns tsquery
language sql immutable parallel safe set search_path = pg_catalog, public, pg_temp as $$
  select case when count(l) = 0 then null else to_tsquery('simple', string_agg(quote_literal(l) || ':*', ' & ' order by n)) end
  from (
    select s.n, case when s.w ~ '[ء-ي]' then app.arabic_light(s.w)
                     else (select x.lexeme from unnest(to_tsvector('english', s.w)) x limit 1) end as l
    from regexp_split_to_table(app.fold(left(coalesce(p, ''), 200)), '[^a-z0-9ء-ي]+') with ordinality as s(w, n)
    where s.w <> '') words
  where l is not null
$$;

-- The words each table is found by. app.search_memory compares exactly these expressions, so the
-- indexes serve it.
create index passage_search_idx on passage using gin (app.search_vector(coalesce(clause_ref, '') || ' ' || coalesce(heading, '') || ' ' || text));
create index task_comment_search_idx on task_comment using gin (app.search_vector(body));
create index finding_search_idx on finding using gin (app.search_vector(title || ' ' || explanation));
create index decision_search_idx on decision using gin (
  app.search_vector(question || ' ' || coalesce(context, '') || ' ' || coalesce(reason, '') || ' ' || coalesce(outcome_note, '') || ' ' || app.jsonb_strings(options)));
create index change_request_search_idx on change_request using gin (app.search_vector(request));
create index outgoing_search_idx on outgoing using gin (app.search_vector(title || ' ' || app.jsonb_strings(content)));
create index register_entry_search_idx on register_entry using gin (
  app.search_vector(title || ' ' || coalesce(description, '') || ' ' || coalesce(note, '') || ' ' || app.jsonb_strings(fields)));

-- Project memory (docs/spaces-and-registers.md section 11): what the caller finds in a project for
-- the words typed, by kind, the best first, at most 20 of each kind. Runs as the caller, so each
-- table's row-level security decides what they find: passages of the documents they may read, task
-- comments where they see the plan, the reading's issues and change requests for the managers,
-- decisions that involve them, register entries they may read (drafts for the managers alone), and
-- for anyone but the managers sent documents shared with them and, for the sponsor, the stakeholder
-- rows app.shared_stakeholders gives. Rows set aside are never found.
create function app.search_memory(p_project uuid, p_words text)
returns table (kind text, id uuid, ref_id uuid, title text, body text, label text, state text, sub text, rank real)
language sql stable security invoker set search_path = pg_catalog, public, pg_temp as $$
  with q as (select app.search_query(p_words) as q, app.manages_project(p_project) as manages),
  latest as (
    select r.id from public.extraction_run r
    where r.project_id = p_project and r.status = 'succeeded'
    order by r.finished_at desc nulls last limit 1),
  found as (
    select 'passage'::text as kind, p.id, p.document_id as ref_id, d.title, p.text as body, p.clause_ref as label, null::text as state,
      d.kind::text as sub, ts_rank(app.search_vector(coalesce(p.clause_ref, '') || ' ' || coalesce(p.heading, '') || ' ' || p.text), q.q) as rank
    from public.passage p join public.source_document d on d.id = p.document_id, q
    where d.project_id = p_project and q.q is not null
      and app.search_vector(coalesce(p.clause_ref, '') || ' ' || coalesce(p.heading, '') || ' ' || p.text) @@ q.q
    union all
    select 'comment', c.id, c.task_id, t.name, c.body, null, null, (c.created_at at time zone pr.time_zone)::date::text,
      ts_rank(app.search_vector(c.body), q.q)
    from public.task_comment c join public.plan_task t on t.id = c.task_id join public.project pr on pr.id = c.project_id, q
    where c.project_id = p_project and q.q is not null and app.search_vector(c.body) @@ q.q
    union all
    select 'finding', f.id, f.run_id, f.title, f.explanation, null, f.status::text, f.kind::text,
      ts_rank(app.search_vector(f.title || ' ' || f.explanation), q.q)
    from public.finding f, q
    where f.project_id = p_project and f.run_id = (select id from latest) and q.q is not null
      and app.search_vector(f.title || ' ' || f.explanation) @@ q.q
    union all
    select 'decision', dc.id, dc.change_request_id, dc.question, concat_ws(' ', dc.context, dc.reason, dc.outcome_note), null, dc.status, dc.kind,
      ts_rank(app.search_vector(dc.question || ' ' || coalesce(dc.context, '') || ' ' || coalesce(dc.reason, '') || ' ' || coalesce(dc.outcome_note, '') || ' '
        || app.jsonb_strings(dc.options)), q.q)
    from public.decision dc, q
    where dc.project_id = p_project and q.q is not null
      and app.search_vector(dc.question || ' ' || coalesce(dc.context, '') || ' ' || coalesce(dc.reason, '') || ' ' || coalesce(dc.outcome_note, '') || ' '
        || app.jsonb_strings(dc.options)) @@ q.q
    union all
    select 'change_request', cr.id, null, cr.request, cr.request, cr.number::text, null, cr.origin, ts_rank(app.search_vector(cr.request), q.q)
    from public.change_request cr, q
    where cr.project_id = p_project and q.q is not null and app.search_vector(cr.request) @@ q.q
    union all
    select 'outgoing', o.id, null, o.title, app.jsonb_strings(o.content), o.sequence::text, o.status::text, o.kind::text,
      ts_rank(app.search_vector(o.title || ' ' || app.jsonb_strings(o.content)), q.q)
    from public.outgoing o, q
    where o.project_id = p_project and q.manages and o.status <> 'cancelled' and q.q is not null
      and app.search_vector(o.title || ' ' || app.jsonb_strings(o.content)) @@ q.q
    union all
    select 'outgoing', s.id, null, s.title, app.jsonb_strings(s.content), s.sequence::text, 'sent', s.kind::text,
      ts_rank(app.search_vector(s.title || ' ' || app.jsonb_strings(s.content)), q.q)
    from q, app.shared_outgoing(p_project) s
    where not q.manages and q.q is not null and app.search_vector(s.title || ' ' || app.jsonb_strings(s.content)) @@ q.q
    union all
    select 'entry', e.id, null, e.title, concat_ws(' ', e.description, e.note, app.jsonb_strings(e.fields)), e.number::text, e.state::text, e.kind::text,
      ts_rank(app.search_vector(e.title || ' ' || coalesce(e.description, '') || ' ' || coalesce(e.note, '') || ' ' || app.jsonb_strings(e.fields)), q.q)
    from public.register_entry e, q
    where e.project_id = p_project and e.state <> 'set_aside' and q.q is not null
      and app.search_vector(e.title || ' ' || coalesce(e.description, '') || ' ' || coalesce(e.note, '') || ' ' || app.jsonb_strings(e.fields)) @@ q.q
    union all
    select 'stakeholder', s.id, s.person_id, coalesce(pe.name, s.group_name), s.role, pa.name, s.state::text, null,
      ts_rank(app.search_vector(concat_ws(' ', pe.name, s.group_name, s.role, pa.name)), q.q)
    from public.stakeholder s join public.party pa on pa.id = s.party_id left join public.person pe on pe.id = s.person_id, q
    where s.project_id = p_project and q.manages and s.state <> 'set_aside' and q.q is not null
      and app.search_vector(concat_ws(' ', pe.name, s.group_name, s.role, pa.name)) @@ q.q
    union all
    select 'stakeholder', s.id, s.person_id, s.name, s.role, s.party_name, 'confirmed', null,
      ts_rank(app.search_vector(concat_ws(' ', s.name, s.role, s.party_name)), q.q)
    from q, app.shared_stakeholders(p_project) s
    where not q.manages and q.q is not null and app.search_vector(concat_ws(' ', s.name, s.role, s.party_name)) @@ q.q),
  ranked as (select f.*, row_number() over (partition by f.kind order by f.rank desc, f.title, f.id) as n from found f)
  select r.kind, r.id, r.ref_id, r.title, left(r.body, 4000), r.label, r.state, r.sub, r.rank
  from ranked r where r.n <= 20
  order by array_position(array['entry', 'decision', 'stakeholder', 'change_request', 'passage', 'finding', 'comment', 'outgoing'], r.kind), r.rank desc, r.title, r.id
$$;

-- Fact keys, as packages/ai/src/verify.ts computes them.

-- JSON with object keys sorted, as canonicalJson writes it.
create function app.canonical_json(j jsonb) returns text
language plpgsql immutable parallel safe set search_path = pg_catalog as $$
declare
  out text;
begin
  case jsonb_typeof(j)
    when 'object' then
      select '{' || coalesce(string_agg(to_json(e.k)::text || ':' || app.canonical_json(e.v), ',' order by e.k collate "C"), '') || '}' into out
      from jsonb_each(j) as e(k, v);
    when 'array' then
      select '[' || coalesce(string_agg(app.canonical_json(a.v), ',' order by a.n), '') || ']' into out
      from jsonb_array_elements(j) with ordinality as a(v, n);
    when 'string' then
      out := to_json(j #>> '{}')::text;
    else
      out := coalesce(j::text, 'null');
  end case;
  return out;
end $$;

-- Text folded as packages/documents foldPlain folds it: composition, invisible marks and tatweel,
-- the shapes of quote marks and dashes, compatibility forms, and runs of white space.
create function app.fold_plain(t text) returns text
language sql immutable parallel safe set search_path = pg_catalog as $$
  select btrim(regexp_replace(
    normalize(translate(
      regexp_replace(normalize(t, NFC), '[\u0640\u00AD\u061C\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]', '', 'g'),
      E'\u2018\u2019\u201A\u201B\u2032`\u00B4\u201C\u201D\u201E\u201F\u2033\u00AB\u00BB\u2010\u2011\u2012\u2013\u2014\u2015\u2212\uFE58\uFE63\uFF0D',
      '''''''''''''''"""""""----------'), NFKC),
    '[\s\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000]+', ' ', 'g'), ' ')
$$;

-- The key a fact is found by again after a new reading (itemKey), from the fields as read.
create function app.fact_key(p_kind text, p_fields jsonb) returns text
language sql immutable parallel safe set search_path = pg_catalog, public, pg_temp as $$
  select p_kind || ':' || lower(app.fold_plain(app.canonical_json(p_fields)))
$$;

-- The fingerprint of a fact's fields as they stand (factHash).
create function app.fact_hash(p_kind text, p_fields jsonb) returns text
language sql immutable parallel safe set search_path = pg_catalog, public, pg_temp as $$
  select encode(sha256(convert_to(app.canonical_json(jsonb_build_object('fields', p_fields, 'kind', p_kind)), 'UTF8')), 'hex')
$$;

-- The confirmed facts of a project as the server reads them: the latest completed reading's, and
-- the ones the managers added.
create function app.confirmed_facts(p_project uuid)
returns table (id uuid, kind text, fields jsonb, key text, hash text)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select ci.id, ci.kind::text, ci.fields, app.fact_key(ci.kind::text, coalesce(ci.extracted_fields, ci.fields)), app.fact_hash(ci.kind::text, ci.fields)
  from public.contract_item ci
  where ci.project_id = p_project and ci.review_status in ('confirmed', 'corrected')
    and (ci.origin = 'manual' or ci.run_id = (
      select r.id from public.extraction_run r where r.project_id = p_project and r.status = 'succeeded' order by r.finished_at desc nulls last limit 1))
$$;

-- The carry-over of the four Phase 1b plans drawn from the registers.

-- A person of the project on our side named in a plan's cell, by their exact name.
create function app.plan_person(p_project uuid, p_name text) returns uuid
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select pe.id from public.person pe join public.party pa on pa.id = pe.party_id
  where pe.project_id = p_project and pa.kind in ('internal', 'sponsor') and pe.name = btrim(coalesce(p_name, ''))
  order by pe.created_at, pe.id limit 1
$$;

-- A cell's words, or null when empty, cut to a column's length.
create function app.plan_cell(p_row jsonb, p_key text, p_max integer) returns text
language sql immutable parallel safe set search_path = pg_catalog as $$
  select nullif(left(btrim(coalesce(p_row->'cells'->>p_key, '')), p_max), '')
$$;

-- A risk of a plan as the fields of an entry (packages/domain ENTRY_FIELDS.risk): the three-level
-- rating kept, the response and the early sign.
create function app.plan_risk_fields(p_row jsonb) returns jsonb
language sql immutable parallel safe set search_path = pg_catalog, public, pg_temp as $$
  select jsonb_build_object(
    'likelihood', to_jsonb(case when p_row->'cells'->>'likelihood' in ('high', 'medium', 'low') then p_row->'cells'->>'likelihood' end),
    'impact', to_jsonb(case when p_row->'cells'->>'impact' in ('high', 'medium', 'low') then p_row->'cells'->>'impact' end),
    'cause', null, 'effect', null,
    'response', to_jsonb(app.plan_cell(p_row, 'response', 1000)),
    'earlySign', to_jsonb(app.plan_cell(p_row, 'trigger', 1000)))
$$;

-- The subject of a matrix row: a confirmed deliverable whose title is exactly the row's activity, else
-- a Schedule task whose name is exactly it, else the activity in words.
create function app.plan_subject(p_project uuid, p_activity text)
returns table (subject_kind text, fact_id uuid, fact_key text, fact_hash text, fact_label text, task_id uuid, activity text)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  with d as (
    select f.id, f.key, f.hash, left(f.fields->>'title', 200) as label from app.confirmed_facts(p_project) f
    where f.kind = 'deliverable' and f.fields->>'title' = p_activity order by f.id limit 1),
  t as (select pt.id from public.plan_task pt where pt.project_id = p_project and pt.name = p_activity order by pt.created_at, pt.id limit 1)
  select 'deliverable', d.id, 'deliverable:' || d.key, d.hash, d.label, null::uuid, null::text from d
  union all
  select 'task', null, null, null, null, t.id, null from t where not exists (select 1 from d)
  union all
  select 'activity', null, null, null, null, null, left(btrim(p_activity), 200) where not exists (select 1 from d) and not exists (select 1 from t)
$$;

-- One plan, by the state it is in. Returns how many rows and proposals it left.
create function app.carry_over_plan(p_document uuid) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  d public.plan_document;
  appr public.plan_version;
  drft public.plan_version;
  v_approved_rows jsonb := '[]';
  v_draft_rows jsonb := '[]';
  v_columns jsonb := '{}';
  v_section text;
  r jsonb;
  a jsonb;
  v_id uuid;
  v_count integer := 0;
begin
  select * into d from public.plan_document where id = p_document;
  if d.id is null or d.kind::text not in ('stakeholders', 'responsibilities', 'risks', 'communication') then return 0; end if;
  -- Once only: a plan already carried over is left as it is.
  if exists (
    select 1 from public.plan_version v where v.document_id = d.id and (
      exists (select 1 from public.register_entry x where x.origin_plan_version_id = v.id)
      or exists (select 1 from public.stakeholder x where x.origin_plan_version_id = v.id)
      or exists (select 1 from public.raci_assignment x where x.origin_plan_version_id = v.id)
      or exists (select 1 from public.communication_item x where x.origin_plan_version_id = v.id)
      or exists (select 1 from public.register_proposal x where x.origin_plan_version_id = v.id))) then
    return 0;
  end if;
  select * into appr from public.plan_version where id = d.approved_version_id and status = 'approved';
  select * into drft from public.plan_version where document_id = d.id and status = 'draft' order by number desc limit 1;
  if appr.id is null and drft.id is null then return 0; end if;
  v_section := case d.kind::text when 'stakeholders' then 'register' when 'responsibilities' then 'matrix' when 'risks' then 'register' else 'plan' end;
  if appr.id is not null then v_approved_rows := coalesce(appr.content->'sections'->v_section->'rows', '[]'); end if;
  if drft.id is not null then v_draft_rows := coalesce(drft.content->'sections'->v_section->'rows', '[]'); end if;

  if d.kind::text = 'responsibilities' then
    return app.carry_over_matrix(d, appr, drft);
  end if;

  -- The approved rows, confirmed as the project manager approved them.
  for r in select value from jsonb_array_elements(v_approved_rows) loop
    v_id := app.carry_over_row(d, appr, r, 'confirmed');
    if v_id is not null then v_count := v_count + 1; end if;
  end loop;
  -- The draft's rows: drafts when nothing was approved; otherwise each edit as a proposal.
  for r in select value from jsonb_array_elements(v_draft_rows) loop
    select value into a from jsonb_array_elements(v_approved_rows) where value->>'id' = r->>'id' limit 1;
    if appr.id is null or a is null then
      v_id := app.carry_over_row(d, drft, r, 'draft');
      if v_id is not null then v_count := v_count + 1; end if;
    else
      v_count := v_count + app.carry_over_change(d, appr, drft, a, r);
    end if;
    a := null;
  end loop;
  -- An approved row the draft removed: a proposal to set it aside.
  if appr.id is not null and drft.id is not null then
    for a in select value from jsonb_array_elements(v_approved_rows) loop
      if not exists (select 1 from jsonb_array_elements(v_draft_rows) x where x.value->>'id' = a->>'id') then
        v_count := v_count + app.carry_over_set_aside(d, appr, drft, a);
      end if;
    end loop;
  end if;
  return v_count;
end $$;

-- The table a plan's rows become.
create function app.carry_over_table(p_kind text) returns text
language sql immutable parallel safe set search_path = pg_catalog as $$
  select case p_kind when 'risks' then 'register_entry' when 'stakeholders' then 'stakeholder' when 'communication' then 'communication_item' end
$$;

-- The row of a register table carried over from a plan row of a version.
create function app.carried_row(p_table text, p_version uuid, p_row text) returns uuid
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_id uuid;
begin
  execute format('select id from public.%I where origin_plan_version_id = $1 and origin_plan_row = $2 order by created_at, id limit 1', p_table)
    into v_id using p_version, p_row;
  return v_id;
end $$;

-- One row of a risk register, stakeholder register or communication plan, as a confirmed row or a draft.
create function app.carry_over_row(d public.plan_document, v public.plan_version, r jsonb, p_state text) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_id uuid := app.uuidv7();
  v_row text := left(r->>'id', 64);
  v_by uuid := case when p_state = 'confirmed' then coalesce(v.approved_by, v.created_by) else v.created_by end;
  v_at timestamptz := case when p_state = 'confirmed' then v.approved_at end;
  v_on date := (coalesce(v.approved_at, v.created_at) at time zone (select time_zone from public.project where id = d.project_id))::date;
  v_text text;
  v_person uuid;
  v_party uuid;
  v_obligation record;
  v_inserted uuid;
begin
  if v_row is null then return null; end if;
  if d.kind::text = 'risks' then
    v_text := btrim(coalesce(r->'cells'->>'risk', ''));
    if v_text = '' then return null; end if;
    insert into public.register_entry (id, org_id, project_id, kind, title, description, owner_person_id, status, raised_on, fields, refs, state, origin,
      origin_plan_version_id, origin_plan_row, confirmed_by, confirmed_at, created_by)
    values (v_id, d.org_id, d.project_id, 'risk', left(v_text, 300), case when length(v_text) > 300 then left(v_text, 4000) end,
      app.plan_person(d.project_id, r->'cells'->>'owner'), 'open', v_on, app.plan_risk_fields(r),
      coalesce((select jsonb_agg(x.value) from jsonb_array_elements(coalesce(r->'refs', '[]')) with ordinality x(value, n) where n <= 12), '[]'),
      p_state::register_state, 'plan', v.id, v_row, case when p_state = 'confirmed' then v_by end, v_at, v_by)
    returning id into v_inserted;
  elsif d.kind::text = 'stakeholders' then
    v_text := btrim(coalesce(r->'cells'->>'name', ''));
    if v_row ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      select pe.id, pe.party_id into v_person, v_party from public.person pe where pe.id = v_row::uuid and pe.project_id = d.project_id;
    end if;
    if v_person is null and v_text <> '' then
      select pe.id, pe.party_id into v_person, v_party from public.person pe
      where pe.project_id = d.project_id and pe.name = v_text order by pe.created_at, pe.id limit 1;
    end if;
    if v_person is null then
      -- A group of one of the parties, named in words.
      select pa.id into v_party from public.party pa
      where pa.project_id = d.project_id and pa.name = btrim(coalesce(r->'cells'->>'organisation', '')) order by pa.created_at, pa.id limit 1;
      if v_party is null or v_text = '' then return null; end if;
    end if;
    insert into public.stakeholder (id, org_id, project_id, person_id, party_id, group_name, role, influence, state, origin, origin_plan_version_id,
      origin_plan_row, confirmed_by, confirmed_at, created_by)
    values (v_id, d.org_id, d.project_id, v_person, v_party, case when v_person is null then left(v_text, 200) end, app.plan_cell(r, 'role', 200),
      case when r->'cells'->>'influence' in ('high', 'medium', 'low') then r->'cells'->>'influence' end,
      p_state::register_state, 'plan', v.id, v_row, case when p_state = 'confirmed' then v_by end, v_at, v_by)
    on conflict (project_id, person_id) where person_id is not null and state <> 'set_aside' do nothing
    returning id into v_inserted;
    -- What they need and how to engage them become the first assessment only from an approved version.
    if v_inserted is not null and p_state = 'confirmed' and (app.plan_cell(r, 'needs', 1000) is not null or app.plan_cell(r, 'engagement', 1000) is not null) then
      insert into public.stakeholder_assessment (id, org_id, project_id, stakeholder_id, attitude, needs, approach, origin_plan_version_id, assessed_by, assessed_at)
      values (app.uuidv7(), d.org_id, d.project_id, v_inserted, 'unknown', app.plan_cell(r, 'needs', 1000), app.plan_cell(r, 'engagement', 1000), v.id, v_by, v_at);
    end if;
  else
    v_text := app.plan_cell(r, 'what', 300);
    if v_text is null then return null; end if;
    select pa.id into v_party from public.party pa
    where pa.project_id = d.project_id and pa.name = btrim(coalesce(r->'cells'->>'audience', '')) order by pa.created_at, pa.id limit 1;
    -- The obligation it answers, when it cites one that is confirmed.
    select f.id, f.key, f.hash, left(x.value->>'label', 200) as label into v_obligation
    from jsonb_array_elements(coalesce(r->'refs', '[]')) x join app.confirmed_facts(d.project_id) f on f.id::text = x.value->>'id'
    where x.value->>'kind' = 'fact' and f.kind = 'obligation' limit 1;
    insert into public.communication_item (id, org_id, project_id, what, audience_party_id, audience_group, purpose, frequency, channel, owner_person_id,
      obligation_fact_id, obligation_fact_key, obligation_fact_hash, obligation_fact_label, state, origin, origin_plan_version_id, origin_plan_row,
      confirmed_by, confirmed_at, created_by)
    values (v_id, d.org_id, d.project_id, v_text, v_party, case when v_party is null then app.plan_cell(r, 'audience', 200) end,
      app.plan_cell(r, 'purpose', 600), app.plan_cell(r, 'frequency', 200), app.plan_cell(r, 'channel', 200), app.plan_person(d.project_id, r->'cells'->>'owner'),
      v_obligation.id, v_obligation.key, v_obligation.hash, v_obligation.label,
      p_state::register_state, 'plan', v.id, v_row, case when p_state = 'confirmed' then v_by end, v_at, v_by)
    returning id into v_inserted;
  end if;
  return v_inserted;
end $$;

-- The columns a plan row sets on its register row, as a proposed change would set them.
create function app.carry_over_columns(d public.plan_document, r jsonb) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_text text;
  v_party uuid;
begin
  if d.kind::text = 'risks' then
    v_text := btrim(coalesce(r->'cells'->>'risk', ''));
    return jsonb_build_object('title', left(v_text, 300), 'owner_person_id', app.plan_person(d.project_id, r->'cells'->>'owner'), 'fields', app.plan_risk_fields(r));
  elsif d.kind::text = 'stakeholders' then
    return jsonb_build_object('role', app.plan_cell(r, 'role', 200),
      'influence', case when r->'cells'->>'influence' in ('high', 'medium', 'low') then r->'cells'->>'influence' end);
  end if;
  select pa.id into v_party from public.party pa
  where pa.project_id = d.project_id and pa.name = btrim(coalesce(r->'cells'->>'audience', '')) order by pa.created_at, pa.id limit 1;
  return jsonb_build_object('what', app.plan_cell(r, 'what', 300), 'audience_party_id', v_party,
    'audience_group', case when v_party is null then app.plan_cell(r, 'audience', 200) end, 'purpose', app.plan_cell(r, 'purpose', 600),
    'frequency', app.plan_cell(r, 'frequency', 200), 'channel', app.plan_cell(r, 'channel', 200),
    'owner_person_id', app.plan_person(d.project_id, r->'cells'->>'owner'));
end $$;

-- A draft row that differs from the approved row with its id: a proposed change to the confirmed row,
-- holding only the columns that differ. One that does not differ adds nothing.
create function app.carry_over_change(d public.plan_document, appr public.plan_version, drft public.plan_version, a jsonb, r jsonb) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_table text := app.carry_over_table(d.kind::text);
  v_target uuid := app.carried_row(v_table, appr.id, left(a->>'id', 64));
  v_before jsonb := app.carry_over_columns(d, a);
  v_after jsonb := app.carry_over_columns(d, r);
  v_changes jsonb;
begin
  if v_target is null then return 0; end if;
  if d.kind::text = 'risks' and coalesce(v_after->>'title', '') = '' then return 0; end if;
  if d.kind::text = 'communication' and coalesce(v_after->>'what', '') = '' then return 0; end if;
  select coalesce(jsonb_object_agg(k, v_after->k), '{}') into v_changes
  from jsonb_object_keys(v_after) k where (v_after->k) is distinct from (v_before->k);
  if v_changes = '{}' then return 0; end if;
  insert into public.register_proposal (id, org_id, project_id, subject_table, subject_id, read_version, action, changes, refs, origin,
    origin_plan_version_id, origin_plan_row, created_by)
  values (app.uuidv7(), d.org_id, d.project_id, v_table, v_target, 1, 'change', v_changes,
    coalesce((select jsonb_agg(x.value) from jsonb_array_elements(coalesce(r->'refs', '[]')) with ordinality x(value, n) where n <= 12), '[]'),
    'plan', drft.id, left(r->>'id', 64), drft.created_by);
  return 1;
end $$;

-- An approved row the draft removed: a proposal to set its confirmed row aside.
create function app.carry_over_set_aside(d public.plan_document, appr public.plan_version, drft public.plan_version, a jsonb) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_table text := app.carry_over_table(d.kind::text);
  v_target uuid := app.carried_row(v_table, appr.id, left(a->>'id', 64));
begin
  if v_target is null then return 0; end if;
  insert into public.register_proposal (id, org_id, project_id, subject_table, subject_id, read_version, action, origin, origin_plan_version_id,
    origin_plan_row, created_by)
  values (app.uuidv7(), d.org_id, d.project_id, v_table, v_target, 1, 'set_aside', 'plan', drft.id, left(a->>'id', 64), drft.created_by);
  return 1;
end $$;

-- The responsibility matrix: one letter per row and person, the person mapped by the column's person
-- id. In the third state each letter the draft changed is a proposal, each one it added a draft and
-- each one it removed a proposal to set it aside.
create function app.carry_over_matrix(d public.plan_document, appr public.plan_version, drft public.plan_version) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_count integer := 0;
  cell record;
  v_old text;
  v_target uuid;
begin
  -- Every letter of the approved version, confirmed; then the draft's, by the state.
  for cell in select * from app.plan_letters(d, appr.id) loop
    v_count := v_count + app.insert_plan_letter(d, appr, cell.row_id, cell.activity, cell.person_id, cell.letter, 'confirmed');
  end loop;
  for cell in select * from app.plan_letters(d, drft.id) loop
    if appr.id is null then
      v_count := v_count + app.insert_plan_letter(d, drft, cell.row_id, cell.activity, cell.person_id, cell.letter, 'draft');
      continue;
    end if;
    select o.letter into v_old from app.plan_letters(d, appr.id) o where o.row_id = cell.row_id and o.person_id = cell.person_id limit 1;
    if not found then
      v_count := v_count + app.insert_plan_letter(d, drft, cell.row_id, cell.activity, cell.person_id, cell.letter, 'draft');
    elsif v_old <> cell.letter then
      select x.id into v_target from public.raci_assignment x
      where x.origin_plan_version_id = appr.id and x.origin_plan_row = cell.row_id and x.person_id = cell.person_id limit 1;
      if found then
        insert into public.register_proposal (id, org_id, project_id, subject_table, subject_id, read_version, action, changes, refs, origin,
          origin_plan_version_id, origin_plan_row, created_by)
        values (app.uuidv7(), d.org_id, d.project_id, 'raci_assignment', v_target, 1, 'change', jsonb_build_object('letter', cell.letter), cell.refs,
          'plan', drft.id, cell.row_id, drft.created_by);
        v_count := v_count + 1;
      end if;
    end if;
  end loop;
  -- A letter the draft removed, or a row it removed: a proposal to set the letter aside.
  if appr.id is not null and drft.id is not null then
    for cell in
      select o.* from app.plan_letters(d, appr.id) o
      where not exists (select 1 from app.plan_letters(d, drft.id) n where n.row_id = o.row_id and n.person_id = o.person_id)
    loop
      select x.id into v_target from public.raci_assignment x
      where x.origin_plan_version_id = appr.id and x.origin_plan_row = cell.row_id and x.person_id = cell.person_id limit 1;
      if found then
        insert into public.register_proposal (id, org_id, project_id, subject_table, subject_id, read_version, action, origin, origin_plan_version_id,
          origin_plan_row, created_by)
        values (app.uuidv7(), d.org_id, d.project_id, 'raci_assignment', v_target, 1, 'set_aside', 'plan', drft.id, cell.row_id, drft.created_by);
        v_count := v_count + 1;
      end if;
    end loop;
  end if;
  return v_count;
end $$;

-- The letters a matrix version holds: each row and column with a letter, the column's person if it
-- is a person of the project.
create function app.plan_letters(d public.plan_document, p_version uuid)
returns table (version_id uuid, row_id text, activity text, person_id uuid, letter text, refs jsonb)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select v.id, left(r.value->>'id', 64), r.value->>'activity', pe.id, c.value #>> '{}',
    coalesce((select jsonb_agg(x.value) from jsonb_array_elements(coalesce(r.value->'refs', '[]')) with ordinality x(value, n) where n <= 12), '[]')
  from public.plan_version v
  cross join lateral jsonb_array_elements(coalesce(v.content->'sections'->'matrix'->'rows', '[]')) r
  cross join lateral jsonb_each(coalesce(r.value->'cells', '{}')) c
  join lateral (
    select col.value->>'personId' as person from jsonb_array_elements(coalesce(v.content->'sections'->'matrix'->'columns', '[]')) col
    where col.value->>'id' = c.key limit 1) col on true
  join public.person pe on pe.project_id = d.project_id and pe.id::text = col.person
  where v.id = p_version and v.document_id = d.id and (c.value #>> '{}') in ('R', 'A', 'C', 'I') and btrim(coalesce(r.value->>'activity', '')) <> ''
$$;

-- One letter of a matrix version, as a confirmed letter or a draft. A letter that would repeat a live
-- one for the same subject and person adds nothing.
create function app.insert_plan_letter(d public.plan_document, v public.plan_version, p_row text, p_activity text, p_person uuid, p_letter text,
  p_state text) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  s record;
  v_by uuid := case when p_state = 'confirmed' then coalesce(v.approved_by, v.created_by) else v.created_by end;
  v_inserted uuid;
begin
  select * into s from app.plan_subject(d.project_id, p_activity) limit 1;
  insert into public.raci_assignment (id, org_id, project_id, subject_kind, deliverable_fact_id, deliverable_fact_key, deliverable_fact_hash,
    deliverable_fact_label, task_id, activity, person_id, letter, state, origin, origin_plan_version_id, origin_plan_row, confirmed_by, confirmed_at,
    created_by)
  values (app.uuidv7(), d.org_id, d.project_id, s.subject_kind, s.fact_id, substr(s.fact_key, length('deliverable:') + 1), s.fact_hash, s.fact_label,
    s.task_id, s.activity, p_person, p_letter, p_state::register_state, 'plan', v.id, p_row,
    case when p_state = 'confirmed' then v_by end, case when p_state = 'confirmed' then v.approved_at end, v_by)
  on conflict (project_id, subject_key, person_id) where state <> 'set_aside' do nothing
  returning id into v_inserted;
  return case when v_inserted is null then 0 else 1 end;
end $$;

-- Every plan of a project drawn from the registers. Returns how many rows and proposals it left.
create function app.carry_over_plans(p_project uuid) returns integer
language sql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
  select coalesce(sum(app.carry_over_plan(d.id)), 0)::integer
  from public.plan_document d
  where d.project_id = p_project and d.kind::text in ('stakeholders', 'responsibilities', 'risks', 'communication')
$$;

-- A plan drawn from a register gets its draft composed from the confirmed rows (docs/architecture.md
-- section 3.8.1): the draft it holds is replaced, as "Draft again" replaces a draft, and from then on
-- it is a composed version. `composed` is never written by the app role directly; this function is the
-- one way a draft becomes composed. The managers only, on a draft of one of the four plans. Returns
-- the version's new row version.
create function app.compose_plan_draft(p_version uuid, p_content jsonb, p_summary jsonb) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v record;
  v_version integer;
begin
  select pv.id, pv.project_id, pv.status, d.kind into v
  from public.plan_version pv join public.plan_document d on d.id = pv.document_id
  where pv.id = p_version and pv.org_id = app.org_id() for update of pv;
  if v.id is null or not app.manages_project(v.project_id) then raise exception 'version not found' using errcode = 'P0002'; end if;
  if v.kind::text not in ('stakeholders', 'responsibilities', 'risks', 'communication') then
    raise exception 'only a plan drawn from a register is composed' using errcode = '22023';
  end if;
  if v.status <> 'draft' then raise exception 'noLongerValid' using errcode = '22023'; end if;
  if p_content is null or jsonb_typeof(p_content) <> 'object' or p_summary is null or jsonb_typeof(p_summary) <> 'object' then
    raise exception 'a composed draft has its content' using errcode = '23514';
  end if;
  update public.plan_version set content = p_content, summary = p_summary, composed = true, run_id = null, updated_at = now(), version = version + 1
  where id = v.id
  returning version into v_version;
  return v_version;
end $$;

-- Readiness, with the registers' counts.

drop function app.readiness_evidence(uuid);

-- The evidence readiness is read from (docs/spaces-and-registers.md section 17): counts and approved
-- plans only, never the contract's words or a register's, for everyone who sees readiness. The
-- registers' counts are read from confirmed rows only, on the project's date: `p_today`, or the date
-- where the project is.
create function app.readiness_evidence(p uuid, p_today date default null) returns jsonb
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
      and o.status <> 'cancelled'),
  today as (
    select coalesce(p_today, (now() at time zone pr.time_zone)::date) as d from public.project pr where pr.id = p and pr.org_id = app.org_id()),
  -- People still on the project: an account that is still a member, or a person without an account.
  on_project as (
    select pe.id, pe.party_id from public.person pe
    where pe.project_id = p and (pe.user_id is null or exists (select 1 from public.project_member m where m.project_id = p and m.user_id = pe.user_id))),
  deliverables as (select f.id, 'deliverable:' || f.key as key from app.confirmed_facts(p) f where f.kind = 'deliverable'),
  risks as (select e.* from public.register_entry e where e.project_id = p and e.kind = 'risk' and e.state = 'confirmed'),
  requests as (
    select c.id, c.assess_by from public.change_request c
    where c.project_id = p and not exists (select 1 from public.decision dc where dc.change_request_id = c.id and dc.status = 'decided')),
  changes as (
    select o.status from public.outgoing o join public.decision dc on dc.id = o.decision_id
    where o.project_id = p and o.kind = 'change_request' and o.status <> 'cancelled' and dc.status = 'decided')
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
        + (select count(*) from events where status = 'sent')),
    'registers', jsonb_build_object(
      -- Parties of the project with people on them that have no confirmed stakeholder row.
      'partiesWithoutStakeholder', (
        select count(*) from public.party pa
        where pa.project_id = p and exists (select 1 from public.person pe where pe.party_id = pa.id)
          and not exists (select 1 from public.stakeholder s where s.party_id = pa.id and s.state = 'confirmed')),
      'deliverables', (select count(*) from deliverables),
      -- Confirmed deliverables without exactly one person on the project holding A.
      'deliverablesWithoutOneAccountable', (
        select count(*) from deliverables dl
        where (select count(distinct r.person_id) from public.raci_assignment r join on_project op on op.id = r.person_id
               where r.project_id = p and r.state = 'confirmed' and r.letter = 'A' and r.subject_kind = 'deliverable'
                 and (r.deliverable_fact_id = dl.id or r.subject_key = dl.key)) <> 1),
      'risks', (select count(*) from risks),
      -- An open risk with no owner on the project or no response needs attention, so it counts here.
      'openRisksWithoutOwnerOrResponse', (
        select count(*) from risks e
        where e.status = 'open' and (e.owner_person_id is null or e.owner_person_id not in (select id from on_project)
          or coalesce(btrim(e.fields->>'response'), '') = '')),
      'openRisksWithoutReviewDate', (select count(*) from risks e where e.status = 'open' and e.review_on is null),
      'openRisksPastReview', (select count(*) from risks e, today where e.status = 'open' and e.review_on < today.d),
      -- Other parties that no confirmed message with an owner reaches.
      'partiesNotReached', (
        select count(*) from public.party pa
        where pa.project_id = p and pa.kind not in ('internal', 'sponsor')
          and not exists (select 1 from public.communication_item ci where ci.audience_party_id = pa.id and ci.state = 'confirmed'
                            and ci.owner_person_id is not null)),
      'decisionsDecided', (select count(*) from public.decision dc where dc.project_id = p and dc.status = 'decided'),
      'decisionsOpenPastDate', (select count(*) from public.decision dc, today where dc.project_id = p and dc.status = 'open' and dc.decide_by < today.d),
      'changes', (select count(*) from changes),
      'changesSent', (select count(*) from changes where status = 'sent'),
      'requestsOpenPastDate', (select count(*) from requests rq, today where rq.assess_by < today.d),
      'requestsOpenWithoutDate', (select count(*) from requests where assess_by is null)))
  end
$$;

-- Deputy's drafting runs.

-- One run per set of evidence: a run queued, running or done for the same evidence is not asked again.
-- A run that failed leaves the evidence to be offered again.
create unique index job_draft_registers_key_idx on job (subject_id, (payload->>'key')) where kind = 'draft_registers' and status <> 'failed';

-- The project's drafting runs, the latest first, for either manager whoever asked for them: their
-- state and payload (ids, times and the evidence fingerprint only).
create function app.register_draft_runs(p_project uuid)
returns table (id uuid, status job_status, payload jsonb, created_at timestamptz, requested_by uuid)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select j.id, j.status, j.payload, j.created_at, j.requested_by from public.job j
  where j.kind = 'draft_registers' and j.subject_id = p_project and j.org_id = app.org_id() and app.manages_project(p_project)
  order by j.created_at desc, j.id desc
  limit 50
$$;

-- Carry over the plans of every project there is.
select app.carry_over_plans(p.id) from project p;

-- Privileges. The carry-over runs as the owner only.
revoke execute on all functions in schema app from public;
grant execute on function
  app.fold(text),
  app.arabic_light(text),
  app.jsonb_strings(jsonb),
  app.search_vector(text),
  app.search_query(text),
  app.search_memory(uuid, text),
  app.canonical_json(jsonb),
  app.fold_plain(text),
  app.fact_key(text, jsonb),
  app.fact_hash(text, jsonb),
  app.readiness_evidence(uuid, date),
  app.register_draft_runs(uuid),
  app.compose_plan_draft(uuid, jsonb, jsonb)
  to almodeer_app;
