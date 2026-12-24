-- Whether an invitation ever left the app (docs/ui/pages/sheets-states.md section 10). Nothing is emailed:
-- whoever invites gets a link and sends it, so a link that was made and forgotten reached nobody. The day it
-- was first copied or put in an email is kept, and until then the team list says that it isn't sent.
alter table invitation add column handed_on timestamptz;
-- The links made before this went through the one button that copied them, so they count as sent.
update invitation set handed_on = created_at;

-- Whoever may withdraw an invitation says this of it (invitation_revoke, 0002).
grant update (handed_on) on invitation to almodeer_app;
