-- Whoever has new days because someone else's work moved is told so in "Since you last looked" (docs/reports-and-sponsor.md
-- section 13, decision E183).
--
-- A task's days follow from the plan each time it is read, so nothing said that they had changed: the history holds the change of
-- the one task that a manager moved, and whoever does the work after it had to find out. When a manager gives work new days, what
-- moves with it is kept here with the days it had, for our own people who do it. What the days are now is read from the plan, so a
-- change that was taken back tells nobody anything.
--
-- What moved is said, and never who moved it. A client, a vendor and the sponsor are not told: they are asked and told by us.

create table task_move (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  -- The task that has other days, and those it had.
  task_id uuid not null,
  start_was date not null,
  finish_was date not null,
  -- The task that was given new days. Null when several were, in one change, or once it is deleted.
  cause_id uuid references plan_task(id) on delete set null,
  -- Whose own list leaves it out. No reading gives it to anybody.
  moved_by uuid not null references app_user(id) on delete cascade,
  moved_at timestamptz not null default now(),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, task_id) references plan_task(project_id, id) on delete cascade
);
create index task_move_task_idx on task_move(project_id, task_id, moved_at);
create index task_move_cause_idx on task_move(cause_id);
create index task_move_person_idx on task_move(moved_by);
-- No policy and no grant: only the two functions below reach it.
alter table task_move enable row level security;

-- Keeps the days that work had until a manager gave other work new days. Only of work that somebody of ours does who can read it
-- here and isn't the one who moves it. The list goes back thirty days, and so does what is kept.
create function app.keep_moves(p_project uuid, p_cause uuid, p_moved jsonb) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if not app.manages_project(p_project) then raise exception 'only a manager moves work' using errcode = '42501'; end if;
  delete from public.task_move v where v.project_id = p_project and v.moved_at < now() - interval '30 days';
  insert into public.task_move (id, org_id, project_id, task_id, start_was, finish_was, cause_id, moved_by)
  select app.uuidv7(), app.org_id(), p_project, t.id, m.start, m.finish,
    (select c.id from public.plan_task c where c.id = p_cause and c.project_id = p_project), app.user_id()
  from jsonb_to_recordset(p_moved) as m(task uuid, start date, finish date)
  join public.plan_task t on t.id = m.task and t.project_id = p_project
  where exists (
    select 1 from public.task_assignment a
    join public.person pe on pe.id = a.person_id
    join public.party pa on pa.id = pe.party_id
    where a.task_id = t.id and pa.kind = 'internal' and pe.user_id is not null and pe.user_id <> app.user_id());
end $$;

-- The reader's own work that others' new days moved since they last looked: the days it had then, and the newest cause. Our own
-- people alone, on the project as its team or its managers.
create function app.my_moves(p_project uuid, p_since timestamptz)
returns table (task_id uuid, start_was date, finish_was date, cause_id uuid, at timestamptz)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select v.task_id, (array_agg(v.start_was order by v.moved_at, v.id))[1], (array_agg(v.finish_was order by v.moved_at, v.id))[1],
    (array_agg(v.cause_id order by v.moved_at desc, v.id desc))[1], max(v.moved_at)
  from public.task_move v
  where v.org_id = app.org_id() and v.project_id = p_project and v.moved_by <> app.user_id()
    and v.moved_at > greatest(p_since, now() - interval '30 days')
    and app.project_role(p_project) in ('manager', 'co_manager', 'team')
    and exists (
      select 1 from public.task_assignment a
      join public.person pe on pe.id = a.person_id
      join public.party pa on pa.id = pe.party_id
      where a.task_id = v.task_id and pa.kind = 'internal' and pe.user_id = app.user_id())
  group by v.task_id
$$;

revoke all on function app.keep_moves(uuid, uuid, jsonb), app.my_moves(uuid, timestamptz) from public;
grant execute on function app.keep_moves(uuid, uuid, jsonb), app.my_moves(uuid, timestamptz) to almodeer_app;

select app.install_archive_guards();
