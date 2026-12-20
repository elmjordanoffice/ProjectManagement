-- Phase 5c, the portfolio (docs/closure-and-portfolio.md section 6; docs/architecture.md sections 3.17
-- and 4.1; decisions E125 to E131): Organisation → Projects as the PMO's view of every project, in
-- counts and health, never anything private and nothing by person.
--
-- The organisation's owners, admins and portfolio leads read no task, check-in or register entry of a
-- project they hold no role on, so the server counts for them as the status pipeline does: in a
-- transaction of the project's manager, from the commitments built with no check-in given, the
-- confirmed register entries, the decision log, readiness and the budget's totals as the sponsor reads
-- them, and records the counts here through `app.record_portfolio_figures`. The leaders then read the
-- row through row-level security. The check below admits only fixed keys of whole numbers, 0 or more for
-- every count and signed for the budget's three amounts (credits may take a total below nought), so the
-- figures can hold nothing but counts and amounts in a currency's smallest unit, whatever the server
-- sends: no name, no title, no word. Beside them the row keeps one date, the day the project's
-- key date's milestone was done, which the portfolio draws as "Done {date}" against the contract date.
--
-- `app.project_status` now gives the leaders the likely finish date too (E127), as the sponsor's list
-- shows it; still no reasons, earliest or latest date, note or rule version.
--
-- The join of Phase 5's parts (migration 0111) adds the closure keys and `app.portfolio_benefits`,
-- which read the closure pack's and the benefits' tables of parts 5a and 5b.

-- The caller is an owner, admin or portfolio lead of the organisation they act in.
create function app.leads_organisation() returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select coalesce(app.org_role() in ('owner', 'admin', 'portfolio_lead'), false)
$$;

-- The keys a project's figures may hold, each a count or, for the budget's three totals as the sponsor
-- reads them (owner question 1), an amount in the currency's smallest unit. The join replaces this list
-- to add the closure keys.
create function app.portfolio_figure_keys() returns text[]
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select array[
    'commitmentsOpen', 'commitmentsDone', 'commitmentsOverdue', 'commitmentsLandLate', 'commitmentsBehind',
    'risksOpen', 'risksNeedAttention', 'risksPastReview', 'issuesOpen', 'issuesPastReview',
    'assumptionsOpen', 'assumptionsPastVerify', 'dependenciesOpen', 'dependenciesPastNeeded', 'lessonsConfirmed', 'entriesConfirmed',
    'decisionsOpen', 'decisionsPastDecideBy', 'readyNow', 'readyTotal',
    'budgetSpentMinor', 'budgetWorkDoneMinor', 'budgetForecastMinor']
$$;

-- Whether a figures object holds only the fixed keys, each a whole number, of 0 or more but for the
-- budget's three amounts, which are signed: no string, no fraction, no negative count, no nested object
-- or array, no null.
create function app.valid_portfolio_figures(f jsonb) returns boolean
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select coalesce(
    jsonb_typeof(f) = 'object'
    and octet_length(f::text) <= 4000
    and not exists (
      select 1 from jsonb_each(f) e
      where not (e.key = any(app.portfolio_figure_keys()))
         or jsonb_typeof(e.value) <> 'number'
         or ((e.value #>> '{}')::numeric < 0 and e.key not in ('budgetSpentMinor', 'budgetWorkDoneMinor', 'budgetForecastMinor'))
         or (e.value #>> '{}')::numeric <> trunc((e.value #>> '{}')::numeric)),
    false)
$$;

create table portfolio_figures (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  -- The project's day the figures were worked out for.
  computed_on date not null,
  figures jsonb not null check (app.valid_portfolio_figures(figures)),
  -- The day the milestone carrying the project's contract date was done, by the progress history; null while it is not.
  key_done_on date,
  -- The SHA-256 of what the figures were worked out from, so a read with nothing changed works nothing out again.
  evidence_key text not null check (evidence_key ~ '^[0-9a-f]{64}$'),
  worked_out_at timestamptz not null default now(),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  unique (project_id),
  check (key_done_on is null or key_done_on <= computed_on)
);

alter table portfolio_figures enable row level security;

-- The organisation's leaders read every project's row; the project's own managers read their project's,
-- as they already read everything counted. No one else, and no guest.
create policy portfolio_figures_select on portfolio_figures for select using (
  org_id = app.org_id() and app.org_role() <> 'guest' and (app.leads_organisation() or app.manages_project(project_id)));
grant select on portfolio_figures to almodeer_app;

-- Records a project's figures, replacing the row it had: only a manager of the project, which is how the
-- server acts when it works them out, as `app.record_status` is. A day before the row's is not recorded.
create function app.record_portfolio_figures(p_project uuid, p_day date, p_figures jsonb, p_fingerprint text, p_key_done_on date) returns boolean
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_org uuid;
  v_kept integer;
begin
  if not app.manages_project(p_project) then raise exception 'notAllowed' using errcode = '42501'; end if;
  if p_day is null or p_fingerprint is null or p_fingerprint !~ '^[0-9a-f]{64}$' or not app.valid_portfolio_figures(p_figures) or p_key_done_on > p_day then
    raise exception 'badFigures' using errcode = '22023';
  end if;
  select pr.org_id into v_org from public.project pr where pr.id = p_project;
  insert into public.portfolio_figures (id, org_id, project_id, computed_on, figures, key_done_on, evidence_key)
  values (app.uuidv7(), v_org, p_project, p_day, p_figures, p_key_done_on, p_fingerprint)
  on conflict (project_id) do update
    set computed_on = excluded.computed_on, figures = excluded.figures, key_done_on = excluded.key_done_on, evidence_key = excluded.evidence_key,
        worked_out_at = now()
    where public.portfolio_figures.computed_on <= excluded.computed_on;
  get diagnostics v_kept = row_count;
  return v_kept > 0;
end $$;

-- A digest of what has been recorded about a project: how many audit events it has and the newest, the
-- status pipeline's own snapshots apart, with its own row's version. Every write the status and the figures
-- read leaves an audit event (written by triggers or by the functions that write), so the portfolio keeps a
-- project's run under this digest and the day, and a read with nothing recorded since works nothing out
-- again (docs/closure-and-portfolio.md section 6.4). For the project's managers, as whom the run is made; an
-- opaque digest, never an event, an actor or a count.
create index audit_event_project_idx on audit_event(project_id, id);
create function app.project_changes(p uuid) returns text
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select md5(concat_ws(':',
    (select count(*) from public.audit_event e where e.project_id = p and e.subject_type <> 'status_snapshot'),
    (select e.id::text from public.audit_event e where e.project_id = p and e.subject_type <> 'status_snapshot' order by e.id desc limit 1),
    pr.version, pr.updated_at))
  from public.project pr where pr.id = p and pr.org_id = app.org_id() and app.manages_project(p)
$$;

revoke execute on function app.record_portfolio_figures(uuid, date, jsonb, text, date), app.project_changes(uuid) from public;
grant execute on function app.leads_organisation(), app.portfolio_figure_keys(), app.valid_portfolio_figures(jsonb),
  app.record_portfolio_figures(uuid, date, jsonb, text, date), app.project_changes(uuid) to almodeer_app;

-- The status as each reader reads it (migration 0026), now with the likely finish for the organisation's
-- leaders without a project role too (E127): their portfolio draws it against the contract date. Still
-- no snapshot id, earliest or latest date, reasons, rule version or note for them.
create or replace function app.project_status(p uuid)
returns table (snapshot_id uuid, status project_status, since_on date, updated_at timestamptz, likely_on date, earliest_on date, latest_on date,
  reasons jsonb, rule_version smallint, note_id uuid, note text, note_by uuid, note_by_name text, note_at timestamptz, note_status project_status)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  with who as (select app.status_reader(p) as r),
  s as (
    select x.* from public.status_snapshot x, who
    where x.project_id = p and x.org_id = app.org_id() and who.r is not null
    order by x.computed_at desc, x.id desc limit 1),
  n as (
    select sn.id, sn.body, sn.written_by, u.name, sn.written_at, ss.status as under
    from public.status_note sn
    join public.status_snapshot ss on ss.id = sn.snapshot_id
    join public.app_user u on u.id = sn.written_by, who
    where sn.project_id = p and sn.org_id = app.org_id() and who.r in ('manager', 'reader')
    order by sn.written_at desc, sn.id desc limit 1)
  select
    case when who.r <> 'leader' then s.id end, s.status, s.since_on, s.computed_at,
    s.likely_on,
    case when who.r <> 'leader' then s.earliest_on end,
    case when who.r <> 'leader' then s.latest_on end,
    case who.r
      when 'manager' then s.reasons
      when 'reader' then (select coalesce(jsonb_agg(x order by x->>'key'), '[]') from jsonb_array_elements(s.reasons) x where (x->>'counting')::boolean)
    end,
    case when who.r <> 'leader' then s.rule_version end,
    n.id, n.body, n.written_by, n.name, n.written_at, n.under
  from s cross join who left join n on true
$$;

select app.install_archive_guards();
