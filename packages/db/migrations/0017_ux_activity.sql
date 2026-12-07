-- A task's activity and editing the plan in blocks (UX pass: UX-55, UX-60). Additive only.
--
-- Comments name people on the project (mentions) and carry files (attachments), seen by exactly the
-- people who see the task and its comments. Deleting tasks keeps what was removed for a day, for the
-- person who deleted them only, so the deletion is one change they can undo.

-- A comment's task and project, so the rows that hang off a comment are tied to the same ones.
alter table task_comment
  add constraint task_comment_task_id_unique unique (task_id, id),
  add constraint task_comment_project_id_unique unique (project_id, id);

-- A comment may be only files: the text is then empty. The server refuses a comment with neither.
alter table task_comment drop constraint task_comment_body_check;
alter table task_comment add constraint task_comment_body_check check (length(body) <= 5000);

-- The people a comment names with "@". A mention shows the name only: nobody is told until
-- notifications exist (Phase 5). The person is someone on the same project.
create table task_comment_mention (
  org_id uuid not null,
  project_id uuid not null,
  comment_id uuid not null,
  person_id uuid not null,
  primary key (comment_id, person_id),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, comment_id) references task_comment(project_id, id) on delete cascade,
  foreign key (project_id, person_id) references person(project_id, id) on delete cascade
);
create index task_comment_mention_person_idx on task_comment_mention(person_id);

-- A file on a comment, stored encrypted like every uploaded file (apps/server/src/files.ts). A file
-- is uploaded first and waits, seen only by the person who uploaded it, until their comment is sent
-- with it; it then belongs to that comment and goes when the comment does.
create table task_attachment (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  task_id uuid not null,
  comment_id uuid,
  file_key text not null,
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  file_name text not null check (length(file_name) between 1 and 255),
  file_size integer not null check (file_size > 0),
  uploaded_by uuid not null references app_user(id),
  created_at timestamptz not null default now(),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, task_id) references plan_task(project_id, id) on delete cascade,
  foreign key (task_id, comment_id) references task_comment(task_id, id) on delete cascade
);
create index task_attachment_task_idx on task_attachment(task_id, comment_id);

alter table task_comment_mention enable row level security;
alter table task_attachment enable row level security;

-- Mentions are read with the comment, and written or removed only by the comment's author.
create policy task_comment_mention_select on task_comment_mention for select using (org_id = app.org_id() and app.sees_plan(project_id));
create policy task_comment_mention_insert on task_comment_mention for insert with check (
  org_id = app.org_id() and app.sees_plan(project_id)
  and exists (select 1 from task_comment c where c.id = comment_id and c.author_id = app.user_id()));
create policy task_comment_mention_delete on task_comment_mention for delete using (
  org_id = app.org_id() and app.sees_plan(project_id)
  and exists (select 1 from task_comment c where c.id = comment_id and c.author_id = app.user_id()));

-- Files follow the task: whoever sees the plan sees the files on its comments, and nobody else, so
-- a client's or vendor's people never reach them. A file not yet sent is its uploader's alone, and
-- they attach it only to a comment of their own on the same task.
create policy task_attachment_select on task_attachment for select using (
  org_id = app.org_id() and app.sees_plan(project_id) and (comment_id is not null or uploaded_by = app.user_id()));
create policy task_attachment_insert on task_attachment for insert with check (
  org_id = app.org_id() and app.sees_plan(project_id) and uploaded_by = app.user_id() and comment_id is null);
create policy task_attachment_update on task_attachment for update
  using (org_id = app.org_id() and app.sees_plan(project_id) and uploaded_by = app.user_id() and comment_id is null)
  with check (org_id = app.org_id() and app.sees_plan(project_id) and uploaded_by = app.user_id()
    and exists (select 1 from task_comment c where c.id = comment_id and c.author_id = app.user_id()));
create policy task_attachment_delete on task_attachment for delete using (
  org_id = app.org_id() and app.sees_plan(project_id) and uploaded_by = app.user_id() and comment_id is null);

-- Open task panels fetch again when a file is attached or removed.
create trigger task_attachment_notify after insert or update or delete on task_attachment for each row execute function app.notify_plan();

grant select, insert, delete on task_comment_mention, task_attachment to almodeer_app;
grant update (comment_id) on task_attachment to almodeer_app;

-- What deleting tasks removed, kept so the person who deleted them can put them back with one undo.
-- `task_ids` are the tasks they chose; `saved` holds every row that went with them, table by table:
-- the tasks under them, their links, people, comments with their mentions and files, check-ins,
-- progress drafts and a milestone's delivery, and the contract date rules that counted from them
-- (the rules stay, without the task, so only which task they counted from is saved). Kept for a day,
-- then dropped. No one reads this table: only app.delete_tasks and app.restore_tasks reach it. Every
-- table that refers to plan_task must be saved here; a database test lists them, so a new one cannot
-- be forgotten.
create table plan_trash (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  deleted_by uuid not null references app_user(id),
  deleted_at timestamptz not null default now(),
  task_ids uuid[] not null check (cardinality(task_ids) between 1 and 2000),
  saved jsonb not null check (jsonb_typeof(saved) = 'object'),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade
);
create index plan_trash_org_idx on plan_trash(org_id, deleted_at);
alter table plan_trash enable row level security;

-- Deletes tasks (each with what is under it) in one change and returns what to give
-- app.restore_tasks to put them back. `p_tasks` is [{"id", "version"}] as the person saw them: when
-- any has changed or gone since, nothing is deleted. The project manager and co-manager only.
create function app.delete_tasks(p_project uuid, p_tasks jsonb) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_ids uuid[];
  v_all uuid[];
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
                 from public.due_rule d where d.anchor_task_id = any(v_all))));
  delete from public.plan_task where id = any(v_ids);
  return v_trash;
end $$;

-- Puts back what app.delete_tasks removed, as it was, for the person who deleted it. Refused when a
-- summary task a deleted task sat under has gone since. Links to tasks deleted since, and people
-- taken off the project since, do not come back. Returns the chosen tasks and their versions.
create function app.restore_tasks(p_trash uuid) returns table (task_id uuid, version integer)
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
  delete from public.plan_trash x where x.id = p_trash;
  return query select t.id, t.version from public.plan_task t where t.id = any(r.task_ids);
end $$;

revoke all on function app.delete_tasks(uuid, jsonb), app.restore_tasks(uuid) from public;
grant execute on function app.delete_tasks(uuid, jsonb), app.restore_tasks(uuid) to almodeer_app;
