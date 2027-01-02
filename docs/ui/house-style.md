# Almodeer: house style

The design the app's pages were built from in December 2026, in exact values. The code cites it by section, so it is kept as it was written. **What the app does today is in `docs/design-system.md`, and where the two differ, that one holds.** Section 18 here lists what this design replaced.

The four files in `pages/` say what is particular to each page: `roles.md` (each person's Today, the portfolio, and how a project stands), `workbench.md` (the Schedule, Tasks, sprints, Commitments, tables and What if), `paper.md` (reports, the closure pack, the contract and other documents) and `sheets-states.md` (what is met between pages).

It was drawn first as a kit of code and pages that open in a browser. The files it names under `kit/`, `pages/` and `pictures/` beside these five documents are that kit's, and are not in this repository. The app's own pages took their place: `pnpm --filter @almodeer/e2e` has the checks that draw and measure them (`apps/e2e/sheet/`).

Sizes are in points. Two or three numbers with a dot between are desktop · tablet · phone. "Start" and "end" follow the reading direction. The tables marked *from the kit* are written by the build; change the kit, not the table.

## 1. Ten rules

1. A page is a brief, a workbench or a paper. Never a mix (section 2).
2. A brief opens with one large true thing, the picture that proves it, and the action beside it.
3. One orange action a page. Its label says exactly what it does: "Move 24 tasks", not "Apply".
4. A face is a person, a stone is a state, a tick is a day, a diamond is a milestone. Nothing else stands for them, and they stand for nothing else.
5. Solid has happened. Outline is planned. Dashed is forecast.
6. Ink does the work. Blue is today. Red is past its date or over its budget, and says so. Amber is at risk, and says so. Green isn't used.
7. A forecast never stands without its basis beside it: "at the pace so far", "if the rest goes to plan".
8. No box where space will do. A raised card is something to pick up, choose or answer.
9. A number is the same number everywhere it appears.
10. Arabic is designed, not mirrored.

## 2. Three kinds of page

| | Brief | Workbench | Paper |
|---|---|---|---|
| For | Seeing how things stand and acting | Working in a tool | Reading and approving a document |
| Pages | Today, the four space homes, Rehearsal room, Contract, Scope and quality, Budget, Decisions and lessons, Team and roles, Stakeholders, Documents, Stages, Project health, Closure pack, one open risk, All projects, Knowledge, the sponsor's home, the brief for a call | Schedule, All tasks, Board, Backlog, Workload, What if…, the plan editor, Responsibility matrix, the full tables | A plan, a report, a contract |
| Opens with | The large thing | One line: the page's name, one count, its views, its one action | The sheet itself |
| Large thing | One | None | None |
| Width | Twelve columns | The whole window from the frame to 24 before the edge | A sheet 720 wide with 72 inside, on `quiet`; notes in a column of 300 at its end |

**The order of a brief.** The large thing; the picture; the action; then the rest in the order it matters. A grey band changes the subject; two never touch. On the first screen, at 1440 × 900 and 390 × 844, the first action is whole and clear of the bars, without scrolling.

**Length.** A desktop brief aims for 2,000 and doesn't pass 2,400. What doesn't fit is a row that opens a page.

**A brief for a call** is a brief: its large thing counts what is still open and the answers are given on the page. It is used while someone else may be looking at the screen, so it is laid out for that.
- What the page shows is what the other side may see: the questions, the clause each stands on, and what each side owes with its date. No forecast, no colleague's percentage, nobody's lateness.
- What is only for the project manager, "If the design comes up", "If go-live comes up" and what Deputy could prepare, stands under one closed row, "Private to you". It opens with one press or a key, and it is closed again each time the page is opened.
- The sidebar is folded while the page is open and comes back when it is left. On a phone the page bar keeps the project's name and drops go-live's line, on this page only.
- *Print* and *Copy as text* give the same words: the title, the day, who it is with, the questions with their clauses, the answers recorded so far, then the two lists of what is owed. On paper that is one column of at most 720 on white. Nothing private, no forecast and nothing to press goes on it. `check.mjs` prints the page and fails if any does.
- What we owe follows the page. While the testing date is open it says "15 or 22 June"; once it is answered, "22 June, recorded today".
- When all are answered the way on is the message to the client, with the answers and their clauses.

**What isn't on a brief.** A sentence that explains the page. A second large number. Tiles of counts. A drawing that repeats the words above it.

## 3. Space and columns

*From the kit.*

<!-- columns:start -->

|  | Desktop, from 1100 | Desktop, sidebar folded | Tablet, 700 to 1099 | Phone, to 699 |
|---|---|---|---|---|
| Content starts at | 312 | 136 | 124 | 20 |
| Content ends before the edge | 64 | 64 | 40 | 20 |
| Between columns | 24 | 24 | 24 | 16 |
| Above and below a band | 56 | 56 | 48 | 36 |
| Widest content | 1,560 | 1,560 | 1,560 | 1,560 |

<!-- columns:end -->

- The frame and the type follow the window's class. **How a page is arranged follows the width its content gets**: two or three columns from 900, one below. A desktop window of 1280 has 904 for its content, so it still gets two columns; one of 1100 has 724 and gets the tablet's arrangement with the desktop's type.
- **Each drawing follows its own width** (section 6).
- **The large thing starts at the same height on every brief**: 96 from the top on a desktop. The line above it, with the page's name or its date and the strip, is 76 high whether or not anything stands at its end, and 20 follow it. Moving between pages must not make the words jump.
- Headings side by side share one line, whether or not a face stands beside one of them.
- Steps of space: 4, 8, 12, 16, 20, 24, 32, 40, 48, 56, 64, 80. Between a heading and its list 8. Between the large thing, or the line under it, and its picture 28 to 40; 20 on a phone. Between the picture and its action 28; 14 to 24 on a phone. Between parts of a column, the band's own padding.
- Corners: 12 for a field and for a row in the bars and menus, 16 for a choice and a frame of answers, 22 for a card, the sidebar, the rail, a menu and Deputy's panel, 28 for a phone's sheet, and a full round for a button. Nothing else has a corner.
- Two heights. *Lift* is for something to pick up or choose: light, `0 1 2` ink at 10% and `0 6 18` ink at 8%; dark, a 1-point edge of white at 11%. *Float* is for bars, menus and Deputy: light, `0 1 2` at 6% and `0 18 48` at 14%; dark, a 1-point edge of white at 8% and `0 20 50` black at 62%.
- Glass (blur 28, saturation 160%) is only on the sidebar, the rail and the tab bar. Menus, cards and Deputy's panel are opaque.

## 4. Type

*From the kit. Size over line height.*

<!-- type:start -->

| Style | Weight | Latin, desktop · tablet · phone | Tracking | Arabic, desktop · tablet · phone | Grows to | Used for |
|---|---|---|---|---|---|---|
| `lead` | 600 | 60/64 · 48/52 · 34/38 | −0.042 em · −0.04 em · −0.036 em | 68/96 · 52/74 · 36/52 | 1.3 times | The large thing. One a page, on briefs only |
| `title` | 600 | 28/34 · 26/32 · 24/30 | −0.022 em · −0.02 em | 28/42 · 26/40 · 24/36 | 1.6 times | The heading of a part; a figure that is the point of its drawing; a date to choose |
| `name` | 600 | 20/27 · 19/26 · 18/24 | −0.013 em · −0.012 em · −0.011 em | 20/32 · 19/31 · 18/29 | as asked | A question, a sub-heading, the end of a line in a drawing |
| `body` | 400 | 16/24 · 16/24 · 16/23 | −0.005 em | 16/28 · 16/28 · 16/27 | as asked | Text. At 600, a record’s name; at 500, a row to press |
| `note` | 400 | 14/20 · 14/20 · 14/20 | 0 | 14/23 · 14/23 · 14/23 | as asked | The line under a name; labels in a drawing |
| `small` | 500 | 13/18 · 13/18 · 13/18 | 0 | 13/21 · 13/21 · 13/21 | as asked | Axis words, sources, help under a field |

<!-- type:end -->

- Latin is Inter, Arabic is IBM Plex Sans Arabic, on every platform and at every size. Both are bundled with the app already.
- Nothing is under 13, badges and initials included.
- Weight, not colour, tells first from second: 600 for the thing, 400 for what is said about it. No 700.
- A name in a row or on a button is `body` at 600 on a line of 22 (Arabic 27 in rows, 26 on buttons).
- Figures that line up under each other are tabular. Digits are Western in both languages.
- A heading has no full stop. A line under it has none unless it holds two sentences.
- A long record name wraps to two lines and is then cut at the end of a word with "…" (`cut` in `lib/measure.mjs`), inside its own column. With larger text it may take three lines, then four, before it is cut. A name on the page it belongs to is never cut, nor one a person has to decide on. Our own sentences are never cut.
- Headings wrap into lines of like length, so no word is left alone.
- **Words start on one edge.** A name and the line under it, a title and the text under it, start at the same place at every text size: what is indented past a stone is indented by the stone's own scaled width and its gap, never by a fixed number. An Arabic heading that begins with ك is moved in by 0.14 of its size (`kaf` in `lib/measure.mjs`), because the letter's arm reaches past the edge.
- A list takes one form as a whole. When larger text, or a phone narrower than 360, makes one row stack its parts, every row stacks them, and a count that stood at the row's end then starts under the name.

## 5. Colour

*From the kit. A role is a job, not a hue. Contrast is the least of the three grounds: `paper`, `quiet` and `raised`.*

<!-- colour:start -->

| Role | Light | Dark | Job | Least contrast, light · dark |
|---|---|---|---|---|
| `paper` | #FFFFFF | #0B0B0D | The page |  |
| `quiet` | #F5F5F7 | #17171A | A band that changes the subject; the list beside an open entry; the phone deck’s ground |  |
| `raised` | #FFFFFF | #232327 | A card to pick up, choose or answer; menus; Deputy |  |
| `fill` | #E8E8ED | #2E2E32 | A button that can’t be pressed yet |  |
| `ink` | #1D1D1F | #F5F5F7 | Words, what has happened, the plan’s outline | 15.46 · 14.38 |
| `mute` | #636366 | #A1A1A6 | The second line, axis words | 5.50 · 6.09 |
| `planned` | #86868B | #85858B | Connectors, days to come, the trace of an old line | 3.33 · 4.27 |
| `hair` | #D9D9DE | #36363B | A line between rows, a month. It only separates |  |
| `control` | #86868B | #8E8E93 | The edge of a field, an answer or an outlined button | 3.33 · 4.80 |
| `late` | #D92D3A | #FF5A55 | A mark past its date or over its budget | 4.40 · 5.10 |
| `lateInk` | #B8232F | #FF7A74 | The same in words | 5.81 · 6.18 |
| `risk` | #E8A100 | #E8A100 | The at-risk stone, always with its edge |  |
| `riskEdge` | #9A6700 | #E8A100 | That edge | 4.47 · 7.11 |
| `riskInk` | #7D5300 | #F0B429 | At risk in words | 6.20 · 8.40 |
| `today` | #0066CC | #409CFF | The today line and its word | 5.11 · 5.53 |
| `focus` | #0071E3 | #409CFF | The focus ring | 4.31 · 5.53 |
| `accent` | #FF5F1A | #FF7A3D | The one action; the mark of where you are |  |
| `accentHover` | #F25415 | #FF8F5C | The action under a pointer |  |
| `accentInk` | #B33C0D | #FF7A3D | Orange words and icons on the rail and the tab bar | 5.40 · 6.04 |
| `faceUs` | #E4E4E9 | #3C3C41 | Our side’s faces, the sponsor included; initials in ink |  |
| `faceClient` | #6E4BD8 | #7A5CDC | The client’s faces; white initials | 5.27 · 3.27 |
| `faceVendor` | #0F766E | #0F7D74 | A vendor’s faces; white initials | 5.03 · 3.14 |

<!-- colour:end -->

Contrast on fills:

<!-- pairs:start -->

Light: ink on the action 5.53, under a pointer 4.85; initials on our faces 13.28, the client’s 5.74, a vendor’s 5.47. Dark: ink on the action 6.49, under a pointer 7.48; initials on our faces 10.07, the client’s 4.78, a vendor’s 4.99.

<!-- pairs:end -->

- Two marks that differ in colour also differ in shape, stance or height, so a page works without colour.
- **Red** is for a date that has passed, a landing after its date, and money over its budget. The word is beside it: "24 days late", "SAR 308,654 over". **Go-live's late dates are red wherever they stand**: in a drawing, in its short form, in a list, in a sum, in a sentence and in the phone's page bar. So is a sum over its budget. The basis beside either stays grey: "**26 September, 26 days late** if the rest goes to plan". Where there is no room for the count, the basis stands in its place: "8 Dec at the pace so far". Two exceptions, and no third: the large thing is always ink, with its lateness in red under it; and a date is ink where its own red count stands straight under it or beside it, as in the cascade, Plan's table and the preview before tasks are moved. A date is ink again when it meets the contract's. Red is for dates and money, never for how much work a person has. `check.mjs` looks for a late go-live date that is neither.
- **Amber** is only the at-risk stone and the words "At risk" or "Needs attention". A mark keeps its word on every page: nothing "needs a look".
- **Blue** is only today's line, its word, and the focus ring. A link is ink with an underline.
- **Orange** is only the one action and the mark of where you are. It is never in a drawing. Deputy's stone keeps the brand's `#FF5F1A` in both appearances; its edge runs `#FFB23F`, `#FF5F1A`, `#F2386B` along the reading direction.
- **More contrast asked for** (`prefers-contrast: more`, Increase Contrast): `mute` becomes `#3A3A3C` light and `#D1D1D6` dark, `hair` becomes `control`, glass becomes `raised`, and the focus ring is 3.
- **The system's own colours** (`forced-colors: active`, Windows' contrast themes): every ground and shadow of ours is gone, so whatever had a shape by one has a line (`lined` in `kit/edge.ts`): buttons, tiles, fields, and, thicker, the place you are in. A ground that is itself what is read, a bar, a day that is chosen, a box that is ticked, keeps our ink (`OWN_INKS`). The page is light or dark as the system is, whatever was chosen in Almodeer, and the lead tile is a plain one, so the drawings' inks are read on what is really behind them.
- **On paper** a page is drawn as with more contrast, always light, on a sheet 900 wide that the browser fits to the paper (1,280 and lying where something would be wider; a table that is wider still is made smaller until every column is on it). It is the whole page: what scrolls is as long as what it holds, and the Schedule has all its days. The bars, panels, buttons and plain actions are left out (`OFF_PAPER` in `ui/web.ts` marks them), and no row, line or drawing is cut in two, nor a tile, unless it takes more than half a sheet: then it goes on over the next, between its rows. A report and a closure pack print their own sheet and nothing beside it. `theme/onPaper.web.ts` does it between the browser's `beforeprint` and `afterprint`; the screen is then as it was.
- In React Native a drawing takes its colours as props from the theme. A drawing never holds a colour of its own.

## 6. Marks and drawings

### 6.1 The four marks

| Mark | Means | Values |
|---|---|---|
| **Face** | A person | 64 the person a part is about, 48 in a drawing (40 in a phone's), 32 in a row. Initials at 34% of the face, at least 13, 600. Our side, the sponsor included, is `faceUs`; you are ink with initials in `paper`; the client violet; a vendor teal; nobody yet is an outline of 1.5 in `planned`. A photo, where there is one, fills the circle |
| **Stone** | A state, always beside its word | *Fine or done* lies flat, 16 × 10, ink. *At risk* sits up, 13 × 14, amber with an edge of 1.25. *Late, missed or over* stands, 10 × 16, red. *To do* is flat with an outline of 1.6. *Forecast* is that outline dashed 2.6 on, 2.4 off. *No data* is a short line of 2. 5 apart, on one ground line. Stones stand for things that can be counted, up to 20, in fives; past that the number stands alone. They never stand for a share |
| **Tick** | One day | 2 wide, one every 6. A day that has passed is 22 tall, a day planned 14, a day off 7. A forecast's ticks stand on a dashed line. Up to 45 days; past that a bar, because nobody counts sixty ticks. Only where the days are the whole drawing, and nothing is compared with them, do they stand wider, 12 or more apart: the days a thing was early, days to a date, the day ruler |
| **Diamond** | A milestone | Radius 6, 7 for a landing; 5 and 6 where they stand close. **Solid is only for what has been met.** An outline is a date that is promised or planned. **Four corners with a gap in the middle of each side are every forecast**, on every page. **Eight dots are the place it has left**, for a date in the plan and a date just moved by a change that is tried alike; a solid outline there would read as a promise. A dash pattern is never used on a diamond: its gaps fall on the corners and the shape is lost |

- **The colour of a landing.** One that comes after its date is red. Where two bases stand in one drawing, ink is "if the rest goes to plan" and red is "at the pace so far".
- **A length is its number.** What is drawn between a date and where it lands is exactly the days its label says, both measured at the end of their day. `check.mjs` measures it.
- **A date that isn't settled has two marks.** Where the contract holds two dates for one thing, both diamonds are drawn at their places, radius 5 where they stand closer than 15, and the words give both.
- Two landings closer than 16 are both drawn at radius 5; two that would lie on each other are one.
- Dashes are drawn whole, 4 clear of a diamond. A crumb of a dash reads as a mark of its own.
- **Bars** are 6 high, 10 where the bar is the picture. Solid, outline of 1.5, or dashed 4 on, 3 off, by rule 5.
- **Lines**: what happened 5, the pace so far 4 dashed 10 on 5 off in red, the plan 2.25 dotted in ink, the contract 1.5 in ink, a connector 1.5 in `planned`, a month 1 in `hair`. The today line is 2 with a round end and the word "Today" in blue.
- **No line runs through a word.** A drawing has two layers: what a label may cover (month lines, strands, connectors) lies under the words, what nothing may cover (bars, diamonds, the forecast lines) over them. Every label stands on a patch of the page's own ground, 4 wider on each side, and that patch never covers a mark. `check.mjs` fails on a line that crosses a word and on a patch over a mark.
- **A name stands level with its mark.** The label is centred on the row (`mid`), whether it takes one line or two; its place is never worked out from a guess at its lines.
- Where a phone's names stand over their bars, today is a tick at the head and one at the axis. A line cut into a piece a row would read as a forecast.
- Month lines run the drawing's height only where the words stand in columns of their own. Elsewhere a month is a tick of 8 at the axis.
- A drawing has one axis, honest from its first day to its last. Months are named where all of them fit; else every second or third one is marked and named, always evenly. A mark without a name is never drawn.
- A date the project doesn't hold gets no mark. It goes in words: "No date".
- Lateness is in calendar days. "Working days" is only for how long work takes.
- **A date and its basis** stand on one line while they fit. Where they don't, the basis starts a line of its own (`apartLines`); it is never broken in its middle with one word left over.
- **No words pass the drawing's own edge.** The calendar gives up width before a label does.
- **With many records** every drawing has a cap, in `tokens.mjs` under `most`: seven dates on the slip line, two late rows and twenty stones in the chain, eight rows in the cascade and in work that moves. Past it the drawing keeps what moves go-live and says the rest in one line that opens the list.
- A drawing never repeats the words beside it. If the count is written, the stones have to add which state each thing is in.
- One drawing says one thing. If it needs a legend with more than four entries, it is two drawings.

### 6.2 Where each drawing changes its form

*From the kit. By the width the drawing gets, not the window's.*

<!-- widths:start -->

| Drawing | Changes at | Its forms, narrowest first |
|---|---|---|
| Chain of faces | 600 and 960 | standing · in two rows · in one |
| Slip line | 600 and 960 | standing · lying, words under · lying |
| The post | 600 and 960 | words above each lane · beside, close · beside |
| The cascade | 480 | the name over its bar, dates beside it · names in a column |
| The wait | 480 | the landing’s words at the far edge · under the landing |
| Work that moves | 440 | the name over its bar · names in a column |
| Days to a date | 600 | narrow names under the dates · wide ones; the days share the width |
| Changes side by side | 600 and 1000 | a list, two lines each · a list with two dates · a table |

<!-- widths:end -->

A row is as tall as its words at the width they get (`lib/measure.mjs`). In the app that comes from `onTextLayout`. So a drawing never has a fixed row height where its words can wrap.

### 6.3 The drawings

**Chain of faces** (`draw/chain.mjs`). Who has it, what is late and what stands behind it.
- *Use* on Today when late work holds other work up; in a task's panel for what it holds.
- *Late rows* come first, the one that holds the most before the rest; never in order of lateness. Each: face, name, "Yousef Karim · 60% done", one tick a day since its date, ending at today, and "24 days late, due 14 February".
- *Then* the people the work goes through, with what each step is. A step that has passed its own date says so in red: "3 days late, due 7 March". Last come the commitments that wait, as hollow stones in fives with their count in words: "15 more start after it". Those that wait on one row alone stand beside it: "2 more wait on the document alone". On a good day the same stones say "15 others no longer wait".
- Two late tasks that don't wait on each other are never drawn as if one follows the other: the first one's line leaves on the outer side and joins at the thing they both hold up. It needs 11 outside the faces.
- *With many*: the two late rows that hold the most, then "10 more late tasks" with their stones. Twenty hollow stones at most; past that only the number.
- *Finished early*: the same drawing, resolved. The lines are solid, each row has its solid stone, and ink ticks count the days from when it was done to the date's diamond: "7 days early".
- *Standing (phone)*: faces 40, ticks closer together so the longest fits beside its words, the waiting stones on one line, or on two where they would touch, and the smaller group in words.
- *Pressing* a late row opens the task. Pointing at it, or reaching it with the keyboard, keeps what it holds lit and lowers the rest to 28% in 150 ms.

**Slip line** (`draw/slip.mjs`). When go-live lands. It is drawn once in the app, on Plan's home, and again only where a change to it is being tried.
- Lying: the calendar runs across; each day behind the contract is 2.05 down (1.75 on a tablet), and each day early as much up. The contract is always straight and whole, from its first date to go-live, a missed date included. Its dates stand above it on flags, 25 apart. Solid ink is what happened, dotted ink the rest if it goes to plan, dashed the pace so far: red while it lands go-live past the contract, ink when it doesn't. A thin strand ties each contract date to where it lands. The first missed date needs none: the line itself is its strand, a day lost for each day passed until it lands. Each landing at the pace so far says its date and "37 days late"; the ones between, if the rest goes to plan, say theirs when they are pointed at, reached with the keyboard or pressed, and in the list. Where work is late already the two forecasts are one line until the first landing, and part there.
- The three ends are named: "31 August in the contract", "26 September if the rest goes to plan", "8 December at the pace so far". **They are placed in one pass**, each at its own diamond's height while it can be, at least its own height and 4 from the next, with a thin line back to its diamond when it has been pushed away. So they never lie on each other, however close the dates are.
- *Early*: "24 August, 7 days early", over the contract's line. *On its day*: one end with every basis it stands for. *Too new for a pace*: the contract with its flags, the dotted line if there is a plan, and "Too early to forecast" under go-live. The sheet shows it 7 days early, on its day, 5, 18 and 99 days late and with no pace, and `check.mjs` runs all six.
- Where the contract holds two dates for one thing, the flag says both, "15 or 22 June", both diamonds stand on the contract's line, and so does its lateness: "64 or 71 days late".
- **A contract date that go-live waits for but that doesn't set go-live's day** has a lane of its own at the foot, on the same scale: its date, a dashed red line and its landing. Its words are its name, then "30 May, 17 days late", then "due 13 May · 17 weeks before go-live", the room counted between the two landings; where they don't fit, each takes a line. It never says that go-live doesn't wait for it: the Schedule links the two, and a manager who believed it would stop watching. On a phone it is a row under the action (`besideRow`), so the line itself ends with go-live. In the list its group is "Has room before go-live".
- Where a change brings the plan back to the contract's day, the date is written once and stands for both, in the short form and in the list too: "31 Aug in the contract and if the rest goes to plan".
- *With many*: past seven contract dates only the missed ones, the next one and the last are named; the rest keep their diamonds. Where dates stand closer than their words, a landing's words give way, and words that would stand on the Today line go to its far side. The list has them all.
- Standing (phone): the contract is the straight edge, one row a milestone, lateness runs across at one scale. A contract date already missed stands above Today, where it is, and its strand runs down to the row it lands in.
- *Its short form* (`landings`): go-live's date in the contract and its two landings, flat. On a phone it stays under the page's bar while a person goes through the changes, so what a change does is seen where it is pressed.
- *Trying a change* bends both lines in 480 ms. **The change is the drawing's caption and carries its own result**: "**Start the build while the design is reviewed**  31 August if the rest goes to plan, 3 November at the pace so far", the late date in red. Its room is always kept on a desktop and a tablet. A tablet gives the date at the pace so far, the one to hold against the page's large one; a phone gives the other, because the drawing's last row has the first. A change that moves nothing says "Go-live doesn't move". The large thing above doesn't change, because nothing in the plan has, and its line then says whose date it is: "Go-live at the pace so far, in the plan as it is. 99 days late". Only the old line at the pace so far stays, as a grey trace of 1.5 that ends in words, "8 December in the plan as it is"; two old lines behind two new ones can't be told apart. The scale and the frame are worked out once for every set of dates the page can show, so the line bends and the drawing doesn't. Letting go bends it back.

**Go-live's small line** (`shell.mjs`, `goLine`). Everywhere else: 196 wide in the sidebar, with "31 Aug in the contract" and "8 Dec at the pace so far" under it. On a phone it is one line of words under the project's name. On a project that is on track the pace's line is ink and rises to the contract's diamond, and nothing in it is red. It opens Plan.

**The post** (`draw/post.mjs`). What we promised, as one line that time, money and work are measured to. On Report.
- Every lane is a share of its own promise on one scale, so the post stands at one place for all three, and each lane names its promise where it meets the post: "31 August", "SAR 3.6M", "All of it". Solid is used, the dashed line is where it lands at the pace or the cost so far, the ink diamond of four corners is where it lands if the rest goes to plan. **Both landings are drawn wherever they fall**, at every width, each with its basis: red past the post, ink before it. One that falls within 8 of the post stands on it, and the post opens for 4 above and below. On a good day the drawing says as much as on a bad one.
- Under the large figure the second forecast is told the same way: its late date with its count, or its sum over the budget, at 600 in red, and its basis in grey.
- A figure keeps its currency at every width, and money spent says up to when: "SAR 406,500 spent to 28 February".
- Large figures are rounded ("SAR 3.91M"). "How this is worked out" gives the sum with exact numbers, so a person with a calculator gets the same answer: "3,600,000 × 406,500 ÷ 374,400 = 3,908,654".

**The cascade** (`draw/reach.mjs`). What a change of date does to the work behind it. The Rehearsal room; the preview before tasks are moved.
- The old place is dotted; the new one is a dashed bar or a diamond of four corners. A release with two dates has two dotted places.
- Work is "35 days later" than the Schedule, a contract date is "28 days late". One line under the drawing says which is measured against what.
- After a change is tried, a grey line back to the place it left stays, that place is eight dots, and the date it had stands beside the new one: "20 April" with "was 16 May" on its line. "9 days later" with "26 days sooner" under it would read as a contradiction.
- **One layout serves both states.** The column for the dates, the lines each name takes and the height of a row are worked out for the plan as it is and for the change at once, and the wider of the two is used from the start. Trying a change moves marks and dates; the names, the months, the Today line and the button under the finger stay where they were. `check.mjs` measures it.
- *With many*: eight rows, those that move go-live first, in their own order, then "22 more tasks", which opens the list. On a phone that line takes the eighth row's place.
- The list beside it takes its dates from the same rows as the drawing, the change included, with the date each one had under it. Tasks that don't wait on the acceptance stand in a group of their own, "Wait on the document alone".
- On a phone the name stands over its bar. The months end where the plotted band ends, before the column of dates. With large text the dates go under the bar.

**The wait** (`draw/reach.mjs`). What an answer does to a promised date, if it comes in time and if it takes as long as last time. One open risk; hosting in the Rehearsal room. Its calendar starts today, so today's line stands on the page's own edge.
- The date it is due is one post through both rows, at the end of its day; only the part past it is red.
- Time in which nothing happens is a thin dotted line that says why: "starts ten working days into the integration", narrow "waits for the integration". An unexplained gap makes a person doubt the rest, and a reason that ends before the gap does is worse than none.
- Seven weeks is a grey bar, the same mark as in *Two waits*. The length of the work, "30 working days", stands under the whole of its bar.
- A bracket between the two landings gives the reason to act: "14 days later".
- The post names the thing that lands: "Production environment, due 13 May". Under it is the clause's own date with its source, "15 May in Annex B, B.5", because the two differ.

**Work that moves** (`draw/bars.mjs`, `moves`). Unfinished work planned before today and where it goes. The old place dotted, the new one an outline, because a person is about to plan it. Every row has its name, over its bar on a phone and nearer to it than to the bar above: nobody should move work they can't see. *With many* it has the cascade's cap and its line. Under it, how many more follow and what it does to the Schedule's own go-live, in one line: "With the 16 that follow them, go-live in the Schedule moves", "22 August" to "26 September, 26 days after the contract". On a day with work past its date this is the one place where 22 August is shown, and always as go-live "in the Schedule". On a day when the plan is being kept, 22 August is simply where go-live lands "if the rest goes to plan", and is said so.

**Two waits** (`draw/bars.mjs`, `waits`). The days left as ticks over what it took last time as a bar, on one scale, each with its own source.

**Days to a date** (`draw/bars.mjs`, `countdown`). One tick a day from today, days off lowest, across the whole width. For a day with nothing to do. What it shows isn't said again in "Coming up".

**How far from a date** (`draw/reach.mjs`, `apart`). One red tick a day from a date in the contract to where it lands, on a dashed line because it is a forecast. The ticks stand up to 24 apart, so the drawing fills the width it gets, and their feet stand 12 above the line, clear of the diamonds at its ends. A row for each date where the contract holds two; one row with two landings where something tried moves it, and the words for the difference: "3 October, 7 days later". The two smaller ways to fail in the Rehearsal room.

**The day ruler** (`draw/reach.mjs`, `ruler`). Gives a date. 12 a day, days off lowest, 1st of the month and Sundays named, dates that matter standing taller with their words, and only dates the app holds. It moves under one mark; the two buttons at its ends (a day back, a day on), pressing a day, arrow keys (a day), Page Up and Page Down (a week), Home and End (the first and the last day that can be given) and "Type a date" do the same. It is a slider to a screen reader and says the date in words. No date can be before tomorrow.

**The rating square** (`parts/rating.mjs`). Five by five, 44 a place. Likelihood runs up, impact runs across. A dot is a place it could stand, the stone is where it stands, and a stepped dashed line goes round what needs attention: one of the two high (4 or 5) and the other at least medium (3). Two steppers beside it say the words, "Possible", "Major", and do the same; they are the way in for the keyboard and a screen reader, to whom the square is one picture with one sentence. No score, no filled area, on every width.

### 6.4 What a drawing says to someone who doesn't see it

A drawing is one image with one sentence that gives its answer with its dates; its labels are real text, read in the order the eye takes them: the lane's name, where it lands, what was promised, what is used. Each landing carries its milestone's name for the ear, because the ear hasn't the strand that ties them: "Integration complete, 29 June, 60 days late". Months and axis words are silent. The kit's sheet prints under each drawing what a screen reader says. A mark that opens something is a button with the record's name. A row of stones says its states, not its number: "one missed, two need attention, two fine".

**Show as a list** (`parts/panel.mjs`, `asList`) stands beside every drawing with more than seven marks: the chain, the slip line, the cascade. On Plan that is the end of the line under the large thing, not under the table of changes. It opens the panel with the same names and dates, all of them, in the drawing's order, and lateness is red there as it is in the drawing. It is made from the page's state, so a change that is tried shows in it, and a date the contract hasn't settled is as unsettled there: "15 or 22 Jun". A group is named by what its rows are, and its count is the number of its rows: "The two late tasks", "Wait on both", "Start after the acceptance 15". The panel opens on its heading; focus goes to the search field at once only with a mouse and a list of more than ten. A group shows its first ten and "Show 14 more"; past twenty in all, the list can be searched.

## 7. The large thing

One a page, on briefs only. The first form in its page's list that is true is shown. Code fills it from the records; nobody writes a headline, and Deputy doesn't either.

- At most two lines of 21 characters, 24 in Arabic, so a phone never needs a third. On a tablet and a desktop, two lines that come to 23 characters or fewer stand on one. The build stops when a form is longer.
- It breaks where the form breaks, not where the width does. Only beside an open list on a tablet, and under a width of 360, may the width break it too.
- No full stop. No record's own name. No word that sells, soothes or blames.
- A forecast always has the line under it that gives its basis. The lateness in that line is red.
- It stays true whatever is pressed. It changes when a record does, with a fade of 150 ms: each answer recorded on a call takes "Four answers the plan waits on" to three, two and one, then "Every answer is recorded".
- **An answer that leaves the plan waiting doesn't lower the count.** "Not yet" is recorded with its day, and the question stays open and in full ink: "Not yet, recorded today. Needed in 5 days". It stays in the headline, in the heading for the person who can answer, and in the message, where it becomes "You told us today the approval isn't given yet. What day can we expect it?" Only "Yes, in writing" closes it.
- **A landing that meets both of two dates** says so: "meets both dates", «ضمن الموعدين كليهما». Never "on its date", because nobody has settled which date is its own.
- A second count beside the first is a word up to nine: "19 commitments wait on two late tasks".
- A stone stands before a status word, and only there: "At risk", "Off track". It sits on the line, 2.7 times its size (1.7 on a phone).
- On a phone, each card of the deck has its own large words; only the first is the page's heading.
- Two cases that share a form say so in their "when".

*From the kit. A slash is where the line breaks. The line under is in italics.*

<!-- forms:start -->

**Today, project manager**

| Case | When it is true | English | Arabic |
|---|---|---|---|
| Trouble | Late work holds other commitments up | 19 commitments wait / on two late tasks | <bdi dir="rtl" lang="ar">19 التزامًا / بانتظار مهمتين متأخرتين</bdi> |
| Trouble | Late work that holds nothing up | 3 tasks are past / their dates | <bdi dir="rtl" lang="ar">3 مهام / تجاوزت مواعيدها</bdi> |
| Trouble | Nothing is late; an answer is needed within a week | A decision is due / in 5 days | <bdi dir="rtl" lang="ar">قرار مطلوب / خلال 5 أيام</bdi> |
| A day old | Facts read in the contract wait to be checked | 33 facts to check / in the contract | <bdi dir="rtl" lang="ar">33 معلومة من العقد / بانتظار المراجعة</bdi> |
| Good news | A contract date was met in the last three days | A contract date met, / 7 days early | <bdi dir="rtl" lang="ar">مَعلَم في العقد تحقّق / قبل موعده بسبعة أيام</bdi> |
| Too little data | No contract, no plan | No contract / added yet | <bdi dir="rtl" lang="ar">لم يُضَف / العقد بعد</bdi> |
| Trouble | Nothing is late or due within a week; matters are still open | 3 things to settle, / none of them late | <bdi dir="rtl" lang="ar">3 أمور للحسم / ولم يتأخر أي منها</bdi> |
| Nothing to do | None of the above | Nothing needs / you today | <bdi dir="rtl" lang="ar">لا شيء بحاجة / إليك اليوم</bdi> |
| Nothing to do | On a phone, the last card has been answered | Nothing more needs / you today | <bdi dir="rtl" lang="ar">لا شيء آخر بحاجة / إليك اليوم</bdi> |

**The other matters on Today: a heading on a desktop, a card’s large thing on a phone**

| Case | When it is true | English | Arabic |
|---|---|---|---|
| Trouble | Questions to the client still open; the count falls as each is answered | Four questions / for Salma | <bdi dir="rtl" lang="ar">أربعة أسئلة / للعميل</bdi> |
| Good news | The last of them was answered on this visit | Every question / is answered | <bdi dir="rtl" lang="ar">كل الأسئلة / أُجيب عنها</bdi> |
| Trouble | Unfinished tasks whose planned start or finish is before today. It is never «past their dates»: some finish later | 8 tasks are still / planned before today | <bdi dir="rtl" lang="ar">8 مهام ما زالت / مخططة قبل اليوم</bdi> |
| Nothing to do | A decision has reached the day it is looked back on | Look back / on a decision | <bdi dir="rtl" lang="ar">مراجعة / قرار سابق</bdi> |

**Brief for the call**

| Case | When it is true | English | Arabic |
|---|---|---|---|
| Trouble | Questions still open, before the call and as answers come; the count is of what is open now | Four answers / the plan waits on | <bdi dir="rtl" lang="ar">أربع إجابات / تنتظرها الخطة</bdi> |
| Good news | Every one was answered on this visit; the questions stay in place until the page is left | Every answer / is recorded | <bdi dir="rtl" lang="ar">كل الإجابات / مسجّلة</bdi> |
| Nothing to do | No question to this party is open; what each side owes is the page | Nothing to ask / on this call | <bdi dir="rtl" lang="ar">لا أسئلة / لهذه المكالمة</bdi> |

**Plan**

| Case | When it is true | English | Arabic |
|---|---|---|---|
| Trouble | The pace so far lands after the contract | 8 December<br>_Go-live at the pace so far. 99 days late_ | <bdi dir="rtl" lang="ar">8 ديسمبر<br>_موعد التشغيل بالوتيرة الحالية. متأخر 99 يومًا_</bdi> |
| Good news | The pace so far lands before the contract | 24 August<br>_Go-live at the pace so far. 7 days early_ | <bdi dir="rtl" lang="ar">24 أغسطس<br>_موعد التشغيل بالوتيرة الحالية. قبل موعده بسبعة أيام_</bdi> |
| Nothing to do | The pace so far lands on the contract’s day | 31 August<br>_Go-live at the pace so far, the day the contract asks_ | <bdi dir="rtl" lang="ar">31 أغسطس<br>_موعد التشغيل بالوتيرة الحالية، وهو موعده في العقد_</bdi> |
| A day old | Too little is finished to give a pace | 31 August<br>_Go-live in the contract. Too early to forecast_ | <bdi dir="rtl" lang="ar">31 أغسطس<br>_موعد التشغيل في العقد. من المبكر توقّع الموعد_</bdi> |
| Too little data | No go-live date is confirmed | No go-live / date yet | <bdi dir="rtl" lang="ar">لا موعد / للتشغيل بعد</bdi> |

**Run**

| Case | When it is true | English | Arabic |
|---|---|---|---|
| Trouble | Commitments past their dates | 5 commitments are / past their dates | <bdi dir="rtl" lang="ar">5 التزامات / تجاوزت مواعيدها</bdi> |
| Trouble | Due within a week, and nobody has said when | No word yet on / 3 commitments | <bdi dir="rtl" lang="ar">لا خبر بعد / عن 3 التزامات</bdi> |
| Good news | Nothing is late; something was finished this week | 4 commitments kept / this week | <bdi dir="rtl" lang="ar">أُنجزت 4 التزامات / هذا الأسبوع</bdi> |
| A day old | Nothing has come due yet | The first commitment / is due 17 January | <bdi dir="rtl" lang="ar">أول التزام / موعده 17 يناير</bdi> |
| Too little data | No commitments | No commitments yet | <bdi dir="rtl" lang="ar">لا التزامات بعد</bdi> |
| Nothing to do | None of the above | Nothing is late | <bdi dir="rtl" lang="ar">لا شيء متأخر</bdi> |

**Report**

| Case | When it is true | English | Arabic |
|---|---|---|---|
| Trouble | The status is At risk or Off track; its stone stands beside the word | The sponsor sees / At risk | <bdi dir="rtl" lang="ar">يرى الراعي المشروع / معرّضًا للخطر</bdi> |
| Good news | The status is On track | The sponsor sees / On track | <bdi dir="rtl" lang="ar">يرى الراعي المشروع / في المسار الصحيح</bdi> |
| Nothing to do | On track, and nothing has changed since the last report | The sponsor has / the latest report | <bdi dir="rtl" lang="ar">وصل آخر تقرير / إلى الراعي</bdi> |
| A day old | No report has gone out | Nothing / reported yet | <bdi dir="rtl" lang="ar">لم يصدر / أي تقرير بعد</bdi> |
| Too little data | No status can be worked out | Too early to say / how it is going | <bdi dir="rtl" lang="ar">من المبكر الحكم / على سير المشروع</bdi> |

**Rehearsal room**

| Case | When it is true | English | Arabic |
|---|---|---|---|
| Trouble | Ways to fail still to answer; the count is of all of them | 4 ways this could / still fail | <bdi dir="rtl" lang="ar">4 طرق قد يتعثّر بها / هذا المشروع</bdi> |
| Good news | Every way has an answer; also nothing to do | Every way to fail / has an answer | <bdi dir="rtl" lang="ar">لكل طريقة تعثّر / إجابة</bdi> |
| A day old | No rehearsal yet; without a Schedule, a line says it would find fewer signs | Not rehearsed yet | <bdi dir="rtl" lang="ar">لم يُجرَ / تمرين بعد</bdi> |
| Too little data | There is no contract and no Schedule to rehearse | A rehearsal needs / a plan first | <bdi dir="rtl" lang="ar">التمرين يحتاج / إلى خطة أولًا</bdi> |

**Risks and issues, and one entry**

| Case | When it is true | English | Arabic |
|---|---|---|---|
| Trouble | The nearest date to act has passed | A response is / 3 days overdue | <bdi dir="rtl" lang="ar">تأخّرت الاستجابة / 3 أيام</bdi> |
| Trouble | The nearest date something must be answered by, within six weeks | 5 days left to act | <bdi dir="rtl" lang="ar">بقيت 5 أيام للتصرف</bdi> |
| Trouble | Entries need attention and none has a date | 5 entries need / attention | <bdi dir="rtl" lang="ar">5 بنود بحاجة / إلى انتباه</bdi> |
| Good news | Every entry has an owner and a response | Every risk has an / owner and a response | <bdi dir="rtl" lang="ar">لكل خطر / مسؤول واستجابة</bdi> |
| Nothing to do | None of the above | No risk needs / you now | <bdi dir="rtl" lang="ar">لا خطر بحاجة / إليك الآن</bdi> |
| A day old | Nothing recorded; also too little data | No risks / written down yet | <bdi dir="rtl" lang="ar">لا مخاطر / مدوّنة بعد</bdi> |

**Contract**

| Case | When it is true | English | Arabic |
|---|---|---|---|
| A day old | Facts read in the contract wait to be checked | 33 facts to check / in the contract | <bdi dir="rtl" lang="ar">33 معلومة من العقد / بانتظار المراجعة</bdi> |
| Trouble | Questions the documents can’t answer | 3 questions only the / client can answer | <bdi dir="rtl" lang="ar">3 أسئلة لا يجيب / عنها إلا العميل</bdi> |
| Trouble | The contract contradicts itself or leaves something out | 4 points to settle / in the contract | <bdi dir="rtl" lang="ar">4 مسائل في العقد / بانتظار الحسم</bdi> |
| Good news | Nothing is open; also nothing to do | Nothing is open / in the contract | <bdi dir="rtl" lang="ar">لا مسائل معلّقة / في العقد</bdi> |
| Too little data | No contract, no plan | No contract / added yet | <bdi dir="rtl" lang="ar">لم يُضَف / العقد بعد</bdi> |

**Scope and quality**

| Case | When it is true | English | Arabic |
|---|---|---|---|
| Trouble | Deliverables without acceptance criteria | 5 deliverables lack / acceptance criteria | <bdi dir="rtl" lang="ar">5 مُخرَجات / بلا معايير قبول</bdi> |
| Good news | The client has accepted deliverables | 2 deliverables / accepted so far | <bdi dir="rtl" lang="ar">مُخرَجان / مقبولان حتى الآن</bdi> |
| Nothing to do | Every deliverable can be accepted, none has been | Every deliverable has / acceptance criteria | <bdi dir="rtl" lang="ar">لكل مُخرَج / معايير قبول</bdi> |
| A day old | Read from the contract, not yet approved | 5 deliverables / in the contract | <bdi dir="rtl" lang="ar">5 مُخرَجات / في العقد</bdi> |
| Too little data | No deliverables | No deliverables yet | <bdi dir="rtl" lang="ar">لا مُخرَجات بعد</bdi> |

**Budget**

| Case | When it is true | English | Arabic |
|---|---|---|---|
| Trouble | The final cost at the cost so far is over the budget | SAR 3.91 million<br>_Final cost at the cost so far. SAR 308,654 over the budget_ | <bdi dir="rtl" lang="ar">3.91 مليون ريال<br>_التكلفة النهائية بمعدل الإنفاق الحالي. تتجاوز الميزانية بمبلغ 308,654 ريال_</bdi> |
| Good news | The final cost is inside the budget; also nothing to do | SAR 3.54 million<br>_Final cost at the cost so far. SAR 60,000 inside the budget_ | <bdi dir="rtl" lang="ar">3.54 مليون ريال<br>_التكلفة النهائية بمعدل الإنفاق الحالي. دون الميزانية بمبلغ 60,000 ريال_</bdi> |
| A day old | A budget and no costs | SAR 3.6 million<br>_The budget. Nothing is spent yet_ | <bdi dir="rtl" lang="ar">3.6 مليون ريال<br>_الميزانية. لم يُصرف منها شيء بعد_</bdi> |
| Too little data | No budget | No budget yet | <bdi dir="rtl" lang="ar">لا ميزانية بعد</bdi> |

**Decisions and lessons**

| Case | When it is true | English | Arabic |
|---|---|---|---|
| Trouble | A decision is past its date | A decision is 3 days / past its date | <bdi dir="rtl" lang="ar">قرار تجاوز موعده / بثلاثة أيام</bdi> |
| Trouble | Decisions due within two weeks; the date is the last of them | Two decisions due / by 24 March | <bdi dir="rtl" lang="ar">قراران مطلوبان / حتى 24 مارس</bdi> |
| Good news | The last decision looked back on turned out as expected or better | The last decision / turned out better | <bdi dir="rtl" lang="ar">كانت نتيجة آخر قرار / أفضل من المتوقع</bdi> |
| Nothing to do | None of the above | No decision / is waiting | <bdi dir="rtl" lang="ar">لا قرار / بالانتظار</bdi> |
| A day old | Nothing recorded; also too little data | No decisions yet | <bdi dir="rtl" lang="ar">لا قرارات بعد</bdi> |

**Charter and plans**

| Case | When it is true | English | Arabic |
|---|---|---|---|
| Trouble | Plans not approved | 7 plans are / not approved yet | <bdi dir="rtl" lang="ar">7 خطط / لم تُعتمد بعد</bdi> |
| Good news | Every plan is approved; also nothing to do | Every plan / is approved | <bdi dir="rtl" lang="ar">الخطط كلها / معتمدة</bdi> |
| A day old | The contract is still being checked; also too little data | The plans wait / for the contract | <bdi dir="rtl" lang="ar">تنتظر الخطط / قراءة العقد</bdi> |

**Team and roles**

| Case | When it is true | English | Arabic |
|---|---|---|---|
| Trouble | Roles the plans need and nobody holds | 3 roles have / no one yet | <bdi dir="rtl" lang="ar">3 أدوار / بلا شخص بعد</bdi> |
| Good news | Every role has someone; also nothing to do | Every role / has someone | <bdi dir="rtl" lang="ar">لكل دور / شخص</bdi> |
| A day old | People have joined, roles are not set | 11 people / in three parties | <bdi dir="rtl" lang="ar">11 شخصًا / في 3 أطراف</bdi> |
| Too little data | Nobody else is on the project | Only you so far | <bdi dir="rtl" lang="ar">لا أحد غيرك بعد</bdi> |

**Stakeholders**

| Case | When it is true | English | Arabic |
|---|---|---|---|
| Trouble | Parties no planned message reaches | No message planned / for two parties | <bdi dir="rtl" lang="ar">لا رسالة مخططة / لطرفين</bdi> |
| Good news | Every party has a planned message; also nothing to do | Every party has / a planned message | <bdi dir="rtl" lang="ar">لكل طرف / رسالة مخططة</bdi> |
| A day old | Nobody recorded; also too little data | No stakeholders yet | <bdi dir="rtl" lang="ar">لا أصحاب مصلحة / حتى الآن</bdi> |

**Documents**

| Case | When it is true | English | Arabic |
|---|---|---|---|
| Trouble | The contract names a file the project doesn’t hold | A file the contract / names is missing | <bdi dir="rtl" lang="ar">ملف يذكره العقد / غير موجود هنا</bdi> |
| Good news | Every named file is here; also nothing to do | No file the contract / names is missing | <bdi dir="rtl" lang="ar">كل ملف يذكره العقد / موجود هنا</bdi> |
| A day old | Files wait to be read | 10 files to read | <bdi dir="rtl" lang="ar">10 ملفات / بانتظار القراءة</bdi> |
| Too little data | No files | No files yet | <bdi dir="rtl" lang="ar">لا ملفات بعد</bdi> |

**Stages**

| Case | When it is true | English | Arabic |
|---|---|---|---|
| Trouble | The stage should be over and things are still open | 3 things still open / in Starting up | <bdi dir="rtl" lang="ar">بقيت 3 بنود / في الانطلاق</bdi> |
| Good news | The stage is complete | Planning / is complete | <bdi dir="rtl" lang="ar">اكتمل التخطيط</bdi> |
| Nothing to do | The stage is under way and nothing in it is open today | Nothing is open / in this stage | <bdi dir="rtl" lang="ar">لا شيء معلّق / في هذه المرحلة</bdi> |
| A day old | The first stage has just begun; also too little data | 5 things to do / in Starting up | <bdi dir="rtl" lang="ar">5 بنود / لتجهيز الانطلاق</bdi> |

**Project health**

| Case | When it is true | English | Arabic |
|---|---|---|---|
| Trouble | Areas that are At risk or Off track | 3 of 7 areas / need attention | <bdi dir="rtl" lang="ar">3 من 7 مجالات / بحاجة إلى انتباه</bdi> |
| Good news | Every area is On track; also nothing to do | Every area / is on track | <bdi dir="rtl" lang="ar">المجالات كلها / في المسار الصحيح</bdi> |
| Too little data | Most areas have too little recorded; also a day old | Too little recorded / to judge yet | <bdi dir="rtl" lang="ar">المسجّل حتى الآن / لا يكفي للحكم</bdi> |

**Closure pack**

| Case | When it is true | English | Arabic |
|---|---|---|---|
| Trouble | Checks that are not met | Two things hold / the closing up | <bdi dir="rtl" lang="ar">أمران يؤخران / الإغلاق</bdi> |
| Good news | Every check is met | Ready to close | <bdi dir="rtl" lang="ar">جاهز للإغلاق</bdi> |
| Nothing to do | The client has signed | The project / is closed | <bdi dir="rtl" lang="ar">أُغلق المشروع</bdi> |
| A day old | Before go-live; also too little data | Closing starts / after go-live | <bdi dir="rtl" lang="ar">يبدأ الإغلاق / بعد التشغيل</bdi> |

**The sponsor’s home**

| Case | When it is true | English | Arabic |
|---|---|---|---|
| Trouble | Decisions wait for the sponsor | Two decisions / wait for you | <bdi dir="rtl" lang="ar">قراران / بانتظارك</bdi> |
| Trouble | No decision waits; At risk or Off track, with its stone | The project is / at risk | <bdi dir="rtl" lang="ar">المشروع / معرّض للخطر</bdi> |
| Good news | On track; also nothing to do | The project is / on track | <bdi dir="rtl" lang="ar">المشروع / في المسار الصحيح</bdi> |
| A day old | The project has just begun | The project began / on 10 January | <bdi dir="rtl" lang="ar">بدأ المشروع / في 10 يناير</bdi> |
| Too little data | No status and no report | No report yet | <bdi dir="rtl" lang="ar">لا تقرير بعد</bdi> |

**Today for a team member, the client or a vendor**

| Case | When it is true | English | Arabic |
|---|---|---|---|
| Trouble | Their own work is past its date | One of your tasks / is past its date | <bdi dir="rtl" lang="ar">إحدى مهامك / تجاوزت موعدها</bdi> |
| Good news | Everything of theirs is done | All your tasks / are done | <bdi dir="rtl" lang="ar">أُنجزت / مهامك كلها</bdi> |
| A day old | Nothing of theirs has come due | Your first task / is due 21 March | <bdi dir="rtl" lang="ar">أول مهمة لك / موعدها 21 مارس</bdi> |
| Too little data | Nothing is given to them | No tasks for you yet | <bdi dir="rtl" lang="ar">لا مهام لك بعد</bdi> |
| Nothing to do | None of the above | Nothing is due / from you this week | <bdi dir="rtl" lang="ar">لا شيء مطلوب منك / هذا الأسبوع</bdi> |

**Knowledge**

| Case | When it is true | English | Arabic |
|---|---|---|---|
| Trouble | Lessons that fit what is open now | 3 lessons fit / this project | <bdi dir="rtl" lang="ar">3 دروس تناسب / هذا المشروع</bdi> |
| Good news | Every lesson that fits has been used or answered | 2 lessons used / on this project | <bdi dir="rtl" lang="ar">استُخدم درسان / في هذا المشروع</bdi> |
| Nothing to do | None fits; the count is of all of them | 42 lessons / from past projects | <bdi dir="rtl" lang="ar">42 درسًا / من مشاريع سابقة</bdi> |
| Too little data | No lessons; also a day old | No lessons yet | <bdi dir="rtl" lang="ar">لا دروس بعد</bdi> |

**All projects**

| Case | When it is true | English | Arabic |
|---|---|---|---|
| Trouble | Projects that are At risk or Off track | One project / needs attention | <bdi dir="rtl" lang="ar">مشروع واحد / بحاجة إلى انتباه</bdi> |
| Good news | Every project is On track; also nothing to do | Every project / is on track | <bdi dir="rtl" lang="ar">المشاريع كلها / في المسار الصحيح</bdi> |
| A day old | The first project began this week | The first project / began this week | <bdi dir="rtl" lang="ar">بدأ أول مشروع / هذا الأسبوع</bdi> |
| Too little data | No projects | No projects yet | <bdi dir="rtl" lang="ar">لا مشاريع بعد</bdi> |

<!-- forms:end -->

## 8. Matters

A matter is one thing that needs this person. It is counted once, however many records it touches: "Is Bayan Hosting approved in writing?" is one matter, though a risk, a dependency and a way to fail rest on it.

**The strip** (`parts/matters.mjs`, `strip`). "4 things need you" and one stone a matter, in the page's order. It stands at the end of the masthead. The number is the same on the page, in the sidebar, on the rail and on the phone's tab. A settled matter takes its stone with it in 250 ms. At none the words are gone, and the large thing says it.

**The list** (desktop and tablet). Matters aren't in a list of cards. Each has its own part of the page and its own drawing, in this order: what holds other work up, what waits on another company, what our side must plan again, what to look back on.

**The deck** (phone, `deck`). The same matters, one in the hand.
- A leaf is the screen less 52, 12 apart, and settles on each leaf in 350 ms or at the finger's speed. The next card shows at the reading side.
- Every title has two lines kept for it, with larger text too, and every card the same height, so **the action is in the same place under the thumb whichever card is in the hand**: one full-width button at one height, and its smaller ways side by side under it. A card whose answer is a judgement has its question and its answers at the foot instead, ending where the others end. `check.mjs` measures both. The first card ends clear of the tab bar.
- The large words stand over the card, not in it. The card (raised, 22, inside 20 · 18 · 18) has the proof, and its action at the foot, full width.
- The stones above are the place in the deck, and its buttons: 44 high, each named by its number and its matter ("3 of 4: 8 tasks are still planned before today"). The current one has a line of 2 under it.
- A card is settled by its button. Swiping only moves between cards; it never answers.
- A settled card leaves in 250 ms and the next takes its place. What was done stays under the deck with "Undo" until the page is left.
- The leaf not in the hand is hidden from screen readers and from the keyboard. Left and right arrows move the deck. In the app it is adjustable too, and moving it reads out the new card's heading.

**A question to another company** (`parts/question.mjs`). The question as a person would ask it; the one fact that makes it matter, as a drawing where there is one; its answers side by side; and the clauses it stands on. Four of them stand two by two (one column on a phone, opened one at a time in the card). They stand on the band, beside the face of the person who can answer. After an answer: "Recorded today, with this answer as its source." **An answered question stays in its place until the page is left**, in `mute`, with only the chosen answer in ink, so nothing moves under a person who is on the phone. What else the page says follows it: the count in the heading, "Last recorded today", the date in what we owe, and the row that asked for it, "Approved in writing, recorded today".

**When you have time** (`quietRow`). Undated work: a number, what it is, the way in. Two columns, one on a phone, where it stands after "Coming up": a date in five days outranks a count of housekeeping. It isn't counted in the strip.

**Coming up.** A date and what falls on it: everything the project holds with a date in the next two weeks, decisions waiting for the sponsor included. Nothing dated is left off, unless it is a question higher on the page with its date. `check.mjs` compares the two. The name is the link, stretched over the whole row, so a list of links says what each one opens; a source in the row keeps its own press. A date that isn't settled stands unsettled in its column: "15 or 22 June".

## 9. Things to press

| Part | Values | States |
|---|---|---|
| **The one action** (`go`) | 44 high, 50 on a phone; inside 9 × 20; round; orange, label ink 600 at 16. Full width in a card and at the foot of a phone's first screen | Under a pointer `accentHover`; pressed 0.97 in 100 ms; waiting: the label stays and a spinner takes 20 before it; can't yet: `fill` with `mute` words, still reachable, the reason beside it |
| **Second** (`second`) | The same size, an outline of 1.5 in `control` | Under a pointer the outline is ink |
| **Plain** (`act`) | Ink 600 at 16 (14 in a tight place), an underline of 1.5 in `control`, 5 below, 7 in Arabic; 44 to touch | Under a pointer the underline is ink. One that opens a block on the page says whether it is open (`aria-expanded` is "true" or "false", never empty) and names the block |
| **What was done** (`done`) | A tick, what happened, "Undo", in the place of the button | Read out politely. Undo works until the page is left |
| **Where it stands** (`src`) | 13, 500, `mute`, a dotted underline; 24 high, 44 to touch | Opens the document's words beside it, and the keyboard goes there with it |
| **A message** (`message`) | Named by what comes out: "Message to Salma", "Note to Omar", "Brief for the call". `go`, `second` or `act`, as the page has room for | Drafted: "Read and send" in the same place and the same weight, with "Undo". Sent: "Marked as sent today", with "Undo" |
| **Answers** (`answers`) | Two to four answers of equal weight in one frame of 1.5, 16 corner, at least 44 high. Each: the answer, and under it what it does, 18 in from its edges. Always equal parts, because equal judgements should look equal | The chosen part turns ink. When one part's words don't fit, all of them stand one under the other |
| **The reason** (`field`, after an answer that needs one) | "We have this covered" asks "What covers it", "Not likely here" asks "Why": one line to write in, with Save, under the answer | It isn't forced: the answer holds without it, and the field stays until something is written. Saved, the words stand in its place |
| **Choices** (`choices`) | Things picked up: a date, a file, a reading. Raised cards, at least 52 high, 10 apart, dates at least 148 wide in `title` | Chosen: an ink edge of 2 and a tick at the end corner. One stop for the keyboard, arrows between |
| **A way to try** (`tries`) | A ring of 20, the change, and what it does in dates; at least 52 high. Only for what moves a date | On: the ring is ink with a dot. Pressed again it lets go. The drawing beside it keeps its frame, so the ring stays under the finger. What moves no date is a plain row without a ring: "Moves no date", and the action it really has |
| **Filter** (`.seg`) | Words 26 apart, 44 to touch; the one that is on is ink 600 with a line of 2, 6 below | A kind with nothing in it isn't offered |
| **Field** (`field`) | 48 high, 12 corner, an edge of 1.5 in `control`, label above at 14/600, help below at 13 | Focus: an edge of 2 in `focus`. Wrong: an edge of 2 in `late`, and under it an icon and what to do, in red. What was typed stays |
| **Stepper** | Two rings of 44 with the word between | At an end, that ring is `planned` |
| **Menu** | Opaque, 22 corner, at least 248 wide, inside 8, rows of 44 | Grows from its button in 250 ms. Opens where there is room and never past the window |
| **The document's words** | A card 360 wide: the clause, the document and page, the sentence as it stands in the document, in its own language, with the part that matters at 600 and a line of 2 under it | Escape or a press elsewhere closes it and gives focus back |

- **Which one?** One answer is clearly right to offer: the orange action. The person must weigh them: answers of equal weight, no orange. The answer is a thing: choices. The answer changes a drawing: ways to try, beside the drawing.
- **A source proves the words just before it.** It never stands at the end of a sentence that says two things. If the fact is a date from the app's own records, the source is that record: "15 March" is Dependency D1, "approval in writing" is Annex B, B.4. A full stop or a comma after it stays on its line.
- A control that does nothing isn't shown. One name for one thing, on every page it stands on.
- **A drafted message** opens in the panel over the page, addressed, in the contract's language, and every word can be changed. Almodeer sends nothing itself: "Open in your email", then "Mark as sent"; "Open in your email" and "Copy" stay beside it as quiet links, for the window that was closed by mistake. A message to a client never holds a colleague's percentage. While the panel holds the orange action, the page's own stands back as an outline.
- **Writing to somebody** from a list of people, a contact or the foot of a page opens the same panel, with a greeting and the reader's own name in it and the rest left to write. Their address stands under their name, to copy for whoever reads their mail elsewhere. Nothing there is marked as sent, for nothing waits for it. Deputy's stone is on what Deputy drafted alone, and never for somebody who has no Deputy.
- A control stands beside what it changes. No row of grey pills, no bar of buttons at the top of a brief.
- A page with no action that is clearly next has no orange. The Rehearsal room with a way open is one.
- Something that can't be undone names what it does and asks once: "Remove Layla from the project?" The button that does it is ink, not red.
- Nothing is sent to another person without a last look at it. The line beside the button says who does what: "Deputy drafts it. You read it and send it."
- **A main action that needs a choice first opens it in the panel.** "Try a change" opens a panel of that name: ten kinds of change in three groups, the work, what it waits for and money, some with what each would be on this project. "Write a report" opens *New report*: the six kinds, the language, and "Prepare the report". None of the six is chosen yet, because the page itself still asks which report is owed and how often. A press without a choice says "Choose what it is first" over the button. The panel takes the button's own words; What if… is the name of the workbench only.
- **A problem and its way out stand together.** Beside "Move 24 tasks", which puts go-live 26 days after the contract, stands "See what brings back 31 August"; it opens Plan with that change on.
- Two ways in never have nearly the same name on one page: "Brief for the call", and "Prepare another meeting".

## 10. Lists and tables

**Row** (`.row`). A line of 1 between, no box, at least 50 high (52 on a phone), 10 above and below. Name at 600, or 500 where every row is alike; what is said about it under at 14. The whole row is pressed. A caret stands at the end, centred on the row, and only where the row opens a page and nothing else says so.

**Dated row.** The date first at 600, in a column as wide as its longest date and 12 more at least (84, 92 in Arabic; 68 and 84 on a phone; 108 and 124 where one of them isn't settled, "15 or 22 June"), so a date and a name never read as one phrase. Then the thing, then whose it is. "Coming up" holds what falls in the next two weeks; with fewer than two, the next three dates.

**The open list** (`parts/entries.mjs`). The list stands on `quiet`, which runs to the window's edge behind the sidebar; the open entry is the white page. The open row is `paper` with *lift*, 16 corner. 348 wide beside an entry of up to 900; 232 where the content is under 900. Each scrolls by itself. On a phone the list is one page and the entry another, with a way back to the list at the top.
- Entries stand in groups that say when each one bites: "Past the date to check", "In the next month", "Later". Entries with no date stand last, under "No date". Not by kind and not by score.
- An entry has its stone, its name on two lines (three at 232), and what it lacks. A date always says what it is for: "No owner · to check by 1 March", "Approval needed by 15 March".
- The stones' meanings stand once, under the list. A group of more than ten says its number, shows ten and folds the rest.

**A state, spelt out.** Stones in a row with their count in words: "2 of 5 ready". The key stands once, under the list. A row whose sentence explains only one of its stones opens to all of them, named. Stones grow with the reader's text and stand on the words' own line.

**Changes side by side.** From 1,000 a table of three rows (the change, if the rest goes to plan, at the pace so far); the chosen column has an ink edge of 2. From 600 a list with both dates at its end. Under that a list with both dates under the name, each with its own words: "26 Sep if the rest goes to plan". From 600 a changed cell begins with what the change does, "26 days sooner", then the date, then how late that is against the contract, in red; under that only the date is red, with the contract's date in the short line above the list. A change that leaves go-live alone leads with what it does move, in its neighbours' own weight, and says the rest once, in grey: "14 days later", "Production environment ready", "Go-live doesn't move"; "1 fewer", "lands after its due date", "Go-live doesn't move". One is always chosen, and it is a radio group at every width.

**What rests on what** (Plan's twelve pages). Name and fact. Only Risks and issues has stones, because they add which state each entry is in. A page with something missing says it in ink, the others in `mute`, so the eye finds the gaps.

**The full table.** A workbench. 44 a row (52 to touch), its heading stays, one line between rows, no stripes. Numbers and dates at the end side. On a phone it is the open list.

**A row that is locked** (`locked`). "Private to you", with a lock, folded, at the foot of the project manager's Today and of her brief for a call, and nowhere else. Closed, it doesn't say what is in it, not even how much, because someone may be looking at her screen. It is closed each time its page opens. On a tablet and a desktop a page's two small ways out, such as "Prepare another meeting" and "What changed since you last looked", stand at the other end of its line.

## 11. The frame

| | Desktop | Tablet | Phone |
|---|---|---|---|
| Navigation | A floating sidebar: 236 wide, 12 in from the edge, up to 900 tall, inside 10 | A floating rail: 84 wide, 12 in; items 68 × 58 with an icon of 24 and its name at 13 | A page bar of 56; a tab bar 64 high, 16 in, 18 up |
| The four spaces | Rows of 38, icon 20, name at 16. The open space shows its pages at 14, 29 high, 41 in | Icon over name | Icon over name |
| Where you are | A bar of 4 × 18 in orange at the start, the name at 600, the space's icon filled | The icon filled, icon and name in `accentInk` | The same |
| The project | At the top: its name, go-live's small line, two dates | A square of 40 with its initials | Its name, with one line on go-live, at the start of the page bar |
| The count | At the end of Today's row. Deputy has a dot of 8 when something is waiting, and its number inside the panel, so two counts of different things never stand on one screen | A round of 20 on Today's icon; the dot on Deputy's | The same |
| Folding | A button beside the search field, or Ctrl \\. It folds to the tablet's rail, and the page takes the room | Always the rail | |
| Deputy | A button of 42 at the foot, with the brand's edge of 1.5 | A round of 52 | A round of 64 beside the tab bar |
| Search | Under the project, Ctrl K | A button of 44 | A button of 44 in the page bar |

- **The folded sidebar** shows no forecast and no project's name, for when the screen is shared. The brief for a call opens with the sidebar folded and gives it back on leaving; a press opens it for that visit. Anywhere else the choice is kept on the device. A wide screen worked by a finger starts folded, because the sidebar's rows are too low to touch.
- The pages of Plan stand in the sidebar in the same three groups as on Plan's home, in the same order: Contract, Scope and quality, Charter and plans, Documents; Schedule, Budget, Stakeholders, Team and roles; Risks and issues, Rehearsal room, Decisions and lessons, What if….
- On a tablet and a phone a space's pages are reached from its home. Plan's home lists all twelve with what each has to say.
- On a phone a page below a space says its own name in one line over the large thing: "Rehearsal room". What it has to say about itself stands at that line's end.
- The page bar of a phone takes the ground of what is under it, so there is no line until the page moves. From a text size of 1.6, and on a phone narrower than 360, it keeps one line, the project's name, and go-live's line scrolls away with the page.
- The account menu holds appearance, language, settings and signing out. There is no switch for dark in the sidebar.
- Who sees which space and page stays as `docs/design-system.md` 8.1 has it.

**The panel** (`parts/panel.mjs`). Deputy, a drafted message and a drawing as a list share one form, one at a time. A panel opens on its heading, not in its first field, and gives focus back to what opened it. One that is opened to write in opens in that field on a desktop; on a phone and a tablet it opens on its heading, so the keys don't come up with it.

**Deputy.** The panel is 420 wide on a desktop, beside the page, which stays bright and in use. On a tablet and a phone it is over a scrim; on a phone it is a sheet of 78% of the height with 28 corners. It opens on what it drafted and is waiting for a person, each with what it is about, then questions that fit the page, then the field. It grows from its button in 250 ms. Every draft shows its source, and a person's press sends or saves it.

## 12. When a part can't show itself

`parts/states.mjs`; the words are the app's own.

| State | What shows |
|---|---|
| Loading | After 300 ms, blocks in `fill` the size of what is coming, breathing between 60% and 100% every 1.2 s. From one page to another the one before stays for those 300 ms, and then the next one's own shape stands there, its dark tile dark. A task opens under its own name, which whatever led to it has said. What the last visit held shows at once, and only what changed fades in |
| Didn't load | In the place of that part only: "This didn't load", what to do, "Try again". Ink, not red |
| No connection | One line at the top of the page: "You're offline. Pages you've already opened stay readable." |
| Not saved | Beside the button that was pressed: "It wasn't saved." and why, and "Try again." only where trying again can work. What was typed or chosen stays |
| Nothing on a page yet | A pale drawing of what will stand there, one sentence, and the way to begin (below) |
| Nothing in a list, on a page that holds more | One line on what belongs here, and the one way to start |
| Nothing for a filter, or nothing left to do | One line that says so, and nothing is drawn. All done is a good end, never an empty page |
| Not shared | "This isn't here, or it isn't shared with you." The same words whether it doesn't exist or isn't theirs |
| Someone else changed it | The new value fades in; if it was being edited, both values stand as two choices |
| Can read, can't change | The page without its actions. No greyed-out buttons |

A new project's pages use their "A day old" form, a project with no contract the "Too little data" one. Neither shows an empty chart.

**A page with nothing in it yet** (`Empty` in `apps/app/src/kit/parts/States.tsx`) is the same one everywhere. The page's large thing says what is missing, its views stand under that where they always do, and one plain tile holds the rest:

- **The drawing is the page's own** (`Outline`, and `outlineWords.ts` for its names): six things to say of a risk, a line of dates for the contract. Its lines are dashed, as what is still to come always is, in `control`; where words will be there are bars in `fill`; and the names of the parts stand in `mute`, so the drawing says what the page is for. No value stands in it, and it isn't read out. A narrower tile shows fewer of its parts, and a low phone (under 600) one row of them, so the button is whole on the first screen.
- **One sentence**, the tile's heading: how it begins. Under it, in `mute`, what its reader would want to know before the press: "You read each one before it counts."
- **One orange button with its arrow**, at the tile's corner, and the quiet way beside it, before it. Where the sentence has no room beside them, and on a phone, they stand under it with the orange one first.
- **Deputy is offered only where Deputy can.** With it switched off, no contract, or a contract nobody has checked, the button is what does work, and the sentence says what Deputy still waits for.
- **Who can't add anything** reads one true sentence and has no button. In an archived project the large thing says that nothing came, and there is no tile.

## 13. Words

- Labels, not sentences. If a page needs a sentence to be understood, the picture is wrong.
- Plain and exact: "24 days late", not "significantly delayed". No "successfully", no exclamation mark, no praise.
- A date is "7 March", "7 Mar" where it is narrow; the year only when it isn't this year. The day and the month never part.
- A clause and its number, a figure and its currency, the two halves of "Go-live" and the name of a page never part either. `L` in `lib/env.mjs` joins them, and the messages in `letters.mjs` go through it too. The joins are taken out again when words are copied (`bare`).
- A dot between two facts is never left at a line's end: where the line breaks there, the dot goes.
- **Late, and still planned.** A number means one thing, and its words say which. On Today, *late tasks* are those past their dates that hold other work up. On Plan, "5 past their planned finish" is every unfinished task whose finish has passed. "8 tasks are still planned before today" counts unfinished work with a planned start or finish behind us; three of those eight still finish later, so they are never "past their dates". Never "late" for all three, and the same difference in Arabic: "مخططة قبل اليوم" for the eight, "فات موعد انتهائها" for the five.
- Money has no ".00": "SAR 406,500". A forecast in large type is rounded, "SAR 3.91M", with the exact figure one press away.
- A clause has the number the document gives it, in both languages: "Clause 4.3", "Annex B, B.2". It is never renumbered or translated.
- A record's name is shown as it was typed.
- Go-live always comes with its words: "31 August in the contract", "26 September if the rest goes to plan", "8 December at the pace so far".
- A question that stands on two pages has one wording and one set of answers, and an answer on one settles the other.
- What isn't settled is said as not settled, wherever it stands: "15 or 22 June", "19 or 26 days late", "meets both dates", "The contract says both, so neither is set yet." One of the two dates alone is a mistake `check.mjs` finds.
- **Being linked and being held up are two things.** Go-live waits for the production environment and isn't held up by it. What is meant is "17 weeks before go-live", never "go-live doesn't wait for it".
- A person is never counted, ranked or compared. A late piece of work may show its owner's face; if several share the cause, all of them.
- The project manager's page says who is named: "Brief for the call" is hers alone; a message to the client says to whom it goes.

## 14. Arabic

- Type is larger and its lines taller (section 4). It is never tracked, never in small capitals, never justified.
- The page turns round: columns, the sidebar, time in every drawing, the deck. In a drawing the marks are turned as one; the labels are never turned.
- What doesn't turn: digits, a clause's number, a document's own words, icons of real things. Carets and arrows do.
- **An English record name in an Arabic page** stands whole, on its own line, at the reading side, isolated. It is cut at its own end. It isn't put inside an Arabic sentence; where a sentence needs it, the sentence says the kind of thing ("سؤال إلى العميل") and the name stands on the next line. A person's name may follow a dot: "اكتمل 60% · Yousef Karim".
- One and two are words: "مهمة واحدة", "مهمتان", "مهمتين متأخرتين". From three on the noun follows the number's own rule, and `count` in `lib/env.mjs` does it. A numeral 1 or 2 never stands before a noun.
- Every counted phrase at one, two, three and eleven. *From the kit.*

<!-- counts:start -->

|  | 1 | 2 | 3 | 11 |
|---|---|---|---|---|
| A milestone past its date | 1 day late<br><bdi dir="rtl" lang="ar">متأخر يومًا واحدًا</bdi> | 2 days late<br><bdi dir="rtl" lang="ar">متأخر يومين</bdi> | 3 days late<br><bdi dir="rtl" lang="ar">متأخر 3 أيام</bdi> | 11 days late<br><bdi dir="rtl" lang="ar">متأخر 11 يومًا</bdi> |
| A milestone before its date | 1 day early<br><bdi dir="rtl" lang="ar">قبل موعده بيوم واحد</bdi> | 2 days early<br><bdi dir="rtl" lang="ar">قبل موعده بيومين</bdi> | 3 days early<br><bdi dir="rtl" lang="ar">قبل موعده بـ3 أيام</bdi> | 11 days early<br><bdi dir="rtl" lang="ar">قبل موعده بـ11 يومًا</bdi> |
| A task past its date | 1 day late<br><bdi dir="rtl" lang="ar">متأخرة يومًا واحدًا</bdi> | 2 days late<br><bdi dir="rtl" lang="ar">متأخرة يومين</bdi> | 3 days late<br><bdi dir="rtl" lang="ar">متأخرة 3 أيام</bdi> | 11 days late<br><bdi dir="rtl" lang="ar">متأخرة 11 يومًا</bdi> |
| Two dates in the contract | 1 or 8 days late<br><bdi dir="rtl" lang="ar">متأخر يومًا واحدًا أو 8 أيام</bdi> | 2 or 9 days late<br><bdi dir="rtl" lang="ar">متأخر يومين أو 9 أيام</bdi> | 3 or 10 days late<br><bdi dir="rtl" lang="ar">متأخر 3 أو 10 أيام</bdi> | 11 or 18 days late<br><bdi dir="rtl" lang="ar">متأخر 11 أو 18 يومًا</bdi> |
| Work that moves later | 1 day later<br><bdi dir="rtl" lang="ar">أبعد بيوم واحد</bdi> | 2 days later<br><bdi dir="rtl" lang="ar">أبعد بيومين</bdi> | 3 days later<br><bdi dir="rtl" lang="ar">أبعد بـ3 أيام</bdi> | 11 days later<br><bdi dir="rtl" lang="ar">أبعد بـ11 يومًا</bdi> |
| Work that moves sooner | 1 day sooner<br><bdi dir="rtl" lang="ar">أبكر بيوم واحد</bdi> | 2 days sooner<br><bdi dir="rtl" lang="ar">أبكر بيومين</bdi> | 3 days sooner<br><bdi dir="rtl" lang="ar">أبكر بـ3 أيام</bdi> | 11 days sooner<br><bdi dir="rtl" lang="ar">أبكر بـ11 يومًا</bdi> |
| Past the contract | 1 day after the contract<br><bdi dir="rtl" lang="ar">بعد موعد العقد بيوم واحد</bdi> | 2 days after the contract<br><bdi dir="rtl" lang="ar">بعد موعد العقد بيومين</bdi> | 3 days after the contract<br><bdi dir="rtl" lang="ar">بعد موعد العقد بـ3 أيام</bdi> | 11 days after the contract<br><bdi dir="rtl" lang="ar">بعد موعد العقد بـ11 يومًا</bdi> |
| Days left | 1 day<br><bdi dir="rtl" lang="ar">يوم واحد</bdi> | 2 days<br><bdi dir="rtl" lang="ar">يومان</bdi> | 3 days<br><bdi dir="rtl" lang="ar">3 أيام</bdi> | 11 days<br><bdi dir="rtl" lang="ar">11 يومًا</bdi> |
| Room before go-live, in weeks | 7 days before go-⁠live<br><bdi dir="rtl" lang="ar">قبل التشغيل بـ7 أيام</bdi> | 2 weeks before go-⁠live<br><bdi dir="rtl" lang="ar">قبل التشغيل بأسبوعين</bdi> | 3 weeks before go-⁠live<br><bdi dir="rtl" lang="ar">قبل التشغيل بـ3 أسابيع</bdi> | 11 weeks before go-⁠live<br><bdi dir="rtl" lang="ar">قبل التشغيل بـ11 أسبوعًا</bdi> |
| Length of work | 1 working day<br><bdi dir="rtl" lang="ar">يوم عمل واحد</bdi> | 2 working days<br><bdi dir="rtl" lang="ar">يوما عمل</bdi> | 3 working days<br><bdi dir="rtl" lang="ar">3 أيام عمل</bdi> | 11 working days<br><bdi dir="rtl" lang="ar">11 يوم عمل</bdi> |

<!-- counts:end -->

- "بعد" straight before a number of days is only for time from today: "بعد 5 أيام" is in five days. What moves is "أبعد بـ35 يومًا" or "أبكر بـ26 يومًا", what misses its date is "متأخر 28 يومًا".
- **A percent sign** stands on the figure's right, as the app has it, in one unit with it (`percent` in `lib/env.mjs`): <bdi dir="ltr">25%</bdi>. Left loose it changes sides with the letters around it.
- A sum is isolated left to right as one unit on a line of its own (`sum` in `parts/controls.mjs`), and stands at the reading side, on every page. What it means is the sentence under it. Where it wraps it breaks before "=", so the answer is whole.
- A date something is needed by is "بحلول 15 مارس"; "في 15 مارس" is the day it happens.
- The name of a page inside a sentence stands in guillemets: "فتحه في «ماذا لو…»".
- "لم يعد" is "no longer", so a date never "يعود" after "لم": "ما لم يرجع موعد التشغيل".
- **"التشغيل" never follows "يعيد", "إعادة" or "يعود"**: "إعادة التشغيل" is restarting a system. What comes back is its date: "يرجع موعد التشغيل إلى موعده في العقد", "يُرجع موعد التشغيل إلى 31 أغسطس".
- Two sentences are two sentences: a full stop, and the second opens with its joining letter, "وإذا استغرقت سبعة أسابيع مجددًا، تجهز البيئة في 13 يونيو". A comma there makes the condition belong to the first.
- A numeral never leans on the noun after next: "أُنجزت 4، و5 تجاوزت موعد انتهائها", not "وتجاوزت 5 موعد".
- **"Go-live" as a record's name** stays in English wherever records are listed: a row, a list, a drawing's row, the two lists of what is owed. In our own sentences and in the large thing it is "التشغيل".
- "و" joins the next word. A list is "أ، ب وج".
- A button is a verbal noun, so it fits everyone: "سؤالهما عن موعد الإنجاز", "نقل 24 مهمة". No command to a man or a woman.
- "معلم" beside a person reads as a teacher, so the singular is always vowelled, "مَعلَم", "المَعلَم". The plural "معالم" is safe as it is.
- Words that are fixed:

| English | Arabic | | English | Arabic |
|---|---|---|---|---|
| Today, Plan, Run, Report | اليوم، الخطة، التنفيذ، التقارير | | go-live | التشغيل |
| Knowledge | المعرفة | | in the contract | في العقد |
| Deputy | النائب | | if the rest goes to plan | إذا سار باقي العمل وفق الخطة |
| commitment | التزام | | at the pace so far | بالوتيرة الحالية |
| deliverable | مُخرَج | | On track | في المسار الصحيح |
| milestone | مَعلَم، والجمع معالم | | At risk | معرّض للخطر |
| party | طرف | | Off track | خارج المسار |
| response (to a risk) | استجابة | | Needs attention | بحاجة إلى انتباه |
| Rehearsal room | غرفة التمرين | | What if… | ماذا لو… |
| sponsor | الراعي | | What we promised | ما التزمنا به |
| at the cost so far | بمعدل الإنفاق الحالي | | How often is a report owed? | كل كم يُرفع التقرير؟ |
| Read and send | قراءتها وإرسالها | | Show as a list | عرضها كقائمة |
| was 16 May | بدلًا من 16 مايو | | still planned before today | ما زالت مخططة قبل اليوم |
| in the plan as it is | في الخطة كما هي | | meets both dates | ضمن الموعدين كليهما |
| 17 weeks before go-live | قبل التشغيل بـ17 أسبوعًا | | Too early to forecast | من المبكر توقّع الموعد |
| What we owe | ما علينا تجاه العميل | | What the client owes us | ما على العميل تجاهنا |

- In a narrow place "if the rest goes to plan" is "إن سار الباقي حسب الخطة".

## 15. Access

- WCAG 2.2 AA in both languages and both appearances.
- 44 × 44 for touch. A source line is 24 high with 10 more around it to press.
- One order for the eye, the keyboard and a screen reader. The large thing is the page's one `h1`. Parts are `h2`.
- Focus is a ring of 2 in `focus`, 3 away. It is never under a bar: on a phone the page keeps 72 clear at the top and 102 at the foot when it brings focus into view. The first stop on a page is "Skip to content".
- **After a press, focus stays on the control or moves to what took its place**: what was done, with its Undo; the next matter's heading; what the press opened. It never falls to the page's top. Every control has a key of its own (`data-key`), and `land` in `app.mjs` finds what replaced it.
- Whatever is dragged can be pressed: the ruler, the deck, the rating.
- What changes is read out politely: the new card's heading, the strip's count, what was done, a stepper's word, both go-live dates of a change that is tried. **There is one empty live line, outside the part of the page that is redrawn**, and `api.tell(words)` fills it after the redraw; a status line that arrives with its words already in it is often not read. In the app it is `AccessibilityInfo.announceForAccessibility`.
- At 200% text a page of 1440 lays itself out as 720, at 400% as 320, with nothing lost and no scrolling across.
- **The text's own size** is `env.scale` in the kit and the system's setting in the app. Every row height, label place and width in a drawing is multiplied by it, and a drawing takes the form for its width divided by it. From 1.6 rows with a date stack, the cascade's dates go under their bars, and the ends of a line stand one over the other. The large thing grows by up to 1.3 and headings by 1.6. Up to a text size of 1.3 it grows only as far as its longest set line still fits, so it keeps its two lines; past that a line may no longer fit, and then the words flow as one balanced heading instead of each set line breaking by itself. It may take a third line, and then every title of a deck keeps the height of the tallest. On a phone narrower than 360 it may go down to four fifths for the same two lines. Everything that is read grows as asked. The pictures show every phone page in Arabic at 130% and 200%.
- The names in the tab bar and on the rail stop growing at 1.3. On an iPhone a long press shows them large.
- `check.mjs` opens every picture's page and fails on: a page wider than its screen; words under 13; a control under 44 on touch or 24 with a pointer; words cut by their own box; a label on a label or a line through one; a cut name past its column; a second orange action; a first action below the first screen; a control or a focus under the phone's bars; headings side by side that don't share a line; a large thing that starts elsewhere than on the other pages; a record's name the demo project doesn't hold; and anything axe finds. It measures the truth of the drawings too, and fails on: a length that isn't its number of days; a name that doesn't stand level with its mark; a label's ground over a mark; a source whose marked words don't hold the date beside it; "فات موعدها" beside the eight tasks; a date or a clause over two lines; a loose percent sign in Arabic; a dot at a line's end; less than 12 between a date and its name; cards of a deck that don't share a top; a ruler that rests with today out of view; any word in the slip line, while it bends, that neither plan holds. And it presses every control with the keyboard and fails when focus falls to the page.
- It also holds what the last critique found: a late go-live date that is neither red nor beside its red count; one of two unsettled dates standing alone; "التشغيل" after a verb of returning; an aria state with no value; words past a drawing's edge; ticks that touch a diamond; the lines of one label, or a name and the line under it, that start more than a point apart at larger text; a deck whose action changes height; a cascade that moves anything but its marks when a change is tried, or whose list gives a task another date; a brief that prints a forecast, a private part or a button; a dated record of the next two weeks that isn't on Today; and, on the kit's sheet, every drawing on days this project hasn't had.

## 16. Movement

| What moves | How long | With reduced motion |
|---|---|---|
| A press | 100 ms to 0.97 | Colour only |
| A colour, an edge, what a late task holds lighting up | 150 ms | At once |
| A menu or Deputy's panel growing from its button; a row or a settled stone leaving | 250 ms | Fades in 150 |
| A card in the deck | 350 ms, or the finger's own speed | The next card fades in 150 |
| The slip line, its short form or the cascade bending to a change | The dates fade out in 100 ms, the marks travel for 480, and the new dates fade in at their places over the last 150. The old line stays as a trace | Straight to its end; the trace still shows what moved |
| The post's bars, when a value has changed since the person last looked | 480 ms from the value they saw | Drawn in place |

**The frame holds while the marks move**: whatever a press does, the drawing's height, its names, its calendar and the pressed control stay where they are. The curve is `cubic-bezier(0.2, 0.8, 0.2, 1)`; in the app, the matching springs in `packages/tokens/src/motion.ts`. **Marks travel, words don't.** On its way from one plan to another a line passes dates that neither plan holds, so nothing is written while it moves. Everything can be interrupted. Nothing moves to be seen moving: no cards rising in, no counting up, no breathing or drifting.

## 17. Building it in React Native

| In the kit | In the app |
|---|---|
| A module in `draw/`: `(width, props)` gives marks and labels | A function in `packages/charts/src` that returns the same geometry, tested without a screen; a component in `apps/app/src/ui/visuals` draws it with `react-native-svg` |
| `tokens.mjs` | `packages/tokens/src`: the names of section 5 beside the old ones until the old ones are gone. The contrast tests cover both |
| A drawing turned in Arabic (`.turned`) | `scaleX: -1` on the `Svg`; labels are `Text` placed with `start` |
| Labels over a drawing | `Text` in `View`s with `position: 'absolute'`, never SVG text, so they wrap, scale and are read out |
| `clientWidth` | `onLayout` of the drawing's own view |
| `linesOf` | `onTextLayout`; draw after the labels have measured |
| A label level with its mark (`mid`) | A `View` of no height at the mark's `y`, `justifyContent: 'center'`, so one line or two both centre |
| A part-pixel at the foot of an `Svg` | Its height rounded up, or the last line of a stone is cut |
| The one live line | `AccessibilityInfo.announceForAccessibility` after the state has settled |
| Two lines, then "…" at a word's end | `onTextLayout` gives the lines; cut the string at the last whole word that leaves room for "…", with the whole name as `accessibilityLabel`. In Arabic an English name has `writingDirection: 'ltr'`, `textAlign: 'right'` |
| `env.scale` | `useWindowDimensions().fontScale` |
| The ground under a label | `backgroundColor` on the label's inner view |
| One layout for both states of a drawing | Work out the rows from the plan and from the change together, with `useMemo` over both; animate only the marks' `x` |
| The brief on paper | `expo-print` with the same words as *Copy as text*, never the screen |
| `aria-expanded` | `accessibilityState={{ expanded }}`, always a boolean |
| The two layers of a drawing | Two `Svg`s, one under the labels and one over them, `pointerEvents="none"` |
| `scroll-padding` | On the web the same; `scrollTo` with the bars' heights when a field takes focus |
| The sidebar's fold | The choice in the device's own storage, beside the appearance |
| Grid of twelve | A row of views with widths worked out from the columns of section 3 |
| An edge drawn as an inner shadow | `borderWidth` with the padding less by the same |
| *Lift* and *float* | `boxShadow`, which React Native draws on every platform |
| Deputy's edge | `expo-linear-gradient` behind a view inset by 1.5 |
| Glass | `expo-glass-effect` on iOS 26, else `expo-blur`, else `glassPlain`, which is solid enough (98%) that no word behind it shows; also when less transparency is asked for |
| The deck | `FlatList`, `horizontal`, `snapToInterval`, `decelerationRate="fast"`. The layout direction turns it in Arabic; `inverted` stays off |
| `src`'s larger press area | `hitSlop={{ top: 10, bottom: 10, left: 4, right: 4 }}` |
| The table with an edge round one column | Rows of cells; the edge is one view over them, placed from `onLayout` |
| The slip line bending | A shared value from 0 to 1 in Reanimated; the path is worked out from both sets of dates in a worklet |
| Keeping a chain's far line | The `Svg` is 11 wider at its start, because native SVG clips |
| `:hover` | `onHoverIn`, `onHoverOut`; nothing is only there on hover |

Icons stay `phosphor-react-native`: 20 in rows and bars, 24 on the rail and tab bar, 14 beside words, filled for the space that is open.

## 18. What this replaces in docs/design-system.md

| Its section | Now |
|---|---|
| 2.1, 14.1: an answer sentence over every visual; the ink spotlight card | The large thing (section 7). No spotlight |
| 3.1: black in dark; `canvas`, `card`, `card-edge` | `paper` `#0B0B0D`; `quiet` and `raised`. No canvas |
| 3.2: blue links; the orange pill for the page you are on; green for done and on track; the bar colours | Ink links with an underline; a small orange mark; ink for done; section 6's lines. The map of status colours keeps red and amber, and loses green |
| 3.5: party colours, project colours | Our side neutral, you ink, the client violet, a vendor teal. A project has no colour |
| 4.1: the system's font for text; 4.2: eight styles | Inter and IBM Plex Sans Arabic for everything; six styles |
| 5: 32, 24 and 16 margins; the bento; pages up to 1,320; six corners | Section 3 |
| 6.1: four heights with cards on a canvas; 6.4: the lit canvas | Two heights; a plain page |
| 7: `reveal`, `emphasised` panels, ring fill, the stage halo, cards that rise under a pointer | Section 16. `press`, `quick`, `standard` and the reduced fade stay |
| 8.1: the row of pills for a space's pages | Lists on the space's home, and the sidebar |
| 8.2: sidebar of 264, organisation tile, projects list, dark switch; rail of 96 | Section 11. The organisation and the other projects are in the project's menu |
| 8.3: a tab bar with an orange pill | Icon and name in `accentInk` |
| 9: Button, Segmented control, Avatar, Status, Count chip, Status strip, Card, Bento, Stage ring, Sidebar item, Tab bar, Sub-page row, Visual, Toast, Date picker, Empty state, Skeleton, Banner | Sections 8 to 12. What was done stands in the place of the button instead of a toast, except where the button has gone with its page |
| 14.2: strokes, bars of 8, 12 and 16, colours | Section 6.1. Today stays blue |
| 14.3: 600 and 900 | Section 6.2 |
| 14.4: rings, the risk map with filled areas, the lifecycle track, the finish forecast's rows | The post and stones; the rating square and the open list; stones in a row; the slip line |

**What stays:** 3.3's measured shades, 3.4 (increased contrast), 6.2 (glass by platform), 6.3 (Deputy's edge), 8.1's rules for who sees what, 10 and 11 (access, right to left), 11.1 (Arabic style), 13 (icons), 14.5's rules on honesty and access, 14.6 (one chart set, our own code), and every component of section 9 that isn't named above, in these colours, type and corners.

## 19. The five screens

Every figure is the demo project's on Wednesday 10 March 2027, checked against the running app.

| Page | Large thing | Picture | The one action | Then |
|---|---|---|---|---|
| **Today** | 19 commitments wait on two late tasks | Chain of faces | Ask both for a date | Four questions for Salma, with a brief for the call and a message to her; 8 tasks still planned before today; a decision to look back on; when you have time; coming up; the locked row |
| **Plan** | 8 December, 99 days late | Slip line | Try a change | Changes tried; what the plan rests on, its twelve pages in three groups: what we promised, how we get there, what could change it |
| **Rehearsal room** | 4 ways this could still fail | Cascade | None: four equal answers | What could change it: one that moves a date, to try, and two that don't, each with its message; the other three ways, folded |
| **Risks and issues** | 5 days left to act | The wait | Message to Salma | What we do and who has it; likelihood and impact; the day to look again; where it stands; what is tied to the same approval |
| **Report** | The sponsor sees At risk | The post | Write a report | Two decisions waiting for Omar; how often a report is owed; seven areas; four stages |

| Page | Changes on a tablet | Changes on a phone |
|---|---|---|
| Today | The chain in two rows; the second half in one column | A deck of four; the questions open one at a time inside their card; "Coming up" before "When you have time" |
| Plan | Changes as a list with two dates; the twelve pages two across | The slip line stands up; the production environment's lane is a row under the action; the short form stays in view over the changes; dates under each change |
| Rehearsal room | What could change it stands under the cascade | Only the three contract dates in the cascade; answers one under the other |
| Risks and issues | A list of 232 | The list and the open risk are two pages |
| Report | The words beside each lane | The words over each lane |

**Today's other days** (`state=good`, `clear`, `new`) show 28 February, 18 April and 11 January. The other four pages have the last of these too. These days didn't happen on the demo project. Their work and dates are the Schedule's and the contract's own; that the work had gone to plan is assumed, to show the form.

**After something is pressed**, also in the pictures:

| Page | `state=` | What it shows |
|---|---|---|
| Today | `message`, `list` | A drafted message; the chain as a list |
| | `call`, `callsome`, `callnot`, `callall` | The brief for the call: before it, with two questions answered, with the approval not given yet, with all four |
| | `callopen` | The same with "Private to you" open |
| | `callsome`, printed | What goes on paper |
| Plan | `early`, `hosting` | The change that brings go-live back to the contract; the one that leaves it alone and moves the production environment |
| | `try`, `sums` | What "Try a change" opens; how the dates are worked out |
| Rehearsal room | `tried`, `triedlist` | The same early start, over the cascade; the list beside it |
| | `hosting`, `dates`, `holidays` | The other three ways, open |
| | `reason` | An answer that asks what covers it |
| Risks and issues | `drafted`, `list` | The message drafted; the list on a phone |
| Report | `sums`, `write` | How the figures are worked out; what "Write a report" opens |
| | `track` | A project on track. This day didn't happen: two figures are the example, 24 August and SAR 3.54M at the pace so far, and the rest follows from them and from what was really spent |
| Every page | `new` | A project one day old, 11 January: the contract has been read and nothing else is there |
| Any | `rail` | The sidebar folded |

## 20. Not settled

- The matters need one read from the server that joins a question, a risk, a dependency and a way to fail that rest on one approval. The app holds the links apart today.
- Every kept change needs its dates for all milestones, at the pace and if the rest goes to plan, in one answer. The app works out one change at a time.
- "Ask both for a date" is offered in the app today only where nothing has been heard yet.
- The Rehearsal room's ways are written by hand until Deputy is connected, and the page says so.
- The production environment is due on 15 May in Annex B, B.5, a Saturday, and on 13 May, the last working day before it, in the Schedule. The drawings measure against the Schedule's date and show the clause beside it. The app gives it one landing, if the rest goes to plan, and none at the pace so far, so Plan draws one and says no more. The project's kick-off is 17 January in the contract and 21 January in one place of the app.
- `rings.ts` counts people with more than a full week as late, and assumptions past the date to check them as needing attention. By section 5 it is the other way round, and the pages show it so. The app's own rule has to follow.
- "Marked as sent" is a person's word for it: the app doesn't know what left their email. Whether a sent message should be kept as a record with its date is for the page's own design.
- The brief for the call is built on the app's meeting brief, which today starts from a meeting and not from questions that are open. The words to say aloud ("Your ten working days would run from 22 March to 4 April, if both finish as planned") are filled by code from the plan's own dates; which subjects a client is likely to raise is a list of two, the design and go-live, and should be tried in real calls.
- The forms for pages beyond the five are proposals. Each is to be tried on its page when that page is designed.
- The workbench and the paper have rules here and no reference screen. The widths of the sheet and its notes column are proposals until the first of each is designed.
- Sixty commitments waiting, twelve late tasks, thirty tasks, twelve contract dates and six other ways for go-live to land are drawn on the kit's sheet from made-up counts, to see that the forms hold. They haven't been tried on a real project of that size.
- "Write a report" and "Try a change" are drawn up to their first choice. The page a report is written on is a paper, and What if… a workbench; both follow the app's own steps until they are designed.
- An answer recorded on a call is the project manager's word for what the client said. The brief offers to write the four answers back to the client once all are in; whether that message is always sent is her choice, and whether the client can correct one in the app is not decided.
- Today on a desktop is 2,261 long, 2,373 in Arabic, over the 2,000 it aims for. Folding "When you have time" would bring it down; it should be decided with a person using it.
