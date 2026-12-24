-- Whether an invitation ever left the app (docs/ui/pages/sheets-states.md section 10). Nothing is emailed:
-- whoever invites gets a link and sends it, so a link that was made and forgotten reached nobody. The day it
-- was first copied or put in an email is kept, and until then the team list says that it isn't sent.
alter table invitation add column handed_on timestamptz;
-- The links made before this went through the one button that copied them, so they count as sent.
-- An archived project is read-only, to this too, so it writes under archiving's own grant. An invitation of a guest without a
-- party (0141) reached nobody that counts here, and that rule would refuse the write.
select app.open_archive_writes();
update invitation set handed_on = created_at where org_role <> 'guest' or party_id is not null;
select app.close_archive_writes();

-- Whoever may withdraw an invitation says this of it (invitation_revoke, 0002).
grant update (handed_on) on invitation to almodeer_app;
