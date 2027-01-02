-- What changes says so, in every table that somebody's open page shows (docs/architecture.md section 3.6.1).
--
-- Until now `app.notify_plan` was asked for by the tables of the plan and its registers alone, and only the plan's own pages heard it.
-- A closure pack, a fact of the contract, a file, a benefit, somebody taken off the project: none of them was ever said, so a page
-- that stood open went on showing what had been. Now each such table says it, and says for whom:
--
-- - `all`: whoever is on the project may read something of it, a client or a vendor among them.
-- - `ours`: whoever reads the plan (`app.sees_plan`). Nobody else is told that there is anything.
-- - `managers`: the manager and the co-manager alone.
-- - `leads`: they, and whoever leads the organisation.
-- - `org`: the organisation's members, guests not among them.
--
-- A row about one person's own place, such as a membership, says so to that person too (`who`), and so does the end of a session.
-- A second argument is for what somebody writes and the app saves as they go. It names the column that says how the row stands, or `*`
-- where a row is only ever a draft's; a change that finds and leaves a draft is somebody writing (`words`). The pages that show such
-- words read them at once, and the rest wait, so an hour of writing doesn't keep everybody's pages reading.
--
-- `by` is whose change it was. It goes no further than the server, which tells them alone that it was theirs (`mine`): their own page
-- has read it already.
--
-- As before, what is said holds ids and these words, never what a row holds, and what it is said of is fetched under the reader's own access.

-- Says one thing. What isn't known, such as the project of something of the organisation's own, is left out.
create function app.say_changed(said jsonb) returns void
language sql security definer set search_path = pg_catalog, public, pg_temp as $$
  select pg_notify('almodeer_plan', jsonb_strip_nulls(said || jsonb_build_object('by', app.user_id()))::text)
$$;
revoke execute on function app.say_changed(jsonb) from public;

create or replace function app.notify_plan() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  rec record;
  v_for text := coalesce(tg_argv[0], 'ours');
  v_who uuid;
  v_said jsonb;
begin
  if tg_op = 'DELETE' then rec := old; else rec := new; end if;
  v_said := jsonb_build_object('org', rec.org_id, 'for', v_for);
  if v_for <> 'org' then v_said := v_said || jsonb_build_object('project', rec.project_id); end if;
  if tg_op = 'UPDATE' and tg_nargs > 1 then
    if tg_argv[1] = '*' or ('draft' = coalesce(to_jsonb(old) ->> tg_argv[1], 'draft') and 'draft' = coalesce(to_jsonb(new) ->> tg_argv[1], 'draft')) then
      v_said := v_said || '{"words": true}';
    end if;
  end if;
  perform app.say_changed(v_said);

  if tg_table_name in ('project_member', 'membership') then v_who := rec.user_id;
  elsif tg_table_name = 'invitation' then select u.id into v_who from public.app_user u where lower(u.email) = lower(rec.email); end if;
  if v_who is not null then perform app.say_changed(jsonb_build_object('org', rec.org_id, 'who', v_who)); end if;
  return null;
end $$;

-- The tables whose own id is what the others name.
create function app.notify_project() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  rec public.project := case tg_op when 'DELETE' then old else new end;
begin
  perform app.say_changed(jsonb_build_object('org', rec.org_id, 'project', rec.id, 'for', 'all'));
  return null;
end $$;

create function app.notify_organisation() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  perform app.say_changed(jsonb_build_object('org', new.id, 'for', 'org'));
  return null;
end $$;

-- A person's name stands beside what they did in each of their organisations.
create function app.notify_name() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  perform app.say_changed(jsonb_build_object('org', m.org_id, 'for', 'org')) from public.membership m where m.user_id = new.id;
  return null;
end $$;

-- A session ended, by its person on another device or because they were removed: whoever's pages are open asks again who is signed in.
create function app.notify_session_end() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  perform app.say_changed(jsonb_build_object('who', old.user_id));
  return null;
end $$;
revoke execute on function app.notify_project(), app.notify_organisation(), app.notify_name(), app.notify_session_end() from public;

do $$
declare
  r record;
begin
  for r in select t.tgname, t.tgrelid::regclass as at from pg_trigger t where t.tgfoid = 'app.notify_plan()'::regprocedure loop
    execute format('drop trigger %I on %s', r.tgname, r.at);
  end loop;
  for r in
    select * from (values
      -- The plan, and what a party owes and is owed in it.
      ('plan_task', 'all', null), ('task_link', 'all', null), ('task_assignment', 'all', null), ('commitment_checkin', 'all', null), ('progress_draft', 'all', null),
      ('not_heard_answer', 'all', null), ('comment', 'all', null), ('person', 'all', null), ('party', 'all', null), ('project_member', 'all', null),
      ('task_comment', 'ours', null), ('task_attachment', 'ours', null), ('plan_baseline', 'ours', null), ('item_state', 'ours', null),
      ('plan_trash', 'managers', null),
      -- The contract, its dates and its money.
      ('contract_item', 'all', null), ('source_document', 'all', null), ('due_rule', 'all', null), ('due_mark', 'all', null), ('acceptance', 'all', null),
      ('outgoing', 'all', 'status'), ('outgoing_approval', 'all', null), ('change_request', 'all', null),
      ('budget_line', 'ours', null), ('cost_import', 'ours', null), ('cost_entry', 'ours', null),
      ('contract_setup', 'managers', null), ('extraction_run', 'managers', null), ('finding', 'managers', null), ('question', 'managers', null), ('penalty_anchor', 'managers', null),
      -- Plans, registers and decisions.
      ('plan_document', 'all', null), ('plan_version', 'all', 'status'), ('decision', 'all', null), ('communication_item', 'all', null), ('record_link', 'all', null), ('stakeholder', 'all', null),
      ('register_entry', 'ours', null), ('raci_assignment', 'ours', null), ('quality_check', 'ours', null), ('readiness_mark', 'ours', null), ('approach_change', 'ours', null),
      ('benefit_value', 'ours', null), ('benefit_verdict', 'ours', null),
      ('stakeholder_assessment', 'managers', null), ('register_proposal', 'managers', null), ('register_draft_refusal', 'managers', null), ('gap_check_answer', 'managers', null), ('plan_run', 'managers', null), ('plan_challenge', 'managers', null),
      ('kickoff_draft', 'managers', 'sent_at'), ('meeting_brief', 'managers', null), ('assistant_action', 'managers', null), ('lesson_offer', 'managers', null), ('benefit_import', 'managers', null),
      ('scenario', 'managers', 'state'), ('scenario_applied', 'managers', null), ('rehearsal', 'managers', null), ('rehearsal_way', 'managers', null), ('rehearsal_sign', 'managers', null),
      ('rehearsal_answer', 'managers', null), ('rehearsal_dismissal', 'managers', null),
      -- Work in sprints.
      ('sprint', 'all', null), ('release', 'all', null), ('backlog_share', 'all', null), ('item_acceptance', 'all', null), ('agile_setup', 'all', null), ('sprint_review', 'all', null),
      ('review_feedback', 'all', null), ('standup_answer', 'all', null),
      ('board_column', 'ours', null), ('retrospective', 'ours', null), ('retro_note', 'ours', null), ('standup_issue', 'ours', null), ('jira_import', 'managers', null),
      -- How the project stands, its reports and its closing.
      ('status_snapshot', 'all', null), ('status_note', 'all', null), ('report', 'all', null), ('report_given', 'all', null), ('report_link', 'all', null),
      ('closure_pack', 'all', null), ('closure_pack_item', 'all', null), ('project_archive_event', 'all', null),
      ('saved_report', 'ours', null),
      ('report_figure', 'managers', '*'), ('report_reopened', 'managers', null), ('report_file', 'managers', null), ('closure_pack_link', 'managers', null),
      ('portfolio_figures', 'leads', null), ('invitation', 'leads', null),
      -- The organisation's own.
      ('membership', 'org', null), ('knowledge_item', 'org', null), ('knowledge_link', 'org', null), ('report_template', 'org', null), ('project_template', 'org', null)
    ) said (at, hears, stands)
  loop
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function app.notify_plan(%s)',
      r.at || '_notify', r.at, concat_ws(', ', quote_literal(r.hears), quote_literal(r.stands)));
  end loop;
end $$;

create trigger project_notify after insert or update or delete on project for each row execute function app.notify_project();
create trigger organisation_notify after update on organisation for each row execute function app.notify_organisation();
create trigger app_user_notify after update of name on app_user for each row when (old.name is distinct from new.name) execute function app.notify_name();
create trigger session_notify after delete on auth.session for each row execute function app.notify_session_end();
