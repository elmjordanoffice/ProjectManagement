# The workbench pages

Seven pages where a tool is the thing: the Schedule, Tasks, the sprint, planning a sprint, Commitments, a register's full table and What if. They follow [house-style.md](../house-style.md); this file says only what is particular to them. It is the design the pages were built from in December 2026; `docs/design-system.md` says what the app does today, and the drawn pages, pictures and kit it names are not in this repository.

| Page | Kind | What owns it | Address in the app |
| --- | --- | --- | --- |
| [Schedule](#1-the-schedule) | Workbench | The work on its days | `/plan/schedule` |
| [Tasks](#2-tasks) | Workbench | The board, or the list | `/run/tasks` |
| [Sprint](#3-the-sprint) | Workbench | The board | `/run/sprint` |
| [Plan a sprint](#4-planning-a-sprint) | Workbench | The box the sprint fills | `/run/sprint/next` |
| [Commitments](#5-commitments) | Workbench | One person's promises, with a line to each neighbour | `/run/commitments` |
| [A register's full table](#6-a-registers-full-table) | Workbench | The table | new: `/plan/contract/table`, `/plan/risks/table`, and so on |
| [What if](#7-what-if) | Workbench | The change, as a sentence with live parts | `/plan/what-if`, `/plan/what-if/[scenario]`, `/plan/what-if/compare` |

A state in `code` can be opened in the built page with `#state=…`; most have a picture. The others are described here and follow the same parts. A phone's picture is the whole page, or its first screen, 844 high, where what matters is what a person sees before scrolling.

## What the workbenches share

- **One line**, 56 high: the page's name at 20, one count in mute, the views as words, then ⋯ and the one action. Under it one row of 48 with the filters at the start and how to see it at the end. Nothing else stands over the tool. No large headline, no sentence that repeats the count.
- **The tool owns the window.** It scrolls inside itself, both ways; its heading and its first column stay. A column is as wide as what is in it, and the words get the rest, on two lines. What doesn't fit stays off the screen until the table is scrolled: the fade over the last 28 points falls on empty lines and never on a word.
- **A filter is a word with its number**, and the number is what pressing it leaves, with every other filter that is on. A filter that would leave nothing isn't offered. Late is the only one with a red number. When nothing is left the page says what is missing and gives the way back.
- **Late means past its date.** It is 5 in the Schedule, in Tasks and in Commitments. Work that should have started, or is planned to land after its own date, is at risk, and that is 3 everywhere. `state.mjs` draws the state in one way for every table: the stone, 10, the words, and under them in grey what it waits for. So nobody is late alone for someone else's delay: "10 days late, waits for our design".
- **The kinder forecast never stands without its basis.** Wherever a page says where something lands, "if the rest goes to plan" or "at the pace so far" is beside it, or once at the foot.
- **A day is given on the kit's day ruler** (`given.mjs`): the ruler, a minus and a plus at its ends, or the day's own words pressed and typed. It opens on the first day the work can be finished. An earlier day can be given, and says what it comes before.
- **Red, blue and solid** keep their one meaning. Red is a date that has passed, or a landing after the contract's. It is never points, never how much work a person has. Solid is what happened, so a bar is drawn on the days the work really had, with its plan as a thin outline behind it. What is over a line stands higher and is hatched.
- **A bar over the foot** appears when something is chosen or being tried. It has one place, from 312 to 1416 on a desktop (616 to 1416 in What if) and 20 from the bottom: its words at the start, its action always at the end. While it is up it holds the page's orange action, and the one in the line turns to an outline. The rows fade to the page over the last 96, and the tool scrolls that much further so that the last row comes clear.
- **On a phone** the same is a result and an action. The result stands under the choice that made it. The action is held over the tab bar from the first screen, and says the result in a line beside itself only once the result has scrolled away.
- **Choosing a row:** a ring shows on hover, on focus and while anything is chosen. On a tablet it always shows in the tables. On a phone *Choose several* in ⋯ turns it on.
- **A record opens in the panel** at the end side. The tool ends 24 before it and keeps the columns that still fit; the row it belongs to has the quiet ground and an ink edge at its start. The panel's contents are the sheets' own work and aren't drawn here, except a register's row, *Move the start* and *When will it land?*.
- **On a phone** a workbench gives up its shape for the open list: the name at 24, the views under it with the chosen one always in sight, then rows. ⋯ holds what the line and the row held, and + is the one action. Nothing is cut away; it moves.
- **Large text.** Up to 200% nothing is lost and no page scrolls across. Names wrap, a count goes under its name, a date goes over its row. A drawing keeps its marks and its figures and says the rest in words under itself.
- **Undo** stands beside what was done, in the same bar, until the next change. `Ctrl Z` does the same.

## 1. The Schedule

**Compact line.** Schedule, 28 tasks. Timeline, Table. Undo, Redo, ⋯. *Add a task*.

| Part | Its job |
| --- | --- |
| All 28, Late 5, Should have started 3, Contract dates 6, Mine 3 | Which rows. A phase stays while it has a row left |
| As planned, From today | Two readings of one drawing. *From today* starts everything unfinished today and leaves the old place as a dotted line |
| Whole project, Months, Weeks | How much time fits. Weeks opens at today |
| Show | Critical path with its count, Links, Names, Baseline |
| Names of the tasks | As wide as the longest name, 36 high, so no name is cut. A phase says how many are done; a talk mark says how many comments |
| The drawing | Solid is the days the work has had, with its plan as a thin outline behind it; outline is planned; red from the end of the plan to today is late. An upright tick is a date of the contract, two where the contract holds two, and a short one the task's own due date. A diamond in outline is a promised date, one with four corners and gaps is where it lands from today. The contract's go-live and Today run down over everything, the words included, and the ground after the contract is `quiet` in *From today* |
| Words at a bar's end | The state first ("24 days late · 60% done", "10 days late, waits for our design", "Should have started 1 Mar, due 18 Apr", "25 Apr, due 30 Apr"), then who has it. When they would cross the contract's line the name goes first, then they stand at the start side |
| Bar at the foot, *From today* | "Go-live lands on 26 September if the rest goes to plan". "22 August in the Schedule until the work is moved. 6 contract dates would be missed." *Try something else*, **Move 24 tasks**. There is no *Not now*: *As planned* does that |
| Bar at the foot, rows chosen | How many, *Assign*, *Shift dates*, *Set status*, *Link in order*, then outdent, indent, up, down, delete |

- **Table** is the same rows with every column: row, task, state, start, finish, due, people, length, after, room. Row and task stay. Work that is done shows the day it ended, with the planned one under it when it differs. The foot explains FS, SS, FF, SF and *room*.
- **Dragging** a bar moves its start; its end changes its length; from the end to another bar makes a link. While a bar is dragged the words at its end say go-live's new date. Each of these can also be done in the panel and from the keyboard: arrows move between rows, `Enter` opens, `Alt Shift ←/→` indents.
- **Critical path** fades the bars and links of everything that can wait, never the words, and draws the path heavier. Work that is on the path and done stays in full ink.
- **After *Move 24 tasks*** the switch goes back to *As planned*, now with the new dates, and the bar says "24 tasks moved to start from today" with *Undo*. The arrow in the line is lit too.
- **On a tablet** the names take 272, on two lines, and rows are 48. The words at a bar's end take two lines before they leave anything out, and then the owner goes first. The table opens on task, state and finish, the date a manager is asked for. Undo, Redo, *Choose several* and the four kinds of *Show* are in ⋯.
- **On a phone** it is two lists, not a small chart. *By date*: Late, Should have started, then the months. Each row starts with its day and says under it what the day is: due, starts or ends. *By phase*: a lane for each task on one scale that stays at the top, with every tick the contract has. *From today* says where go-live lands under the switch, with *Move 24 tasks* held over the tab bar. *Critical path* joins the filters.
- **Move the start**, from a long press on a row or a press on its date, begins with what the Schedule holds: "1 Mar to 11 Apr in the Schedule. From today it can start on 5 April at the earliest." Then the day ruler, and what the day does: when the task finishes, go-live if the rest goes to plan and go-live at the pace so far, each from its date to its new one. The button says what it does: *Start on 12 April*. The sheet ends where its content ends.
- **Moved or merged:** the milestone strip into the project switcher and the line down the drawing; the header's four facts into the filters' numbers; the seventeen tools into Show, zoom, ⋯ and the bar over chosen rows; the sheet for moving unfinished work into *From today*, where the whole drawing is the preview; the dots beside row numbers into words at the bar's end; *Import*, *Export*, *Working days* and *Save a baseline* into ⋯; the phone's three links at the foot into ⋯.
- **States:** `now`, `moved`, `table`, `chosen`, `path`, `weeks`, `late`, `phase`, `nowphase`, `shift`, `empty`. *Links that conflict* add a filter with their number, "1 can't be kept", which shows only those rows and one *Fix*. *Empty* keeps the axis with today and the contract's day and the room between them, "233 days for the work", and offers the first task or a plan that exists. *Being read* draws the axis and eight bars as skeletons in place. A project in sprints has a lane of its sprints as the first row, with "17 not in a sprint" at its end. Who may only read sees no rings, no + and no foot bar.
- **Fed by** `plan.get`, `plan.keyDate`, `plan.moveUnfinishedPreview` (*From today*). Changes: `plan.moveUnfinished`, `restoreMovedWork`, `addTask`, `updateTask`, `setStarts`, `setProgressMany`, `assignMany`, `addLinks`, `removeLinks`, `indent`, `outdent`, `move`, `deleteTasks`, `restoreTasks`, `saveBaseline`, `setCalendar`. In and out: `transfer.previewImport`, `applyImport`, `undoImport`, `readPaste`, `planExportLink`. *Move the start* asks `whatIf.workOut` with one `start` change for managers; for others it shows the finish and go-live from the client's own `previewSchedule`.

## 2. Tasks

**Compact line.** Tasks, 28 tasks. Mine, List, Board, Workload. ⋯. *Add a task*, an outline in Mine, where the orange action is the answer. A manager opens on the Board, everyone else on Mine; the last view is kept.

| Part | Its job |
| --- | --- |
| All, Late, Can start, Should have started | Which tasks |
| A row of nine faces | Whose work. One press, the filter used most |
| Filter | Party, phase, due, decides the end date, at risk; group by phase; save this view |
| **Board:** Not started 22 | *Waiting 19* first, as one stack named after what they all wait for: the late ones on top, each with what it waits for. It shows three and opens in place. Then *Can start 3* as cards |
| **Board:** In progress 2 | Cards whose edge is the share done, with the days late and "19 wait behind it", which opens Commitments at that task |
| **Board:** Done 4 | What ended in the last seven days, as rows with a flat stone and the day. Nothing did, so the column is only its name and *Show 4* |
| **List** | Phases, each with a stone for every task, its dates and a + for a task in it. A stone has its own stance: late stands, at risk sits up, done lies flat, planned is an outline. A folded phase shows the milestone that ends it. Done and later phases are folded. Rows: tick, task, state, due with the planned day under it when it differs, person, waits for |
| **Mine** | The one task that needs the person first, *When will it land?* on the day ruler, and what it waits for with a face each. The ruler opens on 4 April, "The earliest, if the rest goes to plan"; a day before that says "Before the client's review can finish". Then "You expect it on 4 April" and *Undo*. Later stands beside it, each promise with where it lands and what it comes after |
| **Workload** | A line at five days for each person and an outlined block for each week, because none of this work has begun. What is over the line stands on it as a block of its own, hatched, with "5 days over" in ink over the weeks it lasts. Under the name, what could give: "Build secure messaging can start as late as 29 March" |

- A card is dragged to a column, or moved with its own ⋯, which shows on hover and focus, and always to a finger. Moving to Done asks for nothing more; undo stands in the bar.
- The tick in a list row marks a task done. Choosing rows is a mode, *Choose several*, and its bar is the Schedule's.
- **Late work isn't counted** by the server, because it hasn't new dates. So every person who has some says which, the loaded ones too: "Not counted: Write the solution design document". It is in ink, never red beside a face, and the days late are left to the List. A milestone has no days of work and isn't named. People without planned work stand in one group at the foot.
- **On a phone** the board is one column at a time under the columns' names and opens on In progress; List folds by phase with a face at the end of each row. Workload has its own form: face, name and "5 days over each week, 21 March to 8 April" in words, then the eight weeks across the whole width, with three dates on the scale. People within the line are one row that opens.
- **On a tablet** the List shows task, state, due and faces.
- **Moved or merged:** the ten filters into three words, the faces and one menu; six "Add a task to…" rows into a + on each phase; the sentence over the list, the legend and the explanation of Workload are gone, their work done by headings and the line's own label; the box that warned of overload into the rows it was about; *Paste rows from Excel* and *Export to Excel* into ⋯.
- **States:** `list`, `late`, `mine`, `told` (the day given), `load`, `todo`, `done`, `stack` (the stack open), `olddone` (the four done in January shown). An empty column narrows to its name. Nothing left in Mine says "Nothing is waiting for you" and shows Later. With a filter that leaves nothing: "No task matches", and *Show all*.
- **Fed by** `plan.get` (tasks, people, links), `commitments.list` (`waitsOn`, what is behind each), `tasks.workload` (eight weeks, with *Earlier* and *Later*). Changes: `plan.addTask`, `updateTask`, `assignMany`, `setProgressMany`, `tasks.updateProgress`, `commitments.expectLanding`, `transfer.readPaste`.

## 3. The sprint

**Compact line.** Sprint 4, 28 Feb to 11 Mar, 2 working days to go. Burndown, Board, Stand-up; it opens on the Board. ⋯. *Plan Sprint 5*, an outline.

| Part | Its job |
| --- | --- |
| The strip of points | "12 of 21 points done" and one brick a point, a run for each item, solid when done. The sprint at a glance, the same in every view. A brick is a point here and nothing else |
| The goal | One line beside the strip, under it on a phone |
| **Board:** a column | Its name, how many, and its limit in words, "1 of 3 allowed". To do is empty and narrows to its name |
| **Board:** a card | Points as bricks and a figure, name, face, "from Sprint 3" or "added 3 Mar", the owner's word with its stone |
| **Board:** Done | Rows, with *What done means* opening from its heading. First in it: "4 wait to be accepted", with the product owner under it and *Record Reem's answer* |
| **Burndown** | *Points left*, day by day over a steady line, the step up on 3 March named, and in the gap at today a dashed line with "5 points behind a steady pace", in ink: points aren't a date and aren't money. Beside it *Finished in each sprint*, solid in the outline of what was planned, against the average of 16. The two stand on one foot at one scale. Under them *Still open*, as rows: nothing is moved here, so they aren't cards |
| **Stand-up** | The open items, each with four words to press (Sure, Likely, At risk, Stuck). "Said yesterday" stands under the word that was last given. "1 of 3 answered today" counts what is on the page and moves with it. After At risk or Stuck one line opens, "What would help Sami?", with *Save* and *Undo* |

- **No orange until 11 March.** Planning ahead isn't what the page asks for, so it is an outline. On the sprint's last day the orange action becomes *Close Sprint 4* and planning moves into ⋯.
- **On a tablet** In progress and In review stand on each other at the start and Done at the end. **On a phone** it is one column at a time; an empty column isn't offered, and a card's ⋯ still moves it there. *Plan Sprint 5* is in ⋯.
- **Moved or merged:** the review card, the open items, the review of additions and the four figures into the strip, the board and one line; the chart as a list into the drawing's own description; *Columns and limits*, *Add an item*, *Past sprints* and *Cancel the sprint* into ⋯. A past sprint also opens from its bar in the Burndown.
- **States:** `left` (Burndown), `standup`, `told` (Sami is stuck), `done`, `review`, `means` (what done means). On the last day the strip's words are "Last day" and the review and the retrospective are two lines under it. *Closing* is a panel: the open items in a tray, "go to Sprint 5", each with *Send back to the backlog*. *No sprint* says when the next one can start, with *Plan Sprint 1*. A project that works in a flow uses the same board without the strip, on `/run/flow`.
- **Fed by** `sprints.current`, `sprints.board`, `sprints.one` (past), `standup.team` or `standup.mine`. Changes: `sprints.moveItem`, `setColumn`, `addColumn`, `removeColumn`, `closeSheet`, `close`, `cancel`, `backlog.recordAcceptance`, `accept`, `standup.answer`, `stuckToIssue`.

## 4. Planning a sprint

**Compact line.** ‹ Plan Sprint 5, 14 Mar to 25 Mar. "Starts once Sprint 4 closes, from 11 March". ⋯. When Sprint 4 has closed the sentence becomes the orange action *Start Sprint 5*.

| Part | Its job |
| --- | --- |
| Release 1, 27 points, due 29 Apr | The backlog in its own order, a release at a time, the first one open. A row: points, name, epic, + |
| "What is Sprint 5 for?" | The goal, written in place and saved on leaving it |
| 6 chosen, 9 may come back from Sprint 4 | What a person chose, apart from what may come back. Under it the figure to act on: "1 point of room" |
| The box | It fills as items are added, each at the height of its points and with its whole name. A line at the average of 16; the last three sprints on its edge. What Sprint 4 may not finish already lies in it, dashed, and a line under the box says what dashed means |
| Who does what | A face and their points as bricks. "Nobody yet" when an item has no owner |

- An item drops into the box from its +, or is dragged. In the box a cross takes it out; in the list its row turns ink with a tick.
- Past the average the words say by how much, and past 18 "More than any of the last three sprints finished". The page doesn't stop anyone.
- An item without an estimate has a dash in its square, not a dashed square: dashed means one thing. Pressing it gives the estimate in place.
- **On a phone** the box lies down and stays under the name while the backlog scrolls. Pressing it opens `inside`: everything in the sprint, and who does what.
- **Moved or merged:** the "0 points chosen" card, the chart of past sprints and the list *In Sprint 5* into the box; the goal's own card into one line; *Add an item to the backlog*, *Change the dates* and *Import from Jira* into ⋯.
- **States:** `chosen`, `over`, `inside`. An empty backlog asks for the first item. While a sprint is active, + still works; it chooses for the next one.
- **Fed by** `sprints.planning`, `backlog.page`. Changes: `backlog.plan` (in and out), `backlog.estimate`, `backlog.add`, `sprints.setGoal`, `sprints.setDays`, `sprints.start`, `sprints.addPreview` and `addUntil`.

## 5. Commitments

**Compact line.** Commitments, 24 open: 5 late, 3 at risk. Who waits on whom, Holding others up, List, By party. ⋯. On a phone the views are Who waits, Holding up, List, Party, so that all four fit.

| Part | Its job |
| --- | --- |
| Nine faces with their names | Whose promises. The person who opened the page comes first |
| Held up by, and *Ask Yousef for a date* | The one orange action. It goes to whoever holds the first late task in the chain, never to the person who waits for it |
| The middle | The person, and each open promise as a block in date order with its state, or when it is due and where it lands: "Due 31 Aug, lands 26 Sep if the rest goes to plan". Promises due later than eight weeks fold into one line when a person has more than five: "4 more, the last due 19 Sep" |
| The start side, "Layla waits for" | What each promise needs, in date order, with the face who has it and its state, on a line to the block |
| The end side, "Waits for Layla" | Who can't go on without it |
| A line | Grey when it holds, red when what it carries is late. Pointing at a neighbour keeps its lines and fades the rest |
| **Holding others up** | The two late tasks everything hangs from, as cards: the share done, how many wait behind, what the owner last said and how long ago, what is being done about it, *Ask Yousef for a date*, *Say when it will land*. Under them *What waits behind them*, the Schedule's own drawing with links. It begins with the client's review: the two cards aren't told again |
| **List** | *Late on their own* 2, *Behind the solution design* 6, *Not due yet* 16, *Kept* 4. Commitment, owner, due, where it lands, state, the owner's word. Over *Not due yet*: "All 24 land after their dates if the rest goes to plan", and *See them from today*, which opens the Schedule. No row is called on course |
| **By party** | One line of days down the middle, what they owe on one side and what we owe on the other, each with who has it and where it lands. *Open the party* stands beside the name. A party that owes one thing has the same row |

- Pressing a neighbour's face makes that person the middle, so a chain can be walked from end to end. The way back is the browser's.
- An owner's word always says its age. Once the due date has passed without a new day given it answers nothing any more (`stale`), so it turns mute. It never colours the state. A word nobody has given is left empty.
- *Say when it will land* opens the same day ruler as in Tasks, from the first day the work can be finished.
- **On a tablet** the two sides narrow and names take two lines. **On a phone** the promise is the middle of a short column: *Needed first* above it, *Waits for this* below it, on one line at the start side.
- **Moved or merged:** nine cards of names into the row of faces; the chain of boxes and "14 more further on" into the two cards and the drawing under them; the week-by-week chart of risk is gone, its late and at risk are the count and the filters; the reasons ("Why at risk") into the List's groups; the draft waiting for its owner into its card; *Export to Excel* into ⋯.
- **States:** the page can open on a person (`tariq`, `yousef`, `salma`); `holding`, `say`, `list`, `late`, `party`, `clear`. Someone with nothing open says "Hana has nothing open." When nothing is late (`clear`), *Holding others up* says "Nobody is held up", how many are open and what lands next, over the same drawing. A client or a vendor doesn't get this page but their own, with what they owe and are owed.
- **Fed by** `commitments.list` (with `waitsOn`), `commitments.party`, `plan.get` for the drawing. Changes: `commitments.checkIn`, `expectLanding`, `prepareDrafts`, `setAsideDraft`, `transfer.commitmentsExportLink`.

## 6. A register's full table

**Compact line.** ‹ Contract terms, 33 from the signed contract. ⋯. *Add a term*. One component for every register; the pictures show the contract's terms and the log of risks, assumptions and dependencies. The sidebar lights the register's own page, Contract or Risks and issues.

| Part | Its job |
| --- | --- |
| All 33, Scope 4, Milestones 7, … | The kinds in this register, each with its number. With a second filter on they count what both leave: "All 4, Duties 4" |
| Find | Narrows the rows as it is typed, in every column |
| Filter, or what is filtered as a chip with a cross | Who owes it, has a date; in the log *Past their date*, *No owner* |
| Columns | Which are shown. The choice is the person's and stays |
| The table | 44 a row, 52 when it holds two lines, a hair line between rows. The heading, the tick and the name stay; the rest passes under. Rows stand in the order of the clauses, as the contract reads, with the contract's own words second. A press on a heading sorts and a second turns it round. *Amount* is a column in Payments only |
| A group row | The contract, or the kind, with its number. It folds. Sorted by amount, the groups are the currencies, because one order over several currencies would be a wrong one |
| The foot of the table | "Nothing yet in causes, effects and review dates, so those columns aren't shown" |
| *To confirm* | What Deputy drafted and nobody has confirmed, first, with what it would be (an issue), where it came from, *Confirm* and *Not this*, all on its own row. It isn't counted in the log: "6 in the log, 1 to confirm" |
| Bar at the foot, rows chosen | How many, *Who can see them*, *Export these*, and a cross |
| A row's panel | "Duty, clause 5.3", the name, the contract's own words, then its fields, *Edit* and *Open the contract at this clause* |

- A cell a manager may change opens its own field in place on a second press or `Enter`. Arrows move from cell to cell.
- Dates and amounts stand at the end side in even figures. An amount keeps the contract's own currency, and a sum is never made across currencies.
- In the log the stone and its words are the Risks page's own. Late is "9 days late" here as everywhere.
- Text is cut at its own end, after two lines, whichever way the page reads.
- **On a phone** there is no table. The register's list opens in full with the same kinds and filters, and *Export* gives the file.
- **Two hundred rows** (`many`) are the fields of the app's own test contracts, to show the table at the size it has to hold: six contracts in English, seven in Arabic. They stand in a project of their own, *Sample contracts*, never in a client's.
- **Moved or merged:** the dialog over the register into a page with an address of its own; fifteen squeezed columns into those that hold something; *Export* from its own pill into ⋯ and into the bar over chosen rows.
- **States:** `owed` (duties, owed by the client), `pay`, `record`, `none` (a search that finds nothing: "No term says 'insurance'", *Clear the search*), `log`, `many`, `manyowed`, `chosen` (payments by amount, three chosen). Filters that leave nothing say so in the same way: "No payments are owed by the client", *Clear the filter*. An empty register asks its own first question and has no table. Who may only read sees no tick and no *Add*.
- **Fed by** `registers.entries` (each register's kinds), `registers.entry` for the panel, `registerPages.clauses`. Changes: `registers.create`, `correct`, `confirm`, `confirmAll`, `setAside`, `setStatus`, `registerPages.exportLink`.

## 7. What if

**Compact line.** What if…, 4 changes kept. One change, Side by side. ⋯, which also lets a new change go or puts one back as it was saved. *Try a change*, an outline. The orange action is in the bar at the foot, once the change moves a task, for better or for worse: the answer over it says which, in its colour.

| Part | Its job |
| --- | --- |
| Changes kept | The four, each with what it does to go-live: "26 days sooner", "7 days later", "Go-live doesn't move". The gain follows the forecast that is chosen beside it. The one that is open is lit. On a tablet and a phone, a menu under its own name |
| The sentence | "Start **Build appointment booking** once **UX design and clickable prototype** is **50%** done". What is underlined is pressed to change it. In Arabic each name has a line of its own and the words stand over it |
| The drawing under it | The control. The prototype is drawn as in the Schedule: solid to today, for the 50% that is done, then outline to 21 March. The handle moves only on the outline, five points at a time, with the finger, the arrow keys, Home and End, or by pressing the 50% in the sentence; a phone also has a minus and a plus. The second task's bar carries its name and follows, over where it was. Every kind of change has its own: a bar that stretches, days off as a gap, an arrival |
| The line under that | What the share means: "It is 50% done now, so the build can start today", or "It is 50% done now and reaches 90% by 21 March, if the design goes to plan" |
| Go-live | The answer, with what it was |
| If the rest goes to plan, At the pace so far | Which of the two forecasts the dates below are |
| What it does to the rest | One list, a line for each, with what it was at its end: "3 contract dates would be missed", "21 of 24 commitments land after their dates", "14 tasks get new dates", the money, or *Confirm the fee* until it can be worked out. Each opens all of what it counts |
| The contract's dates, unfolded in their line | On one axis: the contract's tick, where it lands in the plan as it is, an arrow to where it lands now, and the words "on its date" or "30 days late". They go on moving while the change is held |
| Back on their dates, What else moves | Under the list, where there are any: whose commitments come back, with the old date, and what others would be asked for earlier or later |
| Bar at the foot | "Not in the plan", "The baseline and the contract's dates stay", *Save it* until it is saved, **Move 14 tasks**, with the number each change moves. Afterwards "14 tasks moved in the Schedule" and *Undo* |
| **Side by side:** a lane for each | The plan as it is and up to three changes on one axis: go-live if the rest goes to plan, at the pace so far, the contract's date as a line through all of them; the contract dates it would miss; the commitments that would land late; *Open*. A round tick says which one the bar at the foot would move |
| **Side by side:** where the contract's dates land | A table that holds only what differs, with the days late under each date that changes and a tick on each that is met. A date in grey is the one in the plan as it is. What is the same in every one is a sentence. The changes are named here by a short name, *Early build*, *May holidays*, *Messaging later* |

- **Try a change** opens the ten kinds in three groups: the work, what it waits for, money. A new one is worked out at once and isn't kept until *Keep it*; the bar at the foot says which of the two it is.
- *Add another change* joins a second sentence to the same option. Up to twenty.
- The switch turns every figure under it, and the gain beside each change kept. The commitments go away with it, because `whatIf.workOut` counts them only if the rest goes to plan. *Back on their dates* goes too when no contract date is met.
- No option is called best. The earliest go-live is only the one furthest to the start.
- **On a phone** the answer and its basis come first, then the sentence and the control, with *Move 14 tasks* held over the tab bar. *Side by side* is asked by question: Go-live, then the changes under it; contract dates it would miss; commitments landing after their dates.
- **Moved or merged:** the list of scenarios into the changes kept and *Side by side*; the base switch from the head of the page to the dates it changes; the chance of each date into one line under *At the pace so far* that says what is missing until there are enough stretches of work; the banners (applied, stale, refused) into the bar at the foot; *Rename*, *Duplicate*, *Export* and *Delete* into ⋯.
- **States:** `later` (the share dragged to 90%), `pace`, `compare`, `try`, `holidays`, `after`, `hosting`, `moved`. A change that moves nothing else says *Move it after go-live* on its button. *Stale*: "The Schedule has changed since", *Work it out again*. *Can't be applied*: the bar names the reason, and for work moved after go-live its action is *Draft a change request*. *Nothing kept yet*: four questions from this project's own dependencies and critical tasks, each a sentence with its control. *Ten kept*: *Try a change* says which one to delete. For the project manager and the co-manager only.
- **Fed by** `whatIf.list`, `get`, `workOut` (at each rest of the handle), `compare` (three at most, `WHAT_IF_LIMITS`). Changes: `whatIf.save`, `applyToSchedule`, `undo`, `remove`, `setPenaltyAnchor`; the change request goes to `changes.record`.

## What the kit gained

In `../kit/workbench/`; nothing in the shared kit was changed. The first two should be folded into it.

| File | What it adds |
| --- | --- |
| `bench.mjs` | The workbench's own frame: the line, the row, the tool, the bar at the foot and what becomes of it on a phone, menus under a tool, and words that filter with their numbers. It draws the sidebar with a page of Run or Plan lit, the second project, which `shell.mjs` can't yet, and what needs the reader today, 4, in one place for all of these pages |
| `bench.mjs`, `panel` | The panel without a second banner role on its heading |
| `table.mjs` | The full table: heading, tick and name that stay, groups, sorting, columns as wide as what is in them, empty columns named |
| `state.mjs` | What a row's state is, its stone and its words, and what it waits for: one form for every table and drawing |
| `given.mjs` | A day given on the kit's day ruler, with its buttons, its keys and its typed form |
| `load.mjs` | A person's weeks against the line of five days, standing in a row or across a phone |
| `gantt.mjs` | The Schedule's drawing, also used under *Holding others up* |
| `board.mjs`, `bricks.mjs` | Columns, cards, the stack; points as bricks |
| `container.mjs` | The box a sprint fills, standing and lying |
| `web.mjs` | Who waits on whom: where each neighbour stands, and the lines |
| `race.mjs` | The handle on a bar, a contract date that moves, and a lane for each option |
| `people.mjs`, `icons.mjs`, `points.mjs` | People, icons and words the kit doesn't hold |
| `schedule.mjs`, `tries.mjs`, `waiting.mjs`, `sprint.mjs`, `register.mjs` | The app's own answers, copied |
| `build.mjs`, `pictures.mjs`, `shots.mjs`, `check.mjs` | Build the pages, take the pictures, and measure them: width, words under 13, targets, words past their box, labels on each other, names cut with room to spare, orange actions, and axe. Then what no picture shows: every phone page at 130% and 200% in both languages (`large`), and that late is one number, the bar has one place and the handle answers to the keys in both directions (`one`) |

## What the server doesn't give yet

- `sprints.planning` doesn't send the unfinished items of the active sprint. The dashed items in the box come from `sprints.board`.
- `tasks.workload` leaves out late work that hasn't moved. Until it counts it, the line under a name is worked out from `plan.get`.
- *Who can see them* over chosen rows is `registers.correct` once for each, and *Export these* needs `registerPages.exportLink` to take a list of entries.
- `whatIf.workOut` counts the commitments that land late, and the ones back on their dates, only if the rest goes to plan. At the pace so far the page shows the contract's dates alone.
- `whatIf.workOut` reads "once it is 82% done" as a lag of 82% of the task's length from the day it started (`packages/domain/src/whatIf.ts`, case `overlap`). So any share up to 82% starts the build today, although the prototype is 50% done. The page means what it says: 50% is today and 100% is 21 March. The engine should count the share that is done, from today; until then the page gives the engine the lag that lands on the day it shows.
- A change moved after go-live answers with no tasks moved, so the page can't say a number on its button.
- A change needs a short name beside its full one, for the heads of the comparison.
- What a late row waits for ("our design", "the client's review") is written on the page. It needs to come with the task, as the nearest open task before it and whose it is.
- Each register's table needs its address.
