-- Step 3f-a, second part: how the work runs, the backlog, sprints, releases and the board
-- (docs/delivery-and-agile.md sections 5 to 9, 13 and 19 to 21; docs/architecture.md sections 3.14
-- and 4.1). Backlog items are rows of the plan with a kind (decision E47), so check-ins, comments,
-- links, files, history and commitments need nothing new.
--
-- A project's work runs in sprints once the project manager chooses Sprints or Mixed (migration 0043,
-- app.choose_approach): it then has one `agile_setup` row and its board's columns. Without that row it
-- reads as Step by step, whatever its approach column holds, and none of this step's rows exist on it.
--
-- Who may do what (enforced here and tested in test/agile.test.ts):
--   read how the work runs, the board, sprints,
--     releases, item history, the product
--     owner's answers and shares:            those app.sees_plan admits (managers, team members, the
--                                            sponsor); never a client or vendor representative, an
--                                            observer, or the organisation's leaders without a role
--   how the work runs:                       the project manager (app.set_agile_setup); the definition
--                                            of done also the team lead (app.set_definition_of_done)
--   add or edit an item's name, kind, epic
--     and criteria:                          the managers; the team lead and the product owner on our
--                                            side through app.save_backlog_item; any team member a bug
--   estimate, put in a sprint:               the managers; the team lead (app.estimate_item,
--                                            app.plan_item)
--   order the backlog:                       the managers, the team lead and the product owner on our
--                                            side (app.order_backlog); never a team member
--   order shared items among their places:   the client's product owner (app.order_shared)
--   move on the board:                       the managers and the team lead any item; a team member
--                                            their own (app.move_item)
--   columns and limits, sprints:             the managers and the team lead (app.runs_sprints)
--   start and close a sprint:                the same (app.start_sprint, app.close_sprint); cancel it the
--                                            project manager only (app.cancel_sprint)
--   releases:                                the managers; delivered by the project manager only, which
--                                            is step 3a's delivery of its milestone
--                                            (app.mark_release_delivered)
--   share with a party, stop sharing:        the project manager only (app.share_backlog,
--                                            app.unshare_backlog)
--   read what is shared:                     a client or vendor representative, only the items shared
--                                            with their party, through app.shared_backlog,
--                                            app.shared_releases and app.shared_setup; estimates and
--                                            points only the party's product owner
--   ask for something new:                   the client's product owner (app.client_request), as a
--                                            client request the managers then read
-- Item history (`item_state`) is written only by a trigger, and the product owner's answers
-- (`item_acceptance`) only by migration 0044's functions; both are only added to.
--
-- The project's day. Item history records the project's day from `app.today` when it is set for the
-- transaction, as the server must set it whenever it pins the day (ALMODEER_TODAY), and otherwise from
-- today in the project's time zone. A function that takes the project's day (`p_today`) sets `app.today`
-- from it, so the history it writes carries the same day.

create type task_kind as enum ('task', 'epic', 'story', 'bug');
create type sprint_state as enum ('planned', 'active', 'closed', 'cancelled');

-- The project's day, as the head of this file says.
create function app.project_day(p uuid) returns date
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select coalesce(nullif(current_setting('app.today', true), '')::date, (now() at time zone pr.time_zone)::date)
  from public.project pr where pr.id = p
$$;

-- A key that sorts between two others, in collation "C", so an item takes a place in the backlog's
-- order without renumbering the rest (fractional indexing over the digits 0-9 and a-z, never ending in
-- 0). `a` null means before everything, `b` null after everything. The key is taken next to the open
-- side, just after `a` when nothing bounds it above and just below `b` otherwise, because items are
-- added again and again at the same place (at the foot, or at the top of what is not in a sprint): the
-- keys then grow by one character every 35 or so, not every 5 as a midpoint would.
create function app.rank_between(a text, b text) returns text
language plpgsql immutable set search_path = pg_catalog, public, pg_temp as $$
declare
  digits constant text := '0123456789abcdefghijklmnopqrstuvwxyz';
  lo text := coalesce(a, '');
  hi text := b;
  bounded constant boolean := b is not null;
  prefix text := '';
  n integer;
  da integer;
  db integer;
begin
  if hi is not null and lo collate "C" >= hi collate "C" then
    raise exception 'a rank goes between a lower and a higher one' using errcode = '22023';
  end if;
  if hi is not null then
    n := 0;
    while n < length(hi) and coalesce(nullif(substr(lo, n + 1, 1), ''), '0') = substr(hi, n + 1, 1) loop
      n := n + 1;
    end loop;
    prefix := left(hi, n);
    lo := substr(lo, n + 1);
    hi := substr(hi, n + 1);
  end if;
  loop
    da := case when lo = '' then 0 else strpos(digits, left(lo, 1)) - 1 end;
    db := case when hi is null then 36 else strpos(digits, left(hi, 1)) - 1 end;
    if db - da > 1 then
      return prefix || substr(digits, (case when bounded then db - 1 else da + 1 end) + 1, 1);
    end if;
    if hi is not null and length(hi) > 1 then
      return prefix || left(hi, 1);
    end if;
    prefix := prefix || substr(digits, da + 1, 1);
    lo := substr(lo, 2);
    hi := null;
  end loop;
end $$;

-- How the work runs (section 5.4): one row per project whose work runs in sprints. The product owner
-- and the team lead are responsibilities on top of a project role (decision E49), not roles. The
-- definition of done is up to 12 lines. Continuous flow waits for 3f-b (agile_setup_cadence_3fa).
create table agile_setup (
  project_id uuid primary key,
  org_id uuid not null,
  cadence text not null default 'sprints' check (cadence in ('sprints', 'flow')),
  sprint_weeks smallint not null default 2 check (sprint_weeks between 1 and 4),
  estimates text not null default 'points' check (estimates in ('points', 'items')),
  client_part text not null default 'our_side' check (client_part in ('our_side', 'with_client')),
  product_owner_id uuid,
  team_lead_id uuid,
  definition_of_done jsonb not null default '[]' check (app.valid_lines(definition_of_done, 12, 200)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, product_owner_id) references person(project_id, id) on delete set null (product_owner_id),
  foreign key (project_id, team_lead_id) references person(project_id, id) on delete set null (team_lead_id),
  constraint agile_setup_cadence_3fa check (cadence = 'sprints')
);

-- The board's columns (section 9.1): 2 to 8, the first not started, the last done, one of each
-- category. A column's name is the team's, or one of the four preset names the app shows in the
-- reader's language until the team renames it. Its limit is soft (decision E51): nothing refuses a
-- move past it.
create table board_column (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  position smallint not null check (position between 0 and 99),
  name text check (name is null or length(btrim(name)) between 1 and 40),
  preset text check (preset in ('to_do', 'in_progress', 'in_review', 'done')),
  category task_status not null,
  item_limit smallint check (item_limit between 1 and 99),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  unique (org_id, id),
  unique (project_id, id),
  constraint board_column_position unique (project_id, position) deferrable initially deferred,
  check (name is not null or preset is not null)
);

-- A sprint (section 7.1): its number in the project, its name (none means "Sprint {n}" in the reader's
-- language), its goal, its days, the phase it sits in on a Mixed project, and its state. Starting it
-- records what was planned and closing it what was done, each as the items, their points and how many
-- had no estimate, so the charts choose points or items as decision E48 says. Sprints that are not
-- cancelled never overlap, and one at most is active (decision E50).
create table sprint (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  number smallint not null check (number between 1 and 999),
  name text check (name is null or length(btrim(name)) between 1 and 80),
  goal text check (goal is null or length(btrim(goal)) between 1 and 300),
  starts_on date not null,
  ends_on date not null,
  phase_id uuid,
  state sprint_state not null default 'planned',
  started_by uuid references app_user(id),
  started_at timestamptz,
  started_on date,
  planned_items integer check (planned_items >= 0),
  planned_points numeric(7, 1) check (planned_points >= 0),
  planned_unestimated integer check (planned_unestimated >= 0),
  closed_by uuid references app_user(id),
  closed_at timestamptz,
  closed_on date,
  done_items integer check (done_items >= 0),
  done_points numeric(7, 1) check (done_points >= 0),
  done_unestimated integer check (done_unestimated >= 0),
  cancelled_by uuid references app_user(id),
  cancelled_at timestamptz,
  cancel_reason text check (length(btrim(cancel_reason)) between 1 and 500),
  created_by uuid not null references app_user(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, phase_id) references plan_task(project_id, id) on delete set null (phase_id),
  unique (org_id, id),
  unique (project_id, id),
  unique (project_id, number),
  check (ends_on >= starts_on and ends_on - starts_on <= 31),
  check ((started_at is null) = (started_on is null) and (started_at is null) = (started_by is null)
    and (started_at is null) = (planned_items is null) and (started_at is null) = (planned_points is null)
    and (started_at is null) = (planned_unestimated is null)),
  check ((closed_at is null) = (closed_on is null) and (closed_at is null) = (closed_by is null)
    and (closed_at is null) = (done_items is null) and (closed_at is null) = (done_points is null) and (closed_at is null) = (done_unestimated is null)),
  check ((cancelled_at is null) = (cancelled_by is null) and (cancelled_at is null) = (cancel_reason is null)),
  check (case state
    when 'planned' then started_at is null and closed_at is null and cancelled_at is null
    when 'active' then started_at is not null and closed_at is null and cancelled_at is null
    when 'closed' then started_at is not null and closed_at is not null and cancelled_at is null
    when 'cancelled' then closed_at is null and cancelled_at is not null end)
);
create unique index sprint_one_active_idx on sprint(project_id) where state = 'active';

-- A release (section 8.1): its number, its name (none means "Release {n}" in the reader's language),
-- the milestone it delivers (a milestone of the project, delivered by one release at most), its
-- planned date and its delivery, which only app.mark_release_delivered records.
create table release (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  number smallint not null check (number between 1 and 999),
  name text check (name is null or length(btrim(name)) between 1 and 80),
  milestone_id uuid,
  planned_on date,
  delivered_on date,
  delivered_by uuid references app_user(id),
  delivered_at timestamptz,
  created_by uuid not null references app_user(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, milestone_id) references plan_task(project_id, id) on delete set null (milestone_id),
  unique (org_id, id),
  unique (project_id, id),
  unique (project_id, number),
  unique (milestone_id),
  check ((delivered_on is null) = (delivered_at is null) and (delivered_at is null) = (delivered_by is null))
);

-- Backlog items as rows of the plan (section 6.1): the kind; a phase of a Mixed project that runs in
-- sprints, with its planned sprints; the sprint and the release; the team's estimate, in points with
-- one decimal; the place in the backlog's order (a key in collation "C", unique in the project); the
-- column on the board; and the acceptance criteria. A row of the backlog has a place; an epic, a
-- phase, a step-by-step task, a milestone and a sub-task have none.
alter table plan_task
  add column kind task_kind not null default 'task',
  add column in_sprints boolean not null default false,
  add column planned_sprints smallint check (planned_sprints between 1 and 52),
  add column sprint_id uuid,
  add column release_id uuid,
  add column estimate numeric(4, 1) check (estimate between 0 and 100),
  add column backlog_rank text collate "C" check (length(backlog_rank) between 1 and 1000 and backlog_rank ~ '^[0-9a-z]*[1-9a-z]$'),
  add column board_column_id uuid,
  add column criteria jsonb not null default '[]' check (app.valid_lines(criteria, 12, 300)),
  add foreign key (project_id, sprint_id) references sprint(project_id, id) on delete set null (sprint_id),
  add foreign key (project_id, release_id) references release(project_id, id) on delete set null (release_id),
  add foreign key (project_id, board_column_id) references board_column(project_id, id),
  add constraint plan_task_in_sprints check ((planned_sprints is not null) = in_sprints and (not in_sprints or (parent_id is null and kind = 'task'))),
  add constraint plan_task_epic check (kind <> 'epic' or (sprint_id is null and estimate is null and board_column_id is null and backlog_rank is null)),
  add constraint plan_task_backlog_item check (backlog_rank is not null or (sprint_id is null and board_column_id is null)),
  add constraint plan_task_rank_unique unique (project_id, backlog_rank) deferrable initially immediate;
create index plan_task_sprint_idx on plan_task(sprint_id) where sprint_id is not null;
create index plan_task_release_idx on plan_task(release_id) where release_id is not null;

-- Each change of a backlog item's kind, sprint, release, column, status or estimate, with the project's
-- day (section 6.1). The charts are drawn from it, so they show what happened and never what someone
-- later typed. Written only by app.record_item_state; only added to. `cause` says whether a person
-- changed the item, a sprint's close or cancelling moved it, or deleted work was put back.
create table item_state (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  task_id uuid not null,
  on_day date not null,
  at timestamptz not null default now(),
  cause text not null default 'change' check (cause in ('change', 'close', 'cancel', 'restore')),
  in_backlog boolean not null,
  kind task_kind not null,
  sprint_id uuid,
  release_id uuid,
  board_column_id uuid,
  status task_status not null,
  estimate numeric(4, 1),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, task_id) references plan_task(project_id, id) on delete cascade,
  unique (org_id, id)
);
create index item_state_task_idx on item_state(project_id, task_id, at);
create index item_state_sprint_idx on item_state(sprint_id) where sprint_id is not null;

-- What the project manager shared with a party (section 13.2): an item, an epic (its items, now and
-- later) or a release (its items, now and later), with who shared it and when, and who stopped and
-- when. Written only by app.share_backlog and app.unshare_backlog.
create table backlog_share (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  party_id uuid not null,
  subject text not null check (subject in ('item', 'epic', 'release')),
  task_id uuid,
  release_id uuid,
  shared_by uuid not null references app_user(id),
  shared_at timestamptz not null default now(),
  stopped_by uuid references app_user(id),
  stopped_at timestamptz,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, party_id) references party(project_id, id) on delete cascade,
  foreign key (project_id, task_id) references plan_task(project_id, id) on delete cascade,
  foreign key (project_id, release_id) references release(project_id, id) on delete cascade,
  unique (org_id, id),
  check ((subject = 'release') = (release_id is not null) and (subject = 'release') = (task_id is null)),
  check ((stopped_by is null) = (stopped_at is null))
);
create unique index backlog_share_live_idx on backlog_share(party_id, coalesce(task_id, release_id)) where stopped_at is null;
create index backlog_share_project_idx on backlog_share(project_id, party_id);

-- The product owner's answer on a done item (section 8.2): accepted, or returned with a reason, with
-- the product owner who answered, who recorded it, the evidence (in the app, or recorded by a manager
-- for a client's product owner as said in the review, by email or by letter), the review it was given
-- in (migration 0044 adds the link) and the project's day. Only added to, through app.accept_item and
-- app.record_item_acceptance (migration 0044). Minutes wait for step 3e (item_acceptance_evidence_3f).
create table item_acceptance (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  task_id uuid not null,
  outcome text not null check (outcome in ('accepted', 'returned')),
  reason text check (reason is null or length(btrim(reason)) between 1 and 500),
  product_owner_id uuid not null,
  recorded_by uuid not null references app_user(id),
  evidence text not null check (evidence in ('in_app', 'said_in_review', 'email', 'letter', 'minutes')),
  note text check (note is null or length(btrim(note)) between 1 and 500),
  review_id uuid,
  on_day date not null,
  at timestamptz not null default now(),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, task_id) references plan_task(project_id, id) on delete cascade,
  foreign key (project_id, product_owner_id) references person(project_id, id),
  unique (org_id, id),
  check (outcome <> 'returned' or reason is not null),
  check (evidence <> 'in_app' or note is null),
  constraint item_acceptance_evidence_3f check (evidence <> 'minutes')
);
create index item_acceptance_task_idx on item_acceptance(task_id, at desc);

-- Helpers.

-- Whether the current person runs the sprints (decision E49): a manager, or the team lead named in how
-- the work runs, who is a team member of our organisation.
create function app.runs_sprints(p uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select coalesce(app.manages_project(p) or (
    app.org_role() <> 'guest' and app.project_role(p) = 'team'
    and exists (select 1 from public.agile_setup s where s.project_id = p and app.is_me(s.team_lead_id))), false)
$$;

-- Whether the current person is the project's product owner: one on our side, or a client
-- representative while the client takes part in the sprints.
create function app.is_product_owner(p uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select coalesce(app.can_see_project(p) and exists (
    select 1 from public.agile_setup s
    where s.project_id = p and app.is_me(s.product_owner_id)
      and (app.org_role() <> 'guest' or (s.client_part = 'with_client' and app.project_role(p) = 'client_rep'))), false)
$$;

-- Whether the work of a project the caller can see runs in sprints, whatever else they may read of it:
-- the checks on its rows answer the same to a writer the rules then refuse.
create function app.works_in_sprints(p uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select app.can_see_project(p) and exists (select 1 from public.agile_setup a where a.project_id = p and a.cadence = 'sprints')
$$;

-- Whether a person may be the product owner: someone on our side with an account who manages the
-- project or is on its team, or, while the client takes part, a client representative with an account.
create function app.valid_product_owner(p uuid, p_person uuid, p_client_part text) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select exists (
    select 1 from public.person pe
    join public.party pa on pa.id = pe.party_id
    join public.project_member pm on pm.project_id = pe.project_id and pm.user_id = pe.user_id
    where pe.id = p_person and pe.project_id = p
      and ((pa.kind in ('internal', 'sponsor') and pm.role in ('manager', 'co_manager', 'team'))
           or (p_client_part = 'with_client' and pa.kind = 'client' and pm.role = 'client_rep')))
$$;

-- Whether a person may lead the team: someone on our side with an account who is a team member, the
-- co-manager or the project manager.
create function app.valid_team_lead(p uuid, p_person uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select exists (
    select 1 from public.person pe
    join public.party pa on pa.id = pe.party_id
    join public.project_member pm on pm.project_id = pe.project_id and pm.user_id = pe.user_id
    join public.membership m on m.org_id = pm.org_id and m.user_id = pm.user_id
    where pe.id = p_person and pe.project_id = p and pa.kind in ('internal', 'sponsor')
      and pm.role in ('manager', 'co_manager', 'team') and m.role <> 'guest')
$$;

-- The column an item at a status stands in: the first column of its category, and for done the last.
create function app.column_for(p uuid, p_status task_status) returns uuid
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select c.id from public.board_column c
  where c.project_id = p and c.category = p_status and app.can_see_project(p)
  order by case when p_status = 'done' then -c.position else c.position end
  limit 1
$$;

-- Whether a row of the plan has a row that runs in sprints above it.
create function app.under_sprint_phase(p_task uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  with recursive up(id, parent_id, in_sprints, depth) as (
    select t.id, t.parent_id, t.in_sprints, 0 from public.plan_task t where t.id = p_task
    union all
    select t.id, t.parent_id, t.in_sprints, u.depth + 1 from up u join public.plan_task t on t.id = u.parent_id where u.depth < 200)
  select coalesce(bool_or(up.in_sprints), false) from up
  where app.can_see_project((select t.project_id from public.plan_task t where t.id = p_task))
$$;

-- The items shared with a party: through an active share of the item, of its epic or of its release.
-- A client party's shares count only while the client takes part in the sprints.
create function app.shared_task_ids(p uuid, p_party uuid) returns setof uuid
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select t.id from public.plan_task t
  where t.project_id = p and t.backlog_rank is not null
    and exists (
      select 1 from public.backlog_share s
      where s.project_id = p and s.party_id = p_party and s.stopped_at is null
        and ((s.subject = 'item' and s.task_id = t.id) or (s.subject = 'epic' and s.task_id = t.parent_id)
             or (s.subject = 'release' and s.release_id = t.release_id)))
    and exists (
      select 1 from public.party pa join public.agile_setup a on a.project_id = pa.project_id
      where pa.id = p_party and (pa.kind <> 'client' or a.client_part = 'with_client'))
$$;

-- The party a client or vendor representative reads shared items for: theirs, on a project whose work
-- runs in sprints; null for everyone else.
create function app.reading_party(p uuid) returns uuid
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select app.guest_party(p)
  where app.project_role(p) in ('client_rep', 'vendor_rep') and exists (select 1 from public.agile_setup a where a.project_id = p)
$$;

-- The rows of the plan as backlog items (section 6.1). Before a row is written:
--   * on a project whose work does not run in sprints, it is a task with nothing of this step
--     (plan_task_kind_3f);
--   * an epic sits at the top, or in a phase that runs in sprints, and has no sprint, estimate, column
--     or place; on a Mixed project, epics, stories and bugs exist only under a phase that runs in
--     sprints (plan_task_kind_3f); a story or a bug sits at the top on a Sprints project, under an
--     epic or in a phase that runs in sprints, and takes a working day or more;
--   * a phase is marked as running in sprints, or unmarked, only while it holds nothing;
--   * a backlog item is a story or a bug, or a task of a working day or more at the top of a Sprints
--     project, under an epic or in a phase that runs in sprints. It takes a place at the foot of the
--     backlog when it has none (or when its place is taken, as when deleted work is put back), and a
--     column: moving it to a column sets its status to the column's category, at 100% when done and 0%
--     when not started; a change of its status moves it to the first column of the new category, or
--     the last for done. A sprint, a release and an estimate belong to backlog items only;
--   * an item joins or leaves only a planned or active sprint, and leaves a closed sprint only at its
--     close, through the database's own functions;
--   * a milestone a release delivers stays a milestone.
-- Runs as the writer, so the database's own functions (which run as the table's owner) may move items
-- out of a sprint they close or cancel, and put deleted work back.
create function app.shape_plan_item() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
declare
  v_owner boolean := current_user = (select pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid = tg_relid);
  s public.agile_setup;
  v_approach delivery_approach;
  v_par_kind task_kind;
  v_par_in boolean := false;
  v_item boolean;
  v_col public.board_column;
  v_state sprint_state;
begin
  if tg_op = 'UPDATE'
     and (new.kind, new.parent_id, new.in_sprints, new.planned_sprints, new.duration, new.sprint_id, new.release_id, new.estimate,
          new.backlog_rank, new.board_column_id, new.status)
     is not distinct from (old.kind, old.parent_id, old.in_sprints, old.planned_sprints, old.duration, old.sprint_id, old.release_id, old.estimate,
          old.backlog_rank, old.board_column_id, old.status) then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.duration = 0 and new.duration <> 0 and exists (select 1 from public.release r where r.milestone_id = new.id) then
    raise exception 'releaseMilestone' using errcode = '22023', detail = 'A milestone a release delivers stays a milestone.';
  end if;
  select * into s from public.agile_setup where project_id = new.project_id;
  if s.project_id is null then
    if new.kind <> 'task' or new.in_sprints or new.sprint_id is not null or new.release_id is not null or new.estimate is not null
       or new.backlog_rank is not null or new.board_column_id is not null then
      raise exception 'plan_task_kind_3f' using errcode = '23514', detail = 'Backlog items exist only on a project whose work runs in sprints.';
    end if;
    return new;
  end if;
  select pr.approach into v_approach from public.project pr where pr.id = new.project_id;
  if new.parent_id is not null then
    select t.kind, t.in_sprints into v_par_kind, v_par_in from public.plan_task t where t.id = new.parent_id;
  end if;

  -- A phase runs in sprints only on a Mixed or Sprints project, and is marked or unmarked while empty.
  if new.in_sprints is distinct from (case when tg_op = 'UPDATE' then old.in_sprints else false end)
     and tg_op = 'UPDATE' and exists (select 1 from public.plan_task c where c.parent_id = new.id) then
    raise exception 'phaseNotEmpty' using errcode = '22023', detail = 'A phase is marked as running in sprints while it holds nothing.';
  end if;

  if new.kind = 'epic' then
    if new.sprint_id is not null or new.estimate is not null or new.release_id is not null then
      raise exception 'plan_task_kind_3f' using errcode = '23514', detail = 'An epic has no sprint, release or estimate of its own.';
    end if;
    if new.parent_id is not null and not v_par_in then
      raise exception 'plan_task_kind_3f' using errcode = '23514', detail = 'An epic sits at the top, or in a phase that runs in sprints.';
    end if;
    if v_approach = 'hybrid' and new.parent_id is null then
      raise exception 'plan_task_kind_3f' using errcode = '23514', detail = 'On a Mixed project an epic sits in a phase that runs in sprints.';
    end if;
  elsif new.kind in ('story', 'bug') then
    if new.duration = 0 then
      raise exception 'plan_task_kind_3f' using errcode = '23514', detail = 'A story or a bug is not a milestone.';
    end if;
    if not (new.parent_id is null and v_approach = 'agile') and not (v_par_kind = 'epic' or v_par_in) then
      raise exception 'plan_task_kind_3f' using errcode = '23514', detail = 'A story or a bug sits at the top of a Sprints project, under an epic or in a phase that runs in sprints.';
    end if;
    if v_approach = 'hybrid' and not app.under_sprint_phase(new.parent_id) then
      raise exception 'plan_task_kind_3f' using errcode = '23514', detail = 'On a Mixed project a story or a bug sits under a phase that runs in sprints.';
    end if;
  end if;

  v_item := not new.in_sprints and new.kind <> 'epic' and new.duration > 0
    and ((new.parent_id is null and v_approach = 'agile') or v_par_kind is not distinct from 'epic' or v_par_in);
  if not v_item then
    if new.sprint_id is not null or new.release_id is not null or new.estimate is not null then
      raise exception 'notAnItem' using errcode = '22023', detail = 'A sprint, a release and an estimate belong to backlog items.';
    end if;
    new.backlog_rank := null;
    new.board_column_id := null;
    return new;
  end if;

  -- Its place: at the foot when it has none, or when another item holds it.
  if new.backlog_rank is null
     or (tg_op = 'INSERT' and exists (select 1 from public.plan_task t where t.project_id = new.project_id and t.backlog_rank = new.backlog_rank)) then
    perform pg_advisory_xact_lock(hashtextextended(new.project_id::text || 'backlog_rank', 0));
    if new.backlog_rank is null then
      new.backlog_rank := app.rank_between((select max(t.backlog_rank) from public.plan_task t where t.project_id = new.project_id and t.id <> new.id), null);
    else
      new.backlog_rank := app.rank_between(new.backlog_rank,
        (select min(t.backlog_rank) from public.plan_task t where t.project_id = new.project_id and t.backlog_rank > new.backlog_rank));
    end if;
  end if;

  -- Its sprint: joined or left only while planned or active, and a closed sprint is left only at its close.
  if new.sprint_id is distinct from (case when tg_op = 'UPDATE' then old.sprint_id end) and not v_owner then
    if new.sprint_id is not null then
      select x.state into v_state from public.sprint x where x.id = new.sprint_id;
      if v_state not in ('planned', 'active') then raise exception 'sprintNotOpen' using errcode = '22023'; end if;
    end if;
    if tg_op = 'UPDATE' and old.sprint_id is not null then
      select x.state into v_state from public.sprint x where x.id = old.sprint_id;
      if v_state not in ('planned', 'active') then raise exception 'sprintNotOpen' using errcode = '22023'; end if;
    end if;
  end if;

  -- Its column and its status, kept in step.
  if new.board_column_id is not null
     and (tg_op = 'INSERT' or new.board_column_id is distinct from old.board_column_id) then
    select * into v_col from public.board_column c where c.id = new.board_column_id and c.project_id = new.project_id;
    if v_col.id is null then raise exception 'column not found' using errcode = 'P0002'; end if;
    new.status := v_col.category;
    new.percent_complete := case v_col.category when 'done' then 100 when 'not_started' then 0
      else greatest(1, least(99, coalesce(case when tg_op = 'UPDATE' then old.percent_complete end, new.percent_complete))) end;
  elsif new.board_column_id is null
     or new.status is distinct from (select c.category from public.board_column c where c.id = new.board_column_id) then
    new.board_column_id := app.column_for(new.project_id, new.status);
  end if;
  return new;
end $$;
create trigger plan_task_backlog before insert or update on plan_task for each row execute function app.shape_plan_item();

-- Records a backlog item's state after each change of its kind, sprint, release, column, status or
-- estimate, or when it joins or leaves the backlog, with the project's day.
create function app.record_item_state() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if new.backlog_rank is null and (tg_op = 'INSERT' or old.backlog_rank is null) then return null; end if;
  if tg_op = 'UPDATE'
     and (new.kind, new.sprint_id, new.release_id, new.board_column_id, new.status, new.estimate, new.backlog_rank is null)
     is not distinct from (old.kind, old.sprint_id, old.release_id, old.board_column_id, old.status, old.estimate, old.backlog_rank is null) then
    return null;
  end if;
  insert into public.item_state (id, org_id, project_id, task_id, on_day, cause, in_backlog, kind, sprint_id, release_id, board_column_id, status, estimate)
  values (app.uuidv7(), new.org_id, new.project_id, new.id, app.project_day(new.project_id),
    coalesce(nullif(current_setting('app.item_cause', true), ''), 'change'), new.backlog_rank is not null, new.kind, new.sprint_id, new.release_id,
    new.board_column_id, new.status, new.estimate);
  return null;
end $$;
create trigger plan_task_item_state after insert or update on plan_task for each row execute function app.record_item_state();

-- Rows that are only added. A project removed takes them with it, and so does its task when it is
-- deleted (app.delete_tasks keeps them to put back).
create function app.append_only_item() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
begin
  if tg_op = 'DELETE' and (not exists (select 1 from public.project p where p.id = old.project_id)
                           or not exists (select 1 from public.plan_task t where t.id = old.task_id)) then
    return old;
  end if;
  raise exception '% rows are only added', tg_table_name using errcode = '42501';
end $$;
create trigger item_state_append_only before update or delete on item_state for each row execute function app.append_only_item();
create trigger item_acceptance_append_only before update or delete on item_acceptance for each row execute function app.append_only_item();

-- How the work runs: the product owner and the team lead as section 5.4 sets.
create function app.check_agile_setup() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
begin
  if new.product_owner_id is not null
     and (tg_op = 'INSERT' or (new.product_owner_id, new.client_part) is distinct from (old.product_owner_id, old.client_part))
     and not app.valid_product_owner(new.project_id, new.product_owner_id, new.client_part) then
    raise exception 'productOwner' using errcode = '22023';
  end if;
  if new.team_lead_id is not null and (tg_op = 'INSERT' or new.team_lead_id is distinct from old.team_lead_id)
     and not app.valid_team_lead(new.project_id, new.team_lead_id) then
    raise exception 'teamLead' using errcode = '22023';
  end if;
  return new;
end $$;
create trigger agile_setup_check before insert or update on agile_setup for each row execute function app.check_agile_setup();
create trigger agile_setup_version before insert or update on agile_setup for each row execute function app.bump_version();

-- The board's shape, checked when the transaction ends, so columns are added, moved and removed in any
-- order: 2 to 8 columns while the work runs in sprints, the first not started, the last done, one in
-- progress; none otherwise.
create function app.check_board() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_project uuid := coalesce(new.project_id, old.project_id);
  v_cols task_status[];
begin
  if not exists (select 1 from public.project p where p.id = v_project) then return null; end if;
  select array_agg(c.category order by c.position) into v_cols from public.board_column c where c.project_id = v_project;
  if not exists (select 1 from public.agile_setup a where a.project_id = v_project) then
    if v_cols is not null then raise exception 'boardShape' using errcode = '23514', detail = 'Only a project whose work runs in sprints has a board.'; end if;
    return null;
  end if;
  if v_cols is null or cardinality(v_cols) not between 2 and 8 or v_cols[1] <> 'not_started' or v_cols[cardinality(v_cols)] <> 'done'
     or not ('in_progress' = any (v_cols)) then
    raise exception 'boardShape' using errcode = '23514', detail = 'A board has 2 to 8 columns: the first not started, the last done, one in progress.';
  end if;
  return null;
end $$;
create constraint trigger board_column_shape after insert or update or delete on board_column deferrable initially deferred
  for each row execute function app.check_board();
create constraint trigger agile_setup_board after insert or delete on agile_setup deferrable initially deferred
  for each row execute function app.check_board();

-- A column holding items keeps its category, so their status stays in step with it.
create function app.check_board_column() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
begin
  if new.category is distinct from old.category and exists (select 1 from public.plan_task t where t.board_column_id = new.id) then
    raise exception 'columnHoldsItems' using errcode = '22023';
  end if;
  return new;
end $$;
create trigger board_column_check before update on board_column for each row execute function app.check_board_column();
create trigger board_column_version before insert or update on board_column for each row execute function app.bump_version();

-- A sprint as section 7.1 sets: on a project whose work runs in sprints; numbered in order; planned
-- when added; its state, start, close and counts written only by the database's own functions; its
-- days and phase fixed once it starts; in a phase that runs in sprints; never overlapping another sprint
-- that is not cancelled. Runs as the writer, so the database's own functions keep what they set.
create function app.check_sprint() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
declare
  v_owner boolean := current_user = (select pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid = tg_relid);
begin
  if tg_op = 'INSERT' then
    if not app.works_in_sprints(new.project_id) then
      raise exception 'noSprints' using errcode = '22023', detail = 'Sprints belong to a project whose work runs in sprints.';
    end if;
    if not v_owner then
      if new.state <> 'planned' or new.started_at is not null or new.closed_at is not null or new.cancelled_at is not null then
        raise exception 'a sprint starts planned' using errcode = '23514';
      end if;
      new.created_by := app.user_id();
    end if;
    perform pg_advisory_xact_lock(hashtextextended(new.project_id::text || 'sprint', 0));
    if new.number is null then
      select coalesce(max(x.number), 0) + 1 into new.number from public.sprint x where x.project_id = new.project_id;
    end if;
  elsif not v_owner then
    if (new.state, new.started_by, new.started_at, new.started_on, new.planned_items, new.planned_points, new.planned_unestimated,
        new.closed_by, new.closed_at, new.closed_on, new.done_items, new.done_points, new.done_unestimated,
        new.cancelled_by, new.cancelled_at, new.cancel_reason, new.number, new.created_by)
       is distinct from (old.state, old.started_by, old.started_at, old.started_on, old.planned_items, old.planned_points, old.planned_unestimated,
        old.closed_by, old.closed_at, old.closed_on, old.done_items, old.done_points, old.done_unestimated,
        old.cancelled_by, old.cancelled_at, old.cancel_reason, old.number, old.created_by) then
      raise exception 'a sprint is started, closed and cancelled through its own steps' using errcode = '42501';
    end if;
    if old.state <> 'planned' and (new.starts_on, new.ends_on, new.phase_id) is distinct from (old.starts_on, old.ends_on, old.phase_id) then
      raise exception 'sprintDatesFixed' using errcode = '22023', detail = 'A sprint keeps its days once it starts.';
    end if;
  end if;
  if new.phase_id is not null and (tg_op = 'INSERT' or new.phase_id is distinct from old.phase_id)
     and not exists (select 1 from public.plan_task t where t.id = new.phase_id and t.project_id = new.project_id and t.in_sprints) then
    raise exception 'notASprintPhase' using errcode = '22023';
  end if;
  if new.state <> 'cancelled'
     and (tg_op = 'INSERT' or (new.starts_on, new.ends_on, new.state) is distinct from (old.starts_on, old.ends_on, old.state)) then
    perform pg_advisory_xact_lock(hashtextextended(new.project_id::text || 'sprint', 0));
    if exists (select 1 from public.sprint x
               where x.project_id = new.project_id and x.id <> new.id and x.state <> 'cancelled'
                 and daterange(x.starts_on, x.ends_on, '[]') && daterange(new.starts_on, new.ends_on, '[]')) then
      raise exception 'sprintsOverlap' using errcode = '22023';
    end if;
  end if;
  return new;
end $$;
create trigger sprint_check before insert or update on sprint for each row execute function app.check_sprint();
create trigger sprint_version before insert or update on sprint for each row execute function app.bump_version();

-- A release as section 8.1 sets: on a project whose work runs in sprints; numbered in order; tied to a
-- milestone of the project; delivered only through app.mark_release_delivered. Runs as the writer.
create function app.check_release() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
declare
  v_owner boolean := current_user = (select pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid = tg_relid);
begin
  if tg_op = 'INSERT' then
    if not app.works_in_sprints(new.project_id) then
      raise exception 'noSprints' using errcode = '22023', detail = 'Releases belong to a project whose work runs in sprints.';
    end if;
    if not v_owner then
      if new.delivered_at is not null then raise exception 'a release is delivered through its own step' using errcode = '42501'; end if;
      new.created_by := app.user_id();
    end if;
    perform pg_advisory_xact_lock(hashtextextended(new.project_id::text || 'release', 0));
    if new.number is null then
      select coalesce(max(r.number), 0) + 1 into new.number from public.release r where r.project_id = new.project_id;
    end if;
  elsif not v_owner and (new.delivered_on, new.delivered_by, new.delivered_at, new.number, new.created_by)
        is distinct from (old.delivered_on, old.delivered_by, old.delivered_at, old.number, old.created_by) then
    raise exception 'a release is delivered through its own step' using errcode = '42501';
  end if;
  if new.milestone_id is not null and (tg_op = 'INSERT' or new.milestone_id is distinct from old.milestone_id)
     and not exists (select 1 from public.plan_task t where t.id = new.milestone_id and t.project_id = new.project_id and t.duration = 0 and t.kind = 'task') then
    raise exception 'notAMilestone' using errcode = '22023';
  end if;
  return new;
end $$;
create trigger release_check before insert or update on release for each row execute function app.check_release();
create trigger release_version before insert or update on release for each row execute function app.bump_version();

-- How the work runs (section 5.4), set by the project manager against its row version: the sprint
-- length, points or items, whether the client takes part, the product owner and the team lead. The
-- client stops taking part only once the product owner is on our side. Returns the new version.
create function app.set_agile_setup(p_project uuid, p_version integer, p_sprint_weeks smallint, p_estimates text, p_client_part text,
  p_product_owner uuid, p_team_lead uuid) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  s public.agile_setup;
  v_version integer;
begin
  select * into s from public.agile_setup where project_id = p_project and org_id = app.org_id() for update;
  if s.project_id is null or not app.can_see_project(p_project) then raise exception 'project not found' using errcode = 'P0002'; end if;
  if not app.is_project_manager(p_project) then
    raise exception 'only the project manager changes how the work runs' using errcode = '42501';
  end if;
  if s.version <> p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  update public.agile_setup
  set sprint_weeks = p_sprint_weeks, estimates = p_estimates, client_part = p_client_part, product_owner_id = p_product_owner,
      team_lead_id = p_team_lead
  where project_id = p_project returning version into v_version;
  return v_version;
end $$;

-- The definition of done (section 5.4), edited by the managers and the team lead. Returns the new
-- version of how the work runs.
create function app.set_definition_of_done(p_project uuid, p_version integer, p_lines jsonb) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  s public.agile_setup;
  v_version integer;
begin
  select * into s from public.agile_setup where project_id = p_project and org_id = app.org_id() for update;
  if s.project_id is null or not app.sees_plan(p_project) then raise exception 'project not found' using errcode = 'P0002'; end if;
  if not app.runs_sprints(p_project) then
    raise exception 'only the managers and the team lead edit the definition of done' using errcode = '42501';
  end if;
  if p_lines is null or not app.valid_lines(p_lines, 12, 200) then raise exception 'badLines' using errcode = '22023'; end if;
  if s.version <> p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  update public.agile_setup set definition_of_done = (select coalesce(jsonb_agg(to_jsonb(btrim(x #>> '{}')) order by n), '[]')
                                                      from jsonb_array_elements(p_lines) with ordinality as l(x, n))
  where project_id = p_project returning version into v_version;
  return v_version;
end $$;

-- A backlog item of the caller's to write: the row, locked, once the caller may see the plan of a
-- project whose work runs in sprints.
create function app.item_to_change(p_task uuid) returns public.plan_task
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  t public.plan_task;
begin
  select * into t from public.plan_task where id = p_task and org_id = app.org_id() for update;
  if t.id is null or not app.sees_plan(t.project_id) or not exists (select 1 from public.agile_setup a where a.project_id = t.project_id) then
    raise exception 'item not found' using errcode = 'P0002';
  end if;
  return t;
end $$;

-- Adds a backlog item or an epic, or changes one's name, kind, epic and acceptance criteria (section
-- 6.2). The managers, the team lead and the product owner on our side add any kind, at the top of what
-- is not in a sprint, and edit; a team member adds a bug, at the foot of the backlog, and edits none.
-- Returns the row and its version.
create function app.save_backlog_item(p_project uuid, p_task uuid, p_version integer, p_kind task_kind, p_name text, p_parent uuid,
  p_criteria jsonb, p_today date) returns table (task_id uuid, version integer)
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
#variable_conflict use_column
declare
  v_writes boolean := app.runs_sprints(p_project) or (app.is_product_owner(p_project) and app.org_role() <> 'guest');
  v_name text := btrim(coalesce(p_name, ''));
  v_criteria jsonb := coalesce(p_criteria, '[]');
  t public.plan_task;
  v_first text;
  v_rank text;
  v_id uuid;
  v_version integer;
begin
  if not app.sees_plan(p_project) or not exists (select 1 from public.agile_setup a where a.project_id = p_project and a.org_id = app.org_id()) then
    raise exception 'project not found' using errcode = 'P0002';
  end if;
  if length(v_name) not between 1 and 300 or p_kind is null then raise exception 'invalid item' using errcode = '23514'; end if;
  if not app.valid_lines(v_criteria, 12, 300) then raise exception 'badCriteria' using errcode = '22023'; end if;
  v_criteria := (select coalesce(jsonb_agg(to_jsonb(btrim(x #>> '{}')) order by n), '[]') from jsonb_array_elements(v_criteria) with ordinality as l(x, n));
  if p_today is not null then perform set_config('app.today', p_today::text, true); end if;
  if p_parent is not null and not exists (select 1 from public.plan_task x where x.id = p_parent and x.project_id = p_project) then
    raise exception 'parent not found' using errcode = 'P0002';
  end if;
  if p_task is null then
    if not (v_writes or (app.register_role(p_project) = 'team' and p_kind = 'bug')) then
      raise exception 'only the managers, the team lead and the product owner add items; a team member adds a bug' using errcode = '42501';
    end if;
    if p_kind <> 'epic' then
      perform pg_advisory_xact_lock(hashtextextended(p_project::text || 'backlog_rank', 0));
      if v_writes then
        select min(x.backlog_rank) into v_first from public.plan_task x where x.project_id = p_project and x.sprint_id is null and x.backlog_rank is not null;
      end if;
      if v_first is null then
        v_rank := app.rank_between((select max(x.backlog_rank) from public.plan_task x where x.project_id = p_project), null);
      else
        v_rank := app.rank_between((select max(x.backlog_rank) from public.plan_task x where x.project_id = p_project and x.backlog_rank < v_first), v_first);
      end if;
    end if;
    v_id := app.uuidv7();
    insert into public.plan_task (id, org_id, project_id, parent_id, position, name, duration, kind, criteria, backlog_rank, created_by)
    values (v_id, app.org_id(), p_project, p_parent,
      (select coalesce(max(x.position) + 1024, 0) from public.plan_task x where x.project_id = p_project and x.parent_id is not distinct from p_parent),
      v_name, 1, p_kind, v_criteria, v_rank, app.user_id())
    returning plan_task.version into v_version;
    return query select v_id, v_version;
    return;
  end if;
  t := app.item_to_change(p_task);
  if t.project_id <> p_project or (t.backlog_rank is null and t.kind <> 'epic') then raise exception 'item not found' using errcode = 'P0002'; end if;
  if not v_writes then
    raise exception 'only the managers, the team lead and the product owner change items' using errcode = '42501';
  end if;
  if t.version <> p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  update public.plan_task x
  set name = v_name, kind = p_kind, criteria = v_criteria, parent_id = p_parent,
      position = case when p_parent is distinct from t.parent_id
        then (select coalesce(max(y.position) + 1024, 0) from public.plan_task y where y.project_id = p_project and y.parent_id is not distinct from p_parent)
        else x.position end,
      updated_at = now(), version = x.version + 1
  where x.id = t.id returning x.version into v_version;
  return query select t.id, v_version;
end $$;

-- The team's estimate of an item, in points from 0 to 100 with one decimal, or none: the managers and
-- the team lead (section 6.1). Returns the item's new version.
create function app.estimate_item(p_task uuid, p_version integer, p_estimate numeric) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  t public.plan_task := app.item_to_change(p_task);
  v_version integer;
begin
  if t.backlog_rank is null then raise exception 'notAnItem' using errcode = '22023'; end if;
  if not app.runs_sprints(t.project_id) then raise exception 'only the managers and the team lead estimate' using errcode = '42501'; end if;
  if p_estimate is not null and (p_estimate not between 0 and 100 or p_estimate <> round(p_estimate, 1)) then
    raise exception 'badEstimate' using errcode = '22023';
  end if;
  if t.version <> p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  update public.plan_task set estimate = p_estimate, updated_at = now(), version = version + 1 where id = t.id returning version into v_version;
  return v_version;
end $$;

-- Puts an item in a planned or active sprint, or back in the backlog, while the sprint it is in is still
-- open: the managers and the team lead (sections 7.2 and 7.3). Returns the item's new version.
create function app.plan_item(p_task uuid, p_version integer, p_sprint uuid) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  t public.plan_task := app.item_to_change(p_task);
  v_version integer;
begin
  if t.backlog_rank is null then raise exception 'notAnItem' using errcode = '22023'; end if;
  if not app.runs_sprints(t.project_id) then raise exception 'only the managers and the team lead plan sprints' using errcode = '42501'; end if;
  if p_sprint is not null and not exists (select 1 from public.sprint x where x.id = p_sprint and x.project_id = t.project_id and x.state in ('planned', 'active')) then
    raise exception 'sprintNotOpen' using errcode = '22023';
  end if;
  if t.sprint_id is not null and not exists (select 1 from public.sprint x where x.id = t.sprint_id and x.state in ('planned', 'active')) then
    raise exception 'sprintNotOpen' using errcode = '22023';
  end if;
  if t.version <> p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  update public.plan_task set sprint_id = p_sprint, updated_at = now(), version = version + 1 where id = t.id returning version into v_version;
  return v_version;
end $$;

-- Gives the listed items the places they already hold, in the order listed. Nothing else moves.
create function app.reorder_items(p_project uuid, p_ids uuid[]) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_n integer;
begin
  if p_ids is null or cardinality(p_ids) = 0 or cardinality(p_ids) > 2000
     or (select count(distinct x) from unnest(p_ids) x) <> cardinality(p_ids) then
    raise exception 'each item once' using errcode = '22023';
  end if;
  perform 1 from public.plan_task t where t.id = any (p_ids) for update;
  select count(*) into v_n from public.plan_task t where t.id = any (p_ids) and t.project_id = p_project and t.backlog_rank is not null;
  if v_n <> cardinality(p_ids) then raise exception 'item not found' using errcode = 'P0002'; end if;
  with places as (
    select t.backlog_rank, row_number() over (order by t.backlog_rank) as n from public.plan_task t where t.id = any (p_ids)),
  wanted as (select u.id, u.n from unnest(p_ids) with ordinality as u(id, n))
  update public.plan_task t set backlog_rank = pl.backlog_rank
  from wanted w join places pl on pl.n = w.n
  where t.id = w.id and t.backlog_rank is distinct from pl.backlog_rank;
  return v_n;
end $$;

-- Orders the backlog (section 6.2): the listed items take, in the order listed, the places they already
-- hold, so a move up, down, to the top or to the bottom is one call. The managers, the team lead and the
-- product owner on our side; never a team member. Returns how many items were listed.
create function app.order_backlog(p_project uuid, p_ids uuid[]) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if not app.sees_plan(p_project) or not exists (select 1 from public.agile_setup a where a.project_id = p_project and a.org_id = app.org_id()) then
    raise exception 'project not found' using errcode = 'P0002';
  end if;
  if not (app.runs_sprints(p_project) or (app.is_product_owner(p_project) and app.org_role() <> 'guest')) then
    raise exception 'only the managers, the team lead and the product owner order the backlog' using errcode = '42501';
  end if;
  return app.reorder_items(p_project, p_ids);
end $$;

-- The client's product owner orders the items shared with their party among the places those items
-- already hold, so an item not shared never moves (section 13.3). Recorded for the managers' "Since you
-- last looked". Returns how many items were listed.
create function app.order_shared(p_project uuid, p_ids uuid[]) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_party uuid := app.reading_party(p_project);
  v_n integer;
begin
  if v_party is null or not app.is_product_owner(p_project) then
    raise exception 'only the client''s product owner orders the shared items' using errcode = '42501';
  end if;
  if exists (select 1 from unnest(coalesce(p_ids, '{}')) x where x not in (select app.shared_task_ids(p_project, v_party))) then
    raise exception 'item not found' using errcode = 'P0002';
  end if;
  v_n := app.reorder_items(p_project, p_ids);
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), app.org_id(), p_project, app.user_id(), 'backlog.order_shared', 'party', v_party, jsonb_build_object('count', v_n));
  return v_n;
end $$;

-- Moves an item to a column of the board (section 9.3): a team member their own items, the managers
-- and the team lead any. Its status follows the column. A limit never refuses: the answer gives how many
-- items the column now holds and its limit, so the screen says when it is over.
create function app.move_item(p_task uuid, p_column uuid, p_version integer) returns table (version integer, in_column integer, item_limit smallint)
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
#variable_conflict use_column
declare
  t public.plan_task := app.item_to_change(p_task);
  c public.board_column;
  v_version integer;
begin
  if t.backlog_rank is null then raise exception 'notAnItem' using errcode = '22023'; end if;
  if not (app.runs_sprints(t.project_id) or (app.register_role(t.project_id) = 'team' and exists (
            select 1 from public.task_assignment a where a.task_id = t.id and app.is_me(a.person_id)))) then
    raise exception 'a team member moves their own items' using errcode = '42501';
  end if;
  select * into c from public.board_column x where x.id = p_column and x.project_id = t.project_id;
  if c.id is null then raise exception 'column not found' using errcode = 'P0002'; end if;
  if t.version <> p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  update public.plan_task x set board_column_id = c.id, updated_at = now(), version = x.version + 1 where x.id = t.id returning x.version into v_version;
  return query select v_version, (select count(*)::integer from public.plan_task x where x.board_column_id = c.id), c.item_limit;
end $$;

-- What a sprint holds, as the charts count it: its items, the points of those estimated, and how many
-- have no estimate; `p_done` counts only the items done.
create function app.sprint_counts(p_sprint uuid, p_done boolean, out items integer, out points numeric, out unestimated integer)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select count(*)::integer, coalesce(sum(t.estimate), 0), (count(*) filter (where t.estimate is null))::integer
  from public.plan_task t
  where t.sprint_id = p_sprint and t.backlog_rank is not null and (not p_done or t.status = 'done')
$$;

-- Starts a planned sprint (section 7.2): the managers and the team lead, once no other sprint is
-- active and before its last day has passed. Records what was planned. Returns the sprint's version.
create function app.start_sprint(p_sprint uuid, p_version integer, p_today date) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  x public.sprint;
  c record;
  v_version integer;
begin
  select * into x from public.sprint where id = p_sprint and org_id = app.org_id() for update;
  if x.id is null or not app.sees_plan(x.project_id) then raise exception 'sprint not found' using errcode = 'P0002'; end if;
  if not app.runs_sprints(x.project_id) then raise exception 'only the managers and the team lead start a sprint' using errcode = '42501'; end if;
  if p_today is null then raise exception 'the project date is required' using errcode = '23502'; end if;
  if x.state <> 'planned' then raise exception 'notPlanned' using errcode = '22023'; end if;
  if p_today > x.ends_on then raise exception 'sprintEnded' using errcode = '22023'; end if;
  if exists (select 1 from public.sprint y where y.project_id = x.project_id and y.state = 'active') then
    raise exception 'anotherActive' using errcode = '22023';
  end if;
  if x.version <> p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  perform set_config('app.today', p_today::text, true);
  select * into c from app.sprint_counts(x.id, false);
  update public.sprint
  set state = 'active', started_by = app.user_id(), started_at = now(), started_on = p_today,
      planned_items = c.items, planned_points = c.points, planned_unestimated = c.unestimated
  where id = x.id returning version into v_version;
  return v_version;
end $$;

-- Closes the active sprint on or after its last day (section 7.3): the managers and the team lead. Each
-- unfinished item goes to the next planned sprint or back to the backlog, as `p_choices` gives for
-- every one of them ({"<item id>": "next" | "backlog"}), and is marked as carried over by the close in
-- its history. Done items stay. Records what was done. Returns the sprint's version.
create function app.close_sprint(p_sprint uuid, p_version integer, p_choices jsonb, p_today date) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  x public.sprint;
  c record;
  v_next uuid;
  v_version integer;
begin
  select * into x from public.sprint where id = p_sprint and org_id = app.org_id() for update;
  if x.id is null or not app.sees_plan(x.project_id) then raise exception 'sprint not found' using errcode = 'P0002'; end if;
  if not app.runs_sprints(x.project_id) then raise exception 'only the managers and the team lead close a sprint' using errcode = '42501'; end if;
  if p_today is null then raise exception 'the project date is required' using errcode = '23502'; end if;
  if x.state <> 'active' then raise exception 'notActive' using errcode = '22023'; end if;
  if p_today < x.ends_on then raise exception 'notEnded' using errcode = '22023'; end if;
  if x.version <> p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  perform 1 from public.plan_task t where t.sprint_id = x.id for update;
  if jsonb_typeof(coalesce(p_choices, '{}')) <> 'object'
     or exists (select 1 from jsonb_each_text(coalesce(p_choices, '{}')) e where e.value not in ('next', 'backlog'))
     or (select coalesce(array_agg(t.id::text order by t.id::text), '{}') from public.plan_task t
         where t.sprint_id = x.id and t.backlog_rank is not null and t.status <> 'done')
        is distinct from (select coalesce(array_agg(k order by k), '{}') from jsonb_object_keys(coalesce(p_choices, '{}')) k) then
    raise exception 'choicesDontMatch' using errcode = '22023', detail = 'Each unfinished item goes to the next sprint or back to the backlog.';
  end if;
  if exists (select 1 from jsonb_each_text(p_choices) e where e.value = 'next') then
    select y.id into v_next from public.sprint y
    where y.project_id = x.project_id and y.state = 'planned' and y.starts_on > x.ends_on order by y.starts_on limit 1;
    if v_next is null then raise exception 'noNextSprint' using errcode = '22023'; end if;
  end if;
  perform set_config('app.today', p_today::text, true);
  select * into c from app.sprint_counts(x.id, true);
  perform set_config('app.item_cause', 'close', true);
  update public.plan_task t
  set sprint_id = case p_choices->>t.id::text when 'next' then v_next end, updated_at = now(), version = t.version + 1
  where t.sprint_id = x.id and t.backlog_rank is not null and t.status <> 'done';
  perform set_config('app.item_cause', '', true);
  update public.sprint
  set state = 'closed', closed_by = app.user_id(), closed_at = now(), closed_on = p_today,
      done_items = c.items, done_points = c.points, done_unestimated = c.unestimated
  where id = x.id returning version into v_version;
  return v_version;
end $$;

-- Cancels a planned or active sprint with a reason (section 7.3): the project manager only. Its items
-- go back to the backlog. Returns the sprint's version.
create function app.cancel_sprint(p_sprint uuid, p_version integer, p_reason text, p_today date) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  x public.sprint;
  v_reason text := btrim(coalesce(p_reason, ''));
  v_version integer;
begin
  select * into x from public.sprint where id = p_sprint and org_id = app.org_id() for update;
  if x.id is null or not app.sees_plan(x.project_id) then raise exception 'sprint not found' using errcode = 'P0002'; end if;
  if not app.is_project_manager(x.project_id) then raise exception 'only the project manager cancels a sprint' using errcode = '42501'; end if;
  if p_today is null then raise exception 'the project date is required' using errcode = '23502'; end if;
  if x.state not in ('planned', 'active') then raise exception 'notOpen' using errcode = '22023'; end if;
  if length(v_reason) not between 1 and 500 then raise exception 'a sprint is cancelled with its reason' using errcode = '23514'; end if;
  if x.version <> p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  perform set_config('app.today', p_today::text, true);
  perform set_config('app.item_cause', 'cancel', true);
  update public.plan_task t set sprint_id = null, updated_at = now(), version = t.version + 1 where t.sprint_id = x.id and t.backlog_rank is not null;
  perform set_config('app.item_cause', '', true);
  update public.sprint set state = 'cancelled', cancelled_by = app.user_id(), cancelled_at = now(), cancel_reason = v_reason
  where id = x.id returning version into v_version;
  return v_version;
end $$;

-- Shares an item, an epic (its items, now and later) or a release (its items, now and later) with a
-- client or vendor party of the project (section 13.2): the project manager only. A client party is
-- shared items only while the client takes part in the sprints. Returns the share, or the one already
-- live.
create function app.share_backlog(p_project uuid, p_party uuid, p_subject text, p_id uuid) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_kind party_kind;
  v_share uuid;
begin
  if not app.can_see_project(p_project) or not exists (select 1 from public.agile_setup a where a.project_id = p_project and a.org_id = app.org_id()) then
    raise exception 'project not found' using errcode = 'P0002';
  end if;
  if not app.is_project_manager(p_project) then raise exception 'only the project manager shares with another party' using errcode = '42501'; end if;
  select pa.kind into v_kind from public.party pa where pa.id = p_party and pa.project_id = p_project;
  if v_kind is null or v_kind not in ('client', 'vendor') then raise exception 'party not found' using errcode = 'P0002'; end if;
  if v_kind = 'client' and not exists (select 1 from public.agile_setup a where a.project_id = p_project and a.client_part = 'with_client') then
    raise exception 'clientNotInSprints' using errcode = '22023';
  end if;
  if p_subject = 'release' then
    if not exists (select 1 from public.release r where r.id = p_id and r.project_id = p_project) then raise exception 'release not found' using errcode = 'P0002'; end if;
  elsif p_subject = 'epic' then
    if not exists (select 1 from public.plan_task t where t.id = p_id and t.project_id = p_project and t.kind = 'epic') then
      raise exception 'epic not found' using errcode = 'P0002';
    end if;
  elsif p_subject = 'item' then
    if not exists (select 1 from public.plan_task t where t.id = p_id and t.project_id = p_project and t.backlog_rank is not null) then
      raise exception 'item not found' using errcode = 'P0002';
    end if;
  else
    raise exception 'unknownSubject' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_party::text || p_id::text, 0));
  select s.id into v_share from public.backlog_share s where s.party_id = p_party and coalesce(s.task_id, s.release_id) = p_id and s.stopped_at is null;
  if v_share is not null then return v_share; end if;
  v_share := app.uuidv7();
  insert into public.backlog_share (id, org_id, project_id, party_id, subject, task_id, release_id, shared_by)
  values (v_share, app.org_id(), p_project, p_party, p_subject, case when p_subject <> 'release' then p_id end,
    case when p_subject = 'release' then p_id end, app.user_id());
  return v_share;
end $$;

-- Stops a live share: the project manager only.
create function app.unshare_backlog(p_share uuid) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  s public.backlog_share;
begin
  select * into s from public.backlog_share where id = p_share and org_id = app.org_id() for update;
  if s.id is null or not app.can_see_project(s.project_id) then raise exception 'share not found' using errcode = 'P0002'; end if;
  if not app.is_project_manager(s.project_id) then raise exception 'only the project manager stops sharing' using errcode = '42501'; end if;
  if s.stopped_at is not null then raise exception 'alreadyStopped' using errcode = '22023'; end if;
  update public.backlog_share set stopped_by = app.user_id(), stopped_at = now() where id = s.id;
end $$;

-- What a client or vendor representative reads of the backlog (section 13.2): the items shared with
-- their own party, in the backlog's order (`place` counts among them only), each with its name, kind,
-- acceptance criteria, its column's category, its sprint's number, name, days and goal, its release's
-- number and name, the product owner's latest answer and its reason, and its owners' names. The
-- estimate only to the party's product owner. Nothing else, and nothing to anyone else: no note,
-- comment, file, check-in, stand-up answer, review, retrospective, history or item not shared.
create function app.shared_backlog(p_project uuid)
returns table (id uuid, place integer, kind task_kind, name text, criteria jsonb, category task_status, sprint_number smallint, sprint_name text,
  sprint_starts_on date, sprint_ends_on date, sprint_goal text, release_number smallint, release_name text, answer text, answer_reason text,
  answered_at timestamptz, owners text[], estimate numeric)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  with who as (select app.reading_party(p_project) as party, app.is_product_owner(p_project) as po),
  items as (select t.* from public.plan_task t, who where who.party is not null and t.id in (select app.shared_task_ids(p_project, who.party)))
  select t.id, (row_number() over (order by t.backlog_rank))::integer, t.kind, t.name, t.criteria, t.status,
    x.number, x.name, x.starts_on, x.ends_on, x.goal, r.number, r.name, a.outcome, a.reason, a.at,
    array(select pe.name from public.task_assignment ta join public.person pe on pe.id = ta.person_id where ta.task_id = t.id order by pe.name),
    case when who.po then t.estimate end
  from items t cross join who
  left join public.sprint x on x.id = t.sprint_id
  left join public.release r on r.id = t.release_id
  left join lateral (select ia.outcome, ia.reason, ia.at from public.item_acceptance ia where ia.task_id = t.id order by ia.at desc, ia.id desc limit 1) a on true
  order by t.backlog_rank
$$;

-- The releases a client or vendor representative reads (section 19): those holding items shared with
-- their party, with the shared items done of all shared, the planned and delivered dates, and the due
-- date of the milestone it delivers when that milestone is owed to their party. Points only to the
-- party's product owner, and only over the shared items.
create function app.shared_releases(p_project uuid)
returns table (id uuid, number smallint, name text, planned_on date, delivered_on date, milestone_due date, items integer, items_done integer,
  points numeric, points_done numeric, unestimated integer)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  with who as (select app.reading_party(p_project) as party, app.is_product_owner(p_project) as po),
  items as (select t.* from public.plan_task t, who where who.party is not null and t.id in (select app.shared_task_ids(p_project, who.party)))
  select r.id, r.number, r.name, r.planned_on, r.delivered_on,
    (select m.deadline from public.plan_task m where m.id = r.milestone_id and m.owed_to_party_id = who.party),
    count(i.id)::integer, (count(i.id) filter (where i.status = 'done'))::integer,
    case when who.po then coalesce(sum(i.estimate), 0) end,
    case when who.po then coalesce(sum(i.estimate) filter (where i.status = 'done'), 0) end,
    case when who.po then (count(i.id) filter (where i.estimate is null))::integer end
  from public.release r cross join who join items i on i.release_id = r.id
  where r.project_id = p_project
  group by r.id, r.number, r.name, r.planned_on, r.delivered_on, r.milestone_id, who.party, who.po
  order by r.number
$$;

-- What the client's product owner reads of how the work runs (section 19): the definition of done and
-- whether the team estimates in points or counts items. Nothing to anyone else.
create function app.shared_setup(p_project uuid) returns table (definition_of_done jsonb, estimates text)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select s.definition_of_done, s.estimates from public.agile_setup s
  where s.project_id = p_project and app.reading_party(p_project) is not null and app.is_product_owner(p_project)
$$;

-- The client's product owner asks for something new (section 13.3): a client request in the change log,
-- from their person, received on the project's day, which only the managers read, and which goes through
-- the scope guard as every client request does. Returns the request.
create function app.client_request(p_project uuid, p_text text, p_today date) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_text text := btrim(coalesce(p_text, ''));
  v_person uuid;
  v_id uuid := app.uuidv7();
begin
  if app.reading_party(p_project) is null or app.project_role(p_project) <> 'client_rep' or not app.is_product_owner(p_project) then
    raise exception 'only the client''s product owner asks for something new' using errcode = '42501';
  end if;
  if length(v_text) not between 1 and 4000 then raise exception 'a request is 1 to 4,000 characters' using errcode = '23514'; end if;
  if p_today is null then raise exception 'the project date is required' using errcode = '23502'; end if;
  select s.product_owner_id into v_person from public.agile_setup s where s.project_id = p_project;
  insert into public.change_request (id, org_id, project_id, origin, request, received_on, from_person_id, created_by)
  values (v_id, app.org_id(), p_project, 'client', v_text, p_today, v_person, app.user_id());
  return v_id;
end $$;

-- The client's product owner's own requests, with their state in words: being looked at, added to the
-- backlog (linked to the item it became), or treated as a change (its decision chose a change).
create function app.my_requests(p_project uuid) returns table (id uuid, number integer, request text, received_on date, state text)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select c.id, c.number, c.request, c.received_on,
    case
      when exists (select 1 from public.decision d where d.change_request_id = c.id and d.status = 'decided' and d.chosen_option = 'change') then 'change'
      when exists (select 1 from public.record_link l where l.from_type = 'change_request' and l.from_id = c.id and l.relation = 'became'
                     and l.to_type = 'plan_task') then 'added'
      else 'looking' end
  from public.change_request c
  where c.project_id = p_project and c.org_id = app.org_id() and c.origin = 'client' and c.created_by = app.user_id()
    and app.reading_party(p_project) is not null
  order by c.number
$$;

-- A new backlog item made from something else (a client request here; a retrospective note or a
-- review's feedback in migration 0044): a story or a task at the foot of the backlog, in `p_sprint` or in
-- none, assigned to a person when one is given. On a Mixed project it sits in the phase of the sprint it
-- came from (`p_from_sprint`), or else the first phase that runs in sprints. Not for the app.
create function app.add_item(p_project uuid, p_kind task_kind, p_name text, p_sprint uuid, p_from_sprint uuid, p_owner uuid, p_today date) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_id uuid := app.uuidv7();
  v_parent uuid;
begin
  if p_today is not null then perform set_config('app.today', p_today::text, true); end if;
  if (select pr.approach from public.project pr where pr.id = p_project) = 'hybrid' then
    select x.phase_id into v_parent from public.sprint x where x.id = p_from_sprint;
    if v_parent is null then
      select t.id into v_parent from public.plan_task t where t.project_id = p_project and t.in_sprints order by t.position, t.id limit 1;
    end if;
    if v_parent is null then raise exception 'noSprintPhase' using errcode = '22023'; end if;
  end if;
  insert into public.plan_task (id, org_id, project_id, parent_id, position, name, duration, kind, sprint_id, created_by)
  values (v_id, app.org_id(), p_project, v_parent,
    (select coalesce(max(t.position) + 1024, 0) from public.plan_task t where t.project_id = p_project and t.parent_id is not distinct from v_parent),
    left(btrim(p_name), 300), 1, p_kind, p_sprint, app.user_id());
  if p_owner is not null then
    insert into public.task_assignment (id, org_id, project_id, task_id, person_id) values (app.uuidv7(), app.org_id(), p_project, v_id, p_owner);
  end if;
  return v_id;
end $$;

-- A client request decided as in scope becomes a story at the foot of the backlog, linked to the
-- request, and shared with the party it came from while the client takes part (section 13.3): the
-- project manager, who decides requests and alone shares. Returns the item.
create function app.request_to_backlog(p_change uuid, p_today date) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  c public.change_request;
  v_party uuid;
  v_id uuid;
begin
  select * into c from public.change_request where id = p_change and org_id = app.org_id() for update;
  if c.id is null or not app.manages_project(c.project_id) or not exists (select 1 from public.agile_setup a where a.project_id = c.project_id) then
    raise exception 'request not found' using errcode = 'P0002';
  end if;
  if not app.is_project_manager(c.project_id) then raise exception 'only the project manager adds a request to the backlog' using errcode = '42501'; end if;
  if not exists (select 1 from public.decision d where d.change_request_id = c.id and d.status = 'decided' and d.chosen_option = 'in_scope') then
    raise exception 'notInScope' using errcode = '22023';
  end if;
  if exists (select 1 from public.record_link l where l.from_type = 'change_request' and l.from_id = c.id and l.relation = 'became' and l.to_type = 'plan_task') then
    raise exception 'alreadyAdded' using errcode = '22023';
  end if;
  v_id := app.add_item(c.project_id, 'story', c.request, null, null, null, p_today);
  insert into public.record_link (id, org_id, project_id, from_type, from_id, to_type, to_id, relation, created_by)
  values (app.uuidv7(), c.org_id, c.project_id, 'change_request', c.id, 'plan_task', v_id, 'became', app.user_id());
  select pe.party_id into v_party from public.person pe join public.party pa on pa.id = pe.party_id
  where pe.id = c.from_person_id and pa.kind = 'client';
  if v_party is not null and exists (select 1 from public.agile_setup a where a.project_id = c.project_id and a.client_part = 'with_client') then
    perform app.share_backlog(c.project_id, v_party, 'item', v_id);
  end if;
  return v_id;
end $$;

-- The project manager marks a release delivered (section 8.3). When it delivers a milestone owed to a
-- party, this is step 3a's delivery of that milestone, in the same transaction: a delivery waiting for
-- its answer, or the next round after defects, with the review rule and the review's end the server
-- worked out from the contract. Returns the release's version and the delivery.
create function app.mark_release_delivered(p_release uuid, p_version integer, p_delivered_on date, p_review_rule uuid, p_review_due date)
returns table (release_version integer, acceptance_id uuid)
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
#variable_conflict use_column
declare
  r public.release;
  m public.plan_task;
  a public.acceptance;
  v_version integer;
  v_acceptance uuid;
begin
  select * into r from public.release where id = p_release and org_id = app.org_id() for update;
  if r.id is null or not app.can_see_project(r.project_id) then raise exception 'release not found' using errcode = 'P0002'; end if;
  if not app.is_project_manager(r.project_id) then raise exception 'only the project manager delivers a release' using errcode = '42501'; end if;
  if p_delivered_on is null then raise exception 'the delivery date is required' using errcode = '23502'; end if;
  if r.delivered_at is not null then raise exception 'alreadyDelivered' using errcode = '22023'; end if;
  if r.version <> p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  if r.milestone_id is not null then
    select * into m from public.plan_task where id = r.milestone_id;
    if m.owed_to_party_id is not null then
      select * into a from public.acceptance x where x.task_id = m.id for update;
      if a.id is null then
        v_acceptance := app.uuidv7();
        insert into public.acceptance (id, org_id, project_id, task_id, party_id, delivered_on, review_rule_id, review_due, recorded_by)
        values (v_acceptance, r.org_id, r.project_id, m.id, m.owed_to_party_id, p_delivered_on, p_review_rule, p_review_due, app.user_id());
      elsif a.status = 'defects' then
        if p_delivered_on < a.defects_on then raise exception 'beforeDefects' using errcode = '22023'; end if;
        update public.acceptance x set round = x.round + 1, status = 'delivered', delivered_on = p_delivered_on, review_rule_id = p_review_rule,
          review_due = p_review_due, shared_at = null, shared_by = null, answered_by = null, answered_at = null, defects_on = null, defects_note = null,
          updated_at = now(), version = x.version + 1
        where x.id = a.id;
        v_acceptance := a.id;
      else
        raise exception 'milestoneDelivered' using errcode = '22023', detail = 'The milestone this release delivers is already delivered.';
      end if;
    end if;
  end if;
  update public.release x set delivered_on = p_delivered_on, delivered_by = app.user_id(), delivered_at = now()
  where x.id = r.id returning x.version into v_version;
  return query select v_version, v_acceptance;
end $$;

-- Row-level security. Everything here is read by those who read the plan; client and vendor
-- representatives, observers and the organisation's leaders without a project role have no policy and
-- read through the functions above only what they are given.
alter table agile_setup enable row level security;
alter table board_column enable row level security;
alter table sprint enable row level security;
alter table release enable row level security;
alter table item_state enable row level security;
alter table backlog_share enable row level security;
alter table item_acceptance enable row level security;

create policy agile_setup_select on agile_setup for select using (org_id = app.org_id() and app.sees_plan(project_id));

create policy board_column_select on board_column for select using (org_id = app.org_id() and app.sees_plan(project_id));
create policy board_column_insert on board_column for insert with check (org_id = app.org_id() and app.runs_sprints(project_id));
create policy board_column_update on board_column for update
  using (org_id = app.org_id() and app.runs_sprints(project_id))
  with check (org_id = app.org_id() and app.runs_sprints(project_id));
create policy board_column_delete on board_column for delete using (org_id = app.org_id() and app.runs_sprints(project_id));

create policy sprint_select on sprint for select using (org_id = app.org_id() and app.sees_plan(project_id));
create policy sprint_insert on sprint for insert with check (org_id = app.org_id() and app.runs_sprints(project_id));
create policy sprint_update on sprint for update
  using (org_id = app.org_id() and app.runs_sprints(project_id))
  with check (org_id = app.org_id() and app.runs_sprints(project_id));
create policy sprint_delete on sprint for delete using (org_id = app.org_id() and app.runs_sprints(project_id) and state = 'planned');

create policy release_select on release for select using (org_id = app.org_id() and app.sees_plan(project_id));
create policy release_insert on release for insert with check (org_id = app.org_id() and app.manages_project(project_id));
create policy release_update on release for update
  using (org_id = app.org_id() and app.manages_project(project_id))
  with check (org_id = app.org_id() and app.manages_project(project_id));
create policy release_delete on release for delete using (org_id = app.org_id() and app.manages_project(project_id) and delivered_at is null);

create policy item_state_select on item_state for select using (org_id = app.org_id() and app.sees_plan(project_id));
create policy backlog_share_select on backlog_share for select using (org_id = app.org_id() and app.sees_plan(project_id));
create policy item_acceptance_select on item_acceptance for select using (org_id = app.org_id() and app.sees_plan(project_id));

-- Privileges. Item history and shares are written only by the database; how the work runs only through
-- its functions; a backlog item's place only through the ordering functions.
revoke execute on all functions in schema app from public;
grant execute on function
  app.rank_between(text, text),
  app.works_in_sprints(uuid),
  app.column_for(uuid, task_status),
  app.under_sprint_phase(uuid),
  app.runs_sprints(uuid),
  app.is_product_owner(uuid),
  app.set_agile_setup(uuid, integer, smallint, text, text, uuid, uuid),
  app.set_definition_of_done(uuid, integer, jsonb),
  app.save_backlog_item(uuid, uuid, integer, task_kind, text, uuid, jsonb, date),
  app.estimate_item(uuid, integer, numeric),
  app.plan_item(uuid, integer, uuid),
  app.order_backlog(uuid, uuid[]),
  app.order_shared(uuid, uuid[]),
  app.move_item(uuid, uuid, integer),
  app.start_sprint(uuid, integer, date),
  app.close_sprint(uuid, integer, jsonb, date),
  app.cancel_sprint(uuid, integer, text, date),
  app.share_backlog(uuid, uuid, text, uuid),
  app.unshare_backlog(uuid),
  app.shared_backlog(uuid),
  app.shared_releases(uuid),
  app.shared_setup(uuid),
  app.client_request(uuid, text, date),
  app.my_requests(uuid),
  app.request_to_backlog(uuid, date),
  app.mark_release_delivered(uuid, integer, date, uuid, date)
  to almodeer_app;

grant select on agile_setup, item_state, backlog_share, item_acceptance to almodeer_app;
grant select, insert, delete on board_column to almodeer_app;
grant update (position, name, preset, category, item_limit, updated_at, version) on board_column to almodeer_app;
grant select, insert, delete on sprint to almodeer_app;
grant update (name, goal, starts_on, ends_on, phase_id, updated_at, version) on sprint to almodeer_app;
grant select, insert, delete on release to almodeer_app;
grant update (name, milestone_id, planned_on, updated_at, version) on release to almodeer_app;
grant update (kind, in_sprints, planned_sprints, sprint_id, release_id, estimate, board_column_id, criteria) on plan_task to almodeer_app;
