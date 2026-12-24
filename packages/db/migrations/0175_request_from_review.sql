-- A request made from a sprint's review can be answered (docs/delivery-and-agile.md section 10.2), from the third
-- review of 24 December 2026.
--
-- - `app.feedback_to_request` made the request itself: with no decision, so nobody could answer it, with no date,
--   and as the client's whoever was named. The server now records it as every request is recorded
--   (apps/server/src/decisions/requests.ts), and the function says only what the line of feedback became.
-- - A request that was left without a decision while it is being assessed gets it here, so that the project
--   manager can answer it.
--
-- Who may do what (tested in packages/db/test/agile.test.ts and apps/server/test/standup.test.ts):
--   say that a line of feedback became a request:  the managers, once for each line, and only a request of the
--                                                   client's on the same project

-- Marks a line of a review's feedback as the request it became. The line is held, so of two people pressing at once the
-- second is refused, and the request they had recorded goes with their refused step.
drop function app.feedback_to_request(uuid, uuid);
create function app.feedback_to_request(p_feedback uuid, p_change uuid) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  f public.review_feedback;
begin
  select * into f from public.review_feedback where id = p_feedback and org_id = app.org_id() for update;
  if f.id is null or not app.manages_project(f.project_id) then raise exception 'feedback not found' using errcode = 'P0002'; end if;
  if f.became <> 'noted' then raise exception 'alreadyBecame' using errcode = '22023'; end if;
  if not exists (select 1 from public.change_request c where c.id = p_change and c.project_id = f.project_id and c.origin = 'client') then
    raise exception 'request not found' using errcode = 'P0002';
  end if;
  update public.review_feedback set became = 'request', became_change_id = p_change where id = f.id;
end $$;
revoke execute on function app.feedback_to_request(uuid, uuid) from public;
grant execute on function app.feedback_to_request(uuid, uuid) to almodeer_app;

-- Every request without a decision is still being assessed: its paper names the decision that made it a change. Its
-- decision opens now with the three options as code words them (packages/i18n, `money.options`), raised on the day the
-- request was received and dated by nothing, for no date is known here. A project has no language of its own: the words
-- are in its contract's, or else in that of whoever recorded the request; the pages show them in the reader's.
-- An archived project is read-only, to this too, so it writes under archiving's own grant: restored, it can be answered.
select app.open_archive_writes();
insert into decision (id, org_id, project_id, kind, question, change_request_id, options, raised_on, created_by)
select app.uuidv7(), c.org_id, c.project_id, 'request', left(btrim(c.request), 500), c.id,
  case coalesce(
      (select d.language from source_document d where d.project_id = c.project_id and d.kind = 'contract' and d.purpose = 'source' order by d.created_at, d.id limit 1),
      (select u.locale from app_user u where u.id = c.created_by))
    when 'ar' then '[
      {"id": "in_scope", "label": "اعتباره ضمن النطاق", "origin": "code", "consequence": "يُنفَّذ العمل بموجب العقد، دون تغيير في الأتعاب أو المواعيد."},
      {"id": "change", "label": "اعتباره تغييرًا", "origin": "code", "consequence": "يُعدّ «المدير» مسودة طلب تغيير لتستكملها وتعتمدها."},
      {"id": "ask_client", "label": "سؤال العميل أولًا", "origin": "code", "consequence": "ينتظر الطلب ردّ العميل، ولم يُتفَق على شيء بعد."}]'::jsonb
    else '[
      {"id": "in_scope", "label": "Treat it as in scope", "origin": "code", "consequence": "The work is done under the contract, with no change to the fee or the dates."},
      {"id": "change", "label": "Treat it as a change", "origin": "code", "consequence": "Almodeer drafts a change request for you to complete and approve."},
      {"id": "ask_client", "label": "Ask the client first", "origin": "code", "consequence": "The request waits for the client’s answer. Nothing is agreed yet."}]'::jsonb
  end,
  c.received_on, c.created_by
from change_request c
where not exists (select 1 from decision d where d.change_request_id = c.id);
select app.close_archive_writes();
