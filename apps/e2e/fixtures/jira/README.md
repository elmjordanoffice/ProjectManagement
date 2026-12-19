# Jira fixtures (hand-made)

`wadi-ghaim-jira.csv` and `wadi-ghaim-jira.xml` are hand-made fixtures, written by us for Almodeer's tests. They were not exported from any Jira. They are shaped like Jira's "Export Excel CSV" (all fields) and "Export XML" (an RSS document of a search's results), as `docs/delivery-and-agile.md` sections 16.1 and 25 describe them.

Both files hold the same 24 issues of a previous supplier's Jira project, WGA-1 to WGA-24, as section 22.2 sets them: 3 epics (Loyalty points, Reminders, Branch finder), 15 stories, 4 bugs and 2 sub-tasks; the statuses To Do, In Progress, In Review, Done and, on WGA-12 only, Waiting for client; Sprint written twice on 6 issues ("WGA Sprint 7", "WGA Sprint 8"); fix version 2.1 on 10 issues; WGA-8 estimated at 0.5; WGA-10 and WGA-11 assigned to Nadia Haroun, who is not on the team; one "Blocks" link (WGA-14 blocks WGA-16); a Rank on every issue (WGA-11 ranked above WGA-10); resolved dates on the done issues; and 12 comments, 3 attachments and 40 labels. Story points are headed "Custom field (Story Points)" in the CSV and named "Story Points" under `customfields` in the XML.

The project, its people, its host (`jira.supplier.example`) and every summary, description and comment are fictional.
