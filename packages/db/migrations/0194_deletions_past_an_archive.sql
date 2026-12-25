-- A project that was archived no longer stops the rest of its organisation from deleting tasks, from the walk of an empty copy
-- on 25 December 2026.
--
-- A deleted task is kept for a day, for Undo, and what is past its day is cleared by the next deletion anywhere in the
-- organisation (migration 0017). Where that was of a project archived since, the archive's guard refused the clearing, and the
-- deletion with it: nobody could delete a task in any project until the archived one was restored or deleted. It didn't
-- matter how long before the archiving the task had been deleted, since nothing else clears what is kept.
insert into archive_guard_exemption (table_name, reason) values
  ('plan_trash', 'What was deleted goes after its day, whatever became of its project. Nothing is put back into an archived project: its tasks are guarded.');
drop trigger plan_trash_archived on plan_trash;
