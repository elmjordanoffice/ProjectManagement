-- Step 3f-a, fourth part: accepting items, the stand-up, the sprint review and the retrospective, as
-- records kept in the app with no meeting (docs/delivery-and-agile.md sections 8.2, 10, 13.4, 19 and 20;
-- docs/architecture.md sections 3.14 and 4.1).
--
-- Who may do what (enforced here and tested in test/agile.test.ts and test/sponsor.test.ts):
--   accept or return a done item:      the product owner (ours, or the client's for items shared with
--                                      their party); the project manager when none is named
--                                      (app.accept_item)
--   record a client product owner's
--     answer given aloud:              the managers, with its evidence (app.record_item_acceptance);
--                                      it never counts as the client's own tap
--   answer the stand-up:               each person with an item in the active sprint, their own; the
--                                      managers and the team lead for someone else, "as told"
--                                      (app.answer_standup)
--   read stand-up answers:             the managers, the team lead and the team members of our
--                                      organisation; a vendor's person, or a guest on the team, only
--                                      their own party's; the sponsor, client representatives,
--                                      observers and the organisation's leaders none
--   the stand-up's summary:            the same readers of our side, through app.standup_summary, which
--                                      counts the answers still to come and never names who they are
--   reviews and their feedback:        the managers and the team lead record; those app.sees_plan admits
--                                      read (the sponsor too); never a client or vendor representative
--   retrospectives and their notes:    the managers, the team lead and the team members of our
--                                      organisation read and add notes; never the sponsor, a client or
--                                      vendor representative, an observer or a leader without a role
--   a note's author:                   no one reads it but through app.my_retro_notes, which gives the
--                                      caller their own notes only; the author alone changes or removes
--                                      a note
--   what a note, a feedback line or a
--     stuck item becomes:              the managers and the team lead (app.note_to_task,
--                                      app.note_to_lesson, app.feedback_to_backlog, app.stuck_to_issue);
--                                      a request from a party, the managers (app.feedback_to_request)
-- A retrospective note writes no audit row: the audit trail names who acted, and the note carries no
-- name for anyone but its author.

-- A stand-up's stuck items: up to 50, each an item's id with what holds it up (1 to 500 characters).
create function app.valid_stuck(j jsonb) returns boolean
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select jsonb_typeof(j) = 'array' and jsonb_array_length(j) <= 50
    and not exists (
      select 1 from jsonb_array_elements(j) x
      where jsonb_typeof(x) <> 'object'
         or exists (select 1 from jsonb_object_keys(x) k where k not in ('taskId', 'line'))
         or coalesce(x->>'taskId', '') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
         or jsonb_typeof(x->'line') is distinct from 'string' or length(btrim(x->>'line')) not between 1 and 500)
    and (select count(distinct x->>'taskId') from jsonb_array_elements(j) x) = jsonb_array_length(j)
$$;

-- One stand-up answer per person, sprint and project day (section 10.1): the line for the day, the
-- stuck items with what holds each up, who recorded it, and whether it was recorded for the person
-- ("as told"). The confidence of each item is a check-in, as everywhere. Written only through
-- app.answer_standup; it changes until the day ends.
create table standup_answer (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  sprint_id uuid not null,
  person_id uuid not null,
  on_day date not null,
  today_line text check (today_line is null or length(btrim(today_line)) between 1 and 280),
  stuck jsonb not null default '[]' check (app.valid_stuck(stuck)),
  recorded_by uuid not null references app_user(id),
  as_told boolean not null,
  at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, sprint_id) references sprint(project_id, id) on delete cascade,
  foreign key (project_id, person_id) references person(project_id, id) on delete cascade,
  unique (org_id, id),
  unique (project_id, id),
  unique (sprint_id, person_id, on_day)
);
create index standup_answer_day_idx on standup_answer(sprint_id, on_day);

-- A sprint's review (section 10.2): held on, who took part (people of the project), what comes next,
-- who recorded it. `minutes_id` is step 3e's.
create table sprint_review (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  sprint_id uuid not null unique,
  held_on date not null,
  people uuid[] not null default '{}' check (cardinality(people) <= 100),
  next_line text check (next_line is null or length(btrim(next_line)) between 1 and 500),
  recorded_by uuid not null references app_user(id),
  recorded_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, sprint_id) references sprint(project_id, id) on delete cascade,
  unique (org_id, id),
  unique (project_id, id)
);

-- A line of the review's feedback: from a person of the project or from no one named, and what it
-- became: noted, a backlog item, or a request from a party (a change request).
create table review_feedback (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  review_id uuid not null,
  line text not null check (length(btrim(line)) between 1 and 500),
  from_person_id uuid,
  became text not null default 'noted' check (became in ('noted', 'item', 'request')),
  became_task_id uuid,
  became_change_id uuid,
  created_by uuid not null references app_user(id),
  created_at timestamptz not null default now(),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, review_id) references sprint_review(project_id, id) on delete cascade,
  foreign key (project_id, from_person_id) references person(project_id, id) on delete set null (from_person_id),
  foreign key (project_id, became_task_id) references plan_task(project_id, id) on delete set null (became_task_id),
  foreign key (project_id, became_change_id) references change_request(project_id, id) on delete set null (became_change_id),
  unique (org_id, id),
  check (became_task_id is null or became = 'item'),
  check (became_change_id is null or became = 'request')
);
create index review_feedback_review_idx on review_feedback(review_id, created_at);

-- A sprint's retrospective (section 10.3): held on, who recorded it.
create table retrospective (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  sprint_id uuid not null unique,
  held_on date not null,
  recorded_by uuid not null references app_user(id),
  recorded_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, sprint_id) references sprint(project_id, id) on delete cascade,
  unique (org_id, id),
  unique (project_id, id)
);

-- A retrospective note, in one of three lists, and what it became: a task in a sprint or a register
-- entry (a draft lesson). Its author is kept so they can change or remove it, and the app role has no
-- select grant on that column (decision E55).
create table retro_note (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  retrospective_id uuid not null,
  list text not null check (list in ('helped', 'held_back', 'try')),
  body text not null check (length(btrim(body)) between 1 and 300),
  author_id uuid not null default app.user_id() references app_user(id),
  became_task_id uuid,
  became_entry_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, retrospective_id) references retrospective(project_id, id) on delete cascade,
  foreign key (project_id, became_task_id) references plan_task(project_id, id) on delete set null (became_task_id),
  foreign key (project_id, became_entry_id) references register_entry(project_id, id) on delete set null (became_entry_id),
  unique (org_id, id)
);
create index retro_note_retrospective_idx on retro_note(retrospective_id, created_at);

-- The review an acceptance was given in.
alter table item_acceptance add foreign key (project_id, review_id) references sprint_review(project_id, id);

-- Whether the current person reads the team's own records (stand-up answers in full, retrospectives):
-- a manager, or a team member of our organisation.
create function app.reads_team_records(p uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select coalesce(app.register_role(p) in ('manager', 'team'), false)
$$;

-- A review or a retrospective belongs to an active or closed sprint of a project whose work runs in
-- sprints; a review's people are people of the project; who recorded it is the writer. Runs as the
-- writer, so the database's own writes keep what they set.
create function app.check_sprint_record() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
declare
  v_owner boolean := current_user = (select pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid = tg_relid);
begin
  if tg_op = 'INSERT' and not exists (select 1 from public.sprint x where x.id = new.sprint_id and x.project_id = new.project_id and x.state in ('active', 'closed')) then
    raise exception 'sprintNotHeld' using errcode = '22023', detail = 'A review or a retrospective is kept for an active or closed sprint.';
  end if;
  if tg_op = 'UPDATE' and new.sprint_id is distinct from old.sprint_id then
    raise exception 'a record stays with its sprint' using errcode = '23514';
  end if;
  if tg_table_name = 'sprint_review' then
    if exists (select 1 from unnest(new.people) n where not exists (select 1 from public.person pe where pe.id = n and pe.project_id = new.project_id)) then
      raise exception 'the people of a review are people of the project' using errcode = '23514';
    end if;
  end if;
  if not v_owner then
    new.recorded_by := app.user_id();
    if tg_op = 'INSERT' then new.recorded_at := now(); else new.recorded_at := old.recorded_at; end if;
  end if;
  return new;
end $$;
create trigger sprint_review_check before insert or update on sprint_review for each row execute function app.check_sprint_record();
create trigger retrospective_check before insert or update on retrospective for each row execute function app.check_sprint_record();
create trigger sprint_review_version before insert or update on sprint_review for each row execute function app.bump_version();
create trigger retrospective_version before insert or update on retrospective for each row execute function app.bump_version();
create trigger standup_answer_version before insert or update on standup_answer for each row execute function app.bump_version();
create trigger retro_note_version before insert or update on retro_note for each row execute function app.bump_version();

-- Feedback is added as noted, by the writer, from a person of the project; what it becomes is written
-- only by the functions below. A note is the writer's own, added with nothing it became, and keeps its
-- retrospective and author. Runs as the writer.
create function app.check_sprint_line() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
declare
  v_owner boolean := current_user = (select pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid = tg_relid);
begin
  if v_owner then return new; end if;
  if tg_table_name = 'review_feedback' then
    if new.became <> 'noted' or new.became_task_id is not null or new.became_change_id is not null then
      raise exception 'feedback becomes an item or a request through its own step' using errcode = '42501';
    end if;
    new.created_by := app.user_id();
  elsif tg_op = 'INSERT' then
    if new.became_task_id is not null or new.became_entry_id is not null then
      raise exception 'a note becomes a task or a lesson through its own step' using errcode = '42501';
    end if;
    new.author_id := app.user_id();
  elsif (new.retrospective_id, new.author_id, new.became_task_id, new.became_entry_id)
        is distinct from (old.retrospective_id, old.author_id, old.became_task_id, old.became_entry_id) then
    raise exception 'a note keeps its retrospective and its author' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger review_feedback_check before insert on review_feedback for each row execute function app.check_sprint_line();
create trigger retro_note_check before insert or update on retro_note for each row execute function app.check_sprint_line();

-- The person on the project who stands for the current user.
create function app.my_person(p uuid) returns uuid
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select pm.person_id from public.project_member pm where pm.project_id = p and pm.user_id = app.user_id() and pm.org_id = app.org_id()
$$;

-- Moves a returned item back to the first column in progress (section 8.2).
create function app.return_item(p_task uuid) returns void
language sql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
  update public.plan_task t set board_column_id = app.column_for(t.project_id, 'in_progress'), updated_at = now(), version = t.version + 1
  where t.id = p_task
$$;

-- The product owner accepts or returns a done item (section 8.2): ours, for any item; the client's, for
-- the items shared with their party; the project manager when no product owner is named. Returning
-- needs a reason and moves the item back to the first column in progress. An item accepted is not
-- accepted again. Returns the answer.
create function app.accept_item(p_task uuid, p_outcome text, p_reason text, p_today date) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  t public.plan_task;
  s public.agile_setup;
  v_party uuid;
  v_po uuid;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_id uuid := app.uuidv7();
begin
  select * into t from public.plan_task where id = p_task and org_id = app.org_id() for update;
  select * into s from public.agile_setup where project_id = t.project_id;
  v_party := app.reading_party(t.project_id);
  if t.id is null or t.backlog_rank is null or s.project_id is null
     or not (app.sees_plan(t.project_id) or (v_party is not null and t.id in (select app.shared_task_ids(t.project_id, v_party)))) then
    raise exception 'item not found' using errcode = 'P0002';
  end if;
  if s.product_owner_id is not null then
    if not app.is_product_owner(t.project_id) then raise exception 'only the product owner accepts or returns items' using errcode = '42501'; end if;
    v_po := s.product_owner_id;
  else
    if not app.is_project_manager(t.project_id) then
      raise exception 'only the project manager answers while no product owner is named' using errcode = '42501';
    end if;
    v_po := app.my_person(t.project_id);
  end if;
  if p_today is null then raise exception 'the project date is required' using errcode = '23502'; end if;
  if coalesce(p_outcome, '') not in ('accepted', 'returned') then raise exception 'unknownOutcome' using errcode = '22023'; end if;
  if p_outcome = 'returned' and (v_reason is null or length(v_reason) > 500) then
    raise exception 'an item is returned with its reason' using errcode = '23514';
  end if;
  if t.status <> 'done' then raise exception 'notDone' using errcode = '22023'; end if;
  if p_outcome = 'accepted' and (select a.outcome from public.item_acceptance a where a.task_id = t.id order by a.at desc, a.id desc limit 1) = 'accepted' then
    raise exception 'alreadyAccepted' using errcode = '22023';
  end if;
  perform set_config('app.today', p_today::text, true);
  insert into public.item_acceptance (id, org_id, project_id, task_id, outcome, reason, product_owner_id, recorded_by, evidence, on_day)
  values (v_id, t.org_id, t.project_id, t.id, p_outcome, case when p_outcome = 'returned' then v_reason end, v_po, app.user_id(), 'in_app', p_today);
  if p_outcome = 'returned' then perform app.return_item(t.id); end if;
  return v_id;
end $$;

-- A manager records the client's product owner's answer given aloud in the review, by email or by
-- letter (section 13.4), with a note and the review it was given in. It names who recorded it and never
-- counts as the client's own tap. Returns the answer.
create function app.record_item_acceptance(p_task uuid, p_outcome text, p_reason text, p_evidence text, p_note text, p_review uuid, p_today date)
returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  t public.plan_task;
  s public.agile_setup;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_id uuid := app.uuidv7();
begin
  select * into t from public.plan_task where id = p_task and org_id = app.org_id() for update;
  select * into s from public.agile_setup where project_id = t.project_id;
  if t.id is null or t.backlog_rank is null or s.project_id is null or not app.manages_project(t.project_id) then
    raise exception 'item not found' using errcode = 'P0002';
  end if;
  if not exists (select 1 from public.person pe join public.party pa on pa.id = pe.party_id
                 where pe.id = s.product_owner_id and pa.kind = 'client' and s.client_part = 'with_client') then
    raise exception 'notClientProductOwner' using errcode = '22023', detail = 'A manager records the answer of the client''s product owner.';
  end if;
  if coalesce(p_evidence, '') not in ('said_in_review', 'email', 'letter') then raise exception 'unknownEvidence' using errcode = '22023'; end if;
  if p_today is null then raise exception 'the project date is required' using errcode = '23502'; end if;
  if coalesce(p_outcome, '') not in ('accepted', 'returned') then raise exception 'unknownOutcome' using errcode = '22023'; end if;
  if p_outcome = 'returned' and (v_reason is null or length(v_reason) > 500) then
    raise exception 'an item is returned with its reason' using errcode = '23514';
  end if;
  if p_review is not null and not exists (select 1 from public.sprint_review r where r.id = p_review and r.project_id = t.project_id) then
    raise exception 'review not found' using errcode = 'P0002';
  end if;
  if t.status <> 'done' then raise exception 'notDone' using errcode = '22023'; end if;
  if p_outcome = 'accepted' and (select a.outcome from public.item_acceptance a where a.task_id = t.id order by a.at desc, a.id desc limit 1) = 'accepted' then
    raise exception 'alreadyAccepted' using errcode = '22023';
  end if;
  perform set_config('app.today', p_today::text, true);
  insert into public.item_acceptance (id, org_id, project_id, task_id, outcome, reason, product_owner_id, recorded_by, evidence, note, review_id, on_day)
  values (v_id, t.org_id, t.project_id, t.id, p_outcome, case when p_outcome = 'returned' then v_reason end, s.product_owner_id, app.user_id(),
    p_evidence, v_note, p_review, p_today);
  if p_outcome = 'returned' then perform app.return_item(t.id); end if;
  return v_id;
end $$;

-- A person's stand-up for a day of the active sprint (section 10.1): their own, or, from the managers and
-- the team lead, one recorded for them "as told". The person has an item in the sprint, and each stuck
-- item is one of theirs in it. It changes until the day ends; an answer the person gave themselves is
-- not replaced by one recorded for them. Returns the answer and its version.
create function app.answer_standup(p_sprint uuid, p_person uuid, p_today_line text, p_stuck jsonb, p_today date)
returns table (answer_id uuid, version integer)
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
#variable_conflict use_column
declare
  x public.sprint;
  a public.standup_answer;
  v_self boolean := app.is_me(p_person);
  v_line text := nullif(btrim(coalesce(p_today_line, '')), '');
  v_stuck jsonb := coalesce(p_stuck, '[]');
  v_id uuid;
  v_version integer;
begin
  select * into x from public.sprint s where s.id = p_sprint and s.org_id = app.org_id();
  if x.id is null or not app.can_see_project(x.project_id) then raise exception 'sprint not found' using errcode = 'P0002'; end if;
  if not v_self and not app.runs_sprints(x.project_id) then
    raise exception 'a person answers their own stand-up; the team lead and the managers record one for them' using errcode = '42501';
  end if;
  if x.state <> 'active' then raise exception 'sprintNotActive' using errcode = '22023'; end if;
  if p_today is null or p_today not between x.starts_on and x.ends_on then raise exception 'notASprintDay' using errcode = '22023'; end if;
  if not exists (select 1 from public.task_assignment ta join public.plan_task t on t.id = ta.task_id
                 where ta.person_id = p_person and t.sprint_id = x.id and t.backlog_rank is not null) then
    raise exception 'notInSprint' using errcode = '22023';
  end if;
  if length(coalesce(v_line, '')) > 280 or not app.valid_stuck(v_stuck) then raise exception 'invalid answer' using errcode = '23514'; end if;
  if exists (select 1 from jsonb_array_elements(v_stuck) j
             where not exists (select 1 from public.task_assignment ta join public.plan_task t on t.id = ta.task_id
                               where t.id = (j->>'taskId')::uuid and ta.person_id = p_person and t.sprint_id = x.id)) then
    raise exception 'stuckNotTheirs' using errcode = '22023';
  end if;
  v_stuck := (select coalesce(jsonb_agg(jsonb_build_object('taskId', j->>'taskId', 'line', btrim(j->>'line')) order by n), '[]')
              from jsonb_array_elements(v_stuck) with ordinality as l(j, n));
  perform pg_advisory_xact_lock(hashtextextended(x.id::text || p_person::text || p_today::text, 0));
  select * into a from public.standup_answer s where s.sprint_id = x.id and s.person_id = p_person and s.on_day = p_today for update;
  if a.id is null then
    v_id := app.uuidv7();
    insert into public.standup_answer (id, org_id, project_id, sprint_id, person_id, on_day, today_line, stuck, recorded_by, as_told)
    values (v_id, x.org_id, x.project_id, x.id, p_person, p_today, v_line, v_stuck, app.user_id(), not v_self)
    returning standup_answer.version into v_version;
  else
    if not a.as_told and not v_self then raise exception 'answeredByThem' using errcode = '22023'; end if;
    update public.standup_answer s set today_line = v_line, stuck = v_stuck, recorded_by = app.user_id(), as_told = not v_self, at = now()
    where s.id = a.id returning s.id, s.version into v_id, v_version;
  end if;
  return query select v_id, v_version;
end $$;

-- The stand-up's summary for a day of a sprint (section 10.1), for the managers, the team lead and the
-- team members of our organisation: the answers given (stuck items first), how many people with an item
-- in the sprint have answered and how many answers are still to come, and how many items are stuck.
-- Never who has not answered: no name or id of a person who has not answered is in it (decision D6).
create function app.standup_summary(p_sprint uuid, p_day date)
returns table (answers jsonb, answered integer, expected integer, still_to_come integer, stuck_items integer)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  with x as (
    select s.* from public.sprint s where s.id = p_sprint and s.org_id = app.org_id() and app.reads_team_records(s.project_id)),
  asked as (
    select distinct ta.person_id from x
    join public.plan_task t on t.sprint_id = x.id and t.backlog_rank is not null
    join public.task_assignment ta on ta.task_id = t.id),
  given as (
    select a.*, pe.name as person_name, u.name as recorded_by_name from x
    join public.standup_answer a on a.sprint_id = x.id and a.on_day = p_day
    join public.person pe on pe.id = a.person_id
    join public.app_user u on u.id = a.recorded_by)
  select
    coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'personId', g.person_id, 'name', g.person_name, 'at', g.at,
                'todayLine', g.today_line, 'stuck', g.stuck, 'asTold', g.as_told, 'recordedBy', g.recorded_by_name)
              order by jsonb_array_length(g.stuck) = 0, g.at, g.id) from given g), '[]'),
    (select count(*)::integer from given g where g.person_id in (select person_id from asked)),
    (select count(*)::integer from asked),
    (select count(*)::integer from asked a where a.person_id not in (select g.person_id from given g)),
    (select count(distinct j->>'taskId')::integer from given g, jsonb_array_elements(g.stuck) j)
  from x
$$;

-- The caller's own notes of a retrospective, so they can change or remove them (decision E55). No other
-- function gives anyone a note's author.
create function app.my_retro_notes(p_retrospective uuid) returns setof uuid
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select n.id from public.retro_note n
  where n.retrospective_id = p_retrospective and n.org_id = app.org_id() and n.author_id = app.user_id()
    and app.reads_team_records(n.project_id)
  order by n.created_at, n.id
$$;

-- A new backlog item for one of the steps below: a story or a task at the foot of the backlog, in a
-- sprint or not, under the sprint's phase on a Mixed project, assigned to a person when one is given.
create function app.add_item(p_project uuid, p_kind task_kind, p_name text, p_sprint uuid, p_owner uuid, p_today date) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_id uuid := app.uuidv7();
  v_parent uuid;
begin
  if p_today is not null then perform set_config('app.today', p_today::text, true); end if;
  if (select pr.approach from public.project pr where pr.id = p_project) = 'hybrid' then
    select x.phase_id into v_parent from public.sprint x where x.id = p_sprint;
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

-- A "What we will try" note becomes a task in a planned or active sprint, with an owner chosen (section
-- 10.3): the managers and the team lead. Returns the task.
create function app.note_to_task(p_note uuid, p_sprint uuid, p_owner uuid, p_today date) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  n public.retro_note;
  v_id uuid;
begin
  select * into n from public.retro_note where id = p_note and org_id = app.org_id() for update;
  if n.id is null or not app.reads_team_records(n.project_id) then raise exception 'note not found' using errcode = 'P0002'; end if;
  if not app.runs_sprints(n.project_id) then raise exception 'only the managers and the team lead make a note a task' using errcode = '42501'; end if;
  if n.list <> 'try' then raise exception 'notATry' using errcode = '22023'; end if;
  if n.became_task_id is not null or n.became_entry_id is not null then raise exception 'alreadyBecame' using errcode = '22023'; end if;
  if not exists (select 1 from public.sprint x where x.id = p_sprint and x.project_id = n.project_id and x.state in ('planned', 'active')) then
    raise exception 'sprintNotOpen' using errcode = '22023';
  end if;
  if p_owner is not null and not exists (select 1 from public.person pe where pe.id = p_owner and pe.project_id = n.project_id) then
    raise exception 'person not found' using errcode = 'P0002';
  end if;
  v_id := app.add_item(n.project_id, 'task', n.body, p_sprint, p_owner, p_today);
  update public.retro_note set became_task_id = v_id where id = n.id;
  return v_id;
end $$;

-- A "What held us back" or "What we will try" note becomes a draft lesson in the lessons register, which
-- a manager confirms as every draft is (section 10.3): the managers and the team lead. Returns the entry.
create function app.note_to_lesson(p_note uuid, p_today date) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  n public.retro_note;
  v_id uuid := app.uuidv7();
begin
  select * into n from public.retro_note where id = p_note and org_id = app.org_id() for update;
  if n.id is null or not app.reads_team_records(n.project_id) then raise exception 'note not found' using errcode = 'P0002'; end if;
  if not app.runs_sprints(n.project_id) then raise exception 'only the managers and the team lead make a note a lesson' using errcode = '42501'; end if;
  if n.list not in ('held_back', 'try') then raise exception 'notALesson' using errcode = '22023'; end if;
  if n.became_task_id is not null or n.became_entry_id is not null then raise exception 'alreadyBecame' using errcode = '22023'; end if;
  if p_today is null then raise exception 'the project date is required' using errcode = '23502'; end if;
  insert into public.register_entry (id, org_id, project_id, kind, title, status, raised_on, fields, state, origin, created_by)
  values (v_id, n.org_id, n.project_id, 'lesson', n.body, 'open', p_today, '{"whatHappened": null, "learned": null, "nextTime": null}', 'draft', 'team',
    app.user_id());
  update public.retro_note set became_entry_id = v_id where id = n.id;
  return v_id;
end $$;

-- A line of a review's feedback becomes a story at the foot of the backlog (section 10.2): the managers
-- and the team lead. Returns the item.
create function app.feedback_to_backlog(p_feedback uuid, p_today date) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  f public.review_feedback;
  v_sprint uuid;
  v_id uuid;
begin
  select * into f from public.review_feedback where id = p_feedback and org_id = app.org_id() for update;
  if f.id is null or not app.sees_plan(f.project_id) then raise exception 'feedback not found' using errcode = 'P0002'; end if;
  if not app.runs_sprints(f.project_id) then raise exception 'only the managers and the team lead add feedback to the backlog' using errcode = '42501'; end if;
  if f.became <> 'noted' then raise exception 'alreadyBecame' using errcode = '22023'; end if;
  select r.sprint_id into v_sprint from public.sprint_review r where r.id = f.review_id;
  v_id := app.add_item(f.project_id, 'story', f.line, null, null, p_today);
  if (select pr.approach from public.project pr where pr.id = f.project_id) = 'hybrid' then
    update public.plan_task t set parent_id = (select x.phase_id from public.sprint x where x.id = v_sprint)
    where t.id = v_id and (select x.phase_id from public.sprint x where x.id = v_sprint) is not null;
  end if;
  update public.review_feedback set became = 'item', became_task_id = v_id where id = f.id;
  return v_id;
end $$;

-- A line of a review's feedback becomes a request from a client or vendor party of the project, which
-- goes through the scope guard as every request does (section 10.2): the managers, who keep the change
-- log. Received on the day the review was held, from the person who said it when they are on that party.
-- Returns the request.
create function app.feedback_to_request(p_feedback uuid, p_party uuid) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  f public.review_feedback;
  v_id uuid := app.uuidv7();
begin
  select * into f from public.review_feedback where id = p_feedback and org_id = app.org_id() for update;
  if f.id is null or not app.manages_project(f.project_id) then raise exception 'feedback not found' using errcode = 'P0002'; end if;
  if f.became <> 'noted' then raise exception 'alreadyBecame' using errcode = '22023'; end if;
  if not exists (select 1 from public.party pa where pa.id = p_party and pa.project_id = f.project_id and pa.kind in ('client', 'vendor')) then
    raise exception 'party not found' using errcode = 'P0002';
  end if;
  insert into public.change_request (id, org_id, project_id, origin, request, received_on, from_person_id, created_by)
  values (v_id, f.org_id, f.project_id, 'client', f.line, (select r.held_on from public.sprint_review r where r.id = f.review_id),
    (select pe.id from public.person pe where pe.id = f.from_person_id and pe.party_id = p_party), app.user_id());
  update public.review_feedback set became = 'request', became_change_id = v_id where id = f.id;
  return v_id;
end $$;

-- A stuck item on the stand-up becomes an issue owned by the team lead and linked to the item (section
-- 10.1): confirmed when a manager makes it, a draft a manager confirms when the team lead does. Its
-- title is the caller's own choice; the stuck line is not copied, so the person's own words stay in the
-- stand-up. Returns the entry.
create function app.stuck_to_issue(p_answer uuid, p_task uuid, p_title text, p_today date) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  a public.standup_answer;
  v_title text := btrim(coalesce(p_title, ''));
  v_manager boolean;
  v_id uuid := app.uuidv7();
begin
  select * into a from public.standup_answer where id = p_answer and org_id = app.org_id();
  if a.id is null or not app.reads_team_records(a.project_id) then raise exception 'answer not found' using errcode = 'P0002'; end if;
  if not app.runs_sprints(a.project_id) then raise exception 'only the managers and the team lead make a stuck item an issue' using errcode = '42501'; end if;
  if not exists (select 1 from jsonb_array_elements(a.stuck) j where (j->>'taskId')::uuid = p_task) then
    raise exception 'notStuck' using errcode = '22023';
  end if;
  if length(v_title) not between 1 and 300 then raise exception 'invalid title' using errcode = '23514'; end if;
  if p_today is null then raise exception 'the project date is required' using errcode = '23502'; end if;
  v_manager := app.manages_project(a.project_id);
  insert into public.register_entry (id, org_id, project_id, kind, title, owner_person_id, status, raised_on, fields, state, origin, confirmed_by, created_by)
  values (v_id, a.org_id, a.project_id, 'issue', v_title, (select s.team_lead_id from public.agile_setup s where s.project_id = a.project_id), 'open', p_today,
    '{"impact": null, "action": null}', case when v_manager then 'confirmed' else 'draft' end::register_state,
    case when v_manager then 'manager' else 'team' end::register_origin, case when v_manager then app.user_id() end, app.user_id());
  insert into public.record_link (id, org_id, project_id, from_type, from_id, to_type, to_id, relation, created_by)
  values (app.uuidv7(), a.org_id, a.project_id, 'register_entry', v_id, 'plan_task', p_task, 'affects', app.user_id());
  return v_id;
end $$;

-- Checking in (migration 0006), widened: the team lead also records a check-in for an owner without an
-- account, as the stand-up recorded "as told" saves the confidence of each item. Otherwise unchanged.
create or replace function app.check_in(p_task uuid, p_person uuid, p_confidence confidence, p_percent smallint, p_note text,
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
     and not (owner.user_id is null and app.runs_sprints(t.project_id)) then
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

-- Row-level security.
alter table standup_answer enable row level security;
alter table sprint_review enable row level security;
alter table review_feedback enable row level security;
alter table retrospective enable row level security;
alter table retro_note enable row level security;

-- Stand-up answers: the managers and the team of our organisation; a guest on the team, such as a
-- vendor's person, only their own party's.
create policy standup_answer_select on standup_answer for select using (
  org_id = app.org_id() and (app.reads_team_records(project_id)
    or (app.org_role() = 'guest' and app.project_role(project_id) in ('team', 'vendor_rep') and app.in_my_party(person_id, project_id))));

create policy sprint_review_select on sprint_review for select using (org_id = app.org_id() and app.sees_plan(project_id));
create policy sprint_review_insert on sprint_review for insert with check (org_id = app.org_id() and app.runs_sprints(project_id));
create policy sprint_review_update on sprint_review for update
  using (org_id = app.org_id() and app.runs_sprints(project_id))
  with check (org_id = app.org_id() and app.runs_sprints(project_id));

create policy review_feedback_select on review_feedback for select using (org_id = app.org_id() and app.sees_plan(project_id));
create policy review_feedback_insert on review_feedback for insert with check (org_id = app.org_id() and app.runs_sprints(project_id));
create policy review_feedback_delete on review_feedback for delete using (org_id = app.org_id() and app.runs_sprints(project_id) and became = 'noted');

create policy retrospective_select on retrospective for select using (org_id = app.org_id() and app.reads_team_records(project_id));
create policy retrospective_insert on retrospective for insert with check (org_id = app.org_id() and app.runs_sprints(project_id));
create policy retrospective_update on retrospective for update
  using (org_id = app.org_id() and app.runs_sprints(project_id))
  with check (org_id = app.org_id() and app.runs_sprints(project_id));

-- Notes: read by the managers and the team of our organisation; each changed or removed by its author
-- alone.
create policy retro_note_select on retro_note for select using (org_id = app.org_id() and app.reads_team_records(project_id));
create policy retro_note_insert on retro_note for insert with check (
  org_id = app.org_id() and app.reads_team_records(project_id) and author_id = app.user_id());
create policy retro_note_update on retro_note for update
  using (org_id = app.org_id() and app.reads_team_records(project_id) and author_id = app.user_id())
  with check (org_id = app.org_id() and app.reads_team_records(project_id) and author_id = app.user_id());
create policy retro_note_delete on retro_note for delete using (
  org_id = app.org_id() and app.reads_team_records(project_id) and author_id = app.user_id() and became_task_id is null and became_entry_id is null);

-- Privileges. Stand-up answers are written only by app.answer_standup; what a note or a feedback line
-- became only by the functions above; a note's author is never selected.
revoke execute on all functions in schema app from public;
grant execute on function
  app.valid_stuck(jsonb),
  app.reads_team_records(uuid),
  app.accept_item(uuid, text, text, date),
  app.record_item_acceptance(uuid, text, text, text, text, uuid, date),
  app.answer_standup(uuid, uuid, text, jsonb, date),
  app.standup_summary(uuid, date),
  app.my_retro_notes(uuid),
  app.note_to_task(uuid, uuid, uuid, date),
  app.note_to_lesson(uuid, date),
  app.feedback_to_backlog(uuid, date),
  app.feedback_to_request(uuid, uuid),
  app.stuck_to_issue(uuid, uuid, text, date),
  app.check_in(uuid, uuid, confidence, smallint, text, uuid, date)
  to almodeer_app;

grant select on standup_answer to almodeer_app;
grant select, insert on sprint_review, retrospective to almodeer_app;
grant update (held_on, people, next_line, updated_at, version) on sprint_review to almodeer_app;
grant update (held_on, updated_at, version) on retrospective to almodeer_app;
grant select, insert, delete on review_feedback to almodeer_app;
grant select (id, org_id, project_id, retrospective_id, list, body, became_task_id, became_entry_id, created_at, updated_at, version) on retro_note to almodeer_app;
grant insert (id, org_id, project_id, retrospective_id, list, body), delete on retro_note to almodeer_app;
grant update (list, body, updated_at, version) on retro_note to almodeer_app;
