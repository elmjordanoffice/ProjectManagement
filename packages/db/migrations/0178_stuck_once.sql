-- One stuck item becomes one issue (docs/delivery-and-agile.md section 10.1), from the third review of 24 December 2026.
--
-- Nothing said that a stuck item had been made an issue already, so it could be made one again, by the same person or by
-- two at the same moment. `standup_issue` keeps which stuck item of which answer became which entry, and
-- `app.stuck_to_issue` holds the answer while it looks. The answer itself isn't written: the person's words, their
-- version and what the audit trail says of them stay as they are, and whatever they answer afterwards, the issue stays.
--
-- Issues made before this are in the issue log with their link to the item, as they were. Nothing says which of them came
-- from a stand-up, so none is guessed at.
--
-- Who may read it (tested in packages/db/test/agile.test.ts and sponsor.test.ts): those who may make an issue of a stuck
-- item, the managers and the team lead. Whether they read the issue itself follows the register's own rule: a draft is the
-- managers' alone. Nobody writes it but the function.

-- The item is kept by its id alone, as the answer keeps it, so an item deleted since takes nothing from either.
create table standup_issue (
  answer_id uuid not null,
  task_id uuid not null,
  org_id uuid not null,
  project_id uuid not null,
  entry_id uuid not null unique,
  created_by uuid not null references app_user(id),
  created_at timestamptz not null default now(),
  primary key (answer_id, task_id),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, answer_id) references standup_answer(project_id, id) on delete cascade,
  foreign key (project_id, entry_id) references register_entry(project_id, id) on delete cascade
);
alter table standup_issue enable row level security;
create policy standup_issue_select on standup_issue for select using (org_id = app.org_id() and app.runs_sprints(project_id));
grant select on standup_issue to almodeer_app;
select app.install_archive_guards();

-- As migration 0044 has it, and once: the answer is held, and a stuck item that became an issue is refused.
create or replace function app.stuck_to_issue(p_answer uuid, p_task uuid, p_title text, p_today date) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  a public.standup_answer;
  v_title text := btrim(coalesce(p_title, ''));
  v_manager boolean;
  v_id uuid := app.uuidv7();
begin
  select * into a from public.standup_answer where id = p_answer and org_id = app.org_id() for update;
  if a.id is null or not app.reads_team_records(a.project_id) then raise exception 'answer not found' using errcode = 'P0002'; end if;
  if not app.runs_sprints(a.project_id) then raise exception 'only the managers and the team lead make a stuck item an issue' using errcode = '42501'; end if;
  if exists (select 1 from public.standup_issue i where i.answer_id = a.id and i.task_id = p_task) then
    raise exception 'alreadyBecame' using errcode = '22023';
  end if;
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
  insert into public.standup_issue (answer_id, task_id, org_id, project_id, entry_id, created_by) values (a.id, p_task, a.org_id, a.project_id, v_id, app.user_id());
  return v_id;
end $$;
