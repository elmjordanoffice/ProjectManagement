-- Deputy's first drafts of the registers stay on offer until Deputy has drafted them once, or a manager turns the offer down
-- (docs/spaces-and-registers.md section 8).
--
-- The offer went as soon as any register held a row, so whoever wrote one risk or lesson by hand before Deputy's first drafts
-- lost it without a word. What ends it otherwise is a manager's own no, which is kept here, one for a project. Whoever said it
-- can take it back; the other manager cannot take back what somebody else decided. Nobody else on the project reads it.
create table register_draft_refusal (
  project_id uuid primary key,
  org_id uuid not null,
  refused_by uuid not null references app_user(id),
  refused_at timestamptz not null default now(),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade
);

alter table register_draft_refusal enable row level security;

create policy register_draft_refusal_select on register_draft_refusal for select using (org_id = app.org_id() and app.manages_project(project_id));
create policy register_draft_refusal_insert on register_draft_refusal for insert with check (
  org_id = app.org_id() and app.manages_project(project_id) and refused_by = app.user_id());
create policy register_draft_refusal_delete on register_draft_refusal for delete using (
  org_id = app.org_id() and app.manages_project(project_id) and refused_by = app.user_id());

grant select, insert, delete on register_draft_refusal to almodeer_app;

-- An archived project is read-only: every new table with a project's id gets the guard.
select app.install_archive_guards();
