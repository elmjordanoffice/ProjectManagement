-- Step 3c: a question asked of the sponsor is never unasked (docs/reports-and-sponsor.md section 11.2).
-- Migration 0026 keeps an asked question as the sponsor read it against any change; this keeps it
-- against deletion too. A manager still deletes an open decision that has not been asked, a prepared
-- question included. Removing the project still takes its decisions with it, as referential actions
-- do not pass through row-level security.
drop policy decision_delete on decision;
create policy decision_delete on decision for delete using (
  org_id = app.org_id() and app.manages_project(project_id) and status = 'open' and asked_at is null);
