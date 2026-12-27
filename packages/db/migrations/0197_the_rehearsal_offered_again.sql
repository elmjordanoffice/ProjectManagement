-- Putting the rehearsal's offer away on Today has an Undo, as every change there has (docs/foresight.md section 7.5).
--
-- A dismissal could only be written (migration 0103), so a press by mistake ended the offer for the whole stage. Whoever put it
-- away can take that back; the other manager cannot take back what somebody else decided.
create policy rehearsal_dismissal_delete on rehearsal_dismissal for delete using (
  org_id = app.org_id() and app.manages_project(project_id) and dismissed_by = app.user_id());
grant delete on rehearsal_dismissal to almodeer_app;
