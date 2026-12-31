-- A lesson of another project made into a risk of this one (docs/knowledge-and-archive.md section 14.3), from the design
-- review of 27 December 2026.
--
-- `app.lesson_to_risk` copied the lesson's title and what happened there as they stood, so this project's register said
-- "Hosting approval took seven weeks" of a hosting approval that nobody had asked for yet, with the other project's story as
-- its early sign. Now:
--
-- - the risk is called by what the manager says may happen here (`p_title`). Where a caller gives no words, as a server of
--   the version before does, it is called "It could happen here too: ...", which is true of any lesson;
-- - the lesson's own title is refused as the risk's: it says what happened in another project;
-- - the lesson's advice is the response (`p_response` null), unless the manager worded it or left it out (an empty text);
-- - what happened there stays with the lesson, which the risk names (`lesson_offer.risk_id`), and is no early sign here.
--
-- Who may do what is as it was (tested in packages/db/test/knowledge.test.ts): the project's managers alone, for a lesson
-- offered to the project and not yet answered there. The risk is a draft that a manager confirms.
drop function app.lesson_to_risk(uuid, uuid, integer, jsonb, date);
create function app.lesson_to_risk(p_project uuid, p_lesson uuid, p_score integer, p_why jsonb, p_today date, p_title text default null, p_response text default null) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  l record;
  v_risk uuid := app.uuidv7();
  v_title text;
begin
  perform app.check_lesson_offer(p_project, p_lesson, p_score, p_why);
  select o.title, o.next_time into l from app.lesson_offers(p_project) o where o.id = p_lesson;
  v_title := coalesce(nullif(btrim(p_title), ''), left(case when l.title ~ '[ء-ي]' then 'قد يتكرر هنا: ' else 'It could happen here too: ' end || btrim(l.title), 300));
  if lower(btrim(v_title, ' .')) = lower(btrim(l.title, ' .')) then
    raise exception 'a lesson''s title says what happened in another project' using errcode = '22023';
  end if;
  insert into public.register_entry (id, org_id, project_id, kind, title, status, raised_on, fields, refs, state, origin, sharing, created_by)
  values (v_risk, app.org_id(), p_project, 'risk', v_title, 'open', p_today,
          jsonb_build_object('likelihood', null, 'impact', null, 'cause', null, 'effect', null,
                             'response', left(nullif(btrim(coalesce(p_response, l.next_time, '')), ''), 1000), 'earlySign', null),
          '[]'::jsonb, 'draft', 'entry', 'internal', app.user_id());
  insert into public.lesson_offer (id, org_id, project_id, lesson_id, score, why, offered_on, answer, answered_by, risk_id)
  values (app.uuidv7(), app.org_id(), p_project, p_lesson, p_score, p_why, p_today, 'made_risk', app.user_id(), v_risk);
  return v_risk;
end $$;
revoke execute on function app.lesson_to_risk(uuid, uuid, integer, jsonb, date, text, text) from public;
grant execute on function app.lesson_to_risk(uuid, uuid, integer, jsonb, date, text, text) to almodeer_app;
