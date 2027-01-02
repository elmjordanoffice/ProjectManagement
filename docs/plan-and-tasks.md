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
  - a task of zero days is a milestone. Given a length again, in the table or in its panel, it is a task again; go-live, what a release delivers and what was already delivered stay milestones.
- **Duration** in working days, on the project calendar (working weekdays and holidays; Sunday to Thursday by default for the demo, set per project). The working days are set from the plan's More menu, and in the project's Settings, where a day or a holiday says what it moves before it is saved (`docs/design-system.md` section 8.4).
- **Project start**: the plan starts on the project's start date. The project manager changes it in the project's Settings, after seeing what it moves; that reschedules the plan, and everyone with the plan open sees it, as a change to the working days does.
- **Scheduling mode**: automatic, where links and constraints set the dates, or manual, where the dates typed stand and a broken link is shown.
- **Links**: finish-to-start, start-to-start, finish-to-finish and start-to-finish, with lag or lead in days or as a percentage. Links on summary tasks are refused, as good practice: link the tasks inside instead.
- **Constraints**: all eight. Dragging a bar sets "start no earlier than", as MS Project does. A constraint that fights a link wins, and the link is marked as broken. A task that gets tasks under it becomes a phase, whose dates are theirs: a constraint it had from before counts no more, which the Schedule says with a way to take it off. The day it was only put on ("start no earlier than") is said no more once that day has come, or while its tasks start after it.
- **Deadline**: a target that never moves the task. It is missed when the plan finishes the task after it, and also once the day has passed with the task unfinished. A deadline records where the contract sets it ("Clause 4.4"), and, while the contract gives two dates for it, the second date and where that comes from (section 3.3).
- **Progress**: % complete; whether a task is late or behind against today.
- **Baseline**: saved on request, with variance in working days and the baseline drawn under each bar.
- **Critical path and slack**: computed on every change.
- **Assignees**: people on the project, each with an allocation (100% by default).

The scheduling engine is `packages/schedule`: a pure TypeScript critical-path engine shared by the server, which stores the computed dates, and the app, which previews a drag before it is saved.

### 3.2 The screen (desktop and tablet)

- **Header.** "Project plan", with the tagline "The schedule: tasks, dates, links and the critical path." ("الجدول الزمني: المهام والتواريخ والروابط والمسار الحرج."), which sets it apart from Charter and plans (UX-32). Under it, one line of facts:
  - the key date, named for what it is, with when it is expected and what each date rests on: "Go-live due 31 Aug 2027 (Clause 4.4) · 26 Sep if the rest goes to plan, or 8 Dec at the pace so far". The key milestone is the one whose deadline is the project's contract finish date; the expected dates are red once the contract date has passed. A project with no such milestone shows "Contract date 31 Aug 2027" alone. The plan's own end stands beside it on the same basis: "Plan ends with Warranty and handover, 31 Oct 2027 if the rest goes to plan";
  - the plan's own end in plain text, with the phase it closes: "Plan ends 26 Sep 2027, Warranty and handover";
  - late tasks and tasks behind, and the critical tasks left to do. Each count is a button that switches on the filter of the same name, and off again when pressed a second time, and the filter keeps exactly the tasks counted (`visibleRows`). Late is past the due date and behind is below the plan on work that nothing holds up, both by the one set of rules (`docs/architecture.md` section 3.19). A task that only waits for unfinished work is waiting, not behind: it is not counted and carries no amber mark (All tasks has a Waiting filter for it);
  - how the contract's dates have been kept, beside the page's name at every width (`keptDates`), what was missed first: "1 contract date missed" in red, then "1 met late"; "1 contract date met late" where none was missed; or "No contract date missed" when there are contract dates, none is missed or met after its day, and none is expected to be. A date whose work is done on no recorded day makes no such claim, and nothing is claimed of a project whose work is all done. What is expected to be missed is a forecast, so it is said in *From today* alone, beside what it rests on, and counted apart: "5 more contract dates would be missed";
  The avatars of who else has the plan open sit at the end.
- **Toolbar** (one row, grouped):
  - add a task, add a milestone;
  - indent, outdent, move up, move down: on every chosen row at once, offered only when each of them can make the change;
  - link, unlink (one link from one task; several chosen tasks are linked from the selection bar);
  - undo, redo;
  - zoom: weeks, months, quarters;
  - show the critical path;
  - show the baseline;
  - go to today;
  - filter: All, Assigned to me, Late, Behind while any task is, Critical. The filter words are one set across the Project plan, All tasks, the Board and the Commitments list (Assigned to me, Late, Late or at risk, Critical, No one assigned, Waiting, Done), each page offering the ones that apply to it; All tasks, the Board and the Commitments list share one filter bar (section 4). The plan's filter is kept in the address (`/plan?filter=late`, also `mine`, `behind` and `critical`; All leaves the address clean), so the Overview's late-task count opens the plan already filtered, and a filtered plan can be reloaded or shared as it is;
  - more: save a baseline, set working days, move unfinished work to after today (section 3.5), import from Microsoft Project or Excel, and, for everyone who sees the plan, export (section 3.6).
  It stays on one row by the room the page has (UX-47): below 1,100 pixels its buttons show icons alone, each saying its name on hover and focus; below 820, Critical path, Baseline and Show wait under More.
- **Grid**, on the start side. Columns:
  - the row number;
  - the name, indented with a disclosure for summaries;
  - duration, start and finish. A milestone's duration reads "Milestone" ("مَعلَم"), never "0d"; dates leave out the year when it is this year and write it in full otherwise ("10 Jan", "10 Jan 2028"), never a two-digit year (UX-70);
  - predecessors, written as MS Project writes them (`3`, `5SS+2d`, `7FF-1d`), which can be typed;
  - assignees and %.
  Every cell edits in place. Columns come in by the room the list has (UX-33): the row number and the length always, then start and finish together, People, % done and Predecessors, each only while the task's name keeps about 320 pixels. On a laptop the list opens wide enough for the dates beside an uncut name (640 pixels, or less when the timeline would be left under 400); on a screen wider than 1,600 pixels about 40% of it, which brings in People and % done. A name the column still cuts short shows in full on hover and keyboard focus. A late task carries a small red dot before its name, and a task behind on its own work an amber one.
- **Timeline**, on the end side:
  - months over weeks, with non-working days shaded and a line for today;
  - bars filled to their progress, summary bars as brackets and milestones as diamonds. A bar says its state with the colour roles of `docs/design-system.md` section 14.2 (from step 3b, replacing UX-21's colours): what remains in ink-muted and what is done in ink, both at 3:1 or more on the card; a bar behind on its own work ends in amber with its darker edge, and the row says its state beside it ("Behind", "Should have started", "Past its planned day"); critical work, while the critical path is shown, is outlined in ink with its links in ink, because red is kept for late. A late bar ends in red, a red hatched stretch runs from its finish to today, and it says "Late" beside it; the names beside it sit on the card colour over the hatching. A milestone's diamond is ink, red only while it is late, and amber with "At risk" while the plan finishes it after its deadline. The Critical count's dot in the line of facts stays ink;
  - **today in the Schedule** (owner's request, 8 December 2026): rows for today carry a light wash across the task's name and its days, and across the whole row of the table, under every other mark. A chosen row has its own fill in the wash's place, so it still reads as chosen. Today is the project's own day, the one the today line marks. A task (not a phase) whose planned start is on or before today and whose planned finish is on or after it is **under way today** once it has started (above 0%, or marked in progress) and is not done: a faint wash of the today line's blue. The table's State column says "Under way today" «قيد التنفيذ اليوم», and beside its bar such a row says only what is behind. At 0% and not started, it **should have started** once its planned day has passed: a faint amber wash, and "Should have started 1 Mar" «كان بدؤها مقررًا في 1 مارس» beside its bar. On the day itself it says "Starts today" «تبدأ اليوم», on the blue wash. Neither is said of work that something before it still holds up: that work is **waiting**, says what it waits for, and takes no wash. A milestone planned for today and not done takes the amber wash and "Due today" «الاستحقاق اليوم». Work whose finish has passed keeps its Late treatment alone and takes no wash, so no row carries two signals. The row's name says the state for screen readers ("Build appointment booking. 1 Mar to 11 Apr. Should have started 1 Mar. Tariq Habib"; "… Under way today …"). In *From today* everything unfinished is drawn from today on and no row says that it should have started, so on the timeline only what is under way keeps its wash; the table, whose State column still says each, keeps them all. On a phone the wash goes from one side of the screen to the other, by date and by phase. A bar in the hand has its row's wash under it, worked out again on each day it comes to and not as it moves. Text on both washes keeps 4.5:1 in both appearances. The rule is `todayState` and `washOf` in `apps/app/src/plan/todayState.ts`; the exports draw no wash;
  - **one state for a row** (`rowState` in the same file), read by the grid, the timeline, the outline, All tasks and the task's own sheet: done; waiting; late (a late task that also waits says "Late · Waiting"); past its planned day, for unfinished work whose planned finish has passed though its due date has not; due today, should have started or starts today; behind; on track; not started. A phase says what its pieces say, so its word agrees with the counts in the line of facts: late while a piece in it is late, behind while one is behind on its own work, and waiting when it has fallen back only because its pieces wait;
  - on a plan whose work runs in sprints, an epic's share is its items' points done of all its items' points, whether or not an item is in a sprint yet (decision E48), the same share the backlog gives. It is done when all of them are, and its row says how many are not in a sprint yet ("Epic · 3 items not in a sprint yet"), as those have no row here;
  - link arrows routed at right angles;
  - the baseline as a thin bar beneath.
- **Interactions:**
  - drag a bar to move it, and drag its end to change its length; the tasks after it move live while dragging;
  - **a date that slips** (31 December 2026): while a bar is in the hand, and once it is let go of, the foot of the plan says what its new days do. What the hand does comes first, then how that stands to the contract and what it rests on: "Go-live moves 14 days, to 10 October, 40 days late, if the rest goes to plan" «يتأجّل موعد التشغيل 14 يومًا، إلى 10 أكتوبر». Under it stand the contract's other dates that the change misses, or meets again, and at the end who has new days: "New days for 6 people". Go-live and those dates step to their new days on the paper as the bar moves. Nothing is asked and nothing is kept until the bar is let go of. Then the change is saved, the answer stays for twelve seconds with *Undo* beside it, and a press on "New days for 6 people" lists them, whoever is of another company first, with their tasks and the new and the old days, so that they can be called. Nothing is sent to anyone;
  - this holds in *As planned* and in *From today*. The answer is given by the days that are shown. As planned, a second line says where go-live stands from today when that is another day, since the plan's own days can say "nothing moves" for work that is behind. From today, a bar is pulled from today on, and work under way by its end alone, because what is done of it has happened;
  - drag from the dot at a bar's end onto another bar to link them;
  - click a link to change its type and lag, or remove it;
  - double-click a row or press Enter to open the task.
- **Choosing several rows** (UX-60), for the manager and co-manager on a tablet or a desktop (a phone shows the plan's outline). Shift-click chooses the rows from the selected one to the one clicked, Ctrl-click (Cmd-click on a Mac) adds or takes out one row, and Shift with the up or down arrow grows or shrinks the choice; Ctrl+A chooses every row shown. Chosen rows are shaded in the list and the timeline, and each says "chosen" to a screen reader. A row folded away or filtered out drops out of the choice. A selection bar floats over the foot of the plan, so the rows do not move when it appears:
  - how many tasks are chosen;
  - **Assign**: a person added to each task, or put on each task alone;
  - **Shift dates**: a number of working days, later or earlier, as dragging each bar would move it;
  - **Set status**: not started, in progress or done;
  - **Link in sequence**: each chosen task to the next, top to bottom, finish to start, leaving out links already there;
  - **Delete**, with one question that says how many tasks under them go too;
  - clear the choice.
  A chosen summary task stands for the tasks under it: dates, people and status reach those tasks, and outline changes move the summary with them. Each of these is one change: it is refused whole if any task changed since it was seen, and one undo puts every task back.
- **Keyboard.** While focus is on the task list or the timeline, the arrows move between rows, Shift and an arrow chooses rows, Enter opens the task and Delete removes the selected or chosen rows (after one confirmation); on a button or a link, Enter and Delete keep their usual meaning. Anywhere on the page, Insert opens a row for a new task below (Adding, next), Alt+Shift+arrows indent, outdent and move the selected or chosen tasks up or down (the indent arrow follows the reading direction, so in Arabic the left arrow indents), Ctrl+Z undoes, Ctrl+Shift+Z (Cmd+Shift+Z on a Mac) or Ctrl+Y redoes, and Escape stops linking, then clears the choice. Tab is left to move between controls, as everywhere else in the app.
- **Adding.** "Add a task", Insert, "Add a milestone" and the same two in the command palette open a new row where the task will stand: under the row the keyboard is on and past what is under that, at the same level, or at the end of the plan. Its name is typed in it. Enter adds it, planned to start today (or at the project's start, if that is later), and the row goes on under it for the next, so several are added one after another, each with its own undo. Escape or the cross closes the row, and nothing is left of a name that wasn't added; what was typed is there again the next time. A name the server refuses stays over the rows with why, to try again or leave out. In an empty plan the first row turns the page into the timeline. Nothing is ever added under a name that nobody gave it.
- **Arabic.** The whole chart mirrors: time runs right to left, and the grid sits on the right.

### 3.3 The task sheet

One sheet, opened from the plan, from Tasks and from the board, shows:
- the name, then one plain sentence of the task's state and the facts behind it, in place of a row of labels (UX-46): "Late: due 10 Feb, 50% done, owner says at risk." Its dot takes the state's colour from the one map of status colours (`docs/design-system.md` section 3.2);
- assignees, each with their load;
- start, finish and duration;
- scheduling mode and constraint;
- deadline, with where the contract sets it; while the contract gives two dates, both, as "Due 15 June 2027 (Clause 4.3) or 22 June 2027 (Annex B, M4); the contract gives two dates", until the manager keeps one. Until then no row for the task in a list, and no line of its panel, gives one of them as its date: each reads "Due 15 Jun or 22 Jun; the contract gives two dates". The history counts a change to either as a deadline change;
- predecessors and successors, each with its type and lag;
- % complete and status. The percent has one control, beside Status: − and + in steps of ten and quick values (25%, 50%, 75%, 100%), saved a moment after the last press as one change with one undo. Work marked done by mistake and set back to in progress has the share it had before it was done, from its history, and never 99% (migration 0234). Someone who may not change progress reads it as text, "In progress · 40% done". The commitment's check-in further down asks only how sure the owner is (UX-26, `docs/commitments.md` section 2);
- notes, under their heading alone: the box has no second "Notes" label on screen, though a screen reader still names it (UX-71);
- **Activity** (UX-55): one list, oldest first with the newest at the foot, of the task's comments, its owners' check-ins and its changes. Changes saved together by one person read as one entry ("Layla Haddad changed its dates and added a link"; in Arabic the name comes first, "Layla Haddad: تغيير التواريخ وإضافة رابط", so no line guesses anyone's gender, UX-20), a task put back after a delete reads as restored, and the percent a check-in saved is not listed again as a change. A filter shows All, Comments, Check-ins (when someone has checked in on the task) or Changes, and the latest fifteen entries show first, with "Show N earlier entries". The comment box sits at the foot, with a row of every file on the task's comments above the list.
  - **Mentions.** Typing "@" offers the people on the project; arrows choose, Enter or Tab puts the name in, Escape closes the list. The server finds the names in the text against the people on the project, so a name typed out in full counts too, and editing a comment names whoever it names now. The name is shown in the comment; nobody is told until notifications exist (Phase 5), and the box says so.
  - **Files.** A comment can carry up to ten files of up to 20 MB each, stored encrypted like every uploaded file and opened through a link signed for the person, which lasts five minutes. A file is uploaded when it is attached and waits, seen by its uploader alone, until their comment is sent; it can be taken back until then. Once sent it goes with its comment. Who sees a file is who sees the task: the client's and vendors' people never reach one. A comment may be files alone.

### 3.4 Phone and tablet

The plan becomes an outline on a phone, and on a tablet held upright (UX-09, UX-53):
- phases with their tasks;
- each row with its dates, a small bar against the project span and its progress. The bar takes the timeline's colour roles (`docs/design-system.md` section 14.2): ink-muted while there is work to do, ink when done and for a phase, red when late and amber when behind on its own work, each beside its word. The outline never shows the critical path, so red stays for trouble: the row's dot is red when late, and a milestone's diamond is red only while it is late and amber while the plan finishes it after its deadline.
- a row for today takes the timeline's wash from one side of the screen to the other (section 3.2, today in the Schedule): blue for work under way or starting today, amber for work that should have started and a milestone due today. By phase its state stands under its name, by date the title over the rows or the day says it, and work under way today is said for screen readers.

**Opening at today.** The outline opens scrolled to today's work: the first unfinished task that should have started by now (else the first unfinished task), with a few rows above it showing there is more. A phase whose tasks are all done starts folded to one line, "Start-up · Done · 3 tasks", and opens when pressed; what is folded after that is the reader's choice. "Today", and "Go to today in the plan" in the command palette, bring today's work back into view, unfolding its phase if needed. Today and Add task (and on a tablet the Outline and Timeline switch) sit in a small floating bar below the plan's key dates, which stays at the top of the window while the outline scrolls under it, so they are in reach from any row.

**Adding a task.** "Add task" in the floating bar, for the manager and co-manager, opens a short sheet: the task's name, its phase (to start with, the phase of today's work, or "Not in a phase"), who does it ("No one yet" to start with) and a due date picked on the calendar, which may stay empty. The task is planned to start today (or at the project's start, if that is later), so it never lands in the past; it is added at the end of its phase as one change that one undo takes back, the outline scrolls to it, and links and the rest are set in the task. "Add a task" in the command palette opens the same sheet wherever the outline is shown. "Add a milestone" opens the same sheet for a milestone, whose name is asked for first too.

**The task panel on a phone** (UX-19) opens at about 60% of the screen, showing the name, status, the percent and the check-in first. The handle at its top shows all of the panel when pressed or dragged up, and dragged down it closes the panel (or brings a tall one back to half height). When, People, Waits for, Then comes and Activity are folded to one row each with a one-line summary ("25 Jan – 14 Feb · no slack", the people's names, the tasks it waits for, "2 comments · Latest 8 Mar 2027"), opened by a tap. The comment box stays at the foot of the panel; sending a comment opens Activity. There is one percent control, beside Status.

**Dates and numbers** (UX-54). Start, finish, the date rule's day and the deadline are picked on the calendar: quick choices Today, Tomorrow, Next Sunday and +1 week, then the month. A finish before the start cannot be chosen. Before a date is saved, the calendar says what it would move: "Moves 3 later tasks · Go-live stays planned for 22 Aug 2027", or "Go-live would be planned for 2 Sep 2027" when the key date moves. On a touch screen the duration has − and + buttons around a number field that brings up the number keyboard; a changed duration shows the same line, with Save and Cancel, before anything is saved. With a pointer, dates are typed ("15 Mar 2027" or "2027-03-15") with a calendar button at the end of the field.

**Tablet.** Held upright, the plan opens as the outline; on its side, as the task list beside the timeline. A switch, "Show the plan as: Outline, Timeline", in the outline's floating bar or the timeline's header, changes it, and each way of holding the tablet keeps its own choice on the device. A tablet 1100 points wide or more on its side, such as an 11-inch iPad, has the desktop layout and opens the timeline without the switch. On a touch screen the timeline's toolbar names its key buttons (Add task, Undo, Today, Show, More) and keeps the rarer ones (Add milestone, outdent and indent, move up and down, link, the critical path and the baseline) in More; tapping a task's name opens its panel at the side, as a double-click does with a mouse.

**Moving a date on a phone** (31 December 2026). For the manager and co-manager, holding a row for half a second lifts it; sliding it sideways then gives it other days, later toward the end of the line and sooner toward its start, a working day at a time. Its new day stands over the finger, and the foot of the screen says what the plan's foot says on a desktop (section 3.2). Letting go saves it, with *Undo*. A second finger, or bringing the row back, leaves everything as it was. The list scrolls as ever until a row has lifted. A row held and let go where it is opens *Move the start*, which says the same before it is saved, as do the dates in the task's own panel, so nobody has to slide.

Tapping a row opens the task panel. Editing works through the panel. Drawing links needs the timeline, and the panel's predecessor field covers it. In the outline, the manager and co-manager find "Move unfinished work to after today" and "Import from Microsoft Project or Excel" under the list (an empty plan offers the import under its first step), and everyone finds "Export" there.

### 3.5 Moving unfinished work to after today

The plan never moves work by itself. Until the manager does this, work planned before today and not done keeps the dates it was planned for, and the plan's own dates assume it catches up; the dates said "if the rest goes to plan" already count it as moved. "Move unfinished work to after today", in the toolbar's More menu (and under the outline on a phone or an upright tablet), does what Microsoft Project's "reschedule uncompleted work" does:
- work not started that the plan still has starting before today starts today, or on the next working day: an automatic task gets "start no earlier than" that day, a manual one that day as its start;
- work under way that the plan has finishing before today keeps what is done where it was, and what is left, in proportion to the % not done, starts that day, so the task runs longer;
- what is left keeps the length that was left wherever a link puts it (E180): where what the task waits for moves past today, the rest of it starts after that, and the days that have gone are not added to it again. A task is one piece in the Schedule, with no gap between what is done and the rest, so there it is shown from the day the rest starts, with the days that are left. Its finish is the right one, and it is never shown longer than its own days and the days it stood still up to today. Where it would start earlier than planned for being longer (it has to finish with other work), it gets "start no earlier than" its planned start;
- work that is done stays where the plan has it. Where the move would carry it along with unfinished work it was linked to, it gets "must start on" its planned start, so what follows it isn't held up by it. A done milestone stands on the day it was done, and what follows it counts from there (E192); where nobody recorded the day, it stays where the plan has it. So a milestone that is done is never among what moves, nor among the deadlines missed after the move, whatever is left open before it. In the Schedule, neither the date rule of done work nor a link it went ahead of makes anything critical, and the page lists no such link as one to fix;
- a task fixed by a hard date rule (must start or finish on, start or finish no later than, finish no earlier than) is left where it is and listed, because moving it would change what the rule says. Work under way runs on past such a rule where the rule lets it, and is listed only where it had to finish by a day that has passed;
- tasks that wait for moved work move with it through their links and are not edited themselves.

A preview comes first: the new forecast for the key date and the plan's end, the deadlines missed after the move (marked "Already missed" when the plan showed the miss before), and every task with new dates. Nothing changes until "Move N tasks" is pressed. The move is one change, refused if the plan changed since the preview, and one Undo puts every moved task back. Only the manager and co-manager are offered it, and the server refuses everyone else.

The Overview asks the manager and co-manager once a week while unfinished work sits before today: "8 unfinished tasks are still planned before today, so the plan assumes they catch up", with where the key date would land, "Review the move", and "Not this week", which hides the prompt on that device until the next Sunday. It asks only while some of that work would move: a milestone that was done on another day than planned gives what follows it other days, which the Schedule shows from today, and no one is asked for that alone. The demo plan keeps its dates; the move happens only when someone applies it.

### 3.6 Exporting and importing

**Export**, for everyone who sees the plan. The sheet starts from what the screen shows: its timescale, critical path and baseline.
- **PDF**: the task list beside the timeline on A4 landscape pages, ready to print or send. It takes the whole plan or chosen dates (a task is in when its dates touch them), weeks, months or quarters, the critical path in red or not, and the baseline as thin grey bars or not ("No baseline saved yet" when there is none). It is in English or in Arabic, whatever the screen's language; in Arabic the grid sits on the right and time runs right to left. Each page repeats the column headings, later pages carry "Project · Project plan" at the top, and the first says the project and client, when the plan finishes against the contract, the dates shown and the day it was exported. While late work sits before today, the PDF carries the same warning as the page.
- **Excel**: one sheet with every row of the plan: the row number, WBS and outline level, the name, duration, start and finish, predecessors written as Microsoft Project writes them, who is assigned and at how much, % complete, status, deadline, whether it is critical, total slack, the baseline dates and notes. The headings are in the language chosen. An Excel file exported here can be imported again.
- A file is made by the server, which renders the PDF in headless Chromium with the Arabic face embedded, like the plan set's exports, and handed over through a link signed for the person, which lasts five minutes. The server checks again, as that person, that they still see the plan when the link is used.

**Import from Microsoft Project or Excel**, for the manager and co-manager only. The server refuses anyone else before it reads the file, and the app does not offer it to them.
- **Microsoft Project**: a project saved as XML (File, Save As, XML Format). A .mpp file is not read; the sheet says how to save it as XML. Tasks, their outline, durations, manual scheduling, start and finish, constraints, deadlines, % complete, notes, links with their type and lag, and the work resources assigned with their units come across. Summary tasks are recognised by their outline.
- **Excel**: the first sheet, the first row naming the columns. "Task" (or "Name") is needed; any of Duration, Start, Finish, Predecessors (written as Microsoft Project writes them), Assigned to, Outline level, % complete, Deadline and Notes are read when present, in English or Arabic, including the headings of this page's own Excel export. A column that holds something and isn't one of these is named in the preview, with the headings that are read: "Not read: “Region”." «لم يُقرأ: «المنطقة».»
- **Preview first.** Nothing is written until the manager presses "Import N tasks". The preview shows the file's name, how many tasks, summary tasks, milestones, links and people it found, the dates in the file, where the plan would then finish against now, the people found in the team and those who are not (their tasks come in without them: add them on Team first to keep them), the first tasks as they would sit in the outline, and what was left out and why: rows without a name, links to or from summary tasks (the plan links tasks; a summary follows its own), links that would make a loop, links to rows not in the file, repeated links, and links that could not be read. A task indented more than one level below the one above it is placed one level below; durations in part days are rounded to whole working days.
- **What it writes.** The tasks are added after the plan's last task, with their links and the people found in the team, as one change. Dates come from the links and the project's working days, as for every task; a task that waits for nothing and started later than the project in the file keeps that start as "start no earlier than", so the plan opens where the file had it. Where the project is under way, work with no date and nothing before it that nobody has begun starts from today, as a task added by hand does, and the preview says how many do. One undo takes the whole import back out, unless someone has changed, commented on or linked to an imported task since, in which case it says so and leaves it. While the import is the last change, it can still be undone after the page is loaded again in the same tab.
- The file may be up to 10 MB and 2,000 tasks. The XML reader refuses documents that declare entities.

**Pasting rows from a spreadsheet** (UX-60), for the manager and co-manager. Rows copied from Excel or Google Sheets and pasted while the task list has focus are read as an Excel file's rows are. With a heading row, the columns are read by their names; without one, each column is recognised by what it holds: the first column of words is the name, a column of durations ("5", "3 days") the duration, the first and second columns of dates the start and finish, a column of percentages the progress, and a column naming people in the team who works on it. A column of row numbers before the names is left out. The same preview opens, saying where the rows go: "They go after Design review, at its level, as one change you can undo." "Add N tasks" adds them right after the selected row, among its siblings, or after the plan's last task when no row is selected. One undo takes them back out, as for an import. The import sheet says that rows can be pasted too.

## 4. Tasks

**Tabs:** My tasks, All tasks, Board, Workload. The manager and co-manager see everyone's workload, a team member sees their own, and the sponsor has no Workload tab. Nor does a team member not yet on the team list (no person record linked to them): nothing can be assigned to them until then, and My tasks says so. The manager and co-manager open on All tasks, and so does anyone with nothing assigned to them, such as the sponsor; everyone else opens on My tasks. An empty My tasks offers "See all tasks". A link to the Workload tab for someone who has none opens their usual first tab instead.

- **My tasks.** Every task assigned to me across the project, grouped as:
  - late, past its due date;
  - past its planned day, though not its due date;
  - planned for today;
  - this week;
  - next week;
  - later;
  - waiting: work whose day has passed but that cannot start yet. Its owner is told that it waits, never that it is late;
  - done recently (the last eight).

  The page's header counts what the view holds: on My tasks, the person's own tasks and how many of them are late; on the other views, the whole plan's.
  Within a group, the tasks that can start now come first. Each task shows whether it is **ready** (everything before it is done) or **waiting**, and on what. Ticking a task done sets it to 100%, with Undo in the confirmation.
- **All tasks.** Every task, grouped by phase (the plan's top-level summary tasks).
  - On a desktop with 880 pixels or more for the list, it is a table (UX-48): Done, Task, Person, Start, Due, Status and % done, with a Choose column first for the manager and co-manager. The heading row stays in view while the list scrolls; Task, Person, Start, Due, Status and % done sort when their heading is pressed (ascending, descending, then the plan's order), and the sorted heading says so to a screen reader. Each phase is a group with its name and count, and adding a task sits at the foot of its phase. The task's name is the row's button. Status reads Waiting while unfinished work before the task holds it up, Ready while it has not started and can, and otherwise its progress word.
  - Narrower, each row: a tick, the name, what it waits for, ready or waiting, who does it, and its dates. "Due" is only ever the agreed date (the contract deadline, else the baseline's finish); a row with nothing agreed reads "Planned 25 Apr", and where the two differ it reads "Due 18 Apr · planned 25 Apr", with the planned date in red when it is later. The same wording is used on My tasks, the Board, Commitments and the meeting brief.
  - One line above the filters says what the list is for: "Every task by phase: who does it, and whether it can start."
  - **The filter bar** (UX-45), the same on All tasks, the Board and the Commitments list: Person (one or several, with "(you)" after the reader's own name and No one assigned at the end), Party, Phase, Status and Due (Late, This week, Next two weeks), each a menu that reads its choice ("Person: Yousef Karim"), then four switches that combine: Late, Critical, Waiting, and Late or at risk, the one set the badge on Commitments counts. "Tariq's late work in Build" is three choices. Once anything is chosen, the bar says "Showing 12 of 40" and offers Clear filters and Save view. When No one assigned alone leaves nothing, that is good news, and the list says so: "Every task has someone on it" (UX-71); any other filter that leaves nothing says "No tasks match".
  - What is chosen is kept in the address (`/tasks?view=list&people=…&phase=…&filter=late,critical`), so a filtered list can be reloaded, shared or reached again with Back; changing a filter replaces the address rather than adding to the history. The last filter used on each page is remembered on this device for that person and project, so coming back to All tasks, the Board or the Commitments list finds it as it was left; an address that names a filter wins. Save view keeps the current filter under a name ("Client work due soon"), as a pill above the list that applies it again, with a button to remove it; saved views are kept on this device for that person alone, and all of it is cleared at sign-out.
  - Adding a task here, by typing its name, adds it to the plan at the end of the phase.
  - **Choosing tasks** (UX-60), for the manager and co-manager on a tablet or a desktop. A box before each row's tick, shown while the pointer is over the row or it has focus (always on a tablet, and on every row once one is chosen), chooses the task; Shift-click chooses a run. The same selection bar as the plan's stays at the foot of the window.
- **Board.** Columns: not started, in progress, done. The filter bar leaves out Status, as the columns are the status, and adds Group by: Status only, Person or Phase. Grouped, the Board has one row of columns per person ("No one assigned" last) or per phase ("Not in a phase" last), each a labelled region with its name and its three columns; a task with two people is on both their rows. A phase's row carries counts; a person's row carries none, so the Board never sets a number beside someone's name. Group by is kept in the address (`group=person`) and remembered with the rest of the filter. Moving between the tabs adds to the history, so Back returns from the Board to the list it was opened from, with its filter.
  - A card is the task's name on up to two lines, then one line of the assignees' faces, its dates (worded as on the lists) and ready or waiting (UX-65). Pressing the card opens the task.
  - On a phone (UX-52) the Board shows one column at a time, full width, picked from a switch that carries the counts: "Not started 22 · In progress 2 · Done 4". It opens on In progress when anything is under way.
  - A card moves from the "⋯" button in its corner, named "Move: Write the solution design document". Its menu holds items that say what they do: "Start" or "Mark done", and "Move back to Not started" ("بدء التنفيذ", "إنجاز", "إرجاع إلى «لم تبدأ»") (UX-65, UX-71). It works the same with a mouse, a finger, a keyboard or a screen reader. Done sets 100%, and back to not started sets 0%.
- **Workload.** People down the side, as many weeks across the top as the page has room for (at least eight), with earlier and later weeks a press away. On a desktop Deputy opens over the weeks rather than narrowing them (UX-47). Each cell:
  - shows the percentage, then the days of work against the days the person can work: "4 of 5 working days", or "9 days of work in a 5-day week" («9 أيام · المتاح 5»), never "9 of 5" (UX-69), and never calling the working days free; a narrow week wraps a line rather than cutting it short. Its spoken name starts with the same words: "180%, 9 days of work in a 5-day week: Tariq Habib, week of 14 Mar 2027". The early warning reads "Tariq Habib has 9 days of work in the week of 14 Mar 2027, with 5 days available.";
  - is red only when there is more work than working days; a week given exactly its working days reads "Full", neutral with an outline; any other week with work has a light blue fill ("Has room") (UX-63). The number is always written, never colour alone, and the legend names each look;
  - opens on press to list the tasks in it, with the busiest single day when that is over 100%; each task opens the task sheet to reassign.
  - On a phone (UX-52), the weeks are buttons in a row above a list of the people for the chosen week, the most loaded first, each with a bar, the percentage and the days in the same words; pressing a person lists their tasks that week. A team member, who sees only their own load, gets a list of their weeks instead.
  - Unfinished work whose planned days have passed counts on the days it still needs, for the part not done, where "Move unfinished work to after today" (section 3.5) would put it (`PlanTaskView.left`), on top of the work already planned for those days, which keeps its planned days until the manager moves it. For work under way that is so as well where a link holds the rest of it until later than today: it counts from the day the link lets it go on. (Until 24 December 2026 such work kept its planned days, which had passed, so no week counted what was left of it.) So a late task still weighs on its owner, and the workload, the overload prompt, Health and Team read the same figures. On the demo, Dana Yassin's prototype is half done and four weeks late: it takes 2 days of the week of 7 March 2027, 5 of the next and 1 of the one after.
  - The early warning, and the overload prompt with it, say how much of the work cannot start by then because it waits for earlier work: "Sami Odeh has 10 days of work in the week of 7 Mar 2027, with 5 days available. 10 days of it wait for earlier work." These are the planned days before the day the task can start if the rest goes to plan (`PlanTaskView.canStartOn`, `WorkloadCell.waitingDays`). The figures themselves do not change: the work keeps its planned days until the manager moves it.

## 5. Working together

- **Live updates.** When anyone changes the plan or a task, everyone with the project open sees it within a few seconds, on whichever page they are (`docs/architecture.md`, section 3.6.1):
  - one server-sent event stream for each open tab;
  - PostgreSQL `LISTEN/NOTIFY` across server instances;
  - rows someone has just changed light up for a moment.
- **Presence.** The avatars of who has the plan open.
- **Activity.** Comments, with the people they name and the files they carry, check-ins and every change in the audit log, in one list in the task's sheet, with live updates (section 3.3).
- **Conflicts.** Every task and link carries a version, and a change made against an old version is refused with "Someone changed this a moment ago. The plan now shows the latest." A field or cell left unchanged saves nothing. A change goes on top of the task as it is now while that field's own value is unchanged elsewhere; when someone else changed that field of the task while it was being edited, the change is saved against the version the edit began from, so it is refused rather than saved over theirs. Dates that moved only because another task changed do not count: the task itself did not change, so the edit is saved. Replacing a task's links or its people is checked against the links or people the person saw. The person's own changes to a task's fields, progress, people and predecessors do not count against them: changes to one task are sent one at a time, each past the ones the person has just made, even before the plan on screen shows those. Other own changes, such as editing the same link twice before the plan comes back, are still checked against what the screen showed. Row numbers typed in the predecessors column are read against the rows as they were when the edit began and sent as tasks; when one of those rows holds another task by the time the person presses Enter, nothing is saved and the cell says the rows were renumbered. Two progress updates at the same moment take turns, and the second is refused. Moves are small, so this is rare.
- **Undo and redo.** Ctrl+Z, the toolbar's Undo or the Undo in a change's confirmation reverts the last 30 changes in the project on screen; a confirmation's Undo reverts the change it names. Ctrl+Shift+Z (Cmd+Shift+Z on a Mac), Ctrl+Y or the toolbar's Redo makes the last undone change again; a new change clears what can be redone. They stay while the person goes from page to page in the project, and go when the page is loaded again, except an import that was the last change (section 3.6). An undo or a redo sends the version its change produced, so it never overwrites a later change: it says "That can no longer be undone: it has changed since." or "That can no longer be redone: it has changed since." Where no answer came, or the fault was ours, nothing was decided: the step waits where it was, and the notice says that it isn't undone and keeps *Undo* beside it, so the same press does it once there is a connection (`docs/architecture.md` section 7.1). Deleting tasks (which asks first) is one change: what went with them (the tasks under them, their links, people, comments with their mentions and files, check-ins and drafts) is kept for a day for the person who deleted them, so one undo puts back the same tasks, and a task does not come back under a summary deleted since. An indent or an outdent is one change for all its rows: one undo puts them back, with the links it took away between a task and its own summary, and with the rows below that went along. Saving a baseline and changing the working days cannot be undone. Moving unfinished work to after today is one change, and one undo puts every task it moved back; so is an import or a paste (section 3.6), and so is each change from the selection bar (section 3.2). Moving to another project or organisation starts a new history.
- **A link to a deleted task.** For a day after a deletion, a link to the task still says what it was: its name, who deleted it and when, to whoever works in the plan. The one who deleted it can bring it back from there, with everything that went in the same deletion, and that can be undone like any change. The sponsor, the client and the vendor learn nothing of it: to them, and to everybody once the day has passed, the task isn't in the plan.

## 6. Who may do what

| | Manager, co-manager | Team member | Sponsor | Client, vendor, observer; organisation owner, admin or portfolio lead without a project role |
|---|---|---|---|---|
| See the plan and tasks | Yes | Yes | Yes | No (later: what the manager shares) |
| Edit the plan, assign tasks, save a baseline | Yes | No | No | No |
| Export the plan as PDF or Excel | Yes | Yes | Yes | No |
| Import from Microsoft Project or Excel | Yes | No | No | No |
| Update their own tasks (status, %, comments) | Yes | Yes | No | No |
| Comment on tasks, name people and attach files | Yes | Yes | Yes | No |
| Choose several tasks and change them together, paste rows | Yes | No | No | No |
| See the workload | Yes | Their own load only, once on the team list | No | No |

All of this is enforced by row-level security and tested, like everything else.
