-- A certificate of handover and acceptance has a line for exceptions (docs/ui/pages/paper.md sections 3 and 4). Whoever accepts
-- a pack in the app, or signs it on paper, may write them, and they are kept with the answer: `answer_reason` is the reason of
-- a return, and of an acceptance its exceptions. A return still needs its reason. The rest of both functions is as in 0108.
create or replace function app.answer_closure_pack(p_pack uuid, p_accept boolean, p_reason text) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  o public.outgoing;
  v_day date;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_version integer;
begin
  select * into o from public.outgoing where id = p_pack and org_id = app.org_id() and kind::text = 'closure_pack' for update;
  if o.id is null or not exists (select 1 from app.shared_outgoing(o.project_id) s where s.id = o.id) then
    raise exception 'pack not found' using errcode = 'P0002';
  end if;
  if not exists (select 1 from public.project_member pm where pm.project_id = o.project_id and pm.user_id = app.user_id() and pm.access_ended_at is null
                 and pm.role in ('client_rep', 'vendor_rep') and pm.party_id = o.to_party_id) then
    raise exception 'only the party it is addressed to answers it' using errcode = '42501';
  end if;
  if app.project_archived(o.project_id) then raise exception 'projectArchived' using errcode = '22023'; end if;
  if o.status <> 'sent' then raise exception 'notSent' using errcode = '22023'; end if;
  -- The party reads no version of the document: an answer already recorded is the conflict that matters.
  if o.outcome is not null then raise exception 'alreadyAnswered' using errcode = '22023'; end if;
  if p_accept is null or (not p_accept and v_reason is null) or length(coalesce(v_reason, '')) > 1000 then
    raise exception 'reasonNeeded' using errcode = '22023';
  end if;
  v_day := greatest(app.project_day(o.project_id), o.sent_on);
  update public.outgoing set outcome = case when p_accept then 'signed'::outgoing_outcome else 'declined'::outgoing_outcome end,
    outcome_on = v_day, outcome_by = app.user_id(), updated_at = now(), version = version + 1
  where id = o.id returning version into v_version;
  update public.closure_pack set answer_via = 'app', answer_reason = v_reason, updated_at = now() where outgoing_id = o.id;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), o.org_id, o.project_id, app.user_id(), 'closure_pack.answer', 'outgoing', o.id, jsonb_build_object('accepted', p_accept));
  return v_version;
end $$;

create or replace function app.record_pack_answer(p_pack uuid, p_version integer, p_signed boolean, p_on date, p_reason text) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  o public.outgoing;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_version integer;
begin
  select * into o from public.outgoing where id = p_pack and org_id = app.org_id() and kind::text = 'closure_pack' for update;
  if o.id is null or not app.manages_project(o.project_id) then raise exception 'pack not found' using errcode = 'P0002'; end if;
  if not app.is_project_manager(o.project_id) then raise exception 'only the project manager records the answer' using errcode = '42501'; end if;
  if o.status <> 'sent' then raise exception 'notSent' using errcode = '22023'; end if;
  if o.outcome is not null then raise exception 'alreadyAnswered' using errcode = '22023'; end if;
  if o.version <> p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  if p_on is null or p_on < o.sent_on or p_on > app.project_day(o.project_id) then raise exception 'invalid' using errcode = '23514'; end if;
  if p_signed is null or (not p_signed and v_reason is null) or length(coalesce(v_reason, '')) > 1000 then
    raise exception 'reasonNeeded' using errcode = '22023';
  end if;
  update public.outgoing set outcome = case when p_signed then 'signed'::outgoing_outcome else 'declined'::outgoing_outcome end,
    outcome_on = p_on, outcome_by = app.user_id(), updated_at = now(), version = version + 1
  where id = o.id returning version into v_version;
  update public.closure_pack set answer_via = 'paper', answer_reason = v_reason, updated_at = now() where outgoing_id = o.id;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), o.org_id, o.project_id, app.user_id(), 'closure_pack.record_answer', 'outgoing', o.id, jsonb_build_object('signed', p_signed));
  return v_version;
end $$;

-- The role of whoever answered in the app, as the project records it, stands on the certificate beside their name.
drop function app.pack_answer(uuid);
create function app.pack_answer(p_pack uuid) returns table (via text, by_name text, by_role text, reason text)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select c.answer_via, u.name, (select pe.role_title from public.project_member pm join public.person pe on pe.id = pm.person_id where pm.project_id = o.project_id and pm.user_id = o.outcome_by), c.answer_reason
  from public.closure_pack c join public.outgoing o on o.id = c.outgoing_id left join public.app_user u on u.id = o.outcome_by
  where c.outgoing_id = p_pack and o.outcome is not null and app.reads_pack(p_pack)
$$;
revoke execute on function app.pack_answer(uuid) from public;
grant execute on function app.pack_answer(uuid) to almodeer_app;

-- What a live link serves, without counting an opening or a download: the page that it opened asks for a file's address again when
-- the first, good for five minutes, has run out. The pack's id is where its reader signs in to answer, and the covers of its files
-- are drawn as whoever approved it reads them.
create function app.pack_link_holds(p_token text) returns table (org_id uuid, project_id uuid, pack_id uuid, language document_language, items jsonb, approver uuid)
language sql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
  select o.org_id, o.project_id, o.id, o.language, (select coalesce(jsonb_object_agg(i.id, jsonb_build_object('kind', i.kind, 'record', i.item_id)), '{}'::jsonb) from public.closure_pack_item i where i.pack_id = o.id), o.approved_by
  from app.live_pack_link(p_token) l join public.outgoing o on o.id = l.pack_id
$$;
revoke execute on function app.pack_link_holds(text) from public;
grant execute on function app.pack_link_holds(text) to almodeer_app;

-- Who approved a pack and on which day stands at the foot of its sheet for everyone it is shared with, as its link and its file say it.
create function app.pack_approval(p_pack uuid) returns table (by_name text, approved_on date)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select u.name, (o.approved_at at time zone pr.time_zone)::date
  from public.outgoing o join public.project pr on pr.id = o.project_id join public.app_user u on u.id = o.approved_by
  where o.id = p_pack and o.kind::text = 'closure_pack' and app.reads_pack(p_pack)
$$;
revoke execute on function app.pack_approval(uuid) from public;
grant execute on function app.pack_approval(uuid) to almodeer_app;
