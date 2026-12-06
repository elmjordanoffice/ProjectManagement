# Project plan and Tasks: screen review

6 December 2026. Thirteen screens. Each was captured at three sizes: phone (390 × 844), tablet (820 × 1180) and desktop (1440 × 900). Each size was taken in English and Arabic, light and dark, giving 156 images in `after/`.

`before/` holds the Phase 1a version of the five pages that were renamed:
- Today, now Overview;
- Path, now Stages;
- Promises, now Commitments;
- People, now Team;
- Sources, now Documents.

The Project plan and the four Tasks views are new, so they have no before.

**The schedule on these screens is the demo plan.** It is a fictional project written for the purpose (`packages/db/seed/plan.ts`). The test server pins today to 10 March 2027, so the late tasks, this week's work and the workload are the same in every run. In real use, today is the real date in the project's time zone. The server refuses to start in production with a pinned date.

What was checked everywhere:
- **Axe.** It ran on every signed-in screen in both languages and both appearances. That is 56 checks, now including the Project plan, all four Tasks views and the renamed pages.
- **Browser journeys.** There are 24, nine of them new:
  - lengthening a task moves the tasks after it, and Undo puts them back;
  - typing a start-to-start link with a lag, then changing it to finish-to-finish;
  - two people with the plan open: one sees the other's change without reloading, and sees who else is looking;
  - a team member ticks their task done and undoes it, and can read the plan but not change it;
  - the board moves a task between columns;
  - the workload cell for an overloaded week opens the tasks behind it;
  - the sponsor reads the plan and has no Workload tab;
  - a client representative is not shown the plan and is pointed to the Overview;
  - the plan reads right to left in Arabic.
- **Contrast.** Unit tests measure the contrast of every text colour.

Fixed during this review:
- **Live updates stopped for some viewers.** Suppose one person had the plan open in two tabs and closed the first late. The server could then forget everyone else who was watching, and they stopped seeing changes. The live-update journey caught it. It is fixed in `apps/server/src/live.ts`, and a server test fails without the fix.
- **Roles without the plan saw a loading screen that never ended.** This happened when a client or vendor representative opened `/plan` or `/tasks` by address. They now see "Your role doesn't allow this." with one button, "Open the overview". The server refused them before too; only the screen was wrong.
- **Accessibility.** Axe found 20 failures on the new screens. All are fixed:
  - the outline's disclosure arrows were not announced as buttons;
  - several rows had a spoken name that did not start with the words on screen;
  - the workload captions were too faint;
  - the timeline could be scrolled with a mouse but not reached with the keyboard.
- **Arabic.**
  - Workload numbers sat on the wrong side of their cell, because numbers carry no direction of their own. They now start on the right, like the words around them.
  - In lists of names, "و" ("and") was stuck to the Latin name after it. It now has a space.
- **Board buttons.** At first, a card moved with arrow-only buttons, and an arrow alone does not say where the card goes. The buttons now carry the name of the column they move to, such as "In progress →". Screen readers hear "Move Write the solution design document to In progress".
- **Phone workload.** The cells cut "10 of 5 days" down to "10 of 5 d…". The cells are now wider on a phone, with less padding inside, so the whole caption shows in both languages.
- **Overview and plan disagreed about today.** The Overview counted days from the device's clock, while the plan judged progress against the project's date. In the demo, the Overview said "35 days until the project starts" while the plan showed five late tasks. Both now take today from the server, in the project's time zone. Server tests check that they match.
- **Demo progress.** Tasks under way now have a realistic percent done, for example the design document at 60%. This gives the bars, the board and the workload real progress to show.

The five questions:
1. Purpose: what is this screen for, in one sentence?
2. Next step: what is the one thing to do next, and is it obvious in two seconds?
3. Remove: what can be removed?
4. Holds up: does it survive no data, too much data, a slow network, Arabic, dark appearance and a screen reader?
5. Craft: is every pixel on the grid, and every transition purposeful?

## Project plan (`plan/`)

1. **Purpose.** The schedule: every task, its dates, its links and the critical path, editable in place.
2. **Next step.** The facts under the title come first:
   - the forecast finish, in red because it falls after the contract's finish;
   - late tasks, tasks behind and critical tasks;
   - whether every deadline is met.

   Then "Add task" is the toolbar's one filled button. Every cell edits on double-click or Enter, and every bar drags.
3. **Remove.**
   - The predecessors and people columns are hidden at the default width, so the timeline gets the room. Dragging the divider shows them, and the width is remembered.
   - On a phone the timeline gives way to an outline (below).
4. **Holds up.**
   - An empty plan shows one empty state with "Add task" for the manager, and a read-only message for everyone else.
   - The demo's 34 tasks scroll in both directions, with the header and the dates fixed.
   - Arabic mirrors the whole chart: the grid on the right, and time running right to left.
   - Every row is a list item named "Row 7, Write the solution design document". The timeline is a named region that can be reached with the keyboard.
   - The keys are written in `plan-and-tasks.md` section 3.2.
   - When someone else changes a row, it lights up for a moment.
5. **Craft.**
   - Rows, bars and the grid share one row height.
   - Link arrows turn at right angles.
   - The today line uses the link colour.
   - Summary tasks are brackets and milestones are diamonds, so shape, not only colour, tells them apart.

**Phone.** An outline of phases and tasks. Each row has its dates, its length in days, its status in words and a thin bar placed against the project's span. Filters for All, Mine, Late and Critical sit above it. One line says "Tap a task to change it. Links are drawn on a wider screen."

## A task (`plan-task/`)

1. **Purpose.** Everything about one task in one sheet:
   - status and percent done;
   - dates and duration;
   - how it is scheduled, its date rule and deadline;
   - slack and the baseline;
   - people with their load, its links, comments and history.
2. **Next step.** The status control is first, because changing status is the most common reason to open a task. The chips under the title say why the task matters now: "Late", "On the critical path", "Ready to start".
3. **Remove.** The eight date rules are always shown as chips instead of a menu. A menu would save space, but it would hide the rule the task is under. Kept.
4. **Holds up.**
   - The sheet is the same from the plan, the Tasks list, the board and the workload.
   - Someone who may not edit sees the same sheet read-only: fields show their values, and buttons they cannot use are left out.
   - Each field explains itself in one line, for example "Working days. Zero makes it a milestone."
   - On a phone it is a full-height sheet; on wider screens it is a panel beside the plan, so the row stays in view.
5. **Craft.** Section headings (Status, When, Scheduling, Date rule, Deadline, People) follow one rhythm, and every field has its label above it.

## The plan for the sponsor (`plan-sponsor/`)

1. **Purpose.** The same plan, for someone who reads it but does not change it.
2. **Next step.** There is none to take on the plan. One line under the facts says so: "You can see the plan. The project manager and co-manager change it."
3. **Remove.** The editing tools: add, indent, link, undo and save a baseline. Zoom, critical path, baseline, today and the filters stay.
4. **Holds up.** The server refuses every edit from this role, whatever the screen shows (server tests). Cells do not open for editing, and bars do not drag.
5. **Craft.** Same layout as the manager's, so the two can talk about the same picture.

## My tasks (`tasks-mine/`)

1. **Purpose.** What I have to do, by when it is due.
2. **Next step.** The first row of the first group. The groups are Late, Due today, This week, Next week, Later and Done recently, and empty groups are left out. Within a group, the tasks that can start now come first.
3. **Remove.** People are left out of each row, because every row is mine.
4. **Holds up.**
   - Someone with no tasks sees "Nothing assigned to you", and someone not on the team sees why.
   - "Waiting" names the tasks it waits for, joined correctly in both languages.
   - Ticking a task done shows a confirmation with Undo.
5. **Craft.** Due dates are red only when late. Milestones carry their diamond here too.

## My tasks as a team member (`tasks-team-member/`)

1. **Purpose.** Where a team member lands after signing in.
2. **Next step.** The design document, late and ready to start, is first.
3. **Remove.** No Workload for others: a team member sees only their own load.
4. **Holds up.** The tick works for their own tasks only, and the server checks the same.
5. **Craft.** Identical to the manager's My tasks, so nothing needs learning twice.

## All tasks (`tasks-all/`)

1. **Purpose.** Every task, by phase, with who does it and what it is waiting for.
2. **Next step.** The filters at the top: All, Mine, Late, Critical, No one assigned, Waiting. Typing a name in "Add a task to Design" adds it at the end of that phase in the plan.
3. **Remove.** Phases show only the tasks in them; the phase rows themselves are the headings.
4. **Holds up.**
   - A filter with no match says "No tasks match. Try another filter."
   - In Arabic, an English phase name inside an Arabic sentence keeps its quote marks on the right sides.
   - Done tasks are struck through but still readable (contrast tested).
5. **Craft.** Ready and Waiting chips carry a word and a mark, not only a colour. Initials are stacked when several people share a task.

## Board (`tasks-board/`)

1. **Purpose.** The tasks as cards by status: Not started, In progress, Done.
2. **Next step.** The button at the foot of each card, named for the column it moves to.
3. **Remove.** Drag and drop. Buttons do the same job with a mouse, a finger, a keyboard or a screen reader, and they cannot drop a card in the wrong column.
4. **Holds up.**
   - Moving to Done sets 100% and offers Undo. Moving back to Not started sets 0%.
   - On a phone the columns scroll sideways, and the next column peeks in at the edge so it is clear there is more.
   - In Arabic the columns run from the right.
5. **Craft.** Each column has a coloured dot and a count. A card shows its phase, ready or waiting, the people and the due date, with nothing else.

## Workload (`tasks-workload/`)

1. **Purpose.** Each person's working days, week by week, against the days they can work.
2. **Next step.** The red cells. Pressing one lists the tasks that week and the busiest single day, and each task opens to reassign.
3. **Remove.** There is no ranking or score: the page shows capacity, not who works hardest (`prd.md` principle 5).
4. **Holds up.**
   - Every cell writes its number, such as "180%" and "9 of 5 days". Colour only adds to it: amber from 80%, red above 100%.
   - Weekends and holidays come from the project calendar, and the header shows each week's working days.
   - Someone with no tasks shows a dash, and empty cells cannot be pressed.
   - A known limit is written in `plan-and-tasks.md`: late, unfinished work stays in the weeks it was planned for until its dates are changed in the plan.
5. **Craft.** Cells keep one width per screen size, so the weeks line up down the page. The phone cells were widened in this review (above).

## Overview (`overview/`, was Today)

1. **Purpose.** The project at a glance, and the next step.
2. **Next step.** The ink spotlight, unchanged from Phase 1a: "33 facts from the documents are waiting for you", with "Review the facts".
3. **Remove.** Nothing. Only the name and its place in the sidebar changed.
4. **Holds up.** The countdown and the date in the eyebrow now come from the project's date, so they agree with the plan. The demo reads "175 days left, 25% of the time used".
5. **Craft.** Unchanged.

## Stages (`stages/`, was Path)

1. **Purpose.** The project's four stages, where it is now, and what a strong project manager has ready at each.
2. **Next step.** The checklist for the current stage.
3. **Remove.** Nothing. Renamed only.
4. **Holds up.** The demo still reads "Starting up" in March, because a stage moves only when the project manager moves it. Readiness for a stage arrives in Phase 1b.
5. **Craft.** Unchanged.

## Commitments (`commitments/`, was Promises)

1. **Purpose.** Who owes what to whom.
2. **Next step.** "Open the contract", until commitments exist.
3. **Remove.** Nothing. Renamed, and the empty state now says what a commitment is in plain words.
4. **Holds up.** The empty state reads well in both languages and appearances.
5. **Craft.** Unchanged.

## Team (`team/`, was People)

1. **Purpose.** Everyone on the project, by party.
2. **Next step.** "Invite someone", for those allowed to invite.
3. **Remove.** Nothing. Renamed only.
4. **Holds up.** Unchanged from Phase 1a.
5. **Craft.** Unchanged.

## Documents (`documents/`, was Sources)

1. **Purpose.** The documents the project rests on, and Deputy's reading of them.
2. **Next step.** "Review", on the Deputy card.
3. **Remove.** Nothing. Renamed only. Its address moved from `/sources` to `/documents`, and the journeys follow it there.
4. **Holds up.** Unchanged from Phase 1a.
5. **Craft.** Unchanged.
