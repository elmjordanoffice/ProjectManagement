-- What a manager writes about how somebody stands is never read by that person, a co-manager or a project manager neither
-- (docs/prd.md section 3.2, docs/architecture.md section 4). Until now whoever managed the project read every assessment, their
-- own too, and could write one of themself. `app.is_me` goes by the account, so somebody who stands twice among the project's
-- people is themself both times. What was written stays, for the other managers.
alter policy stakeholder_assessment_select on stakeholder_assessment using (
  org_id = app.org_id() and app.manages_project(project_id)
  and not exists (select 1 from stakeholder s where s.id = stakeholder_id and app.is_me(s.person_id)));

alter policy stakeholder_assessment_insert on stakeholder_assessment with check (
  org_id = app.org_id() and app.manages_project(project_id) and assessed_by = app.user_id()
  and exists (select 1 from stakeholder s where s.id = stakeholder_id and s.project_id = stakeholder_assessment.project_id and s.state = 'confirmed'
    and not app.is_me(s.person_id)));
