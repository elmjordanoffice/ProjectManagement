# Project plan and Tasks

Owner request, 6 December 2026:
- Clear page names.
- A Project plan page as the first thing a project manager sees, editable, with the scheduling of MS Project.
- Task allocation built on Asana, and better than it.
- Live collaboration.
- An interface that needs no tutorial.

This document is the design. `docs/prd.md` section 5 holds the vocabulary it changes.

## 1. Page names

Every page is named for what is on it, in words a project manager already uses.

| Was | Now | Arabic | What is on it |
|---|---|---|---|
| (new) | **Project plan** | خطة المشروع | The schedule: tasks, milestones, links, dates, the critical path |
| (new) | **Tasks** | المهام | Who does what: my tasks, every task, the board, the team's workload |
| Today | **Overview** | نظرة عامة | The project at a glance and the next step |
| Sources | **Documents** | المستندات | The contract and other files, Deputy's reading, the review |
| Promises | **Commitments** | الالتزامات | Who owes what to whom, from the contract and the plan |
| People | **Team** | الفريق | The people and parties on the project |
| Path | **Stages** | المراحل | The project's stages and what should be ready at each |

**Order.** The sidebar runs in the order a manager works:
1. Project plan
2. Tasks
3. Overview
4. Documents
5. Commitments
6. Team
7. Stages

**Where you land.** After sign-in:
- the project manager and co-manager land on the Project plan;
- team members land on their own tasks;
- everyone else lands on the Overview.

**Phone.** Four tabs and Deputy in the centre: Project plan, Tasks, Deputy, Documents, and More. More lists the other three pages.

## 2. Research: what the best tools do, and what we take

- **MS Project** is the reference for scheduling.
  - **Links.** Finish-to-start, start-to-start, finish-to-finish and start-to-finish, each with lag or lead. Lead and lag can be given in days or as a percentage of the predecessor's duration.
  - **Constraints.** There are eight: as soon as possible, as late as possible, start or finish no earlier than, start or finish no later than, must start on, must finish on. Microsoft advises "as soon as possible" in nearly every case.
  - **Scheduling mode.** Tasks are scheduled automatically or manually.
  - **Rest of the model.** Summary tasks, milestones, deadlines, baselines, the critical path and slack.
  - **Dragging.** A dragged bar gets a "start no earlier than" constraint.
  - **Sources.** [lead and lag](https://support.microsoft.com/en-us/project/add-lead-or-lag-time-to-a-task), [constraints](https://support.microsoft.com/en-us/project/set-a-task-start-or-finish-date-constraint-for-a-task), [how Project schedules](https://support.microsoft.com/en-US/project/how-project-schedules-tasks-behind-the-scenes).
- **Asana** is the reference for allocation.
  - **My tasks.** Every assignment lands in a personal list. It can be seen as a list, a board or a week, with sections such as Today, Upcoming and Later.
  - **Dependencies.** "Blocked by" and "blocking" fields, and a notice to the assignee when their task is unblocked.
  - **Workload.** Shows who has too much, counted by tasks.
  - **Sources.** [My tasks](https://asana.com/features/project-management/my-tasks), [dependencies](https://help.asana.com/s/article/task-dependencies), [Workload](https://asana.com/inside-asana/new-workload-resource-management).
- **Where Asana falls short**, from its users:
  - workload counts tasks rather than effort;
  - it ignores days off and schedules work on weekends;
  - there is no capacity percentage or warning before someone is overloaded;
  - dependencies are warnings that do not move dates;
  - subtasks do not count in workload.
  - **Sources.** [forum: Workload](https://forum.asana.com/tag/workload/434), [technical limits](https://forum.asana.com/t/list-of-technical-and-data-limitations-in-asana/236641), [reviews](https://g2.com/products/asana/reviews?page=2).
- **Gantt interaction**, as Wrike, ClickUp, Smartsheet and Instagantt do it:
  - drag a bar and its dependents move with it;
  - connection handles appear on hover, at either end of a bar;
  - the critical path shows in red, can be switched on and off, and shows slack.
  - **Sources.** [ClickUp](https://help.clickup.com/hc/en-us/articles/40982447293207-How-to-use-Gantt-charts-for-project-planning), [Wrike](https://wrike.com/features/gantt-chart-vaa), [Smartsheet](https://help.smartsheet.com/learning-track/smartsheet-advanced/gantt-chart-dependencies).

**What we do better than Asana:**
1. **One task, everywhere.** A task in Tasks is the same task in the Project plan. Its dates come from the schedule, so the list, the board, the workload and the Gantt never disagree.
2. **Dependencies that move dates.** Moving a task moves everything after it, by the four link types, on the project's working days.
3. **"Ready" and "waiting".** Every task knows whether the work before it is done. My tasks puts ready work first and says who you are waiting on.
4. **Workload counted in days.** Each person's working days per week are set against their capacity. Days off and holidays come from the project calendar.
5. **Warning before overload.** Each name in the assignee picker shows that person's load for the task's dates, so an overload is seen before it is made.
6. **No ranking.** Workload shows capacity, never a league table (`prd.md` principle 5).

## 3. Project plan

### 3.1 What it holds

- **Tasks** in an outline:
  - a task with tasks under it is a summary, whose dates and progress roll up;
  - a task of zero days is a milestone.
- **Duration** in working days, on the project calendar (working weekdays and holidays; Sunday to Thursday by default for the demo, set per project).
- **Scheduling mode**: automatic, where links and constraints set the dates, or manual, where the dates typed stand and a broken link is shown.
- **Links**: finish-to-start, start-to-start, finish-to-finish and start-to-finish, with lag or lead in days or as a percentage. Links on summary tasks are refused, as good practice: link the tasks inside instead.
- **Constraints**: all eight. Dragging a bar sets "start no earlier than", as MS Project does. A constraint that fights a link wins, and the link is marked as broken.
- **Deadline**: a target that never moves the task but shows when it is missed.
- **Progress**: % complete; whether a task is late or behind against today.
- **Baseline**: saved on request, with variance in working days and the baseline drawn under each bar.
- **Critical path and slack**: computed on every change.
- **Assignees**: people on the project, each with an allocation (100% by default).

The scheduling engine is `packages/schedule`: a pure TypeScript critical-path engine shared by the server, which stores the computed dates, and the app, which previews a drag before it is saved.

### 3.2 The screen (desktop and tablet)

- **Header.** "Project plan". Under it, one line of facts:
  - the forecast finish date, in red when it falls after the contract's finish;
  - the contract's finish date;
  - late tasks and tasks behind;
  - critical tasks;
  - whether every deadline is met, or how many are missed.
  The avatars of who else has the plan open sit at the end.
- **Toolbar** (one row, grouped):
  - add a task, add a milestone;
  - indent, outdent;
  - link, unlink;
  - zoom: weeks, months, quarters;
  - show the critical path;
  - show the baseline;
  - go to today;
  - filter: all, mine, late, critical;
  - more: save a baseline, set working days.
- **Grid**, on the start side. Columns:
  - the row number;
  - the name, indented with a disclosure for summaries;
  - duration, start and finish;
  - predecessors, written as MS Project writes them (`3`, `5SS+2d`, `7FF-1d`), which can be typed;
  - assignees and %.
  Every cell edits in place.
- **Timeline**, on the end side:
  - months over weeks, with non-working days shaded and a line for today;
  - bars filled to their progress, critical bars in red, summary bars as brackets and milestones as diamonds;
  - link arrows routed at right angles;
  - the baseline as a thin bar beneath.
- **Interactions:**
  - drag a bar to move it, and drag its end to change its length; the tasks after it move live while dragging;
  - drag from the dot at a bar's end onto another bar to link them;
  - click a link to change its type and lag, or remove it;
  - double-click a row or press Enter to open the task.
- **Keyboard.** While focus is on the task list or the timeline, the arrows move between rows, Enter opens the task and Delete removes it (after a confirmation); on a button or a link, Enter and Delete keep their usual meaning. Anywhere on the page, Insert adds a task below, Alt+Shift+arrows indent, outdent and move the selected task up or down (the indent arrow follows the reading direction, so in Arabic the left arrow indents), Ctrl+Z undoes, and Escape stops linking. Tab is left to move between controls, as everywhere else in the app.
- **Arabic.** The whole chart mirrors: time runs right to left, and the grid sits on the right.

### 3.3 The task sheet

One sheet, opened from the plan, from Tasks and from the board, shows:
- the name;
- assignees, each with their load;
- start, finish and duration;
- scheduling mode and constraint;
- deadline;
- predecessors and successors, each with its type and lag;
- % complete and status;
- notes and comments;
- who changed what, and when.

### 3.4 Phone

The plan becomes an outline:
- phases with their tasks;
- each row with its dates, a small bar against the project span, its progress, and a red edge when critical.

Tapping a row opens the task sheet. Editing works through the sheet. Drawing links needs a wider screen, and the sheet's predecessor field covers it.

## 4. Tasks

**Tabs:** My tasks, All tasks, Board, Workload. The manager and co-manager see everyone's workload, a team member sees their own, and the sponsor has no Workload tab. Nor does a team member not yet on the team list (no person record linked to them): nothing can be assigned to them until then, and My tasks says so. A link to the Workload view opens My tasks for anyone without one. The manager and co-manager open on All tasks, everyone else on My tasks.

- **My tasks.** Every task assigned to me across the project, grouped as:
  - late;
  - due today;
  - this week;
  - next week;
  - later;
  - done recently (the last eight).
  Within a group, the tasks that can start now come first. Each task shows whether it is **ready** (everything before it is done) or **waiting**, and on what. Ticking a task done sets it to 100%, with Undo in the confirmation.
- **All tasks.** Every task, grouped by phase (the plan's top-level summary tasks).
  - Each row: a tick, the name, what it waits for, ready or waiting, who does it, and when it is due (red when late).
  - Filters: all, mine, late, critical, no one assigned, waiting.
  - Adding a task here, by typing its name, adds it to the plan at the end of the phase.
- **Board.** Columns: not started, in progress, done.
  - A card shows its phase, ready or waiting, the assignees and the due date (red when late).
  - Buttons named for the next and previous column move a card ("In progress →"), so it works the same with a mouse, a finger, a keyboard or a screen reader. Done sets 100%, and back to not started sets 0%.
- **Workload.** People down the side, eight weeks across the top, with earlier and later weeks a press away. Each cell:
  - shows the working days assigned against the person's working days that week, and the percentage;
  - turns amber from 80% and red above 100%, with the number written, never colour alone;
  - opens on press to list the tasks in it, with the busiest single day when that is over 100%; each task opens the task sheet to reassign.
  - Known limit: the workload follows the planned dates. Work that is late and unfinished stays in the weeks it was planned for until someone changes its dates in the plan.

## 5. Working together

- **Live updates.** When anyone changes the plan or a task, everyone with the project open sees it within a second:
  - a server-sent event stream per project;
  - PostgreSQL `LISTEN/NOTIFY` across server instances;
  - rows someone has just changed light up for a moment.
- **Presence.** The avatars of who has the plan open.
- **Comments** on every task, with live updates.
- **History.** Every change is in the audit log, and a task's history is shown in its sheet.
- **Conflicts.** Every task and link carries a version, and a change made against an old version is refused with "Someone changed this a moment ago. The plan now shows the latest." A field or cell left unchanged saves nothing. A change goes on top of the task as it is now while that field's own value is unchanged elsewhere; when someone else changed that field of the task while it was being edited, the change is saved against the version the edit began from, so it is refused rather than saved over theirs. Dates that moved only because another task changed do not count: the task itself did not change, so the edit is saved. Replacing a task's links or its people is checked against the links or people the person saw. The person's own changes to a task's fields, progress, people and predecessors do not count against them: changes to one task are sent one at a time, each past the ones the person has just made, even before the plan on screen shows those. Other own changes, such as editing the same link twice before the plan comes back, are still checked against what the screen showed. Row numbers typed in the predecessors column are read against the rows as they were when the edit began and sent as tasks; when one of those rows holds another task by the time the person presses Enter, nothing is saved and the cell says the rows were renumbered. Two progress updates at the same moment take turns, and the second is refused. Moves are small, so this is rare.
- **Undo.** Ctrl+Z, the toolbar's Undo or the Undo in a change's confirmation reverts the last 30 changes in the project on screen; a confirmation's Undo reverts the change it names. An undo sends the version its change produced, so it never overwrites a later change: it says "That can no longer be undone: it has changed since." Deleting a task (which asks first), saving a baseline, changing the working days, and an indent or outdent that removed links or took the tasks below along cannot be undone. Moving to another project or organisation starts a new history.

## 6. Who may do what

| | Manager, co-manager | Team member | Sponsor | Client, vendor, observer; organisation owner, admin or portfolio lead without a project role |
|---|---|---|---|---|
| See the plan and tasks | Yes | Yes | Yes | No (later: what the manager shares) |
| Edit the plan, assign tasks, save a baseline | Yes | No | No | No |
| Update their own tasks (status, %, comments) | Yes | Yes | No | No |
| Comment on tasks | Yes | Yes | Yes | No |
| See the workload | Yes | Their own load only, once on the team list | No | No |

All of this is enforced by row-level security and tested, like everything else.
