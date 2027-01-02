# Delivery approach and agile work (step 3f)

`docs/prd.md` section 7 sets step 3f and its "Done when". This note designs the build. It covers what the owner's second additions ask of new projects, the delivery approach and agile work (`docs/second-additions.md`: the "Delivery approach" and "Agile workflow" rows of section 1, section 2, row 6 of section 4, and decisions D6, D7, D10 and D11), the owner's decisions of 7 December 2026 (`docs/prd.md` section 2.4, items 6, 7, 10, 11 and 12) and the owner's build order of 13 December 2026 (`docs/prd.md` section 2.5), which brings the New project and Organisation area (UX-42) into this step and puts meetings and minutes after it. Section 24.3 lists what this note decided where those left it open, as E41 to E61; `docs/prd.md` section 2.2 records each of them.

Steps 3a to 3c are built. This step lets a project manager create a real project from a contract, choose how its work will run, and run work in sprints inside Almodeer: a backlog of epics, stories and bugs, sprints and releases tied to the contract's milestones, a board with columns and limits, the stand-up, the sprint review and the retrospective as records, and the charts that answer "Will the sprint land?" and "Will the release land?". The tables, functions and privacy rules are in `docs/architecture.md` sections 3.14 and 4.1, and this note follows them (section 24.1). The visuals are drawn as `docs/design-system.md` section 14 sets.

It reuses, without building again:
- the Schedule and its engine (`packages/schedule`), its baseline, its import preview, apply and undo (`docs/plan-and-tasks.md` section 3.6), and "Move unfinished work to after today" (`moveUnfinishedWork`);
- commitments and one-tap check-ins (`docs/commitments.md`): a story assigned to someone in a sprint is a commitment like any task;
- step 3a's acceptance of a milestone owed to a party, in the app (`docs/living-plans.md` sections 6 and 7), for accepting a release;
- step 3b's registers, client requests and the scope guard, lessons and the issue log (`docs/spaces-and-registers.md`);
- step 3c's status rule, finish forecast, health rings, reports, templates, "Since you last looked" and Organisation settings (`docs/reports-and-sponsor.md`).

**Meetings come after this step.** By the owner's build order, steps 3d (meetings) and 3e (minutes) are built last, with Microsoft Teams. So every ceremony here works inside Almodeer with no calendar, no Teams and no minutes: the stand-up is an answer each person gives on their own Today, and the sprint review and the retrospective are records the team keeps. Section 10.4 says what steps 3d and 3e will connect later, and what this step leaves ready for them.

**The rhythm engine is not built.** `docs/second-additions.md` section 4 put the rhythm engine's core in an extended step 3b. Step 3b was designed and built without it (`docs/spaces-and-registers.md`; `docs/status.md`). So this step computes the moments of a sprint from the sprint's own rows, shaped as the engine's occurrences will be, so that the engine can take them over when it is built (section 11).

### Two parts: 3f-a and 3f-b

Everything the second additions place in step 3f does not fit one step with the care steps 3b and 3c had. Step 3c alone held six reports, the status rule and the sponsor's home. Step 3f holds project creation, an organisation area, templates, a second way of planning work, four ceremonies, five charts, a client role, converting projects and an importer for another tool's files. So it is built in two parts, each with its own gate, journeys, review and report in `docs/status.md` (decision E41):

| Part | What it holds | Why here |
|---|---|---|
| **3f-a. New projects and work in sprints** | The New project page, built-in and organisation templates, the suggested approach, parties and people, the Organisation area; the approach and how navigation follows it; Mixed projects; the backlog, epics, stories and bugs; sprints, the board with its columns and limits, releases tied to milestones; the stand-up, sprint planning, the sprint review and the retrospective; the sprint burndown, velocity and the release progress chart; the client in agile work (D11); the Scrum moments; how all of this joins the Schedule, commitments, the status rule, the forecast, the rings, reports, "Since you last looked" and readiness | A project manager can create a real project from a contract and run it in sprints or mixed, end to end. This is what makes the product useful for a real project now, as the owner asked |
| **3f-b. Continuous flow, converting and Jira** | Continuous flow (Kanban) as a way of running agile work, flow over time and item age; converting a project from one approach to another; importing from Jira's CSV and XML exports | Each rests on 3f-a's model and is safer once 3f-a's gate has proved it. Continuous flow needs the item history 3f-a starts recording. Converting and importing write many rows at once, so they must meet a model that is settled. None of them is needed to create and run a project in sprints |

Where this note says "this step", it means both parts. Each section heading names its part where it holds only one.

## 1. Done when

Checked on the seeded demo, with today pinned to Wednesday 10 March 2027 and Deputy answering from hand-written fixtures. Where an item says so, a server test moves the pinned date. The Qamar patient portal stays a step-by-step project: its figures from steps 3a to 3c do not change. The work in sprints is shown on a second project, Wadi Ghaim refill app, which journey F1 creates through the New project page and whose history the fixture plays through the server's routes (section 22.2).

### 1.1 Gate 3f-a: new projects and work in sprints

1. **A project from nothing.** Layla Haddad, a member of Sarab Systems, presses "New project" beside the projects list. In three steps they add the Wadi Ghaim contract fixture, confirm the details the reading fills in (name, client, start 3 January 2027, contract date 29 July 2027), and add Hana Aziz as co-manager and Reem Khatib of Wadi Ghaim Pharmacies as the client's representative. The project is created with the code WGR, Layla as its project manager, and lands on Plan → Documents with the reading under way. It works the same on a 390-wide phone, a tablet and a desktop (section 4.2).
2. **The suggested approach.** With Deputy on, once the reading is done, Layla's Today shows "Choose how the work will run" with Deputy's suggestion, Mixed, in two sentences, each citing clauses of the contract whose quotes are found word for word (clauses 3.1, 3.2 and 3.4). A fixture answer whose quote is not in its passage is dropped, and the card says "Kept 1, dropped 1" on that fixture. Layla chooses Mixed, and Plan → Backlog appears; Run → Sprint appears once a phase, Build, is marked as running in sprints (section 3.3). Until the choice the project shows no backlog and no sprint page. With Deputy off, no approach is suggested: the card lists the passages that bear on how the work runs, found by code, and nothing is chosen for Layla (section 4.4).
3. **Who may create a project.** By default every member may. Maha Qasim, the admin, switches Organisation → Settings to "Only the members listed". Yousef Karim, who is not listed, is offered no "New project" anywhere, and a direct call to create one is refused. A guest is always refused. Maha creates a project as an admin, names Layla its project manager, and holds no role on it (section 4.1).
4. **The Organisation area.** Faris Nasser, the owner, and Maha reach Organisation from the account menu and the command palette, with Members, Projects, Templates and Settings. Report templates and the logo, which step 3c put in the Organisation settings sheet, are under Templates and Settings, and the sheet's old address opens them. Noura Al-Faisal, the portfolio lead, is offered Projects only. Layla, a member, is offered no Organisation area (section 4.7).
5. **Templates.** The New project page offers the ways of working Step by step, Sprints and Mixed, each with its built-in template (section 4.3). Layla, the Qamar patient portal's project manager, saves its outline as an organisation template from Project settings, and Maha sees it under Organisation → Templates. A database test refuses an admin with no role on the project and a team member, and lets the project manager save. A database test reads the saved template and finds phases, tasks, milestones, durations and links, and no person, date, deadline, progress, note, comment, register entry or contract text. A project made from it opens with that outline, starting on its own start date.
6. **The contract's milestones.** Once Layla has confirmed the reading's milestone facts, Plan → Schedule offers "Add the contract's milestones", which adds First release accepted (due 29 April 2027, Clause 3.2), Full release accepted (due 1 July 2027, Clause 3.3) and Rollout complete (due 29 July 2027, Clause 3.4), each owed to Wadi Ghaim Pharmacies. A milestone fact not yet confirmed is not offered (section 4.6).
7. **Navigation follows the approach.** On the Qamar patient portal no role is offered Backlog, Sprint or any sprint word. On Wadi Ghaim refill app the managers, Yousef and Omar Saleh, the sponsor, are offered Plan → Backlog and Run → Sprint, as section 3 sets for each role. A test signs in as each role on each project and compares the sidebar, the rail, the tab bar, the sub-page rows, each space's home and the command palette with the table in section 3.4.
8. **The backlog.** Plan → Backlog lists Wadi Ghaim's items in their order, with their epic, estimate, sprint and release. Yousef, the team lead, adds a story, estimates it and moves it up. Lina Farouk, a team member who is not the team lead (the fixture gives Lina an account on this project only), is offered no control to reorder, and a direct call is refused. On a phone each item's "⋯" menu holds Move up, Move down and Move to the top, so nothing needs dragging (section 6).
9. **The sprint and its board.** Run → Sprint opens on Sprint 4, titled "9 points left with 2 working days to go.", with the burndown beneath. The board's columns are To do, In progress, In review (limit 3) and Done. With In review holding 3 items, moving a fourth into it asks once, "In review already holds 3, its limit. Move it anyway?", and the column then reads "Over its limit: 4 of 3" with an amber edge. Nothing is refused (sections 7 and 9).
10. **The charts.** On the fixture, the velocity chart reads "The last three sprints finished 13, 18 and 17 points: 16 on average." Release 1 reads 60 of 96 points done, likely done by Thursday 22 April 2027, planned for Thursday 8 April 2027, against its milestone's contract date of 29 April 2027 (Clause 3.2). Release 2 is likely done by Thursday 3 June 2027, as planned. A server test compares the SVG `packages/charts` gives the app with the one in an exported report, for the burndown, the velocity chart and the release chart (section 12).
11. **Closing the sprint.** With the date moved to Thursday 11 March 2027, Yousef closes Sprint 4. Each unfinished item is prepared for Sprint 5, and Yousef can send any of them back to the backlog instead; one tap closes the sprint. The burndown is kept as it stood at the close, and the velocity chart gains a fourth bar (section 7.3).
12. **The stand-up.** On 10 March, during Sprint 4, Lina answers on Lina's own Today, and Yousef records Tariq Habib's and Sami Odeh's answers, each "as told to Yousef Karim". Yousef's summary then reads "3 of 4 answers are in. 1 answer is still to come. 1 item is stuck." and never names who has not answered. Once Yousef records Dana Yassin's answer, it reads "All 4 answers are in. 1 item is stuck." Each person's reminder is the card on their own Today. `sponsor.test.ts` finds no stand-up answer in any response made as Omar (section 10.1).
13. **Review and retrospective without a meeting.** On 11 March Yousef records Sprint 4's review: who was there, what was shown, and the feedback. Of Sprint 4's four done items waiting for Reem's acceptance, Reem accepts two in the app and returns one with a reason; the fourth waits. A line of feedback becomes a backlog item with one tap. In the retrospective, notes carry no name for anyone but their author; a "We will try" note becomes a task in Sprint 5 with one tap, and a "Held us back" note becomes a draft lesson (sections 10.2 and 10.3).
14. **The client in agile work (D11).** Layla shares Release 1 with Wadi Ghaim Pharmacies. Reem, the client's product owner, then sees only the items in Release 1, with their estimates, reorders them, and asks for something new, which arrives in Plan → Scope and quality → Changes as a client request. Reem reads no check-in, comment, note, stand-up answer, retrospective or unshared item, on screen or by a direct call. Salma Rahman, Qamar's representative, sees nothing of Wadi Ghaim refill app. On a fixture project with the client left out of the agile work, the product owner is on our side and the client accepts at release level through step 3a's acceptance (section 13).
15. **Accepting a release.** On a server test, Layla marks Release 1 delivered, which records step 3a's delivery on First release accepted; Reem accepts it in the app; the milestone counts as met for the status rule at once (section 8.3).
16. **Status and forecast.** Wadi Ghaim refill app reads On track for Layla and for Omar, the same. Its finish forecast reads "Likely to finish on 15 July 2027 at the pace so far, 10 working days before the contract date, 29 July 2027 (Clause 3.4)." "How this status is set" shows the rule for sprints (version 2; 4 since E185), with its paragraph on work in sprints, on Wadi Ghaim, and the rule without it (version 1; 3 since E185) on the Qamar patient portal. On the slow fixture of section 22.2, the likely finish moves to Thursday 2 December 2027: the reason has been building up since Sprint 3 closed on Thursday 25 February 2027: on 10 March both screens read On track, the managers see the reason under "Not counting yet", and Layla's Today warns "From Thursday 11 March 2027, Omar Saleh will see Off track unless the likely finish comes back to 29 July 2027 or earlier."; a server test moves the date to 11 March and finds Off track on both screens (section 17.3).
17. **The rings.** Each of the five checks section 17.4 adds fires on a fixture that has the gap and stays silent on one that does not. On the Qamar patient portal the rings hold the same checks as in step 3c.
18. **Reports.** On Wadi Ghaim, the weekly status holds the sprint block; the monthly report holds the releases and velocity blocks; the client progress report for Wadi Ghaim Pharmacies holds the releases shared with them, with no likely date unless Layla includes it on purpose, which is flagged first (section 17.5). A Word template using `{{chart.burnup}}` fills correctly.
19. **Since you last looked** lists a sprint started and closed, an item accepted or returned, and, for the managers, Reem's reordering and request; Reem's lists the items newly shared with Wadi Ghaim (section 17.6).
20. **Readiness.** On Wadi Ghaim, the four keys section 17.7 adds are checked from the records. On the Qamar patient portal readiness is unchanged.
21. **Figures worked out again.** Once the branch is built, every figure listed in section 22.4 is computed again with the code that ships, and this note, its journeys and its fixtures are corrected wherever one differs.
22. **Fictional names checked.** Before their fixtures are committed, "Wadi Ghaim refill app", "Wadi Ghaim Pharmacies" and "wadi-ghaim.example" are checked against public listings of companies, pharmacies and app stores, and renamed if any matches a real organisation or product (section 22.4).

### 1.2 Gate 3f-b: continuous flow, converting and Jira

23. **Jira CSV.** Layla imports the hand-made Jira CSV fixture into Wadi Ghaim's backlog. The preview finds 24 issues: 3 epics, 15 stories, 4 bugs and 2 sub-tasks. The status "Waiting for client" must be matched to a column before the import is offered. The assignee not on the team is listed, and their items come in unassigned. A story estimated at 0.5 keeps 0.5. The repeated Sprint columns are read, and every item lands in the backlog, outside any sprint. Layla leaves the fix version 2.1 without a release, so no forecast moves; a server test makes it a release instead and finds its likely date after Release 2's. The import is one change, undone with one tap; a second import of the same file adds nothing and says "24 issues are already here." (section 16).
24. **Jira XML.** The XML fixture of the same issues gives the same items, parents, links and estimates as the CSV.
25. **Continuous flow.** Layla converts Jabal Sahr clinics booking, the fixture project of step 3c, to Continuous flow. Its tasks become items on a flow board with limits. A server test moves the date working day by working day while items move, and the flow over time draws once five working days hold moves; item age shows each item in progress; the forecast says it is too early until four weeks hold a finished item (section 14).
26. **Converting and back.** Jabal Sahr is converted from Step by step to Mixed and back. A server test finds every task, name, assignee, comment, check-in, link and duration as it was, the status as it was, and the sprint records kept and read-only, labelled "From when the project worked in sprints" (section 15).

### 1.3 For both gates

- Every new screen works in English and Arabic (right to left), in light and dark, on phone, tablet and desktop web. Desktop web is the daily reference (E2), and the phone layouts are built in the same part.
- Every new screen passes axe with no violations and is in the screenshot matrix.
- Every new visual meets the rules of `docs/design-system.md` section 14.5, as in step 3b's gate: its title states its answer; touching any part opens the items behind it; no meaning rests on colour alone; no pie chart, 3D chart, needle gauge or decoration appears; a phone shows at most one main visual above the fold, drawn for the phone rather than shrunk; values are labelled on the visual, not in a legend; numerals follow the person's setting; and it has a text equivalent, runs right to left in Arabic, and has designed empty, loading and too-little-data states and a reduced-motion version.
- Row-level security tests cover every new table for every role (`docs/architecture.md` section 4.1).
- Every feature works with Deputy switched off.
- The journeys of section 22.3 pass. The design review is in `docs/design-review/phase-3f-a/` and `phase-3f-b/`, and each part's report is in `docs/status.md`.

A failure in any of these fails the build.

## 2. Rules this step keeps

- **Nothing invented.** Every item, estimate, sprint, date and figure comes from a person on the project, from the contract's confirmed facts, from a file a manager imported, or from code over those. A template carries structure and never a fact: no date, person, deadline, progress or entry (section 4.3). A chart with too little data says what is missing and draws nothing misleading. An estimate is the team's own, shown as theirs.
- **Code computes, Deputy words.** Code computes every count, total, date, forecast and chart. Deputy's one new task in this step suggests an approach in at most two sentences, each citing passages whose quotes code finds word for word; its answer has no date or number of its own (section 18).
- **The project manager decides.** Only the project manager creates a project's shape that others work in: the approach, who the product owner and team lead are, whether the client takes part in the agile work, and what is shared with another party. The team lead runs sprints, the board and the ceremonies. The product owner orders the backlog and accepts items. Deputy suggests and never chooses.
- **Privacy.** Row-level security enforces section 20, and tests prove it. The sponsor reads no stand-up answer, no retrospective and no one's confidence, as from step 3b (E32). A client or vendor representative reads only what is shared with their party, and never a check-in of our people, a comment, an internal note, a stand-up answer or a retrospective. Retrospective notes carry no name for anyone but their author. Nothing ranks or scores a person: no chart counts by person, and velocity is the team's.
- **Honesty is safe.** "Stuck" on a stand-up is help, thanked in words as a lowered confidence is. The summary never lists who has not answered (D6). A returned story is feedback on the work, not on its owner.
- **Arabic.** Every string is in English and Arabic. Arabic counts take the plural forms of `packages/i18n` (zero, one, two, few, many, other), as step 3c sets, and lines about a person put the name first or use the passive, so no line guesses anyone's gender. The phrases this note adds:

  | Phrase | One | Two | Few | Many | Other |
  |---|---|---|---|---|---|
  | `{n بند}`, backlog items | بند واحد | بندان | 3 بنود | 12 بندًا | 100 بند |
  | `{n نقطة}`, estimate points | نقطة واحدة | نقطتان | 3 نقاط | 12 نقطة | 100 نقطة؛ 3.8 نقطة |
  | `{n دورة}`, sprints | دورة واحدة | دورتان | 3 دورات | 12 دورة | 100 دورة |
  | `{n قصة}`, stories | قصة واحدة | قصتان | 3 قصص | 12 قصة | 100 قصة |
  | `{n عطل}`, bugs | عطل واحد | عطلان | 3 أعطال | 12 عطلًا | 100 عطل |
  | `{n إصدار}`, releases | إصدار واحد | إصداران | 3 إصدارات | 12 إصدارًا | 100 إصدار |
  | `{n إجابة}`, stand-up answers | إجابة واحدة | إجابتان | 3 إجابات | 12 إجابة | 100 إجابة |
  | `{n يوم عمل}`, working days, as a subject | يوم عمل واحد | يوما عمل | 3 أيام عمل | 12 يوم عمل | 100 يوم عمل |
  | `{n عضو}`, members | عضو واحد | عضوان | 3 أعضاء | 12 عضوًا | 100 عضو |
  | `{n ضيف}`, guests | ضيف واحد | ضيفان | 3 ضيوف | 12 ضيفًا | 100 ضيف |
  | `{n مشروع}`, projects | مشروع واحد | مشروعان | 3 مشاريع | 12 مشروعًا | 100 مشروع |
  | `{n قالب}`, templates | قالب واحد | قالبان | 3 قوالب | 12 قالبًا | 100 قالب |

  After a preposition or as an object, `{n يوم عمل}` takes the forms of `docs/reports-and-sponsor.md` section 2, with «يومَي عمل» for two.

  A count that can be nought has a sentence of its own, given with the others.
- **No new service.** Postgres, the existing job queue and worker, the existing headless Chromium and the existing readers in `packages/documents`. No scheduler, no email, no calendar and no connection to Jira: the Jira import reads a file a manager exports and uploads.
- **Nothing sent outside without approval.** Almodeer sends nothing. Sharing backlog items with a client is the project manager's act, given once for an item, an epic or a release (decision E53), as the owner's D3 lets the project manager give one permission for a shared channel. A report holding sprint or release figures goes to a client only through step 3a's approval, as every report does.
- **Spaces, not stages.** All four spaces stay open, whatever the approach and the stage. The approach changes which sub-pages exist, never whether a space opens.

## 3. Where it lives

Routes follow `docs/spaces-and-registers.md` section 3.3 and `docs/design-system.md` section 8.1. A view is chosen with a segmented control and has its own `?view=`; it never counts as a tap.

### 3.1 New pages

| Where | Route | Who | What | Part |
|---|---|---|---|---|
| **New project** «مشروع جديد» | `/projects/new`, a page of its own on every screen, with none of the app's bars | Those who may create a project (section 4.1) | Three steps: the contract, the details and the approach, the people (section 4.2) | 3f-a |
| **Organisation** «المؤسسة» | `/organisation`, with `/organisation/members`, `/organisation/projects`, `/organisation/templates` (`?view=projects`, `reports`) and `/organisation/settings` | Owners and admins: every page. Portfolio leads: Projects. Members and guests: none | Members and their roles, every project, the organisation's templates, its name, logo and who may create projects (section 4.7) | 3f-a |
| **Plan → Backlog** «قائمة العمل» | `/plan/backlog`; `?view=epics`, `releases`; an item opens as the task sheet from `?item={id}` | Projects with sprints or continuous flow: managers, team members, the sponsor (read); a client or vendor representative once an item is shared with their party (section 13) | The ordered backlog; epics; releases with their progress and forecast (sections 6 and 8) | 3f-a |
| **Run → Sprint** «الدورة» | `/run/sprint`; `?view=board`, `standup`. A past or planned sprint is `/run/sprint/[number]`; its review `/run/sprint/[number]/review`, its retrospective `/run/sprint/[number]/retrospective`; planning the next sprint `/run/sprint/next` | Projects with sprints: managers, team members; the sponsor, read-only and without Stand-up and the retrospective | The current sprint: its goal, time left and burndown; the board; the stand-up; reviews and retrospectives (sections 7, 9 and 10) | 3f-a |
| **Run → Flow** «التدفّق» | `/run/flow`; `?view=board`, `over-time`, `age` | Projects in continuous flow: as Run → Sprint | The flow board, flow over time and item age (section 14) | 3f-b |
| **The project's Settings → Way of working** «طريقة العمل» | `/settings/project`, a section of its own with the way drawn | The project manager changes it; the co-manager reads it | The approach, sprint length, estimates, product owner, team lead, the client's part, the definition of done; one *Change*, which from 3f-b also converts (sections 5 and 15) | 3f-a; converting 3f-b |

**Pages that change.**
- **Plan → Schedule.** On a project with sprints, the timeline gains a lane of sprints, each a box named "Sprint {n}" with its dates, and a Mixed project's phase that runs in sprints is drawn as that block of sprints (section 17.1). The grid lists epics and the items in sprints under their phase, each dated by its sprint; items not yet in a sprint are not on the Schedule, which says "{n} backlog items are not in a sprint yet." with a link to Plan → Backlog.
- **Run → Tasks.** On a project in sprints, the Board view is the sprint's board, so Run → Tasks offers All tasks, My tasks and Workload, and its Board view opens Run → Sprint's board. On a Mixed project Run → Tasks keeps its Board for the step-by-step work, and the sprint's items are on Run → Sprint.
- **Report → Health.** On a project with sprints, the finish forecast's card follows section 17.3, and Health adds a card for each release tied to a milestone, with its progress chart (section 12.3).
- **Today.** New cards, by role (section 11.2).
- **Organisation settings sheet** (step 3c). Its Report templates and logo move into the Organisation area. The account menu's "Organisation settings" becomes "Organisation" «المؤسسة», and the sheet's address opens `/organisation/templates?view=reports`. Step 3d's working week and step 3e's audio settings will join Organisation → Settings instead of the sheet (`docs/reports-and-sponsor.md` section 3; `docs/meetings-and-minutes.md` section 3).

### 3.2 Order of the sub-pages

Plan: Schedule, **Backlog**, Contract, Scope and quality, Charter and plans, Budget, People, Risks. Backlog sits beside the Schedule because both answer "how will we deliver it?".

Run: **Sprint** or **Flow** first, then Tasks, Commitments, Decisions, and Meetings once step 3d is built. On a project with sprints, the sprint is the first thing the team asks about.

### 3.3 Navigation follows the approach

`navOrder` (`apps/app/src/shell/navOrder.ts`) takes the project's approach and cadence as well as the role, so the sidebar, the rail, the tab bar, the sub-page rows, each space's home and the command palette still agree.

| Approach (interface word) | Plan | Run | Report |
|---|---|---|---|
| Step by step «خطوة بخطوة» (`predictive`) | As now. No Backlog | As now. No Sprint or Flow | As now |
| Sprints «دورات قصيرة» (`agile`, cadence `sprints`) | Schedule, with milestones, releases and the sprint lane; Backlog | Sprint; Tasks without its own Board; Commitments; Decisions | As now; Health with release cards |
| Mixed «مختلط» (`hybrid`) | Schedule, with phases, the sprint lane inside the phases that run in sprints; Backlog | Sprint, once a phase runs in sprints; Tasks with its Board for the step-by-step work; Commitments; Decisions | As now; Health with release cards |
| Continuous flow «تدفّق مستمر» (`agile`, cadence `flow`; 3f-b) | Schedule, with milestones and releases; Backlog | Flow; Tasks without its own Board; Commitments; Decisions | As now; Health with release cards |
| Not chosen yet | As Step by step | As Step by step | As Step by step |

- **A step-by-step project sees no sprint page,** no sprint word and no backlog. Its Schedule, Board and Today are exactly as now. A test opens every page of the Qamar patient portal as every role and finds none of this step's words.
- **The approach can be left to choose later** (section 4.4). Until it is chosen the project reads as Step by step, and the project manager's Today asks for the choice.
- **Changing the approach** before any sprint or flow item exists is a change in Project settings. Once work exists in one approach, moving to another is a conversion (section 15, 3f-b).

### 3.4 By role

The four spaces stay the same for every role (E10); these are the new sub-pages and views each role is offered, on a project with sprints.

| Role | Plan → Backlog | Run → Sprint | Today adds |
|---|---|---|---|
| Project manager | Every view; orders, adds, shares (section 13) | Every view; plans, starts and closes sprints; records reviews and retrospectives | "Choose how the work will run" until chosen; the sprint's moments (section 11.2) |
| Co-manager | Every view; orders and adds; does not share | As the project manager | The sprint's moments |
| Team lead (a team member, or a manager) | Every view; orders, adds, estimates | Every view; plans, starts and closes sprints; moves any item; records the stand-up for others, reviews and retrospectives | The stand-up summary; the sprint's moments |
| Team member | Every view, read; adds a bug | Sprint and Board, moving their own items; Stand-up, giving their own answer; reviews, read; retrospectives, adding notes | "Today's stand-up" while a sprint runs and they have items in it |
| Product owner on our side | Every view; orders, adds, writes acceptance criteria; accepts and returns done items | As a team member, plus accepting and returning | "{n} items wait for your acceptance" |
| Sponsor | Every view, read-only | Sprint and Board, read-only; reviews, read. No Stand-up and no retrospective | Nothing new |
| Client representative, the client's product owner (D11) | Backlog and Releases, with the items shared with their party only, and estimates; orders them; "Ask for something new" | Not offered | "{n} items wait for your acceptance"; a release delivered waits for their answer through step 3a |
| Client or vendor representative, not product owner | Backlog and Releases, with the items shared with their party only, without estimates | Not offered | Nothing new |
| Observer; owner, admin or portfolio lead without a project role | Not offered | Not offered | Nothing new |

- **Backlog follows the sub-page rule** of `docs/spaces-and-registers.md` section 3.3: offered only while it holds something the person may read. A client or vendor representative is offered it once an item is shared with their party.
- **The sponsor** reads the board and the burndown, which hold no one's confidence, and reads a review, which records what was shown and accepted. They read no stand-up answer, which holds people's own words about their work and their check-ins, and no retrospective, which is the team's own (decision E55).
- **Who is the team lead and the product owner** is set in the project's Settings → Way of working (section 5.3). They are responsibilities held on top of a project role, not roles of their own.

### 3.5 By device

- **Phone.** Backlog and Sprint are rows of their space's home, two taps from the tab bar, as every sub-page is (`docs/spaces-and-registers.md` section 3.7). Run → Sprint's views are Sprint, Board and Stand-up, three segments that fit a 390-wide phone in Arabic. A review and a retrospective open from the sprint's card, as pages with a back button. The board shows one column at a time, chosen from a switch that carries each column's count and limit, as the Tasks board does now (`docs/plan-and-tasks.md` section 4).
- **Tablet.** The sub-page row gains Backlog and Sprint. The board shows every column when they fit at 200 each, and otherwise the phone's switch.
- **Desktop.** The sidebar lists Backlog under Plan and Sprint under Run. The board shows every column. The Deputy panel opens over the board, as it does over the Schedule and Workload, so the columns keep their width.

**Rejected:**
- **A fifth space for agile work.** Spaces answer the same four questions whatever the approach; a backlog is a plan and a sprint is running the work.
- **Sprint pages on every project, empty on step-by-step ones.** The additions ask for pages a role cannot use not to be shown (E10); a page nobody on a step-by-step project can use is the same.
- **Review and Retrospective as views of Sprint.** Five segments do not fit a phone's control in Arabic, and both belong to one sprint, past or present, not to the current one alone.
- **The backlog in Run.** The backlog is what we will deliver, and its order is the plan; the board is how it is going. This keeps E18's split: what is planned in Plan, how it goes in Run.

## 4. New projects (3f-a)

Today the app has no route that creates a project: the demo's projects are written by the database's owner (`docs/architecture.md` section 3.9.2), and a real copy starts empty (`docs/deploy-render.md`). UX-42 asked for "New project" in three places, a three-step sheet and an Organisation area (`docs/design-review/ux-consultant/review.md`, UX-42). This section designs them.

### 4.1 Who may create a project

- **Members, owners and admins** of an organisation may create a project, as `docs/prd.md` section 3.1 says ("Create projects (if allowed by admins)"). **Guests never may**, whatever their project roles.
- **The organisation's setting** «من يُنشئ المشاريع»: "Every member" «كل الأعضاء» (the default) or "Only the members listed" «الأعضاء المحدَّدون فقط». Owners and admins always may. With the list, Organisation → Members has a switch per member, "May create projects" «يُنشئ مشاريع». The default is every member, because a PMO adopting Almodeer wants its project managers to start projects without asking, and restricting it is one switch (decision E43).
- **A personal organisation** (`docs/prd.md` section 3.4) has one owner, who may always create.
- **Who manages the new project.** The person who creates it is its project manager, unless an owner or admin names another member: "Project manager: Me / Someone else" «مدير المشروع: أنا / عضو آخر». An owner or admin who names someone else is not added to the project and holds no project role on it, so creating a project never gives an admin a view of it.
- **Where "New project" is offered.** A "+" on the PROJECTS heading of the sidebar and the rail; the command palette's action "New project"; Organisation → Projects. On a phone: the project switcher. It is offered only to those who may create; the server refuses everyone else (`app.create_project`, section 21).
- **Where there is no project yet,** Today and Organisation → Projects open with "Choose the contract" «اختيار ملف العقد» as their one main action. It opens the device's own chooser there and then, a file can be let go anywhere on the page, and the New project page opens with that file on its way. Beside it stands "Start without a contract" «البدء بلا عقد», and at the foot of the tile the line of the months to come: once a file is chosen it goes on to the New project page, where the dates come onto it. With reduced motion it simply stands there. Whoever has begun one already finds "Go on with your project" «متابعة المشروع» instead.

### 4.2 The New project page

A page of its own at `/projects/new`, on every screen, with none of the app's bars: a cross that leaves it, the three steps by name (on a phone "Step 2 of 3"), and the step's one main action, held at the foot. Beside the steps the project draws itself as it is known: its name, its line from start to contract date with the weeks between, its client, its way of working and its manager. On a tablet and a phone that card is one line above the step. What is not known yet is said to be not set yet «لم يُحدَّد بعد», never a guess; and while there is no contract date, that nobody can tell whether the project will finish late, with "Set the contract date" «تحديد موعد العقد» beside it. **What is written is kept as a draft** «مسودة محفوظة»: leaving the page, or closing the app, and coming back finds it at the same step, until the project starts or the person signs out, and "Start over" «البدء من جديد» clears it, with Undo. This device keeps the words, and the server keeps the files for that person alone (decision E187). Nothing is created until the last step's "Start the project" «بدء المشروع».

**Step 1. Contract.** Its dates come before anything is filled in. The page opens on a line of the months to come, "Choose the contract" under it, or a file dropped anywhere on the page. The file goes up once and is read once, by code: the page then says how many dates the contract names and which is next, with its clause; the dates stand on the line, each a press away from its clause; and under it is each of them in the contract's own sentence. No Deputy is needed for any of this, and the page says plainly that these are the contract's own dates.
- **How long it takes,** measured on 31 December 2026 in Chromium with the sample contract and its annex (75 KB), every press made by a script, from the web build and the server on one machine. "Slow 4G" is 1.6 Mbit/s down, 750 kbit/s up and 150 ms on the way.

  | | The file is chosen, to the dates on the line | The first press on Today, to the open project |
  |---|---|---|
  | As it is | 1.1 s | 2.9 s |
  | A processor four times slower | 1.1 s | 4.2 s |
  | Slow 4G | 0.8 s | 3.6 s |
  | Both | 1.1 s | 5.5 s |

  On slow 4G the contract's own four dates stand first, and all ten once the annex has gone up, within 1.8 s. What the person reads and types in between comes on top.
- **What the page says otherwise.** Where the contract names no date: that its clauses were read and none gives a day, and that the schedule is often in an annex. Where all its dates are Hijri: the dates as they are written, unconverted. Where a file can't be read (a scan, a password, an empty, damaged, too large or too long one, or no Word or PDF): which it is, in the page's one large line, with what to do now. Where the connection breaks: that it waits, and it goes up again by itself. None of them loses what is filled in.
- **A date the contract leaves open** isn't put on the line. It stands first in the list as the contract writes it, with its sentence, its clause and why it is open, and whoever knows the contract says its day there:
  - *Can be read two ways*: "05/06/2027" is 5 June or 6 May, and both stand there to press. Another day of the same contract written that way settles it where it can be read one way only ("31/03/2027"), and an annex's or the contract's does for each other. Where none does, one answer settles every such date, and the page says so before it is given.
  - *There is no such day* ("31/04/2027"), *Names no day* ("by the end of June 2027") and *Couldn't be read* (it looks like a date and is in no form that is read): each has a field for its day. The app never takes the last day of a month by itself.
  - The page counts them with the others: "The contract names 10 dates. 2 can be read two ways, and one answer settles both." An answer can be changed where the date stands, and goes with the contract into the project. Until it is given, nothing of the project takes a day that nobody has said: no detail, no date of Contract, and no fact of Deputy's, whose *Confirm* gives way to the two days.
- **The file is kept for the person who chose it, and for nobody else** (`new_project_file`, migration 0211, decision E187): not for an administrator, in no search, count, export or audit line, and never read by Deputy. It goes when they start over, when they may no longer start projects there or leave the organisation, and 14 days after they last opened it; the page says so under the file. A file on its way in as the right to start projects goes is refused, or goes with it (migration 0213), and no page says that a contract waits once its days are over.
- An annex is added beside the contract, up to nine, and its dates join the others. Two windows of the same person hold one contract: a file that comes second is not added, and that window is told so and shown what is there.
- Two other ways to begin stand under it: "Start without a contract", and "Start from a template" when the organisation has saved one (section 4.3).

**Step 2. Details.** The name, the short code made from it ("Wadi Ghaim refill app" gives WGR, and «تطبيق وادي غيم» TWG, each Arabic word by its first letter without its article; two to five capital letters, unique in the organisation), the client, the start and the contract date. The contract fills the name, the client and the two days from its own words where it says them plainly, each with its clause until the person changes it. A name is said plainly beside its label ("Project:", "Contract title:"), and in the contract's title where that says what the contract is for and not only its kind: "Services agreement: Wadi Ghaim refill app" gives "Wadi Ghaim refill app", «عقد تطوير تطبيق جوال» gives «تطوير تطبيق جوال», and "Professional Services Agreement" gives none. One it says in two ways, of a part of the work, only on a condition or as a plan, stays empty: wrong is worse than empty. A side is the client only by what the contract calls it, never by being the first or the second party. What the person typed is never changed by it.
- **What the contract offers where a detail is empty.** The app doesn't guess, the person picks, and everything offered is copied word for word. Under the name the contract's own title, one or two lines, each with "Use it" «استخدامه»; under the client "Which one is the client?" «أي الطرفين هو العميل؟» with the parties it names, two or three, never the organisation itself; at each day "Pick from the contract" «اختيار من مواعيد العقد», the contract's dates with the words beside them and their clause, without those that can't be: a start after the finish, or a day nobody has settled. What is picked stands with its clause and stays when an annex is read; nothing is offered once the person types.
- **How will you work?** The four of section 5.1, each with its drawing and the words the project's settings say of it. Where Deputy will read a contract the four wait behind "Choose it now" «اختيارها الآن», and the page says that once the project starts Deputy suggests a way from the contract and says why. It never has to be chosen here: with none chosen the project is made with the choice open, "Decide later" «تأجيل الاختيار» clears one, and Today asks for it (section 4.4). The clauses of the contract that may say how stand beside the question; the suggestion itself comes from the full reading, after the project starts. An organisation's template sets the way, and the page says so.

**Step 3. People.** Two sides under their own names, ours and the client's, each name changed where it stands. The project manager comes first (section 4.1); an owner or admin may name another member, and then the page asks for no people and no contract, because the new manager adds both. Anyone else is added by name, with an email, a job title and one of the existing invitation roles (`docs/architecture.md` section 3.1); without an email they are on the project and have no account. Taking someone off has Undo. On a project in Sprints or Mixed, "Takes part in the sprints" «المشاركة في الدورات» says whether the client plans them too (section 13). The product owner and the team lead are chosen in the project's settings, once its people are on it (sections 5.4 and 5.5).
- The page says before the main action that nobody hears about it yet: the invitations are made, and sent from Team and roles.

**After "Start the project".** One request makes the project, our party, the client's party, the creator's person and membership, the template's settings and outline, the people with their invitations, and moves the contract in with its text and passages (`app.create_project`, section 21; `app.move_new_project_files`), all in one transaction. If any of it fails there is no project, and the contract waits as before. Pressing twice, or in two windows, makes one project: the second finds the first by the files it was made with. An invitation alone may be refused, and is then named.

The project opens on its Today. On that visit alone the page begins with how long it runs, "Your project runs from 1 March to 30 August", over its line, which is drawn once from its first day to its last with the days the contract writes on it, and with the way to those the contract leaves open. Each of those days is named by a few of the contract's own words; one whose name has no room, or that has none, is its mark alone, as all of them are on a phone. Under it stands what needs the person first. Without a last day nothing is drawn, and the message says that the project has started. On its Contract the dates go on being the page, and under them "When you are ready" «عند الاستعداد» names what can follow, until the project has its first task or sprint: send the invitations, by name; whoever has an address and no invitation yet; choose how to work; set the first sprint or draw up the plan. A project somebody else manages is theirs from then on, and the page says who has it now. Whoever left the page while it was being made is told over whichever page they are on, with the way to it; it belongs to the organisation it was begun in, also when the person opens another meanwhile.

### 4.3 Templates

A template carries **structure, never facts**: a template that set a date, a person, a deadline, a progress figure or a register entry would put on the project something nobody on it chose or confirmed (principle 1; decision E44).

**Built-in templates**, constants in `packages/domain/src/projectTemplates.ts`. The New project page doesn't list them as templates: choosing how you will work (section 4.2) chooses the one of that name, and choosing none is Blank. "Start from a template" lists only what the organisation saved.

| Template | Approach | What it sets |
|---|---|---|
| Blank «فارغ» | Chosen later | Nothing. Every built-in template starts with an empty Schedule |
| Step by step «خطوة بخطوة» | Step by step | Nothing more than the approach |
| Sprints «دورات قصيرة» | Sprints | Sprints of 2 weeks, points as estimates, the board's four columns of section 9.1, and one line of the definition of done, "Meets its acceptance criteria." «يستوفي معايير قبوله.» |
| Mixed «مختلط» | Mixed | As Sprints |
| Continuous flow «تدفّق مستمر» (3f-b) | Continuous flow | The board's four columns with a limit of 3 on In progress, and the definition of done's one line |

The sprint length, the columns, the limit and the definition of done's line are settings the team changes in their first minute, labelled "From the template" «من القالب» until changed. They are choices about how to work, not facts about the project, so they are not "invented" in the sense of principle 1.

**An organisation's own templates.** A project's managers, its project manager and co-manager, save its structure as a template, from Project settings → "Save as a template" «حفظ كقالب», giving a name (1 to 80 characters) and a line on when to use it (up to 300). Offering the outline across the organisation is their decision, because they know what it names (decision E62). Owners and admins then manage the saved templates in Organisation → Templates (section 4.7): they read each whole and retire it.
- **What is copied, once, when it is saved:** the Schedule's outline (phases, tasks and milestones, by name and level), each task's duration and kind, the links between them with their types and lags, the approach and its settings (sprint length, estimates, the board's columns and limits, the definition of done), and the epics' names on a project with sprints.
- **What is never copied:** people and assignments; dates, constraints and deadlines with their sources; progress; notes and comments; stories and bugs; register entries; budget lines; documents and the contract's facts; decisions; anything private.
- **It is a frozen copy** (`project_template`, section 21). Later edits to the project do not change it, and someone creating a project from it never reads the project it came from. That matters: a task name on a project the creator cannot see would otherwise reach them.
- **A project made from it** opens with the outline under the new project's start, every task scheduled from the start by its links, and each row marked "From the template {name}" «من القالب {name}» in its history. The template's milestones come without deadlines; "Add the contract's milestones" (section 4.6) brings the contract's own.
- **Who sees templates:** those who may create a project see the organisation's active templates in step 1, by name, line and how the work will run (continuous flow by its own name, never as sprints); owners and admins see them whole and retire them; the managers who saved one do not read it back whole, as they already read the project it came from. A retired template is not offered again.

**Rejected:**
- Durations in the built-in templates. A number nobody on the project chose would be invented. An organisation's template carries durations because people in that organisation chose them on an earlier project, and the row says where it came from.
- Owners and admins saving any project's outline. An owner or admin with no role on a project reads its row and status only (section 19); copying its outline would show them, and everyone who creates a project after them, what its team planned. Its managers decide whether its outline is offered to the organisation (decision E62, which replaces this note's first version).
- Copying registers, such as a standard risk list. Risks are drafted from each contract (step 3b); a copied list would be confirmed out of habit.

### 4.4 The suggested approach

The contract reading suggests how the work should run, with two sentences of why, and the project manager chooses (`docs/second-additions.md` section 2; decision D10).

**When.** Once the reading of the contract is done (Phase 1a), with Deputy on, a `suggest_approach` job runs as the project manager (section 18). It needs no fact confirmed, because it cites passages, not facts. Its answer waits for the project manager on Today and in the project's Settings → Way of working.

**What the project manager sees.** A Deputy card, "Choose how the work will run" «اختر طريقة العمل»:
- "Deputy suggests: {approach}." «يقترح النائب: {approach}.»
- The two sentences, each with its clauses as chips that open the passage, the quote highlighted.
- The approaches as rows (Continuous flow from 3f-b), the suggested one marked "Suggested" «مقترَح», none chosen; a line under each, as in section 5.1; and "Choose" «اختيار».
- Choosing records the approach, who chose and when, and whether it matched the suggestion (`project.approach_chosen_at`, `approach_chosen_by`; the match on the `assistant_action` row). The card leaves Today.

**On the demo,** from the hand-written fixture: "Deputy suggests: Mixed. The contract asks for each release to be built in two-week iterations with the customer's product owner (Clause 3.1). It also fixes acceptance dates for each release and a rollout to every branch by 29 July 2027 (Clauses 3.2 and 3.4)." «يقترح النائب: مختلط. يطلب العقد بناء كل إصدار في دورات مدتها أسبوعان بالتعاون مع مالك المنتج لدى العميل (البند 3.1). ويحدد أيضًا مواعيد لقبول كل إصدار، ولإتمام التشغيل في جميع الفروع بحلول 29 يوليو 2027 (البندان 3.2 و3.4).»

**With Deputy off,** or before the reading is done, nothing is suggested. The card reads "Choose how the work will run." with, when a contract is read, "Passages that bear on it" «مقاطع ذات صلة»: the passages in which code finds the words of a fixed list in either language (sprint, iteration, increment, backlog, product owner, release, agile, Scrum, Kanban, and their Arabic, such as «دورة», «تكرار», «إصدار», «مالك المنتج»), each opening its passage. Code only finds words; it suggests nothing, so a choice is never made for the project manager.

**Reading as Step by step until chosen.** While no approach is chosen, the project reads as Step by step: no sprint page shows, and nothing is lost by waiting, because work can be added to the Schedule either way. The project manager can choose at any time in Project settings (decision E45). Once the Schedule holds a task or phase at its top, Sprints and Continuous flow are refused with "The plan already holds tasks, and Sprints or Continuous flow would move them to the backlog. Choose Step by step, then Change, to see what moves first. Or choose Mixed, which leaves them where they are." «في الخطة مهام قائمة، و“دورات قصيرة” أو “تدفّق مستمر” ينقلها إلى قائمة العمل. اختر “خطوة بخطوة” ثم “تغيير” لترى ما ينتقل أولًا، أو اختر “مختلط” فتبقى في مكانها.»: on a project in Sprints or Continuous flow each task at the top is a backlog item, and moving step-by-step work into the backlog is converting (section 15), which *Change* does once a way is chosen. Milestones may stay, and Mixed keeps the Schedule as it is.

**Rejected:**
- Suggesting from the confirmed facts only. The facts hold dates and deliverables but not how the contract says the work is to be done, which sits in its clauses' words.
- A score or confidence for the suggestion. Two sentences with their clauses say why; a percentage would look surer than it is.
- Choosing by default when the project manager does not answer. The approach shapes the project; principle 2 leaves it to them.

### 4.5 Parties and people

- **Our party** is created with the organisation's name, kind `internal`, as the seed's Sarab Systems is.
- **The client's party** is created from step 2's client name, kind `client`. The reading fills the name when it finds the contract's parties, marked "From the contract", as the details are.
- **People** come from step 3. Each is a `person` on the project, with a role title and email where given, and a `project_member` once they accept an invitation, as now.
- **Once the project is running,** a manager or a co-manager adds people on Plan → Team and roles, with "Add someone" «إضافة شخص» (migration 0193, `team.add`). Only the name and the side they come from are asked. The last side is "Another company", which brings a vendor or a partner onto the project with them. Whoever won't sign in is on the project all the same, and what they say is written down for them. Whoever will is invited in the same step, by the same rules as any invitation (`canInviteToProject`): they can be given work before they accept, and accepting finds them by their address.
- **Undo** right after adding takes the person away again, and the company that came with them, as long as neither has been given anything on the project, nobody has the invitation's link and nobody else has come from there. Otherwise it says which of these it is.
- **Corrections.** The same people correct a person's name, role title and email, and a company's name; the client's name is the project manager's alone, as in Project settings. Whoever has an account keeps the name and address of the account, and changes the name themselves in Settings: one person, one name, so every project they are on follows at once, whatever was written there (migration 0235), and keeps a note of it. An archived project keeps the name it has, and so does what was written in a document, a report or a message. A changed address withdraws the open invitation to the old one, and a new invitation is made: moving it instead would let a co-manager send somewhere else what only the project manager may offer.
- **Taking somebody off the project** is a manager's too, from the person's own panel and from the corrections (migration 0224, `team.takeOff`). It is asked once more before it is done, and is in the audit log. Whoever has an account can't open the project from then on and keeps the rest of the organisation; what they said and did stays, under their name, and what they hadn't finished needs somebody else, which Today says to the managers. Whoever has none leaves the list, as long as nothing on the project carries their name; otherwise it says so. An open invitation is withdrawn. Nobody takes off the last project manager, or themselves.
- **An owner or administrator who doesn't run the project** adds nobody. They invite somebody by their address, and once that person accepts, they are on the project (migration 0192).
- **Stakeholder rows** follow from the people once the registers are started (step 3b), as on any project.

### 4.6 After creation: the contract's milestones into the Schedule

A new project's Schedule starts empty, unless the template gave it an outline. Three ways fill it, each existing or designed here:
- **"Add the contract's milestones"** «إضافة معالم العقد» (new). On Plan → Schedule, for the managers, once at least one milestone fact with a date is confirmed. Code composes one milestone task per confirmed milestone fact: its name from the fact, duration 0, its deadline and the deadline's source (the clause), owed to the client's party, and under no phase. Each stands on its contract date until the first link into it, a release or somebody's own date says otherwise (`packages/schedule`). A delivery with a day of its own is offered with them where no milestone of the contract carries its name or its day and no work of that name is on the Schedule. A fact whose date is a rule rather than a date ("30 days after the start") is listed apart, "Needs a date from its rule", and added once step 3a's rule for it is confirmed. A preview lists what would be added, as the import does, and one undo takes them all back out. Nothing is added from a fact not confirmed.
- **What comes before go-live.** Where the milestones are then on a Schedule none of whose work leads to go-live, as after a template, the same panel says so and offers the last of that work to come before it in one press, or any other (`docs/reports-and-sponsor.md` section 6.3). It is never linked by itself.
- **Import from Microsoft Project or Excel**, as now (`docs/plan-and-tasks.md` section 3.6), and from Jira in 3f-b (section 16).
- **Typing,** as now.

On the demo, journey F5 adds First release accepted (deadline 29 April 2027, Clause 3.2), Full release accepted (1 July 2027, Clause 3.3) and Rollout complete (29 July 2027, Clause 3.4), each owed to Wadi Ghaim Pharmacies. Rollout complete's deadline is the contract date, so it is the key date (the plan snapshot's `keyDate`).

### 4.7 The Organisation area

The organisation's own pages, outside any project, reached from the account menu ("Organisation" «المؤسسة») and the command palette. It is not a space: spaces belong to a project. On a phone it is a page pushed from the account menu, with its rows as a list.

Since 24 December 2026 each page is headed by its own name and is a list of its own (`docs/design-system.md` section 8.4); Projects, the portfolio, has a place beside Organisation in the sidebar and the tab bar. The counts below head their lists ("8 members", "3 guests") in place of a sentence.

| Page | Who | What | Its sentence |
|---|---|---|---|
| **Members** «الأعضاء» | Owners and admins | Each member: name, email, organisation role, "May create projects" when the list applies, and the projects they are on with their role on each. Invite a member (organisation role only), change a role, remove someone. An owner's role is changed only by another owner | "{n} members, {g} guests." «الأعضاء: {n عضو}، والضيوف: {g ضيف}.» |
| **Projects** «المشاريع» | Owners, admins and portfolio leads | Every project: its name, client, approach in words, stage, contract date and status word, worst first, as the sponsor's list is (`docs/reports-and-sponsor.md` section 11.4). Status only, as `docs/prd.md` section 3.2 gives the organisation's leaders. "New project" | "{n} projects: {o} off track, {r} at risk." «المشاريع: {n مشروع}، منها خارج المسار {o}، ومعرّض للخطر {r}.» With none at risk or off track: "{n} projects, all on track." «المشاريع: {n مشروع}، كلها في المسار الصحيح.» |
| **Templates** «القوالب» | Owners and admins | Views: Projects «المشاريع», the organisation's project templates, each saved by its project's managers from Project settings, read whole and retired here (section 4.3); Reports «التقارير», the report and minutes templates step 3c built | "{n} project templates and {m} report templates." «قوالب المشاريع: {n قالب}، وقوالب التقارير: {m قالب}.» |
| **Settings** «الإعدادات» | Owners and admins | The organisation's name; its logo (step 3c); who may create projects (section 4.1). From step 3d its working week, hours, time zone and prayer setting, and from step 3e its audio settings, join here | None: a form |

- **What the area never shows.** No project's content: a leader without a project role sees a project's row and status only, as now (`docs/architecture.md` section 4.1). Members gives no one's activity, count of work or workload.
- **Removing a member** ends their organisation membership and their project roles in the organisation; taking them off one project is a manager's, on that project (section 4.5). What they wrote stays, under their name. What they own on a project stays theirs by name too, and Team says they are "No longer on the project" «لم يعد في المشروع» until they are invited again: they aren't offered as an owner any more, nothing waits for their check-in or their stand-up, and whoever would write one down for a person without an account writes theirs down, under their own name as the one who recorded it. Invited again, they are the person they were, with their work. A project whose project manager is removed shows on Projects as "Needs a project manager" «بحاجة إلى مدير مشروع» until an owner or admin names one; nothing about the project changes meanwhile.
- **Faris's landing page** (UX-42's note). An owner or admin with no project lands on Organisation → Projects instead of "No projects yet", with "New project" as its main action.

**Rejected:**
- Billing and plans in this area. Billing is in the backlog (`docs/prd.md` section 9).
- Sign-in policy and data region in this area. Both exist as organisation columns, and changing them needs work outside this step (identity providers, data residency), so they stay as set.

## 5. The approach, and the shape of the project (3f-a)

### 5.1 The words

The owner decided the interface's words for the approaches on 7 December 2026 (D10): "Step by step" for waterfall, "Sprints" for agile, "Mixed" for hybrid. This note gives them in Arabic, adds a fourth for agile work with no sprints, and renames the setting (decision E46). The database keeps `predictive`, `agile` and `hybrid` (`docs/architecture.md` section 3.2).

| Approach | Stored as | English | Arabic | The line under it |
|---|---|---|---|---|
| Waterfall | `predictive` | Step by step | خطوة بخطوة | "Phases and milestones in order, planned ahead." «مراحل ومعالم متتابعة، مخطَّط لها مسبقًا.» |
| Agile, in sprints | `agile`, cadence `sprints` | Sprints | دورات قصيرة | "The team builds in short sprints from an ordered backlog, and the plan is refined each sprint." «يبني الفريق في دورات قصيرة من قائمة عمل مرتّبة، وتُحدَّث الخطة مع كل دورة.» |
| Hybrid | `hybrid` | Mixed | مختلط | "Phases and contract milestones outside; sprints inside the phases you choose." «مراحل ومعالم العقد في الإطار، ودورات قصيرة داخل المراحل التي تختارها.» |
| Agile, with no sprints (3f-b) | `agile`, cadence `flow` | Continuous flow | تدفّق مستمر | "Work is pulled through a board with limits, with no sprints." «يُسحب العمل عبر لوحة ذات حدود، بلا دورات.» |

- **The setting's name** becomes "How the work runs" «طريقة العمل», replacing "Delivery approach" «نهج التنفيذ». «التنفيذ» is now the Run space (E11), so a setting named with it reads as a part of Run.
- **A sprint** is «دورة», plural «دورات», "Sprint 4" «الدورة 4». The Arabic transliteration «سبرنت» is not used, as "Stuck" replaced "impediment" (D10): «دورة» is plain Arabic, and the approach's own name says the sprints are short.
- **The other words** this step adds are in section 24.2, for `docs/prd.md` section 5.

### 5.2 What the approach changes

| | Step by step | Sprints | Mixed | Continuous flow (3f-b) |
|---|---|---|---|---|
| The Schedule | Phases, tasks, milestones and links, scheduled by the engine | Milestones and releases, epics with their dates from their items' sprints, and the sprint lane | Phases, tasks and milestones as in Step by step; a phase that runs in sprints is one block of its sprints | Milestones and releases; items carry no planned dates |
| Where the work is planned | The Schedule | The backlog, sprint by sprint | Both: the Schedule outside, the backlog inside the sprint phases | The backlog, item by item |
| Board | Run → Tasks, three columns | Run → Sprint, the project's columns | Run → Tasks for the step-by-step work; Run → Sprint for the sprints | Run → Flow, the project's columns |
| Forecast | Step 3c's | By release, from the points done per sprint (section 12.3) | Step 3c's for the Schedule, with each release's milestone expected no earlier than its release (section 17.3) | By release, from items finished per week (section 14.4) |
| Ceremonies | None | Planning, stand-up, review, retrospective | The same, inside the sprint phases | Stand-up, retrospective |

### 5.3 Mixed: phases that run in sprints

A Mixed project is one plan: phases and contract milestones on the outside, with sprints inside the phases marked for them (`docs/second-additions.md` section 2).
- **Marking a phase.** A top-level row of the Schedule can be marked "Runs in sprints" «تُنفَّذ في دورات» from its task sheet, by the managers, on a Mixed project, while it holds no task: a new phase, or one made from a template. "Add a phase that runs in sprints" «إضافة مرحلة تُنفَّذ في دورات» adds one directly. A phase that already holds step-by-step tasks is moved into sprints by converting it (section 15, 3f-b), which keeps each task's name, people, history, comments and check-ins. Any number of phases can be marked; a Mixed project with every phase marked is offered "Switch to Sprints" in Project settings, which changes the words and nothing else.
- **The phase is a block of sprints in the Schedule.** The managers set how many sprints it plans for, "Planned sprints: 10" «الدورات المخطَّطة: 10», and the engine schedules the phase as one task of that many sprints' working days, after its links like any task. Its planned sprints are laid across it, back to back from its start, and created as sprints in state `planned` (section 7). So the phase has dates before any story is written, and the work after it schedules as it does now (decision E47).
- **Items inside take their sprint's dates.** A story, bug or task in a sprint is shown from its sprint's first to last day. It is not moved by links: an item's links say what it waits for (as Jira's "blocks"), and the board shows "Waits for …", but a sprint, once planned, is a time box the team fills, not a chain the engine moves. An item in no sprint has no dates and is not on the Schedule.
- **More sprints, a longer phase.** Adding a planned sprint lengthens the phase by a sprint, which moves the work after it, as lengthening any task does, with the same preview of what moves ("Moves 3 later tasks · Rollout complete moves to 29 July 2027").
- **Progress.** The phase's percent complete is the share of its estimated points done (items when the project counts items, section 6.3). Adding items lowers it. That is honest: the phase has more to do.

### 5.4 How the work runs: the settings

The project's Settings → Way of working «طريقة العمل», one section of the page, with the way drawn beside its name. The project manager changes it; everyone else who reads the plan reads it, and reads the product owner's and the team lead's names on Team. Each setting is kept as it is chosen, with *Undo* beside it. Stored in `agile_setup` (section 21).

| Setting | Values | Default |
|---|---|---|
| How the work runs | The four of section 5.1 | From the New project page |
| Sprint length «مدة الدورة» | 1, 2, 3 or 4 weeks, as the Scrum Guide's limit of one month or less | 2 weeks |
| Estimates «التقديرات» | Points «نقاط» (the buttons offer 1, 2, 3, 5, 8, 13 and 20, and any number from 0 to 100 with one decimal can be typed) or "Count items" «عدّ البنود» (no estimates; each item counts as one) | Points |
| Product owner «مالك المنتج» | A person on our side, or the client's representative when the client takes part (section 13) | None |
| Team lead «قائد الفريق» | A person on our side with a project role of team member, co-manager or project manager | None |
| The client in the sprints «مشاركة العميل في الدورات» | "The client takes part" «يشارك العميل»; "Our side only" «من جانبنا فقط» (D11) | Our side only |
| Definition of done «تعريف الإنجاز» | Up to 12 lines of up to 200 characters, each a condition every item must meet to be done | One line from the template, or none |

- **The definition of done** is edited by the managers and the team lead, because the team owns it. It shows on every item's sheet and in the review, and the "Done" column's header opens it.
- **Changing the sprint length** applies to sprints not yet started; a running or closed sprint keeps its dates.
- **Changing estimates from points to items** keeps every estimate, unused while items are counted, so changing back loses nothing.

### 5.5 The product owner and the team lead

The owner chose the words "Product owner", "Team lead" and "Team" (D10). In Almodeer they are responsibilities held on top of a project role, not new roles: what a person may read still follows their project role (`docs/prd.md` section 3.1), and the two responsibilities add what follows (decision E49).

| Responsibility | Adds | Never adds |
|---|---|---|
| **Product owner** «مالك المنتج» | Order the backlog; add and edit backlog items' names, kinds and acceptance criteria; accept or return items that are done (section 8.2) | Editing the Schedule outside the backlog, estimates, sprints, registers, the budget, anything the person's project role does not let them read |
| **Team lead** «قائد الفريق» | Plan, start and close sprints; set the board's columns and limits; move any item on the board; estimate items; record stand-up answers for others "as told"; record reviews and retrospectives; edit the definition of done | Releases, sharing with other parties, registers, the budget, the project's settings, deciding anything only the project manager decides |

- **A team lead who is a team member** gains these through `app.runs_sprints(project)`, which the database checks on every write they make; the managers have them already.
- **A product owner who is the client's representative** reads and orders only what is shared with their party (section 13).
- **The Scrum Guide's words.** The guide calls the three accountabilities Product Owner, Scrum Master and Developers. Almodeer uses the owner's words: Team lead covers what a Scrum Master does for the team in Almodeer (keeping the sprint's events and board), and "Team" are the developers. The interface explains each in one line on Team and roles: "Orders the backlog and accepts finished work." «يرتّب قائمة العمل ويقبل العمل المنجز.»; "Keeps the sprints, the board and the team's meetings going." «يدير الدورات واللوحة ولقاءات الفريق.»

## 6. The backlog: epics, stories and bugs (3f-a)

### 6.1 The data

Stories, bugs and epics are rows of the same plan as tasks, with a kind, so the Schedule, the board, check-ins, links, history, comments, files and commitments work on them unchanged (`docs/second-additions.md` section 2; decision E47). `plan_task` gains these columns (section 21):

| Column | What it holds |
|---|---|
| `kind` | `task` (the default, every row today), `epic`, `story` or `bug`. A milestone stays a task of duration 0, and a phase stays a top-level summary |
| `sprint_id` | The sprint it is in, or none: then it is "in the backlog" |
| `release_id` | The release it is planned for, or none (Jira's "fix version") |
| `estimate` | Points, 0 to 100 with one decimal, or none |
| `backlog_rank` | Its place in the backlog's order, a text key that sorts between two others without renumbering the rest |
| `board_column_id` | Its column on the board |
| `criteria` | Its acceptance criteria: up to 12 lines of up to 300 characters |

- **An epic** «محور», plural «محاور», is a large piece of work split into stories. It is a summary row: its stories are its children in the outline. It has no estimate, sprint or column of its own; its dates, points and progress are its stories'. An epic with no story yet has no dates and is listed, not drawn.
- **A story** «قصة»: a piece of work a person on the client's side would notice, in a sentence. **A bug** «عطل», plural «أعطال»: something built that does not work as it should. **A task** «مهمة»: work the team needs that nobody outside would notice. All three are items «بنود» of the backlog, and each can have sub-tasks as its children, as any task can.
- **Allowed where.** A row of kind `epic`, `story` or `bug` exists only on a project in Sprints, Mixed or Continuous flow, and on a Mixed project only under a phase that runs in sprints; the database refuses it elsewhere (`plan_task_kind_3f`).
- **Estimates belong to the team.** Only the team lead and the managers write them. An estimate is shown as the team's ("Estimated 5 points by the team" «قدّره الفريق بـ5 نقاط»), never as a person's.
- **Order.** The backlog's order is the product owner's: they, the team lead and the managers reorder. The outline's order (by epic) and the backlog's order are separate, so moving an item up the backlog never moves it out of its epic.
- **History.** Every change of an item's sprint, release, column, status or estimate adds a row to `item_state` (append-only, written by a trigger, section 21), with the project's day. The charts are drawn from it, so they show what happened and never what someone later typed.

### 6.2 Plan → Backlog

**Its question:** "What is next, and how much is left?" «ما التالي، وكم تبقّى؟»

**Views:** Backlog «قائمة العمل» (the default), Epics «المحاور», Releases «الإصدارات».

**The sentence**, on Backlog and as the visual's title:

| Case | English | Arabic |
|---|---|---|
| Items open, a release with a forecast | {open} of {total} items are not done yet. {release} is likely done by {likely} at the pace so far. | {open} من أصل {total بند} لم تُنجَز بعد. ويُتوقَّع إنجاز «{release}» بحلول {likely} بالوتيرة الحالية. |
| Items open, too early to forecast | {open} of {total} items are not done yet. | {open} من أصل {total بند} لم تُنجَز بعد. |
| Every item done | Every item in the backlog is done. | أُنجزت كل بنود قائمة العمل. |
| Empty, for those who add items | The backlog is empty. Add the first item, or import from Jira. | قائمة العمل فارغة. أضف أول بند، أو استورد من Jira. |
| Empty, for everyone else | The backlog is empty. | قائمة العمل فارغة. |

"Import from Jira" appears from 3f-b. {release} is the first release, in order, that is not yet released (section 8).

**The visual: release bars** (Is each release on its way?). One bar per release not yet released, in order, on one points scale: done in `ink`, the rest in `ink-muted`, labelled "{done} of {scope} points" «أُنجز {done} من {scope نقطة}», with the release's milestone due date and its likely date in words on its own row, under its bar. It is the "bars in parts" type of `docs/design-system.md` section 14.4. A release likely after its milestone's due date has "Likely after its due date" «يُرجَّح بعد موعده» in red under its dates, on its bar's row, because a forecast past a contract date is late (section 14.2). Tapping a bar opens the release. Phone: 12 thick, one per row, labels beneath. Tablet and desktop: 16 thick, labels at the end. With no release: not drawn, and the line says "No release yet. A release groups items for a contract milestone." «لا إصدار بعد. يجمع الإصدار البنود التي يسلّمها مَعلَم في العقد.»

**The list.** Every item not done, in the backlog's order: the items in the current sprint first, under "Sprint {n}" «الدورة {n}», then those planned for the next sprint, then the rest under "Not in a sprint" «خارج الدورات». Each row: its kind's mark (a word in `caption`, "Story", "Bug", "Task"), its name, its epic, its estimate, its release, its owner's avatar, and, when shared with a party, "Shared with {party}" «مُشارَك مع {party}». Done items are under "Done" «المنجز», folded. A row opens the task sheet, which gains the item's kind, estimate, criteria, sprint, release and acceptance.

**Adding.** A field at the head of the list, "Add a story" «إضافة قصة», with a kind switch (Story, Bug, Task) and the epic. Enter adds it at the top of "Not in a sprint". Team members may add a bug, kind `bug` only, to the foot of the backlog, because finding faults is everyone's; the product owner, the team lead and the managers add any kind.

**Ordering.** Drag on a pointer; on every input, the row's "⋯" menu holds Move up «نقل لأعلى», Move down «نقل لأسفل», Move to the top «نقل إلى الأعلى» and Move to the bottom «نقل إلى الأسفل», so nothing needs dragging (WCAG 2.5.7). With the keyboard: Alt with the up or down arrow moves the focused row.

**Epics view.** First its answer, "{done} of {total} epics are done." «أُنجز {done} من أصل {total محور}.», over one bar per epic of its own done of total, labelled "{epic}: {done} of {scope} points", each its own whole so an epic counted in items is never measured against one counted in points; then each epic with its stories' points done of total and the release it mostly belongs to; an epic opens its stories in order. "Add an epic" «إضافة محور».

**Releases view.** Section 8.

**Export.** "Export to Excel" (managers, team lead, sponsor): one sheet of every item with its kind, name, epic, estimate, sprint, release, column, owner, criteria and state, in the reader's language. Client and vendor representatives export only the items shared with their party, without estimates unless they are the product owner.

**Phone.** The sentence and the release bars, then the list with its groups folded but the current sprint's; the "Add" field is a button at the foot of the screen that opens the field, within thumb reach.

### 6.3 Points or items

A project counts points or items (section 5.4). A chart, a forecast or a sentence counts points only when every item it counts has an estimate; otherwise it counts items, and says so: "Counted in items: {n} items have no estimate." «بالعدد: {n بند} بلا تقدير.» (decision E48). Leaving the unestimated out would make the work look smaller; treating them as nought would too.

**Rejected:**
- Epics and releases as one thing. An epic is what is built; a release is when it is handed over. Jira, Azure Boards and Linear all keep them apart.
- A separate backlog table beside the Schedule's tasks. Each story would need its own check-ins, comments, links and history, and a commitment could exist twice (`docs/second-additions.md` section 2).
- Estimates in hours. Almodeer logs no time (owner decision of 7 December 2026, D1; E8).

## 7. Sprints (3f-a)

A sprint «دورة» is a fixed time box over backlog items, one to four weeks long, with a goal. The Scrum Guide 2020 sets a sprint at one month or less, holding planning, a daily event, a review and a retrospective (section 25).

### 7.1 The data

`sprint` (section 21): its number in the project, its name (default "Sprint {n}" «الدورة {n}»), its goal (up to 300 characters), its first and last day (working days on the project's calendar), the phase it sits in on a Mixed project, and its state: `planned`, `active`, `closed` or `cancelled`, with who started and closed it and when.
- **One team, one sprint at a time.** A project has at most one active sprint, and sprints never overlap (decision E50). Several teams in one project are left out (section 23).
- **Planned sprints** are laid out ahead: on a project in Sprints, the team lead adds them, back to back, from "Add sprints until {date}" «إضافة دورات حتى {date}»; on a Mixed project, by the phase's planned sprints (section 5.3).
- **Dates.** A sprint starts on the project's first working day of a week and ends on the last working day of its last week: on the demo's calendar, Sunday to Thursday. Until it starts, its days can be changed from planning, "Change the dates" «تغيير المواعيد» (`sprints.setDays`), by those who run the sprints, or on a Mixed project by the managers, as the work planned after the phase moves with its sprints. It shares no day with the sprint before. Where it would run into the next one, every sprint after it starts later by the whole weeks that clear it, which the panel says first, and Undo gives each its days back.

### 7.2 Planning a sprint

Run → Sprint → "Plan Sprint {n}" «تخطيط الدورة {n}» (`/run/sprint/next`), for the team lead and the managers, from the day before the sprint ends until the next starts. The Scrum Guide's three topics of sprint planning give its three parts:
1. **Why: the goal** «الهدف». One line, "What this sprint is for." «الغاية من هذه الدورة.»
2. **What: the items.** The backlog, in order, on the left; the sprint on the right. Moving an item in adds it; its estimate adds to "{points} points chosen" «المختار: {points نقطة}». Beside it, the velocity chart (section 12.2) as a guide: "The last three sprints finished {a}, {b} and {c} points: {avg} on average." Planning more than the best of the last three shows, in words and no colour, "More than any of the last three sprints finished." «أكثر مما أنجزته أي دورة من آخر ثلاث.» While the sprint before still runs with items not finished, the summary also says what may come over, so a plan is never read as all the sprint will hold: "3 unfinished items from Sprint 4, 9 points, may come over when it closes." «قد تنتقل 3 بنود لم تكتمل من الدورة 4، بمجموع 9 نقاط، عند إغلاقها.» The points are given only when each of those items has an estimate.
3. **How: who.** Each item's owner, and, for each person, the workload bars of their step-by-step work in the sprint's weeks (`docs/design-system.md` section 14.4) with the number of sprint items they hold, so someone already full with other work is seen before the sprint starts (section 17.9).

**Start the sprint** «بدء الدورة» records what was chosen. From then the items are commitments due on the sprint's last day (section 17.2), the burndown starts, and a later addition is counted as added after the start.

### 7.3 Running and closing

- **What the sprint page shows under the burndown** is three lists: stuck, done and waiting for the product owner, and added after the start. When none holds an item the page says what it looked at and claims no more: "No item is stuck, waiting for the product owner or added late." «لا بند متعثّر، ولا بند ينتظر مالك المنتج، ولا بند أُضيف بعد البدء.»
- **Adding during the sprint.** The team lead and the managers can add an item; it is marked "Added after the start" «أُضيف بعد البدء», and the burndown steps up on that day.
- **Cancelling** «إلغاء الدورة», for the project manager, with a reason (1 to 500 characters), when the goal no longer makes sense, as the Scrum Guide lets the product owner cancel; Almodeer leaves it to the project manager, who decides (principle 2). Its items return to the backlog.
- **Closing** «إغلاق الدورة», for the team lead and the managers, on or after its last day. One sheet, prepared, done with one tap (D7):
  - each unfinished item, with "Next sprint" «الدورة التالية» chosen, or "Back to the backlog" «العودة إلى قائمة العمل»;
  - each done item not yet accepted or returned by the product owner, listed, staying done;
  - "Close Sprint {n}" «إغلاق الدورة {n}».

  Closing records the sprint's points or items done, which its velocity bar shows, and moves the unfinished items as chosen, each marked "Carried over from Sprint {n}" «مُرحَّل من الدورة {n}». A sprint not closed by the day after its last day shows on the team lead's Today as "Close Sprint {n}" until it is.

  **A closed sprint has one count on every page** (`sprintCount`): what was done, of what was in it when it closed, "7 of 21 points", with "2 points were added on the way" «أُضيفت نقطتان في أثناء الدورة» beside it once where something came in after the start and stayed. An item taken out during the sprint is in none of it, and one estimated anew counts at its new size. What was planned at the start is said only where the plan is the subject, and with that word: "19 planned".
- **Done means the column.** An item is done when it is in the board's last column, whose category is `done` (section 9.1): the same as its task's status `done` and 100%.

### 7.4 Run → Sprint

**Its question:** "Will the sprint land?" «هل تكتمل الدورة؟» (`docs/second-additions.md` section 5.2).

**Views:** Sprint «الدورة» (the default), Board «اللوحة», Stand-up «الوقفة اليومية».

**The Sprint view, in the page pattern:**
1. **The sentence, as the burndown's title** (section 12.1): "9 points left with 2 working days to go." «المتبقي 9 نقاط، وأمام الدورة يوما عمل.»
2. **The burndown.**
3. **The goal**, under the chart: "Goal: {goal}" «الهدف: {goal}».
4. **At most three things:** items stuck, from the stand-up (section 10.1); items done waiting for the product owner; items added after the start. Then "Show more": every item by column, the sprint's dates, its review and retrospective when held, and past sprints.

**Before a sprint starts**, the view shows the next sprint's plan and "Plan Sprint {n}"; **with no sprint at all**, "No sprint yet. Plan the first sprint from the backlog." «لا دورة بعد. خطّط للدورة الأولى من قائمة العمل.»

**Phone.** The sentence, the burndown drawn for the phone (section 12.1), then the three things as rows. Board and Stand-up are the other two segments.

**Rejected:**
- Several active sprints in one project. It is the start of several teams on one project, which is left out (section 23).
- Leaving unfinished items in a closed sprint. A closed sprint's velocity would then shift when they are done later; each item moves on, and the history keeps where it was.
- Refusing to start a sprint planned beyond the last three sprints' best. Velocity is a guide for the team, not a limit Almodeer sets.

## 8. Releases tied to milestones (3f-a)

A release «إصدار» groups items for a handover, and points to the contract's milestone that the handover meets (`docs/second-additions.md` section 2). Jira calls this a version, and its field "Fix version".

### 8.1 The data

`release` (section 21): its number, its name (1 to 80 characters, "Release {n}" «الإصدار {n}» by default), the milestone it delivers (a milestone task, or none for a release no contract date names), its planned date «الموعد المخطَّط» (the end of the last sprint planned for it, which the managers set), and whether it has been delivered, with who marked it and when.
- **Items** belong to a release through `plan_task.release_id`, before or after they are in a sprint.
- **A milestone is delivered by at most one release**, and a release delivers at most one milestone.
- **Order.** Releases are in order of their number; the forecast takes them in that order (section 12.3).
- **The managers** create, tie and mark releases, because a release answers to the contract. The team lead reads them.

### 8.2 Accepting an item

The product owner accepts or returns each item the team has done:
- **Accept** «قبول» records that it does what was asked. **Return** «إعادة» needs a reason (1 to 500 characters), and moves the item back to the first column whose category is `in_progress`, with its reason shown on the card: "Returned by {name}: {reason}" «أُعيد · {name}: {reason}». An item returned after its sprint has closed, as the close sheet and the review invite, leaves that sprint for the backlog in the same change, marked in its history as returned, and is planned again like any item: a closed sprint keeps only what was done in it (section 7.3), and its figures stay those its close recorded. The same holds for an item of a closed sprint moved back out of Done.
- Each answer is a row of `item_acceptance`, append-only, with who answered, when, and the evidence: in the app, or recorded by a manager for a client's product owner as said in the review, by email or by letter (section 13.4).
- **Undo.** Accepting takes one press, so whoever accepted an item, or recorded it, can take that back within the hour, while it is the last answer on the item (`app.take_back_acceptance`). The item waits for an answer again, and the record of changes keeps that it was accepted and taken back. A return moves the item and is not taken back: it is accepted again once it is done.
- **Accepting is not done.** An item is done by the definition of done, which the team meets; it is accepted by the product owner, who says it is what they asked for. Both show on the card: "Done · Accepted by Reem Khatib" «منجز · قُبل · Reem Khatib».
- **Who answers:** the product owner. When there is none, the project manager, who is offered "Accept" as the product owner would be.

### 8.3 Delivering a release

When a release's items are done, the project manager marks it delivered: "Mark Release {n} delivered" «تسجيل تسليم الإصدار {n}». When it is tied to a milestone owed to a party, this is step 3a's delivery of that milestone (`docs/living-plans.md` section 6): it records the delivery, starts the contract's review period, and the client accepts in the app or the project manager records the acceptance with its evidence, as for any milestone. So the client accepts releases through step 3a's acceptance (D11), and an accepted release meets its milestone for the status rule at once, as step 3c's rule says of an acceptance.

The delivery's evidence lists the release's items and which the product owner accepted; what the release still waits for is flagged in the delivery sheet and on Backlog → Releases, in two counts that are never added together: "9 items are not finished and 4 wait for the product owner." «9 بنود لم تكتمل، و4 بنود تنتظر مالك المنتج.», a part at zero left out, and the project manager can deliver anyway. What was not finished stays counted by the releases after it (section 12.3). A delivered release takes no new items, and stays with its milestone, on which its delivery is recorded.

### 8.4 The Releases view

Plan → Backlog → Releases. First its answer, every release not yet delivered in one sentence, "At the pace so far, Release 1 is likely done by 22 Apr, before its due date; Release 2 by 3 Jun." «بالوتيرة الحالية، يُتوقَّع إنجاز «الإصدار 1» بحلول 22 أبريل، قبل موعده؛ و«الإصدار 2» بحلول 3 يونيو.»; then each release, in order, as a card: its name, its milestone with the due date and clause, its planned date, its likely date (section 12.3), "{done} of {scope} points" and its delivery and acceptance state in words. A card opens the release's page (`/plan/backlog/releases/[number]`): the release progress chart (section 12.3) as its visual, titled by the forecast, then its items by epic. "Add a release" «إضافة إصدار» and "Tie to a milestone" «ربطه بمَعلَم» for the managers. Done per sprint (section 12.2), which each forecast rests on, comes after the releases. Phone: the cards as rows, each with its sentence.

## 9. The board, its columns and limits (3f-a)

### 9.1 Columns

`board_column` (section 21): each column's name (1 to 40 characters), its place, its category (`not_started`, `in_progress` or `done`) and its limit (1 to 99, or none).
- **2 to 8 columns.** The first is in category `not_started` and the last in `done`; a column of each category exists. Moving an item to a column sets its task's status to the column's category, and to 100% in `done` and 0% in `not_started`, as the Tasks board does now.
- **The defaults**, from the templates: To do «المطلوب» (`not_started`), In progress «قيد التنفيذ» (`in_progress`), In review «قيد المراجعة» (`in_progress`), Done «المنجز» (`done`). Their names are nouns of the work, so the Arabic needs no agreement with the item's gender.
- **Who sets them:** the team lead and the managers, in "Board settings" «إعدادات اللوحة», from the board's "⋯". A column holding items cannot be removed until they are moved; its items are offered a column of the same category to move to.

### 9.2 Limits

A limit is the most items a column should hold at once, a Kanban practice that shows where work piles up (section 25).
- **Soft, as in Jira and Azure Boards.** Moving an item into a full column asks once: "In review already holds 3, its limit. Move it anyway?" «يضم «قيد المراجعة» 3 بنود، وهو حدّه الأقصى. هل تنقله رغم ذلك؟» with "Move it" «نقل» and "Not now" «ليس الآن». Nothing is refused (decision E51).
- **Over its limit,** the column's header reads "Over its limit: 4 of 3" «فوق الحد: 4 من 3» with the amber inner edge, the colour of work held up (`docs/design-system.md` section 14.2); at its limit, "At its limit: 3 of 3" «عند الحد: 3 من 3», neutral; under it, "2 of 3", neutral.
- **The count** includes every item in the column, sub-tasks left out, so a story with three sub-tasks counts once.
- A column over its limit counts in the resources ring (section 17.4), never against a person.

### 9.3 The board

Run → Sprint → Board, the current sprint's items by column, under its answer: "{done} of {total} items are done." «أُنجز {done} من أصل {total بند}.», then a column over its limit, "{column} is over its limit: {count} of {limit}." «{column} فوق الحد: {count} من {limit}.», and what is stuck, as the stand-up's summary says it.
- **A card**, as the Tasks board's card (`docs/design-system.md` section 9): the item's name on up to two lines, then its kind, its estimate, its owner's avatar, and, when it applies, "Stuck" «متعثّر» in amber with its stand-up line one tap away, "Returned" «مُعاد», "Added after the start", "Accepted". Pressing the card opens the item.
- **Moving.** Drag on a pointer; and on every input, the card's "⋯" holds "Move to {column}" «نقل إلى {column}» for each column, so nothing needs dragging. A team member moves their own items; the team lead and the managers move any.
- **The filter bar** of `docs/plan-and-tasks.md` section 4, with Person, Epic, Kind and the switches; Group by: Person «الشخص» or Epic «المحور», as now. A person's row carries no count, so the board never puts a number beside someone's name.
- **The header** of each column: its name, its count and its limit as above.
- **Phone:** one column at a time, chosen from a switch that carries each column's count and its limit, "In review 3/3" «قيد المراجعة · 1 من 3», at the limit «قيد المراجعة · عند الحد: 3 من 3», never «1/3», which reads as a third; it opens on the first `in_progress` column holding anything.
- **Tablet and desktop:** every column side by side, 200 wide or more; beyond the width, the phone's switch.

**Rejected:**
- Hard limits that refuse a move. Work that is truly urgent would be moved outside Almodeer, or the limit removed; a warning keeps it in view.
- Limits counted per person. The limit is the team's agreement about the work, never a measure of one person.
- A board per epic or per person. One team, one board (section 23).

## 10. Ceremonies without meetings (3f-a)

Meetings and minutes come after this step (`docs/prd.md` section 2.5). So the stand-up is an answer each person gives in the app, and the sprint review and the retrospective are records the team keeps. Sprint planning is section 7.2. Each works with no calendar, no Teams and no minutes, and section 10.4 says what steps 3d and 3e connect later.

### 10.1 The stand-up «الوقفة اليومية»

The Scrum Guide 2020 gives the developers a short daily event to inspect progress towards the sprint goal and plan the day, and leaves its format to them (section 25). Almodeer's stand-up is asynchronous: each person answers on their own Today, in under a minute, at a time that suits them (owner's decisions 6 and 9).

**Who is asked.** On each working day of an active sprint, everyone who owns an item in it, done or not, because the whole team plans the day. On the demo on 10 March: Tariq Habib, Dana Yassin, Sami Odeh and Lina Farouk.

**The card, on the person's own Today:** "Your stand-up for today" «وقفتك اليومية لهذا اليوم», counted as one item in their Today ring until answered. It opens over the page, and is the same whether it is answered there or on the sprint's page. It holds:
- each of their unfinished items in the sprint with four words, "Sure", "Likely", "At risk" and "Stuck" «مؤكد، مرجّح، معرّض للخطر، متعثّر». The first three are the one-tap confidence of `docs/commitments.md` section 2: a tap saves a check-in, as everywhere, and "It will miss its day" «سيفوت موعده» follows an item at risk. With every item of theirs done, the card says "Your items in this sprint are done." «أُنجزت بنودك في هذه الدورة.» and asks only for the line below;
- "What would help?" «ما الذي يساعد؟» under an item that is at risk, where it can be left empty, and under one that is stuck, where it is asked for (1 to 500 characters);
- "What will you work on today?" «علامَ ستعمل اليوم؟», one line of up to 280 characters. It may stay empty where they said how sure they are of something, or what is stuck;
- "Save" «حفظ», which waits for a word. A stand-up that says nothing isn't saved and isn't counted as an answer: whoever has nothing for the day presses "Nothing today" «لا شيء اليوم», and that is their answer (1 January 2027).

Saving with an item stuck says "Saved, and thank you for saying so early. It reaches Yousef Karim, the team lead." «حُفظت إجابتك، وشكرًا لقول ذلك مبكرًا. يصل ذلك إلى Yousef Karim، قائد الفريق.», as lowering confidence is thanked (principle 5). The answer can be changed until the project's day ends.

**Recorded for someone else.** The team lead and the managers can record an answer for a person without an account, or as said in a stand-up held in the room: "Record {name}'s answer" «تسجيل إجابة {name}». It reads "as told to {lead}" «كما نُقل إلى {lead}», as a check-in recorded for someone does (`docs/commitments.md` section 2).

**Two people who write one answer.** An answer is saved whole, so it is saved over the one it was written from. When somebody changed that one meanwhile, the second person is told so in the usual words ("Someone changed this meanwhile. It now shows as it is." «غيّر أحدٌ هذا في الأثناء، وهو يظهر الآن كما صار.»), nothing of the first is lost, and what the second typed stays in its field, with the newer words beside it, to be saved over them or left. A field they didn't type in shows the newer answer.

**The summary,** Run → Sprint → Stand-up, for the team lead, the managers and the team members:

| Case | English | Arabic |
|---|---|---|
| No answer in yet | No answer is in yet. {n} answers are still to come. | لم تصل بعد أي إجابة من أصل {n إجابة}. |
| Some answers in | {a} of {n} answers are in. | وصلت {a} من أصل {n إجابة}. |
| Some still to come | {m} answers are still to come. | لم تصل بعد: {m إجابة}. |
| All in | All {n} answers are in. | وصلت الإجابات كلها: {n إجابة}. |
| Items stuck | {s} items are stuck. | متعثّر: {s بند}. |
| Nothing stuck, once an answer is in | Nothing is stuck. | لا شيء متعثّر. |
| No sprint running | The stand-up runs while a sprint is running. | تُعقد الوقفة اليومية أثناء الدورة. |

- Then the answers, stuck items first, each "{name} · {time}" with the person's items, their latest level and the stuck line, then "Today: {line}".
- **Never who has not answered** (D6). The summary shows a count of answers still to come and no list of names, on screen, in any response and in any export. A person's reminder is the card on their own Today, which nobody else sees.
- **"Make it an issue"** «تحويله إلى مشكلة» on a stuck item: for a manager, a confirmed issue in the issue log, owned by the team lead, linked to the item (`affects`); for a team lead who is a team member, a draft issue that a manager confirms, as every register draft is (`docs/spaces-and-registers.md` section 8). Its title is the person's own choice, prefilled "{item} is held up" «{item} متعثّر»; the stuck line is not copied into it, so the person's own words stay in the stand-up.
- **Once.** Where the button was, the issue then stands with its link, "Issue: {title}" «المشكلة: {title}», for whoever reads it in the register; the team lead, who doesn't read a draft, reads "It was made an issue" «حُوِّل إلى مشكلة» until a manager confirms it. Somebody who presses the button on a page that hasn't caught up is told so, and makes no second one. An item with two owners who both call it stuck that day becomes one issue too, and it stands beside both answers. The issue stays when the person changes their answer, and is still the one that stuck item became if they say it is stuck again that day. The next day's stand-up is a new answer, which can become an issue of its own.

**Who reads stand-up answers:** the managers, the team lead and the team members on our side. A vendor's person on the team answers their own and reads their own party's. The sponsor, client representatives, observers and the organisation's leaders read none (decision E55; section 20). The answers hold people's own words about their work, as check-ins do, and the sponsor reads no one else's check-in (E32).

**Phone.** The card is one screen: each item with its four words, what would help under them, the line for the day, Save at the foot.

### 10.2 The sprint review «مراجعة الدورة»

The Scrum Guide 2020 makes the review a working session in which the team shows the sprint's results to the people with a stake in them and the backlog is adjusted (section 25). In Almodeer it is a record the team lead or a manager keeps, whether the review was held in a room or on a call, with no calendar.

`/run/sprint/[number]/review`, offered from the sprint's last day:
- **Held on** «عُقدت في» (default the sprint's last day; a day from the sprint's last day to today, "Choose a day from the sprint's last day to today." «اختر يومًا من آخر أيام الدورة إلى اليوم.») and **who took part** «المشاركون»: people on the project, chosen from a list.
- **What was done** «ما أُنجز», composed by code: the sprint's done items with their estimates, and "{done} of {scope} points done" «أُنجز {done} من {scope نقطة}».
- **The product owner's answers** «إجابات مالك المنتج»: each done item with Accept and Return (section 8.2), for the product owner in the app; for a client's product owner who said so in the room, a manager records it with the evidence "Said in the review" «في مراجعة الدورة» (section 13.4).
- **Feedback** «الملاحظات»: lines of up to 500 characters, each from a person or from no one named, and each with one tap: "Add to the backlog" «إضافة إلى قائمة العمل» (a story at the foot of the backlog, linked to the review); "A request from {party}" «طلب من {party}» (a client request through the scope guard, `docs/spaces-and-registers.md` section 9); or left as noted.
  - **The request is recorded as every request is,** by the code the change log's own page uses: the line as it was said, received on the day the review was held, from the person who said it when they are on that party, with the date the contract gives to answer it and its decision open, so the project manager can answer it.
  - **Only the client's party is offered.** The change log holds what the client asks beyond the contract, and what we ask of the client (`docs/spaces-and-registers.md` section 6.5): its three answers are about the client's contract, its paper goes to the client, and its date comes from the client's contract. A vendor's request would be logged as the client's and answered with the wrong words. What a vendor said goes to the backlog like any other line, when the team takes it on.
- **What comes next** «ما التالي», one line.
- **The sentence:** "Sprint {n}: {done} of {scope} points done; {accepted} items accepted, {returned} returned." «الدورة {n}: أُنجز {done} من {scope نقطة}، وقُبل {accepted بند}، وأُعيد {returned بند}.» When no item is returned, the last part is left out; when none is answered yet, "the product owner has not answered yet" «ولم يُجب مالك المنتج بعد».

**Phone.** One column: the sentence, what was done as rows, each with the product owner's answer, then the feedback with its add field at the foot, within thumb reach.

**Who reads it:** the managers, team members and the sponsor; it holds what was shown and accepted, and no one's confidence. Client and vendor representatives do not read the record in the app; what reaches the client goes through a report the project manager approves (section 17.5), so principle 2 holds. **Who writes it:** the team lead and the managers.

### 10.3 The retrospective «وقفة التحسين»

The Scrum Guide 2020 has the team look at how the sprint went and choose improvements (section 25). The Arabic name says what it is for, an improvement pause, and pairs with the stand-up «الوقفة اليومية».

`/run/sprint/[number]/retrospective`, offered from the sprint's last day:
- **Three lists:** "What helped" «ما ساعدنا», "What held us back" «ما أعاقنا», "What we will try" «ما سنجرّبه». Each note is up to 300 characters, added by the managers, the team lead and the team members.
- **Notes carry no name** for anyone but their author, who sees "Yours" «ملاحظتك» on their own. The database keeps the author so a person can edit or remove their own note, and gives no one else that column (decision E55; section 20). The retrospective is about the work, not about people (principle 5).
- **Closing the loop** with one tap, as D7 asks: a "What we will try" note becomes a task in the next sprint, "Make it a task in Sprint {n}" «تحويلها إلى مهمة في الدورة {n}», with an owner chosen; a "What held us back" or "What we will try" note becomes a draft lesson in the lessons register, "Make it a lesson" «تحويلها إلى درس», which a manager confirms as every draft is. The note shows what it became.
- **Last time's tries.** The next retrospective opens with the previous one's "What we will try" notes and the state of what each became: "Done", "Not done yet" «لم يُنجز بعد».
- **Held on** and the record's author, as the review.
- **The sentence:** "{h} helped, {b} held us back, {t} to try." «ما ساعدنا: {h}، وما أعاقنا: {b}، وما سنجرّبه: {t}.» The counts read as counts, never as a score.

**Phone.** The three lists as one column of grouped rows, each list with its own add field; a note's "⋯" holds what it can become.

**Who reads it:** the managers, the team lead and the team members on our side. Not the sponsor, client or vendor representatives, observers or the organisation's leaders. The client's product owner, when the client takes part, does not read it either: what the team says among itself about how it works stays with the team (decision E55).

### 10.4 What steps 3d and 3e will connect

**Step 3d (meetings).**
- A sprint's planning, review and retrospective show on Today as moments (section 11). From step 3d each has "Hold it as a meeting" «عقدها في اجتماع», which opens step 3d's proposal sheet with the purpose filled ("Sprint 4 review: show the work done and hear feedback." «مراجعة الدورة 4: عرض ما أُنجز والاستماع إلى الملاحظات.») and the invitees proposed: the team, the product owner, and, for a review when the client takes part, the client's people. The proposer confirms as for any meeting (E33 to E36).
- Step 3d adds to `meeting` the sprint and the moment it holds (`sprint_id`, `moment`: `planning`, `review` or `retrospective`), so the moment shows its meeting, and once the meeting is held, the review's or retrospective's "Held on" and "Who took part" are offered from the meeting's date and attendees.
- The stand-up is never proposed as a meeting: it stays an answer per person.

**Step 3e (minutes).**
- Approved minutes of a review meeting feed its record: the minutes' items become feedback lines and backlog items through the minutes' own approval, and an acceptance said in the meeting becomes `item_acceptance` evidence `minutes`, linked to the minutes. Step 3e adds `sprint_review.minutes_id`.
- Minutes of a retrospective meeting are drafted for the team only: step 3e's sharing rule (E38) would send approved minutes to every attendee, which is the team, and they are not shared with the sponsor or a client's party. The record they feed keeps the retrospective's own rule.
- Spoken stand-ups follow step 3e's speech evaluation (D9).

**What this step leaves ready, without building it.**
- Every moment has a stable key, its sprint and its kind, for a meeting to point at.
- Reviews and retrospectives keep `held_on` and the people who took part as person ids, which a meeting's attendees can fill.
- `item_acceptance.evidence` admits `in_app`, `said_in_review`, `email` and `letter`, and holds `minutes` back with the named check `item_acceptance_evidence_3f`, which step 3e widens, as step 3a held back later kinds (`docs/architecture.md` section 3.13).

## 11. The Scrum moments of the rhythm (3f-a)

### 11.1 The moments

The rhythm engine of `docs/second-additions.md` section 2 is not built (see the top of this note). This step computes a sprint's moments from its own rows, in `packages/domain/src/sprintMoments.ts`, each in the engine's shape: a date, a reminder window, a readiness check, a warning with options, a prepared next step and a closing record. When the engine is built, it reads these occurrences instead of computing them again.

| Moment | When | Reminder from | Ready when | Warning, with options | Prepared | Closed by |
|---|---|---|---|---|---|---|
| Planning «تخطيط الدورة» | The next sprint's first day | 2 working days before | The backlog's first items fill the last three sprints' average and are estimated | "{u} of the first items have no estimate" «{u بند} من البنود الأولى بلا تقدير». Options: estimate them, or plan without them | The planning page, with the backlog's first items up to the average chosen | Starting the sprint |
| Stand-up «الوقفة اليومية» | Each working day of an active sprint | That day | – | – | Each person's card | Each answer |
| Review «مراجعة الدورة» | The sprint's last day | That day, when it can be recorded | – | "{left} points left" «المتبقي {left نقطة}», from 1 working day before. Options: move what will not land to the next sprint now, or at the close | The review record, with what was done | The review recorded |
| Retrospective «وقفة التحسين» | The sprint's last day | That day, when it can be recorded | – | – | The retrospective, with last time's tries | The retrospective recorded |
| Close «إغلاق الدورة» | From the sprint's last day | That day | – | – | The close sheet, each unfinished item set for the next sprint; the work goes to the sprint the sheet named, and when that one was cancelled or started meanwhile the close is refused and the sheet reads it again | Closing |
| Release «الإصدار» | Its planned date | 5 working days before, as step 3a's reminders | Its items done | "{left} points not done" «لم يُنجز بعد {left نقطة}» | The delivery sheet (section 8.3) | Delivered |

**A warning is a line beside the thing it is about,** never one of its own, and it doesn't say the day again (`sprintCardWarning`, `releaseNotDoneText`). Planning's and the review's stand under their cards, for whoever runs the sprints, on the project's Today and on All my projects; the review's stands beside its day in "Coming up" until its card comes, and a release's beside its planned date there, for the managers and the team. The options are what the card's own page offers: the planning page has a dash where an item has no estimate, and pressing it gives one; the sprint's page says how much of it is done and the days it has left; the release's page what is left of it.
- **None for a sprint past its last day.** There was to be one, "Sprint {n} ended on {date} and is not closed." Today says it by its card, "A sprint to close" «دورة بانتظار الإغلاق», and the sprint's page in red with the closing as its main action, so a warning would say it a second time.

### 11.2 Where they show

**On Today**, as cards, each counted as one item in the ring while it applies:

| Card | Who | English | Arabic |
|---|---|---|---|
| Choose the approach | Project manager, until chosen | Choose how the work will run. | اختر طريقة العمل. |
| Stand-up | Each person with an item in the active sprint, until answered | Your stand-up for today. | وقفتك اليومية لهذا اليوم. |
| Stand-up summary | Team lead | {a} of {n} answers are in; {s} items are stuck. | وصلت {a} من أصل {n إجابة}، ومتعثّر: {s بند}. |
| Plan the sprint | Team lead, managers, from the planning reminder until the sprint has its goal and work in it | Plan Sprint {n}, which starts on {date}. | خطّط للدورة {n}، التي تبدأ في {date}. |
| Start the sprint | Team lead, managers, from a planned sprint's first day, once no other runs | Start Sprint {n}, planned from {date}. | ابدأ الدورة {n}، المخطَّط لها من {date}. |
| Review and retrospective | Team lead, managers, from the sprint's last day: neither can be recorded before it, and nobody is asked for what can't be done yet | Sprint {n} ends on {date}: record its review and retrospective. | تنتهي الدورة {n} في {date}: سجّل مراجعتها ووقفة التحسين. |
| Close the sprint | Team lead, managers | Close Sprint {n}. | أغلق الدورة {n}. |
| Items to accept | Product owner, ours or the client's | {n} items wait for your acceptance. | بانتظار قبولك: {n بند}. |

"Items to accept" opens the list of them on Today, from its card, from the Next step and from All my projects alike (`/today?accept=open`): a client's product owner is not shown the sprint.

**In "Coming up"** (step 3a), for the managers and the team: "Sprint {n} review" «مراجعة الدورة {n}», "Sprint {n} starts" «بدء الدورة {n}», and each release not yet delivered, by its name, with "Planned delivery" «موعد التسليم المخطَّط», each beside its day (`comingUpMoments`, `SprintDay`).
- **From two weeks before,** as everything there, and not from the moment's reminder: from then on the managers and the team lead have its card. A day that a card of the reader's says isn't said again, and comes back if they put the card off. A release planned for the day its milestone falls on is said once, as the milestone, unless its warning has to be said (section 11.1).
- **For the team** they stand under "Next for you" «التالي لك», below the dates of the reader's own work, or by themselves as "Coming up" where nothing is theirs. Nobody else is given them: the sponsor's page asks for no moment, and a client's product owner reads only the items that wait for their acceptance.

**On the Schedule,** the sprint lane (section 17.1).

### 11.3 What the rhythm engine changes later

When the engine is built (it is not placed in the build order of `docs/prd.md` section 2.5, so it is noted here, not scheduled), a sprint becomes one of its rules, and these moments its occurrences. Nothing in this step's data changes: the sprint's rows are the rule, and the records are the closing records.

**Rejected:**
- Building the rhythm engine's core here. It serves reports, phases, notices and meetings too, which are designed elsewhere; built for sprints alone, it would be designed twice.
- Sprint moments as step 3a's due rules (`due_rule`). A due rule stores how a date follows from a contract's source and is confirmed by a manager; a sprint's dates are the sprint's own, and each sprint would need a rule confirmed.

## 12. Agile charts (3f-a)

Each chart is drawn by `packages/charts`, the same code in the app and in exports (E12), and follows every rule of `docs/design-system.md` section 14.5. Each is computed on read from `item_state` and the sprint and release rows, by `packages/domain/src/agile/` (`burndown.ts`, `velocity.ts`, `releaseForecast.ts`). For every chart here and in section 14, as for the release bars of section 6.2:
- **Loading** is a skeleton shaped like the chart, still under reduced motion.
- **The text equivalent** is its title and a one-sentence summary, and "Show as a list" «عرض كقائمة» opens its values in reading order: each day's points left, each sprint's planned and done, each release's done, scope, planned and likely dates.
- **Right to left.** Time runs right to left in Arabic; bars grow from the start side; upward stays upward.
- **Changes move** from what the reader last saw (`last_seen`), and under reduced motion appear in place with the short cross-fade, the words under the title saying what changed: "{n} more points done since you last looked, on {date}." «أُنجز {n نقطة} إضافية منذ آخر زيارة لك، في {date}.»
- **Every mark opens what is behind it:** a day of the burndown the items done or added that day; a sprint's bar its sprint; a release's dot or bar the release's items.
- **Numerals** follow the person's setting.

### 12.1 Sprint burndown «العمل المتبقي في الدورة»

**Its question:** "Will the sprint land?"
- **What it counts:** at the end of each working day of the sprint, the points of the sprint's items not done (items, when any item has no estimate, section 6.3); and for today, the points not done now.
- **Drawn as:** a line of what is left (`ink`, 2) over the sprint's working days, from the points at the start; a dashed straight line (`ink-muted`, 2, dashed 4 3) from the points at the start to nought at the end of the last day; an addition after the start as a step up on its day, labelled "+{n} added {date}" «+{n} بعد البدء · {date}»; today marked (`link`, 1.5). The axis counts working days, so a weekend is no gap. Values on the line at its start and at today.
- **Colour:** neutral. The straight line is a reference, not a plan anyone made: Scrum work does not burn down evenly, so a line above it is not called "behind" and is not amber. After the sprint's last day, with the sprint not closed and items left, the line past the last day is red, with "Late" «بعد الموعد», because the date has passed.
- **The title** (and Run → Sprint's sentence):

| Case | English | Arabic |
|---|---|---|
| Running | {left} points left with {days} working days to go. | المتبقي {left نقطة}، وأمام الدورة {days يوم عمل}. |
| Running, its last day | {left} points left on the sprint's last day. | المتبقي {left نقطة} في آخر أيام الدورة. |
| Running, nothing left | Every item in the sprint is done, with {days} working days to go. | أُنجزت كل بنود الدورة، وأمامها {days يوم عمل}. |
| Past its last day, not closed | Sprint {n} ended on {date} with {left} points left. | انتهت الدورة {n} في {date}، والمتبقي {left نقطة}. |
| Closed | Sprint {n} closed with {done} of {scope} points done. | أُغلقت الدورة {n} وقد أُنجز {done} من {scope نقطة}. |

  "Points" «نقاط» reads "items" «بنود» when counting items, with `{n بند}`.
- **The line under the title,** in `footnote`, `ink-muted`: "A straight line from the start would leave {ideal} by now. {added} points were added after the start." «ولو سار العمل بخط مستقيم منذ بدايتها لبقي {ideal} حتى الآن. وما أُضيف بعد بدايتها: {added نقطة}.» Its second sentence is left out when nothing was added. The Arabic puts the count after a colon, so the same words serve points and items without a verb agreeing with either.
- **Too little data.** Not started: not drawn, "The burndown starts when the sprint starts." «يبدأ الرسم حين تبدأ الدورة.» No item: "No item in this sprint yet." «لا بند في هذه الدورة بعد.»
- **Text equivalent:** "Sprint {n}: started with {start} points; {added} added on {date}; {left} left on {today}; {days} working days to go."
- **Drawings:** phone, full width by 160, the first day, today and the last day labelled by their dates ("28 Feb", "10 Mar", "11 Mar"), on two rows 8 apart where two would touch; tablet by 200, every day labelled by its date's number, with the month on the first day and on today ("28 Feb", "1", "2" … "10 Mar", "11"), never a weekday's initial, which cannot be read; desktop by 240, every day labelled by its date. On every drawing today's line is labelled "Today" «اليوم» in the link blue, and a closed sprint's line is valued at its close as at its start.
- **On the demo,** Sprint 4 (Sunday 28 February to Thursday 11 March 2027) started with 19 points; a bug of 2 points was added on Wednesday 3 March; at the end of each working day the points left were 19, 19, 14, 16, 13, 13, 9 and 9, and 9 now. The title reads "9 points left with 2 working days to go." «المتبقي 9 نقاط، وأمام الدورة يوما عمل.», and the line under it "A straight line from the start would leave 3.8 by now. 2 points were added after the start." «ولو سار العمل بخط مستقيم منذ بدايتها لبقي 3.8 حتى الآن. وما أُضيف بعد بدايتها: نقطتان.»

### 12.2 Done per sprint «المنجز في كل دورة»

Velocity in Jira's and Scrum's words; the interface says "done per sprint", and explains "velocity" in the chart's help line only, as step 3c names earned value in plain words.
- **What it counts:** for each closed sprint, the points planned at its start and the points done at its close.
- **Drawn as:** two bars per sprint, the last six: planned at the start as an outline in `ink-muted` (1.5), done filled in `ink`, so the two differ by shape and not by shade alone; each labelled with its value, the first sprint's naming its bar, "Planned 16" «المخطَّط 16» and "Done 13" «المنجز 13», a row apart, and on a phone, whose bars are too narrow to name, "Planned · Done" «المخطَّط · المنجز» under the first pair; a reference line (`ink-muted`, 1.5) at the average of the last three closed sprints, labelled "Average of the last three: {avg}" «متوسط آخر ثلاث: {avg}». Neutral: done below planned is not a fault.
- **The title:** "The last three sprints finished {a}, {b} and {c} points: {avg} on average." «أنجزت آخر ثلاث دورات {a} و{b} و{c نقطة}، بمتوسط {avg}.» With one or two closed: "{n} sprints have closed. The average needs three." «أُغلقت {n دورة}. ويحتاج المتوسط إلى ثلاث.» With none: not drawn, "No sprint has closed yet." «لم تُغلَق أي دورة بعد.»
- **Where:** Plan → Backlog → Releases, and beside the sprint planning page (section 7.2).
- **Drawings:** phone, the last three sprints, bars 12 thick; tablet, the last six, 16 thick; desktop, the last six, 16 thick, with each sprint's dates under it.
- **On the demo:** Sprint 1 planned 16 and finished 13; Sprint 2 planned 18 and finished 18; Sprint 3 planned 20 and finished 17. "The last three sprints finished 13, 18 and 17 points: 16 on average."
- It counts the team's work. Nothing in it, or anywhere in Almodeer, is counted by person.

### 12.3 Release progress and forecast «تقدّم الإصدار»

**Its question:** "Will the release land, and when?"

**The forecast,** in `releaseForecast.ts` (decision E52):
1. **Done per sprint:** the average of the points done in the last three closed sprints (items, if any item it counts has no estimate).
2. **What is left:** the points not done in this release and in every release before it in order, because the team works through the backlog in order and earlier releases come first. That holds for a release that was delivered with items still open (section 8.3): they are the team's work until they are done or taken out of it, so delivering it brings no later release's date forward.
3. **Sprints needed:** what is left divided by the average, rounded up.
4. **Counted from the next sprint.** The current sprint's unfinished points are already in what is left, so its remaining days are not counted again. Sprints beyond those planned are laid out back to back at the project's sprint length, on its calendar.
5. **The likely date** «الموعد المتوقَّع» is the last day of the last sprint needed. **The planned date** is the release's own.
6. **Too little data:** before three sprints have closed, no likely date. With an average of nought, no likely date, and the status rule counts it as after the milestone's due date (section 17.3).

**The method in plain words,** under "How this forecast is worked out" «كيف يُحسب هذا التوقّع»:

> **Done per sprint: {avg} points.** The average of the points finished in the last three sprints, {list}.
> **Left: {left} points.** The points not done in {release} and in the releases before it.
> **At that pace,** the {left} points take {k} sprints after this one, so the release is likely done by {likely}. It was planned for {planned}.
> Neither date says how likely it is. Points are the team's own estimates; when work is added to a release, the date moves.

> **المنجز في كل دورة: {avg نقطة}.** متوسط النقاط التي أُنجزت في آخر ثلاث دورات: {list}.
> **المتبقي: {left نقطة}.** النقاط التي لم تُنجَز في «{release}» وفي الإصدارات التي قبله.
> **وبهذه الوتيرة** تحتاج النقاط المتبقية، {left نقطة}، إلى {k دورة} بعد الدورة الحالية، فيُتوقَّع إنجاز الإصدار بحلول {likely}. وكان موعده المخطَّط {planned}.
> ولا يبيّن أيٌّ من الموعدين مدى احتماله. والنقاط تقديرات الفريق نفسه، وإذا أُضيف عمل إلى الإصدار تغيّر الموعد.

**The chart:**
- **Drawn as:** over time, sprint by sprint, the release's scope as a step line (`ink-muted`, 2), the points done as a line (`ink`, 2) to today, and the forecast as a dashed line (`ink-muted`, dashed 4 3) from today to the scope at the likely date; the likely date as an `ink` dot, labelled; the planned date as a tick on the axis, labelled "Planned {date}" «المخطَّط {date}»; the milestone's due date as a reference line (`ink-muted`, 1.5) labelled with its date and clause; today marked.
- **Colour:** when the likely date is after the milestone's due date, the dot and the forecast past the due date are red, with "Likely after its due date" «يُرجَّح بعد موعده». Otherwise neutral.
- **The title:**

| Case | English | Arabic |
|---|---|---|
| Before its due date | {release} is likely done by {likely} at the pace so far, before its due date, {due}. | يُتوقَّع إنجاز «{release}» بحلول {likely} بالوتيرة الحالية، قبل موعده {due}. |
| On its due date | {release} is likely done by {likely} at the pace so far, its due date. | يُتوقَّع إنجاز «{release}» بحلول {likely} بالوتيرة الحالية، وهو موعده. |
| After its due date | {release} is likely done by {likely} at the pace so far, after its due date, {due}. | يُتوقَّع إنجاز «{release}» بحلول {likely} بالوتيرة الحالية، بعد موعده {due}. |
| No milestone | {release} is likely done by {likely} at the pace so far. | يُتوقَّع إنجاز «{release}» بحلول {likely} بالوتيرة الحالية. |
| Too early | Too early to forecast: done per sprint is measured once three sprints have closed. | من السابق لأوانه التوقّع: يُقاس المنجز في كل دورة بعد إغلاق ثلاث دورات. |
| Nothing done | The last three sprints finished nothing, so no date is given. | لم تُنجز آخر ثلاث دورات شيئًا، لذا لا يُعطى موعد. |
| Delivered | {release} was delivered on {date}. | سُلِّم «{release}» في {date}. |

- **The line under the title:** "{done} of {scope} points are done. It was planned for {planned}." «أُنجز {done} من {scope نقطة}. وكان موعده المخطَّط {planned}.»
- **Drawings:** phone, full width by 140, sprint ends as the axis labels, with only the first, today's and the likely sprint named; tablet by 160, every sprint named that has room, those three first; desktop by 200, every sprint named. On every drawing: "Today" «اليوم» over today's line in the link blue; the scope written at the scope line's end ("96 points") and what is done at today ("60"); "Planned {date}" a row under the sprints' names; the due date's words over the plot; and 8 between rows of words, so the likely date's words never crowd the due date's (with no room under the dot, they go over the scope line beside it).
- **On the demo,** on 10 March 2027: done per sprint 16; Release 1 holds 96 points, 60 done (48 in Sprints 1 to 3, 12 so far in Sprint 4), so 36 are left; they take 3 sprints after Sprint 4: Sprints 5, 6 and 7, which ends on Thursday 22 April 2027. Release 1 was planned for Thursday 8 April 2027 and its milestone, First release accepted, is due on Thursday 29 April 2027 (Clause 3.2). Title: "Release 1 is likely done by 22 April 2027 at the pace so far, before its due date, 29 April 2027." Release 2 holds 60 points, none done; with Release 1's 36 before it, 96 are left, which take 6 sprints, Sprints 5 to 10, ending on Thursday 3 June 2027, its planned date; its milestone, Full release accepted, is due on Thursday 1 July 2027 (Clause 3.3).

**Rejected:**
- The best of the last three sprints as the likely date. It assumes the team's best sprint again and again; the average assumes nothing will change, as step 3c's pace does.
- A range from the slowest to the fastest sprint. With three sprints, a range would look like a measure of spread that three numbers cannot give; Phase 4's simulation is the place for chances.
- Counting the current sprint's remaining days. Its unfinished points are already in what is left; counting its days as well would make the forecast earlier on paper than the work allows. The cost is a forecast that can be up to one sprint late (section 23.1).

## 13. The client in agile work (D11) (3f-a)

The owner decided on 7 December 2026 that the client's part in agile work is the project manager's choice per project. With a client, the client's representative can be the product owner, accept stories and releases, and see the backlog items shared with their party; without one, the product owner is on our side and the client accepts at milestone or release level through step 3a's acceptance (`docs/prd.md` section 2.4, item 11; `docs/second-additions.md` decision D11). `docs/prd.md` section 3.2 gains this exception with this note (section 24.1). This section narrows how it is done (decision E53).

### 13.1 The choice

The project's Settings → Way of working → "The client in the sprints" «مشاركة العميل في الدورات», set by the project manager:
- **Our side only** «من جانبنا فقط» (the default). The product owner is a person on our side. The client sees no backlog item and accepts each release through step 3a's acceptance of its milestone (section 8.3). Nothing else changes for the client.
- **The client takes part** «يشارك العميل». The product owner may be one of the client's representatives on the project, with an account. What follows applies only then.

### 13.2 Sharing items with a party

A backlog item reaches another party only when the project manager shares it (principle 2):
- **What can be shared:** an item, an epic (its stories, now and later), or a release (its items, now and later). "Share with {party}" «مشاركة مع {party}» on each, for the project manager only. A share by epic or release covers items added to it afterwards, so the project manager gives the permission once, as D3 lets them give it once for a shared channel. "Stop sharing" «إيقاف المشاركة» ends it.
- **The co-manager** cannot share, because sharing is communication with the client, which stays the project manager's unless delegated (`docs/prd.md` section 3.1).
- **What a shared item shows the party's representatives:** its name, kind, acceptance criteria, column's category in words ("Not started", "In progress", "Done"), sprint name and dates, the sprint's goal, release name, the product owner's answer and reason, and the owner's name, since the team list already shows our side's people to them. **To the client's product owner only,** its estimate, because ordering needs size.
- **What a shared item never shows them:** its notes, comments and files; check-ins of our people (they read their own party's, as now); stand-up answers; the retrospective; the review's record; links to items not shared; history.
- `backlog_share` holds the shares (section 21); `app.shared_backlog(project)` returns a representative exactly the fields above for the items shared with their party, and nothing else.

### 13.3 What the client's product owner does

Their Plan → Backlog holds the items shared with their party, in order, with Releases. They:
- **order the shared items** «ترتيب البنود المشارَكة»: their order moves the shared items among the places those items already hold in the backlog, so an item not shared never moves, and the order of the rest is unchanged (`app.order_shared`);
- **accept or return** done items, with a reason to return (section 8.2);
- **ask for something new** «طلب شيء جديد», up to 4,000 characters, which arrives as a client request in Plan → Scope and quality → Changes, from them, and goes through the scope guard as any client request does (`docs/spaces-and-registers.md` section 9): its decision is open at once, with the date the contract gives to answer it, by the one calculation that dates a request the managers record, and Deputy, when it is set up and the contract has been read, is asked to read it. The date, the rule it is counted by and Deputy's reading are the managers' alone, so Deputy is asked as the project manager and in the language they read. If it is decided in scope, the managers add it to the backlog, shared with their party, with one tap; if it is a change, it follows the change request's path. The client sees their own request with its state in words and the day it was answered: "Being looked at" «قيد الدراسة», "Part of the contract, and comes into the backlog" «ضمن العقد، ويُضاف إلى قائمة العمل», "Added to the backlog" «أُضيف إلى قائمة العمل», "Treated as a change" «عُومل بوصفه تغييرًا». The answer is also among what changed since they last looked. The reason it was decided for is in our own log, and isn't told to them;
- **accept a release** through step 3a's acceptance, as any client representative accepts a milestone.

They do not add an item straight to the backlog, estimate, plan sprints, move cards or read the team's records. The project manager sees every reorder and request in "Since you last looked" (section 17.6) and on Today.

### 13.4 Acceptance said in the room

A client's product owner sometimes accepts a story in the review aloud. A manager may record it, "Record acceptance by {name}" «تسجيل قبول {name}», with the evidence "Said in the review" «في مراجعة الدورة», "By email" «بالبريد الإلكتروني» or "By letter" «بخطاب» and a note, as step 3a records a milestone's acceptance with its evidence. It reads "Accepted by Reem Khatib, as recorded by Layla Haddad" «قُبل · Reem Khatib، بتسجيل Layla Haddad», which puts each name after a noun, so no verb takes a gender from a person. A recorded acceptance never counts as the client's own tap.

### 13.5 Other parties

- **A vendor's representative** can be shared items as a client's can (for work the vendor does), without product-owner rights.
- **Another client representative** of the same party who is not the product owner reads the shared items without estimates.
- **Observers** read no backlog item.

**Rejected:**
- Sharing every item with the client by default when they take part. Items name internal work ("Fix the slow build", "Rework after the review"), and what reaches a client is the project manager's call.
- A client's product owner adding items straight into the backlog. Every new client ask is checked against the contract first (step 3b's scope guard), or scope would grow outside the change log.
- Showing the client's product owner the team's stand-up and retrospective. The Scrum Guide puts the product owner in the team; in a contracted delivery the client's representative is also the other side of the contract, and principle 5 keeps the team's own words with the team.

## 14. Continuous flow (3f-b)

Continuous flow is agile work with no sprints: items are pulled through the board's columns, and limits on the columns keep too much from starting at once (section 25). Kanban's practice measures flow by work in progress, throughput, item age and the time an item takes from start to finish.

### 14.1 What changes

- **The approach:** `agile` with cadence `flow`, named Continuous flow «تدفّق مستمر» (section 5.1). The check `agile_setup_cadence_3fa`, which holds cadence to `sprints` in 3f-a, is replaced by `agile_setup_cadence_3fb`.
- **No sprints.** The backlog is the same; there is no sprint, no planning and no review. The stand-up runs each working day for everyone with an item in a column of category `in_progress`. The retrospective is offered every four weeks from the project's start, or when the team lead starts one; there is one a day, so two who start it at once are in the same one.
- **Run → Flow** «التدفّق»: views Board «اللوحة», Flow over time «التدفّق عبر الزمن», Item age «عمر البنود». Today's stand-up and the retrospectives sit under the Board, for the team, as built: a fourth segment does not fit a 390-wide phone in Arabic (section 3.5).
- **The board** is section 9's, the same columns and limits, showing every item not done, and the done items of the last two weeks.
- **Commitments.** An item in continuous flow has no sprint and so no planned date. It is a commitment once it has an owner and is in a column of category `in_progress`, or has a deadline; it is due on its deadline, and with none it reads "In progress since {date}" «قيد التنفيذ منذ {date}» and is never overdue.
- **Releases** keep their milestones and planned dates. Their forecast is section 14.4.

### 14.2 Flow over time «التدفّق عبر الزمن»

**Its question:** "Is work piling up anywhere?"
- **What it counts:** for each working day of the last eight weeks, how many items were in each column at the day's end, the done column counting every item done since the start of the eight weeks.
- **Drawn as:** one stacked bar per working day, its parts the columns from done at the base upward, what is done full (`ink`), what is in progress an outline (`ink`), what is still to do light (`hair`), with 2 px gaps between parts. This is the cumulative flow diagram, drawn as bars because the visual language draws no filled areas (`docs/design-system.md` section 14.5; decision E60). Each column's name sits at the end of its part on the last bar. A widening part is work piling up in that column.
- **The title:** "{column} has grown from {a} to {b} items in two weeks." «زاد ما في «{column}» من {a} إلى {b} خلال أسبوعين.» naming the column whose count grew most over the last ten working days; with none grown, "No column has grown in two weeks." «لم يزد ما في أي عمود خلال أسبوعين.»
- **Too little data:** fewer than five working days with a move: not drawn, "This chart starts after five working days on which an item moved. 2 so far." «يبدأ هذا الرسم بعد خمسة أيام عمل انتقل فيها بند. ومضى منها يومان.»
- **Drawings:** phone, the last two weeks, bars 8 wide; tablet, the last four weeks; desktop, the last eight weeks. The words a screen reader hears for the picture say how many weeks it shows; the list beside it holds all eight at every width.

### 14.3 Item age «عمر البنود»

**Its question:** "What has been in progress too long?"
- **What it counts:** for each item in a column of category `in_progress`, the working days since it first entered such a column.
- **Drawn as:** one bar per item, oldest first, in `ink`, labelled "{n} working days" «{n يوم عمل}» with its column. Once ten items have finished, a reference line (`ink-muted`, 1.5) at the age by which 85 of every 100 finished items were done, labelled "Most finished items, 85 of every 100, took {d} working days or less." «أُنجز أغلب البنود، 85 من كل 100، في {d يوم عمل} أو أقل.» An item older than that line has its part past it in amber, with "Older than most" «أقدم من أغلب البنود». The 85 is the line Kanban practice commonly uses; it is recorded as decision E60, and the screen says what it means.
- **The title:** "{name} has been in progress for {n} working days, the longest." «البند «{name}» قيد التنفيذ منذ {n يوم عمل}، وهو الأطول.» With nothing in progress: "Nothing is in progress" «لا شيء قيد التنفيذ»
- **Never by person.** Bars are items. Grouping by person is not offered.

### 14.4 The forecast in continuous flow

The same steps as section 12.3, with items finished per week in place of points per sprint (decision E61):
1. **Finished per week:** the average of items finished in each of the last six weeks.
2. **What is left:** the items not done in this release and the releases before it.
3. **Weeks needed:** rounded up, counted from the start of next week.
4. **Too little data:** before four of the last six weeks hold a finished item, no likely date, "Too early to forecast: items finished per week are measured once four weeks have finished items." «من السابق لأوانه التوقّع: يُقاس ما يُنجز أسبوعيًا بعد أربعة أسابيع فيها بنود منجزة.»

**Rejected:**
- A filled-area chart for flow. The visual language draws bars, lines, rings, grids and timelines only, and the bars carry the same counts.
- Classes of service and swimlanes by urgency. They need policies each team sets; a team that needs them can use the board's grouping by epic.

## 15. Converting between approaches (3f-b)

A project can change how its work runs. Converting is a change of view and kind, never a copy: nothing is deleted (`docs/second-additions.md` section 2; decision E59). Only the project manager converts, from the project's Settings → Way of working → *Change* «تغيير»: one panel both chooses a way while nothing in the plan would move and converts once something would, with a preview of every row that changes, as the import's preview does, and one confirmation.

| From → to | What happens |
|---|---|
| Step by step → Mixed | The project manager chooses the phases to run in sprints. In each, every leaf task becomes a backlog item of kind `task`, keeping its name, people, links, history, comments, files and check-ins, with its duration kept as `original_duration`. The phase becomes a block of planned sprints covering its current dates, laid out at the chosen sprint length. Unfinished items are placed in the sprints their planned dates fall in, and items already done in the first. Milestones stay where they are |
| Step by step → Sprints | As above for every phase; then each phase becomes an epic, holding its items |
| Mixed → Sprints | Each step-by-step phase is converted as above |
| Sprints or Mixed → Step by step | Each item becomes a task of kind `task`: its duration is its `original_duration` when it has one, or its sprint's working days; it is placed in its sprint's dates by a "start no earlier than" constraint, which is how an imported task keeps its start. Epics become phases. Sprints, reviews, retrospectives and acceptances are kept, read-only, under "From when the project worked in sprints" «من فترة العمل في دورات» on Run → Tasks. Each sprint that started shows the items that stood in it between its start and its close, and the product owner's answers on what was done in it. Items never in a sprint become tasks of duration 1 under a phase "Not yet scheduled" «لم تُجدوَل بعد», for the managers to plan |
| Sprints ↔ Continuous flow | The sprints end: the active one is closed as in section 7.3 with its unfinished items left on the board; past sprints are kept read-only. Or back: items in progress go into a new first sprint |

- **What never changes:** names, people, comments, files, check-ins, history, links, register entries and their links, decisions, acceptances, documents and contract dates.
- **The status rule** reads the project in its new shape from the next read; the snapshot that records the change records the rule's new version (section 17.3), and "Since you last looked" shows "How the status is set changed on {date}." «تغيّرت طريقة تحديد الحالة في {date}.»
- **Each conversion** is recorded (`approach_change`, append-only), with who, when and how many rows changed, and is shown under the way of working, in *Earlier changes*. It cannot be undone as one change; converting back is another conversion, which restores the step-by-step shape as above.
- **Phone.** The preview is a full page, a list of what changes grouped by phase, with "Change to Mixed" «التغيير إلى “مختلط”» at the foot.
- **A round trip loses nothing that a person entered.** A server test converts Jabal Sahr clinics booking to Mixed and back and finds every name, person, comment, check-in, link and duration as it was.

**Rejected:**
- Undoing a conversion with one tap, as an import is. Between the two, people may have moved items, answered stand-ups and closed sprints; a reverse that dropped their work would break the rule that nothing is deleted.
- Converting by copying the project. Two projects would hold the same contract and commitments.

## 16. Jira import (3f-b)

A project manager often inherits a client's or a previous supplier's Jira project. The import brings its issues into the backlog, through the same preview, apply and undo as the import from Microsoft Project and Excel (`docs/plan-and-tasks.md` section 3.6). It reads a file the manager exports from Jira; Almodeer connects to no Jira (decision E58).

### 16.1 What it reads

- **CSV**, from Jira's issue search, "Export Excel CSV" with all fields or the current fields. Jira writes a field that holds several values, such as Sprint, Fix Version/s or Labels, as the same column heading repeated, one value in each; the importer reads repeated columns as one list, in order. A custom field's heading is "Custom field ({name})", such as "Custom field (Story Points)". UTF-8, with or without a byte-order mark.
- **XML**, from "Export XML", an RSS document of the search results with one `item` per issue, its fields as elements, and custom fields under `customfields`, each with its name and values.
- **Limits:** 10 MB and 2,000 issues, as the other import. The XML reader refuses documents that declare entities, as the Microsoft Project reader does.

What could not be confirmed from Atlassian's public pages about these two formats is listed in section 25: the importer is written against hand-made fixtures, and the first real export from a customer's Jira is its test.

### 16.2 How it maps

| Jira | Almodeer | Notes |
|---|---|---|
| Issue key (WGA-12) | `plan_task.external_key` | Kept, so a second import skips what is already here |
| Summary | Name | Up to 300 characters, as a task |
| Issue Type: Epic, Story, Bug, Task, Sub-task | Kind `epic`, `story`, `bug`, `task`; a sub-task becomes a task under its parent | Any other type is offered as Story or Task in the preview |
| Parent, Parent id, Epic Link | The epic or parent in the outline | By key or by id |
| Status | A column | Matched by name to the board's columns; a status with no column of its name must be matched in the preview before importing is offered |
| Sprint (repeated) | The last value is the issue's current or latest sprint | Every item lands in the backlog, outside any sprint: a CSV or XML export gives sprints' names, not their dates, so a sprint cannot be made from it honestly. The preview lists the sprints found, and each item keeps "In Jira: {sprints}" «في Jira: {sprints}» in its history |
| Fix Version/s | A release | Matched by name; otherwise "Create a release" «إنشاء إصدار» or "Leave without a release" «دون إصدار», chosen in the preview. An item that isn't done doesn't go into a release that is delivered (section 8.3): it comes in without one, and the preview says how many |
| Story Points, Story point estimate | Estimate | Kept as given, 0 to 100 with one decimal; outside that, left out and listed |
| Rank | Backlog order | When present; otherwise the file's order |
| Assignee | Owner | By name or email among the people on the project, as the Microsoft Project import matches people; anyone not found is listed, and their items come in unassigned |
| Description | Notes | As plain text; Jira's formatting marks are removed |
| Issue links, Blocks | A finish-to-start link | "is blocked by" becomes "waits for"; other link types are listed and left out |
| Resolved, for a done issue | The day it was done, in its history | Marked "From Jira" in the history; it does not count in any sprint |
| Due date | Nothing, unless the preview's switch "Bring Jira's due dates in as deadlines" «اعتماد مواعيد Jira مواعيد نهائية» is on | A Jira due date is not a contract's date, and a deadline decides a commitment's due date (`docs/commitments.md` section 1) |
| Comments, attachments, labels, components, priority, time tracking, watchers | Left out, and counted in the preview | Almodeer logs no time (D1). Comments would need authors Almodeer does not have |

### 16.3 The preview and the import

For the managers only (`app.manages_project`), from Plan → Backlog's "⋯": "Import from Jira" «استيراد من Jira».
1. **Choose the file.** CSV or XML, recognised by its content.
2. **The preview:** the file's name; how many issues of each kind; the statuses found, each matched to a column or waiting for a choice; the sprints found; the fix versions found, each matched to a release or waiting for a choice; the people found on the team and those not; the first items as they would sit in the backlog; and what was left out and why, counted: "12 comments, 3 attachments and 40 labels are not brought in." «لا تُستورد: 12 تعليقًا، 3 مرفقات و40 وسمًا.» (Arabic lists join their last part with «و», joined to a number and spaced before a Latin name, as the app joins names) With dates the importer cannot read, it says so with an example and brings the rest in without them.
3. **"Import {n} items"** «استيراد {n بند}»: one change, written as one transaction under the manager's own access, the items at the foot of the backlog in the file's order. One undo takes it all back out, unless someone has changed, commented on or linked to an imported item since, as for the other import.
4. **Again.** A second import of a file holding issues already imported skips them by their key: "24 issues are already here." «موجود هنا بالفعل: 24 بندًا.» In Arabic an issue from Jira is an item «بند», because «مشكلة» names an entry of the issue log (`docs/prd.md` section 5). Changes made in Jira since are not brought in (section 23.1).

The import is recorded in `jira_import` (section 21), as finance's spreadsheet is in `cost_import`: the file, its fingerprint, the choices made and the counts.

**Phone.** The sheet is a full page; the file comes from the phone's files; the matching of statuses and fix versions is a list of rows, each opening its choices as an action sheet; "Import {n} items" sits at the foot.

**Rejected:**
- Reading Jira through its API. It needs the customer's Jira credentials stored in Almodeer, a new outside connection and network host, and a sync that would have to decide whose change wins; owner decision 15 kept integrations out except Microsoft 365.
- Making sprints from the export's sprint names with guessed dates. A sprint's dates drive commitments and charts; a guessed date would be invented.
- Bringing Jira's history in as velocity. A CSV or XML export holds no sprint dates or estimate history, so the chart would show numbers no record supports. Velocity starts with the first sprint closed in Almodeer.

### 16.4 As built (3f-b)

The import is built as this section designs it (`docs/architecture.md` sections 3.14 and 3.14.2). Where the build settled something this section left open, or differs, and why:
- **The history.** Each imported item's first history row is marked as from Jira, and a done issue's row carries the day Jira says it was done, never after the project's day, in no sprint, so no burndown, velocity or sprint record counts it. The item's sheet shows, under "From Jira" «من Jira», when it was imported and under which key, "In Jira: {sprints}" «في Jira: {sprints}» with every sprint the issue was in, in order, and "Done on {date}, from Jira. It counts in no sprint here." Every sprint is kept rather than the last alone, since the last is the one Jira counts the issue in and the earlier ones say it was carried over.
- **Another issue type waits for a choice,** as an unmatched status does: "Import {n} items" is offered once every status has a column, every fix version a release, "Create a release" or "Leave without a release", and every other type Story or Task. A default would be a choice the manager did not make.
- **The undo also stops** while anyone has checked in on, accepted or returned, shared or given a file to an imported item, added a row under one, or used a release the import made, besides a change, a comment or a link: each is someone's work that taking the import back out would lose, and none of them changes the item's version.
- **Epics and sub-tasks.** An epic's status, estimate and fix version are not brought in: its progress, points and release are its items'. A sub-task is not a backlog item, so its estimate and fix version are not brought in either; an estimate left out is listed with its key, as one outside 0 to 100 is. An item with several fix versions keeps the first, and the preview counts them.
- **The empty backlog's sentence** offers "or import from Jira" to the managers, who alone may import; the others who add items read "The backlog is empty. Add the first item." In Arabic it reads «قائمة العمل فارغة. يمكنك إضافة أول بند، أو الاستيراد من Jira.», as the sentence without the import already does, so it addresses no one in a form that guesses their gender.
- **F15** runs on the database made afresh with Wadi Ghaim refill app played again, which is the database as it stood before F14, as the other journeys of this step start.

## 17. How agile work joins the rest (3f-a)

Agile work lives with the Schedule, the commitments, the status rule and the reports, not beside them. Where a method changes for work in sprints, this section says so.

### 17.1 The Schedule

- **The sprint lane.** On a project with sprints, the timeline gains a lane above the phases: each sprint a box with its name and dates, the active one outlined in `link`, closed ones in `ink`, planned ones in `ink-muted`. On a phone, where the timeline is vertical, sprints are rows of their own between the phases. A sprint opens Run → Sprint for it.
- **A phase that runs in sprints** is a block of its planned sprints, scheduled by the engine as one task with links like any other (section 5.3). Its items are listed under it in the grid, each dated by its sprint, and are not scheduled by links. Items not in a sprint are not on the Schedule; a line says how many and links to the backlog.
- **Epics** are summary rows whose dates are their items' first and last sprint days.
- **Releases** show as a mark on the milestone they deliver: "Release 1 · 60 of 96 points" «الإصدار 1 · أُنجز 60 من 96 نقطة». The milestone is planned no earlier than its release's planned date, the end of the last sprint planned for it, so the Schedule, the plan set and the reports plan the handover where the release is planned; its links can still put it later, and a date the project manager fixed on it stands.
- **The engine** (`packages/schedule`) gains one input: for each item in a sprint, a fixed start and finish, the sprint's, which links do not move, as a manually scheduled task keeps its start now. A sprint phase is a task whose duration is its planned sprints' working days. Nothing else in the engine changes.
- **The baseline,** when saved, records each item in a sprint with its sprint's dates, and each release's planned date (`plan_baseline.releases`). Items not in a sprint are not in it.
- **"Move unfinished work to after today"** (UX-40) moves step-by-step work as now and leaves items in sprints where their sprint is: a sprint is a time box, and an item it does not finish moves at the sprint's close. A sprint past its last day and not closed is named in the prompt: "Close Sprint {n} first, so its unfinished items move with it." «أغلق الدورة {n} أولًا، لتنتقل بنودها غير المنجزة معها.»
- **Exports** of the Schedule (PDF and Excel) carry each row's kind, sprint and estimate, and the sprint lane.

### 17.2 Commitments and check-ins

- **An item is a commitment** when it has an owner, is not an epic or a summary, and is in a sprint, or, in continuous flow, is in progress or has a deadline. An item in the backlog, in no sprint, is not yet a commitment: nobody has agreed a date for it.
- **Due:** its deadline when it has one; otherwise its sprint's last day, because planning the sprint is the agreement. When an item is carried over to the next sprint, it is due on that sprint's last day, and the row says "Carried over from Sprint {n}" «مُرحَّل من الدورة {n}», so the move is never silent.
- **Waiting on it:** the owners of the unfinished items linked after it, as now; with none, the product owner, who accepts it; with no product owner, the project manager. Where the product owner is one of the client's own people, they wait only on what is shared with their party, by the item, its epic or its release, because they can neither read nor accept anything else; the project manager waits on the rest.
- **At risk** for the reasons of `docs/commitments.md` section 4, with two changes for items in sprints:
  - an item in a sprint is never "behind": a sprint's work does not move evenly from 0% to 100%, so a share expected by today would call most items behind halfway through a sprint. The burndown answers that question for the sprint as a whole;
  - **Stuck today** «متعثّر اليوم», a new reason: its owner said in today's stand-up that something holds it up. It is amber, as "at risk: an owner said so" is, and like that reason it comes from the owner and never reaches the sponsor (E32). Whoever does not read the stand-up is not told either: a client's or a vendor's people never are. It says that the item is stuck, and never what its owner said of it.
- **Check-ins** are unchanged: the stand-up's confidence buttons save the same check-ins, which every page that reads check-ins reads.
- **Today, Run's work bar and the chains** count items as they count tasks. On a Mixed project, both kinds are in them.
- **The status rule's confidence reason** (`owed_work_at_risk`) counts only commitments owed to a party or carrying a contract date, as now. An item is owed to a party only when a manager marks it so; a release's milestone is owed to the client. So one person's honest answer on a story never moves the sponsor's status (principle 5).

### 17.3 The status rule and the finish forecast

The sponsor's view stays the same under agile work, reading the release's progress against time (`docs/prd.md` section 2.4, item 12). The status rule keeps its reasons and its words (`docs/reports-and-sponsor.md` section 9). What changes is how the likely finish is found when work runs in sprints.

**The likely Schedule.** For a project in Sprints or Mixed, the server works out the key date's likely finish on a Schedule built in memory, as step 3c's moved Schedule is, never changing the plan:
1. Start from the moved Schedule of step 3c (unfinished step-by-step work after today).
2. **Each release's likely date** (section 12.3): a milestone a release delivers is expected no earlier than that date, as a "start no earlier than" in memory.
3. **On a Mixed project,** a phase that runs in sprints lasts at least until the latest likely date of the releases whose items it holds, so the work after it moves with it. A release delivered with items still open (section 8.3) holds its phase until the day that work would be done, as if it had not been delivered, and no longer holds its milestone: delivering a release never moves the likely finish earlier while the same items are open.
4. **The step-by-step pace.** On a Mixed project, step 3c's pace is measured over the step-by-step tasks only, as it is now over work free to go ahead; items in sprints are left out of it, because their pace is the team's points per sprint. Each unfinished step-by-step task's remaining days are divided by that pace and rounded up, and the engine runs again. This is a change from step 3c's method for Step by step, which divides the working days left to the key date by the pace: on a Mixed project part of that span is sprints, which have their own pace, so stretching the whole span would count their delay twice (decision E57).
5. **The likely finish** is the key date's finish on that Schedule. **The earliest** is its finish on the moved Schedule with every release at its planned date.

**When there is too little data.** Before three sprints have closed, releases sit at their planned dates; before step 3c's pace can be measured (E25), step-by-step tasks keep their durations. When neither can be measured, the likely finish is the earliest, and the forecast says "Too early to forecast" with both reasons. A release whose last three sprints finished nothing counts as likely after its milestone's due date, as a pace below 0.2 does in step 3c.

**The rule's version 2.** A rule's change is a new version, shown with its date (`docs/reports-and-sponsor.md` section 9.4). Version 2 applies to projects with sprints or continuous flow; Step by step projects keep version 1, word for word, so the Qamar patient portal's status and its snapshots do not change. Since 31 December 2026 the two are versions 4 and 3: both gained the first status of E185, and what this section says of versions 2 and 1 holds for them (`docs/reports-and-sponsor.md` sections 9.3 and 9.4). Version 2 adds one paragraph to "How this status is set", after the list of statuses:

> **Work in sprints.** A milestone that a release delivers is expected no earlier than the day the release's points left, with those of the releases before it, would be done at the average of the points finished in the last three sprints, counted from the next sprint. A phase that runs in sprints lasts at least until then, and the work after it moves with it.

> **العمل في دورات.** لا يُتوقَّع المَعلَم الذي يسلّمه إصدارٌ قبل اليوم الذي تُنجز فيه النقاط المتبقية من الإصدار، مع نقاط الإصدارات التي قبله، بمتوسط ما أُنجز في آخر ثلاث دورات، بدءًا من الدورة التالية. وتمتد المرحلة التي تُنفَّذ في دورات حتى ذلك اليوم على الأقل، وينتقل معها العمل الذي يليها.

In continuous flow (3f-b), "points finished in the last three sprints" reads "items finished per week over the last six weeks", in the paragraph's flow form.

**The evidence.** `app.status_evidence` gains, for projects with sprints, `sprints` (dates and states), `releases` (planned date, the milestone, the points or items left and done per closed sprint) and each item's sprint and estimate, with no names and no people, in a fixed order so the fingerprint stays stable (section 21).

**The finish forecast** (Project health, "How the finish is worked out") keeps step 3c's two dates and gives no sum of days where the finish follows the releases. Under the date at the pace so far stands a line for each release, "{release} is likely done by {date}, at the average of the last three sprints: {average}." «يُتوقَّع إنجاز «{release}» بحلول {date}، بمتوسط آخر ثلاث دورات: {average}.», and, on a Mixed project, the pace of the work done step by step with what it comes from: "Each step-by-step task left takes its days divided by {pace}, as {done} of the {planned} days of that work planned by today are done." «تستغرق كل مهمة متبقية من العمل خطوة بخطوة أيامها مقسومة على {pace}، إذ أُنجز {done} من أصل {planned} من أيام هذا العمل المخططة حتى اليوم.» Work that has kept to its plan says that instead. What can't be measured yet is counted as planned, and says so with its reason (`finishSteps` in `packages/i18n/src/healthPageWords.ts`). "What both dates rest on" gives the whole method (`forecastMethod`), and so do Plan's own page and "How we know": there too, the pace is that of the step-by-step work, and the work in each release lasts until that release is likely done. While neither can be measured, the reason that stands for the date is the one the project waits for: three closed sprints, four weeks with finished items, or enough step-by-step work due. A report composed then gives the same reason (`agile` in its forecast, `apps/server/src/reports/content.ts`).

**On the demo,** Wadi Ghaim refill app on 10 March 2027: Discovery's two tasks, ten working days, were done as the baseline (saved on Thursday 31 December 2026) planned, so the pace is 1; Release 2, which the Build phase's last sprints hold, is likely done on 3 June 2027, its planned date; so the Build phase ends on 3 June, Rollout's training runs from 6 to 17 June and the rollout from 20 June to 15 July, and Rollout complete is likely on Thursday 15 July 2027, ten working days before its contract date, 29 July 2027 (Clause 3.4). The status is On track, with no reason. Release 1's likely date, 22 April, is after its planned date and before its milestone's due date, so it adds no reason.

**On the slow fixture** (section 22.2), the last three sprints finished 6, 9 and 9 points, 8 on average; 128 points are left across both releases, which take 16 sprints after Sprint 4, ending on Thursday 21 October 2027; the Build phase lasts until then, training runs from 24 October to 4 November and the rollout from 7 November to 2 December, so the likely finish is Thursday 2 December 2027, after the contract date. The fixture is played through the server's routes, so the rule ran at every change: the reason was first recorded on Thursday 25 February 2027, when Sprint 3 closed and three sprints first gave an average (then 132 points were left, which took 17 sprints from Sprint 4, ending on the same 21 October 2027). It needs 10 working days (E24), so it counts from Thursday 11 March 2027. No other reason applies, so on 10 March both screens read On track, the managers see the reason under "Not counting yet" with "Counts from 11 March 2027 if it still holds.", and Layla's Today warns of Off track from 11 March (`docs/reports-and-sponsor.md` section 10). From 11 March both read Off track.

**The sponsor's home** keeps its six blocks. In block 2, a milestone a release delivers shows its release's progress and likely date: "First release accepted · Release 1, 60 of 96 points · likely 22 Apr · due 29 Apr" «قبول الإصدار الأول · الإصدار 1، أُنجز 60 من 96 نقطة · المتوقَّع 22 أبريل · موعده 29 أبريل». Its expected date in the block's title is the likely date, because a release's planned date alone says nothing about where its work stands. The sponsor reads no stand-up, no retrospective and no one's confidence (E32).

**The Today warning** of step 3c runs the rule for the next five working days with the records as they are, as now. A release's forecast moves when items are done or added and when a sprint closes, not with the day alone, so what the warning foresees for work in sprints is, as in step 3c, a reason that has been building up reaching its day, as on the slow fixture.

### 17.4 The health rings

The rings stay the managers' (E30). On a project with sprints, five checks join them; on a Step by step project they hold step 3c's checks only.

| Domain | Check | Amber when | Red when | No data when | Source |
|---|---|---|---|---|---|
| Schedule | Releases likely after their milestone's due date | – | Any | No release tied to a milestone, or fewer than three sprints closed | Section 12.3 |
| Scope | Done items of closed sprints that the product owner has neither accepted nor returned | Any | – | No sprint closed | `item_acceptance` |
| Scope | Items in the active sprint with no acceptance criteria | Any | – | No active sprint | Backlog |
| Resources | Board columns over their limit | Any | – | No column has a limit | Board |
| Governance | Closed sprints with no review or no retrospective recorded | Any | – | No sprint closed | Reviews and retrospectives |

On the demo every new check reads fine, except the scope check of items without criteria, which the fixture leaves with one ("Pay on pick-up or online" has none), so the scope ring reads "1 needs attention".

### 17.5 Reports

The six reports of step 3c gain three blocks on a project with sprints; a Step by step project's reports do not change.

| Block | Figures from | Client | Sponsor | Team | Held by default in |
|---|---|---|---|---|---|
| `sprints`: the sprint ended in the period, or the current one: its goal, points or items done of its scope, items carried over, items accepted and returned, the burndown | Sprints, `item_state`, `item_acceptance` | Yes, for items shared with their party only; the burndown flagged | Yes | Yes | Weekly status; client progress report |
| `releases`: each release not yet delivered: its milestone and due date, points done of scope, planned date, likely date, the release progress chart | Section 12.3 | Yes, for releases tied to that party's milestones; the likely date and the chart's forecast flagged | Yes | Yes | Monthly report; steering committee pack; client progress report |
| `velocity`: done per sprint, the last six | Section 12.2 | Flagged | Yes | Yes | Monthly report |

- **A release's likely date for a client** is flagged, as step 3c flags a milestone's expected date: given beside a contract date, a forecast reads as an admission or a promise. The release block for a client shows its items done of its scope, its planned date and its milestone's due date.
- **A client reads work in sprints by its items, never in points** (27 December 2026): points are the team's own measure of effort. That holds for all three blocks and their charts. A likely date that a manager adds is still the one the project's own forecast gives, so nobody is told two dates for one release.
- **The milestone report** for a milestone a release delivers lists the release's items and which the product owner accepted.
- **Template fields:** `{{sprints}}`, `{{releases}}`, `{{chart.burndown}}`, `{{chart.burnup}}`, `{{chart.velocity}}`. A field whose block the audience leaves out is removed with its paragraph or text box, as now (`docs/reports-and-sponsor.md` section 12.6).
- **The database's checks** on approval learn the three blocks: `app.report_block_keys()` gains them, and `app.approve_outgoing` refuses a client report holding an item not shared with that party (`notForAudience`), an item deleted since (`unknownItem`), or a flagged part not included on purpose (`flaggedNotIncluded`). The items and releases it checks are those of the blocks as the report was last composed (`docs/reports-and-sponsor.md` section 12.3). Sharing in the app (`app.mark_outgoing_sent`) gains no refusal: the blocks hold no budget figure, register entry or change request.
- **Deputy's words** for a report (`draft_report`) may cite the blocks' lines, under step 3c's checks.
- **Custom reports** (E19): the catalogue gains the measures `items_done` and `points_done`, and the dimensions `sprint`, `release`, `epic` and `item_kind`. There is still no person dimension.

### 17.6 Since you last looked

New lines, each composed under the reader's access through `app.changes_since` and the new tables' own rules (`docs/reports-and-sponsor.md` section 13):

| Line | Who gets it |
|---|---|
| Sprint {n} started, with its goal; Sprint {n} closed, with points done of scope | Managers, team members, the sponsor, the product owner |
| An item accepted or returned, with its reason | Managers, the item's owner, the team lead, the product owner; the client's representatives, for items shared with them |
| Items added to the active sprint after its start | Managers, the team lead |
| A release delivered, accepted or its likely date moved past its milestone's due date | Managers, the sponsor; the likely date only for those who read it |
| {name} reordered {n} shared items; {name} asked for something new | Managers |
| An item, epic or release newly shared with their party | The party's representatives |
| What they asked for was answered: it is part of the contract, in the backlog, or treated as a change | The client's product owner who asked |
| A stuck item on the stand-up | The team lead, the managers |
| That the rule that sets the status changed, once, however often it did | Everyone who reads the status |

### 17.7 Readiness and the lifecycle

The stages and the lifecycle track do not change: Starting up, Planning, Delivering, Closing, with Keeping on course beneath. A project's stage is moved by the project manager, as now, whatever its approach. Readiness gains four keys on projects with sprints or flow, each worked out from the records, with no threshold Almodeer chose; a Step by step project's readiness is unchanged.

| Key | Stage | Ready when | Otherwise |
|---|---|---|---|
| A product owner named (`productOwnerNamed`) | Starting up | How the work runs names a product owner | "No product owner is named yet." «لم يُسمَّ مالك المنتج بعد.» |
| How done is judged (`doneDefined`) | Planning | The definition of done has at least one line | "The definition of done is empty." «تعريف الإنجاز فارغ.» |
| The first release estimated (`firstReleaseEstimated`) | Planning | A release exists, and every item in the first is estimated, or the project counts items | "{n} items in {release} have no estimate." «بلا تقدير في «{release}»: {n بند}.» |
| Sprints reviewed and improved (`sprintsReviewed`) | Executing | Every closed sprint has a review and a retrospective recorded | "{n} closed sprints have no review or retrospective." «دورات مغلقة بلا مراجعة أو وقفة تحسين: {n دورة}.» |

`app.readiness_evidence` gains these as counts only (section 21).

### 17.8 The plan set

The Phase 1b plan once called "Schedule", the Schedule baseline (E22), changes on a project with sprints:
- **On a project in Sprints** it is named "Release plan" «خطة الإصدارات». Its sections, composed by code from the records, are the releases with their milestones, planned dates and scope; the sprint length; the definition of done; and the contract's milestones. Approving it saves the baseline, as now, with each release's planned date.
- **On a Mixed project** it keeps its name and gains a "Releases and sprints" «الإصدارات والدورات» section composed the same way.
- The second opinion keeps its checks, and gains one: "A release is planned after its milestone's due date." «موعد الإصدار المخطَّط بعد موعد مَعلَمه.», certain from the records.

### 17.9 Budget, search and the rest

- **Budget.** A budget line counting a phase that runs in sprints earns its budget at the phase's percent complete: its points done of its scope (section 5.3), or its items done of all its items when any of them has no estimate, as section 6.3 counts. On the demo, "Set up the build pipeline" has no estimate, so a line counting Build earns at its 17 of 37 items done, 46%; once the task is estimated it counts points. When work is added to the phase, work done goes down; that is honest, and an honest limit (section 23.1).
- **Search and the command palette.** Items are found as tasks are, with their kind; sprints and releases are results of their own; actions add "Add a story", "Plan the next sprint", "Record the stand-up" and "New project", each offered only to those the server lets do it. Review feedback joins project memory for those who read reviews; retrospective notes do not, because they carry no name and stay with the team.
- **Workload** counts step-by-step tasks in working days, as now. An item in a sprint has a size in points, not in days, and spans its whole sprint, so counting it in days would show everyone over capacity; workload lists it instead beside its owner's bar as "{n} items in Sprint {k}" «في الدورة {k}: {n بند}», with no points and no days, so no person's share of the sprint is weighed against another's.

## 18. What Deputy does

This step adds one Deputy task. Everything else in it, the charts, the forecast, the moments, the summary of the stand-up, the import and the conversion, is code.

| Task | Input | Output | Checked by code | Without Deputy |
|---|---|---|---|---|
| `suggest_approach` (3f-a; subject `project`) | The contract's passages P…, each with its clause; the reading's proposed facts F… of kinds milestone, deliverable, acceptance criterion and payment term, by reference; the four approaches with their lines (section 5.1) | `ApproachOutput`: one approach (`predictive`, `agile`, `hybrid`), and one or two sentences, each written in English and in Arabic and citing one or more passages with a quote, so each manager reads the card in their own language | Each quote is found word for word in its passage, after the normalisation of `docs/architecture.md` section 5.2. Every number and date in a sentence is in a quote it cites. At most two sentences, each at most 40 words. No judging words, no first person, nothing addressed to anyone. A sentence that fails any check in either language is dropped; with none left, nothing is suggested, and the card says so | The card with the passages code finds by its word list, and no suggestion (section 4.4) |

- It runs as a job, as the project manager, once the reading is done, and again only when a new contract or annex is read. It records usage and outcome only, never the text sent or received, and writes its `assistant_action` row with the checked answer and the citations as ids, as every task does.
- **The answer has no approach the project manager must take.** The choice is the project manager's, and the row records whether it matched (section 4.4), which is the measure `docs/prd.md` section 10 asks for: how often a suggestion is accepted.
- In end-to-end tests the answer comes from a hand-written fixture, labelled as such (section 22.2).
- **Not Deputy's work in this step:** writing stories, estimating, ordering the backlog, choosing a sprint's items, summarising a stand-up, a review or a retrospective, and anything about a person. Drafting stories from the contract's deliverables is left out (section 23).

## 19. Who sees what

This follows `docs/prd.md` section 3.2, which gains the rows of section 24.1, and `docs/architecture.md` section 4.1.

| | Project manager | Co-manager | Team lead (a team member) | Team member | Sponsor | Client's product owner (D11) | Client or vendor representative | Observer | Owner, admin, portfolio lead without a project role |
|---|---|---|---|---|---|---|---|---|---|
| New project | Creates, if the organisation allows | Creates, if allowed | Creates, if allowed | Creates, if allowed | Creates, if allowed | Never (a guest) | Never (a guest) | As their organisation role allows | Owners and admins always; portfolio leads if allowed |
| Organisation area | – | – | – | – | – | – | – | – | Owners and admins: all of it; portfolio leads: Projects |
| How the work runs (settings) | Changes | Reads | Reads; edits the definition of done | Reads the product owner, the team lead and the definition of done | Reads, as for team members | Reads the product owner and the definition of done | Never | Never | Never |
| Backlog items | All | All | All; adds, orders, estimates | All, read; adds bugs | All, read | Shared with their party, with estimates; orders them | Shared with their party, without estimates | Never | Never |
| Sharing items with a party | Shares and stops | Reads the shares | Reads the shares | Sees "Shared with {party}" | Sees the same | – | – | – | – |
| Sprints and the board | All; plans, starts, closes | All; plans, starts, closes | All; plans, starts, closes, moves any item | All; moves their own items | All, read | Each shared item's sprint, its dates and goal | The same | Never | Never |
| Board columns and limits | Sets | Sets | Sets | Reads | Reads | The column's category in words | The same | Never | Never |
| Releases | Creates, ties, delivers | Creates and ties | Reads | Reads | Reads | Those holding shared items, with points | Those holding shared items, without points | Never | Never |
| Burndown, done per sprint, release progress | All | All | All | All | All | Release progress for shared releases | The same, in items, without points | Never | Never |
| Stand-up answers | All | All | All; records for others | All on our side; writes their own | **Never** | Never | A vendor's person: their own party's | Never | Never |
| Sprint reviews | All; records | All; records | All; records | Reads | Reads | Never in the app; through an approved report | The same | Never | Never |
| Retrospectives | All; adds notes | All; adds notes | All; adds notes | All; adds notes | **Never** | Never | Never | Never | Never |
| Authors of retrospective notes | Their own | Their own | Their own | Their own | – | – | – | – | – |
| Accepting and returning items | When there is no product owner | Records a client's acceptance with evidence | – | – | – | Accepts and returns | – | – | – |
| Client requests from the backlog | Decides | Records and decides as for any request | – | – | – | Asks, and sees their own requests' state | – | – | – |
| Project templates | Picks when creating; saves the project's outline | Picks when creating; saves the project's outline | Picks when creating | Picks when creating | Picks when creating | – | – | – | Owners and admins read and retire them, and save none of a project they hold no role on |
| Jira import, converting (3f-b) | Both | Jira import | – | – | – | – | – | – | – |

All of this is enforced by row-level security and definer functions and tested for every role (section 20). A product owner on our side reads as their project role reads, plus ordering and accepting. A team lead who is the co-manager or the project manager has what their role already gives.

## 20. Privacy

- **The sponsor reads no stand-up answer and no retrospective,** as from step 3b they read no one else's check-in (E32). A stand-up answer holds a person's own words about their work and their stuck line; a retrospective holds the team's words about how it works. `sponsor.test.ts` is extended to every new table and function the sponsor can reach, and fails if any result holds a stand-up answer, a retrospective note, another person's check-in or a confidence level tied to a person. The sponsor reads the board, the burndown, releases, reviews and the backlog, which hold no one's confidence.
- **The summary of the stand-up names nobody who has not answered** (D6), on screen, in any response the server sends and in any export. It is computed by `app.standup_summary`, which returns the answers given and a count of answers still to come, never the people expected. Each person's reminder is on their own Today, built from their own items.
- **Retrospective notes carry no name.** `retro_note.author_id` has no select grant for the app role; `app.my_retro_notes(retrospective)` returns the caller's own notes' ids, so they can edit or remove them; no other function returns an author. In a small team, wording can still tell who wrote a note (section 23.1).
- **A client or vendor representative reads only what is shared with their party,** through `app.shared_backlog`, which returns the fields of section 13.2 and nothing else: never notes, comments, files, other parties' check-ins, stand-up answers, reviews, retrospectives, history or items not shared. They have no policy on `plan_task`, `sprint`, `release`, `board_column`, `item_state`, `standup_answer`, `sprint_review`, `retrospective` or `retro_note`. Estimates reach only the party's product owner.
- **Sharing is the project manager's alone,** through `app.share_backlog`, recorded with who and when; stopping is the same. The co-manager cannot share.
- **A client's product owner changes only what the functions let them:** the order of shared items among their own places (`app.order_shared`), their own acceptances (`app.accept_item`), and their own requests (`app.client_request`). A direct update of any row is refused.
- **Acceptance is append-only,** and a recorded acceptance names who recorded it; it never counts as the client's own tap.
- **Templates hold no person and no fact.** `project_template` is checked on save: its outline's rows hold only names, kinds, levels, durations and links (`project_template_outline_shape`), and a database test reads every saved template's JSON and finds no person id, email, date, deadline, progress, note, comment, entry or contract text.
- **Creating a project gives nobody else a view of it.** An owner or admin who creates one for a member is not added to it.
- **Nothing ranks or scores a person.** No chart, report, custom report or export counts points, items or answers by person; the board's person rows carry no count; velocity is the team's.
- **The Organisation area shows no project's content** to the organisation's leaders beyond what they read today: the project's row, its team list and its status word.
- **Jira imports (3f-b)** keep the file under its fingerprint, like finance's spreadsheet, readable by the managers only; comments and attachments are not brought in; people not on the team are not created.
- **Deputy** sees the contract's passages and proposed facts only, as the reading does; its job logs no text. Audit rows hold ids, states and versions only.

## 21. The data model

The tables, columns and functions in full are `docs/architecture.md` section 3.14, with the privacy rules in its section 4.1. In short:

**3f-a**, in two migrations (`…_3f_new_projects.sql`, `…_3f_sprints.sql`):

| Table or change | What it holds |
|---|---|
| `organisation.project_creation` | `members` or `listed` (section 4.1) |
| `membership.may_create_projects` | With `listed`, whether the member may create |
| `project` gains `created_by`, `created_from` (a built-in template's key or a template's id), `approach_chosen_at`, `approach_chosen_by` | Who made it and from what; when the approach was chosen |
| `project_template` | An organisation's frozen project structure (section 4.3) |
| `agile_setup` | One row per project in Sprints, Mixed or Continuous flow: cadence, sprint length, estimates, the client's part, the product owner, the team lead, the definition of done |
| `plan_task` gains `kind`, `in_sprints`, `planned_sprints`, `sprint_id`, `release_id`, `estimate`, `backlog_rank`, `board_column_id`, `criteria` | Backlog items as rows of the plan (section 6.1); a phase that runs in sprints (section 5.3) |
| `sprint` | Section 7.1 |
| `release` | Section 8.1 |
| `board_column` | Section 9.1 |
| `item_state` | Append-only: each change of an item's sprint, release, column, status or estimate, with the project's day |
| `item_acceptance` | Append-only: a product owner's accept or return, with evidence |
| `backlog_share` | What the project manager shared with which party |
| `standup_answer` | One per person, sprint and day |
| `standup_issue` | Which stuck item of an answer became which issue, once |
| `sprint_review`, `review_feedback` | Section 10.2 |
| `retrospective`, `retro_note` | Section 10.3 |
| `plan_baseline.releases` | Each release's planned date when a baseline is saved |

Functions: `app.can_create_project`, `app.create_project`, `app.save_project_template`, `app.project_templates`, `app.set_member_role`, `app.remove_member`, `app.set_may_create`, `app.choose_approach`, `app.set_agile_setup`, `app.runs_sprints`, `app.is_product_owner`, `app.save_backlog_item`, `app.order_backlog`, `app.order_shared`, `app.start_sprint`, `app.close_sprint`, `app.move_item`, `app.accept_item`, `app.record_item_acceptance`, `app.share_backlog`, `app.unshare_backlog`, `app.shared_backlog`, `app.client_request`, `app.my_requests`, `app.answer_standup`, `app.standup_summary`, `app.my_retro_notes`, `app.mark_release_delivered`; and `app.status_evidence`, `app.readiness_evidence`, `app.changes_since`, `app.report_block_keys` and `app.approve_outgoing` widened. The job queue gains `suggest_approach`, and `assistant_action_3c` is replaced by `assistant_action_3f`.

**3f-b**, in two migrations, `0055_3f_jira.sql` and `0060_3f_flow_convert.sql`: `agile_setup_cadence_3fb` admits `flow`; `plan_task` gains `external_key` and `original_duration`; `approach_change` (append-only) and `jira_import`; `app.convert_approach` and `app.apply_jira_import`.

**Why these shapes:**
- **Items are plan rows,** so check-ins, comments, links, files, history and commitments need nothing new (`docs/second-additions.md` section 2).
- **History is a table of its own,** written by a trigger, not read from the audit trail: the charts need each item's state on each day, and `audit_event` holds ids and states for the audit, readable directly only by organisation owners and admins (`docs/architecture.md` section 4.1).
- **Sprints and releases are rows,** not rules, because each holds its own dates, goal and records. The rhythm engine, when built, reads them (section 11.3).
- **Product owner and team lead are columns of `agile_setup`,** not project roles, because what a person may read does not change with them.

## 22. Demo data and journeys

### 22.1 The seed

- **The Qamar patient portal stays Step by step** (decision E42). Its seed, its figures and its journeys from steps 3a to 3c do not change, and no sprint word appears on it. Converting it would change every figure step 3c pinned and tested, for no gain: a plan-driven contract shows the step-by-step side well.
- **Wadi Ghaim refill app** is the second project, Mixed, created through the New project route and played through the server's routes by `apps/server/scripts/fixture-wadi-ghaim.ts`, which `pnpm db:seed` runs after the seed and the `sprints` Playwright project runs on a database made afresh: first its history (`scripts/wadi-ghaim.ts`), then its ceremonies (`scripts/wadi-ghaim-ceremonies.ts`). The script calls the server's routes in process, as `apps/server/test` does, with the project's day pinned to each day it plays, so every `item_state` row carries the day it would have had, every status the rule records after a change carries its day, and every chart is drawn from rows the routes wrote. Its people are added through the New project route (`app.add_person`), and those with an account join by accepting an invitation. It is written by us, fictional, and labelled as demo data in its comments.
- **Two accounts are added:** Reem Khatib (`reem@wadi-ghaim.example`), a guest representing Wadi Ghaim Pharmacies, and Lina Farouk (`lina@sarab.example`), a member of Sarab Systems. Lina is a person on the Qamar patient portal with no account, and stays so there: an account links to a project's person only when an invitation to that project is accepted, and the fixture invites Lina to Wadi Ghaim refill app only.

### 22.2 Fixtures

All hand-written, and labelled as such.

**The contract** (`apps/e2e/fixtures/contracts/wadi-ghaim-contract.docx`), a short Word agreement in English between Sarab Systems and Wadi Ghaim Pharmacies, written by us:
- 2.1 "The Agreement starts on 3 January 2027."
- 3.1 "The Supplier shall build each release in two-week iterations, working with the Customer's product owner, who sets the order of the work."
- 3.2 "The first release shall be accepted by 29 April 2027."
- 3.3 "The full release shall be accepted by 1 July 2027."
- 3.4 "The Supplier shall complete the rollout to every branch by 29 July 2027."
- 5.1 "The Customer shall name its product owner within five working days of the start."
- 7.1 "The Customer shall accept a release, or list its defects, within ten working days of its delivery."

**The reading** (`apps/e2e/fixtures/wadi-ghaim-reading.ts`): the facts each clause gives, with their quotes, for Phase 1a's hand-written reading.

**`suggest_approach`** (same file): Mixed, with the two sentences of section 4.4, citing "build each release in two-week iterations, working with the Customer's product owner" (3.1), "The first release shall be accepted by 29 April 2027" (3.2) and "complete the rollout to every branch by 29 July 2027" (3.4). A second answer, for the dropped case, cites clause 3.3 with the quote "accepted by 1 June 2027", which is not in it, and is dropped: "Kept 1, dropped 1".

**The project as played,** day by day:
- **Thursday 31 December 2026.** Layla creates the project through the New project route from the Mixed template, Mixed chosen and the client taking part, with its people. The fixture plays with Deputy off, so the contract's reading, the suggestion and "Add the contract's milestones" are journeys F1, F2 and F5's, on a database of their own; the fixture adds the contract's three milestones to the Schedule as a project manager adds milestones, each with its clause and owed to Wadi Ghaim Pharmacies. How the work runs: sprints of 2 weeks, points, the client takes part, Reem Khatib product owner, Yousef Karim team lead, and the definition of done "Meets its acceptance criteria." and "Reviewed by someone who did not build it." The board's four default columns, In review with a limit of 3. People: Layla Haddad (project manager), Hana Aziz (co-manager), Yousef Karim (team, team lead), Omar Saleh (sponsor), Dana Yassin, Tariq Habib, Sami Odeh (people with no account), Lina Farouk (team), Reem Khatib (client representative) and Bilal Saad, Wadi Ghaim's pharmacy operations lead, with no account.
- **The outline:** Discovery, step by step: "Agree the refill journeys with the pharmacists" (5 days, Dana Yassin), then "Write the first backlog" (5 days, Yousef Karim); Build, a phase that runs in sprints, 10 planned sprints, after Discovery; Rollout, step by step: "Train pharmacy staff" (10 days, Hana Aziz), then "Roll out to the branches" (20 days, Tariq Habib), after Build; and the three milestones, Rollout complete after "Roll out to the branches". Layla approves the Schedule baseline once the releases below are added, which saves the baseline on 31 December 2026 with First release accepted on 8 April and Full release accepted on 3 June 2027, their releases' planned dates.
- **Releases:** Release 1, delivering First release accepted (due 29 April 2027, Clause 3.2), planned for Thursday 8 April 2027 (the end of Sprint 6), 96 points; Release 2, delivering Full release accepted (due 1 July 2027, Clause 3.3), planned for Thursday 3 June 2027 (the end of Sprint 10), 60 points. Four epics: Refill ordering, Pharmacist review, Pick-up and payment (Release 1), Branch tools (Release 2). One task not in any release, not shared and with no estimate: "Set up the build pipeline". Layla shares Release 1 with Wadi Ghaim Pharmacies.
- **Discovery:** both tasks done on time, on Thursday 7 and Thursday 14 January 2027.
- **Sprints,** each from a Sunday to the second Thursday after it, on the project's calendar:

| Sprint | Dates | Planned at the start | Done at the close | Carried over | Review and retrospective |
|---|---|---|---|---|---|
| 1 | 17 to 28 January 2027 | 16 | 13 | One story of 3 points, back to the backlog, then planned into Sprint 2 | Recorded on 28 January; Reem accepts every done story in the app |
| 2 | 31 January to 11 February 2027 | 18 | 18 | None | Recorded on 11 February; all accepted |
| 3 | 14 to 25 February 2027 | 20 | 17 | "Choose a branch for pick-up", 3 points, to Sprint 4 | Recorded on 25 February; all accepted |
| 4 | 28 February to 11 March 2027 | 19 | Running | – | – |

  Each sprint's goal, which Yousef sets at planning: Sprint 1, "A patient signs in, sees their prescriptions and asks for a refill."; Sprint 2, "Pharmacists see, check and answer refill requests."; Sprint 3, "A patient chooses where and when to collect a refill."; Sprint 4, "Reorder in one tap and know when a refill is ready."

- **Sprint 4's items:**

| Item | Kind | Points | Owner | State on 10 March 2027 |
|---|---|---|---|---|
| Reorder a refill from the prescription history | Story | 5 | Tariq Habib | Done on Tuesday 2 March |
| See when a refill is ready | Story | 3 | Dana Yassin | Done on Thursday 4 March |
| Pharmacist approves or queries a refill | Story | 5 | Sami Odeh | In review |
| Choose a branch for pick-up | Story | 3 | Tariq Habib | In progress, carried over from Sprint 3 |
| Pay on pick-up or online | Story, with no acceptance criteria | 2 | Dana Yassin | Done on Monday 8 March |
| Show each branch's opening hours | Story | 1 | Sami Odeh | In progress |
| The refill list shows expired prescriptions | Bug, added on Wednesday 3 March | 2 | Lina Farouk | Done on Monday 8 March |

  So Sprint 4 started with 19 points, holds 21, and has 12 done and 9 left. On 10 March its four done items, "Reorder a refill from the prescription history", "See when a refill is ready", "Pay on pick-up or online" and the bug, wait for Reem's acceptance. In review holds 1 item, so journey F9 fills it to its limit and past it.
- **The slow fixture** (the `slow` variant of `apps/server/scripts/wadi-ghaim.ts`), for the server's status test only: the same project, made the same way under its own name and code, but its first three sprints finished 6, 9 and 9 points, Sprint 4 has 4 done, and no item is answered. Figures in section 17.3.
- **Our side only** (`apps/server/test/backlog.test.ts`): the demo with the client left out of the sprints and Hana Aziz as product owner, set through how the work runs, for the D11 case without the client: Reem reads no backlog item, and accepts Release 1 through step 3a's acceptance only.
- **Jira (3f-b)** (`apps/e2e/fixtures/jira/wadi-ghaim-jira.csv` and `wadi-ghaim-jira.xml`), the same 24 issues of a previous supplier's Jira project, keys WGA-1 to WGA-24: 3 epics (Loyalty points, Reminders, Branch finder), 15 stories, 4 bugs and 2 sub-tasks; statuses To Do, In Progress, In Review, Done and, on one issue, Waiting for client; Sprint written twice on 6 issues ("WGA Sprint 7", "WGA Sprint 8"); fix version 2.1 on 10 issues; one story estimated at 0.5; 2 issues assigned to Nadia Haroun, who is not on the team; one "Blocks" link; Rank on every issue; resolved dates on the done issues; 12 comments, 3 attachments and 40 labels, which are counted and left out. One field is written as a CSV heading in two forms, "Custom field (Story Points)" on the CSV and the field's name under `customfields` in the XML.
- **Continuous flow and converting (3f-b)** use Jabal Sahr clinics booking, step 3c's fixture project (`docs/reports-and-sponsor.md` section 18.2), on a database of their own, so step 3c's journeys never see it converted.

### 22.3 Journeys and tests

End-to-end journeys are numbered F1 to F18, apart from step 3c's C journeys. They are in these files of `apps/e2e/tests/`, each run by the Playwright project named:

| File | Journeys | Project |
|---|---|---|
| `projects.spec.ts` | F1 to F6, and F13 on the Qamar patient portal, with the accessibility of the New project page, the suggestion card, How the work runs and the Organisation area | `projects`, on a fresh database with the demo seed, before the Wadi Ghaim fixture |
| `rituals.spec.ts` | F12, F10, and F11's review and retrospective, with the accessibility of Run → Sprint, the stand-up card and summary, the review, the retrospective and Report → Health | `sprints`, first, on a fresh database with the fixture as played, before any journey changes it |
| `sprints.spec.ts` | F13 on Wadi Ghaim, F7, F8, F9 and F11's close, with the accessibility of Plan → Backlog and its views, a release, Run → Sprint, the board, planning, a past sprint, the client's backlog and the close sheet | `sprints`, second, on a fresh database with the fixture as played; F11's close is last, since it changes the average done per sprint |
| `jira-import.spec.ts` | F14, F15, with the accessibility of the import sheet | `sprints-b`, after `sprints` |
| `flow.spec.ts` | F16, F17 | `flow`, on a fresh database with step 3c's Jabal Sahr fixture |
| `convert.spec.ts` | F18 | `flow` |

The unit test of gate item 7 is in `apps/app/src/shell/navOrder.test.ts`: each person of the demo on each project, with the facts `projects.get` gives them, against section 3.4, for every place the navigation shows. F12's report blocks, the monthly report's Word template with `{{chart.burnup}}` and "Since you last looked" are proved on the same fixture by `apps/server/test/agile-status.test.ts`; the journey in the browser reads the status, the forecast, the charts and the sponsor's home.

| Journey | What it proves |
|---|---|
| **3f-a** | |
| F1, a new project | Layla presses "+" on PROJECTS, picks Mixed, adds the contract fixture, sees the details "From the contract" once the reading fixture is done, adds Hana, Reem and Bilal, and creates the project: code WGR, Layla project manager, landing on Plan → Documents with the reading under way. On Today, "Choose how the work will run" shows Deputy's Mixed with its two sentences; each clause chip opens its passage with the quote highlighted. Layla chooses Mixed; Plan → Backlog appears, and Run → Sprint once Build is marked as running in sprints (section 3.3). The same on a 390-wide phone, where the sheet is a full page with its main action at the foot |
| F2, Deputy off | The same project made with Deputy off: no suggestion; the card lists the passages of clauses 3.1, 3.2, 3.3, 5.1 and 7.1, found by their words ("release" is on the list, so the clauses on accepting releases are found with 3.1 and 5.1); nothing is chosen; the project reads as Step by step until Layla chooses |
| F3, who may create | Maha sets "Only the members listed" and lists Layla. Yousef is offered no "New project" in the sidebar, the rail, the palette or "No projects yet", and a direct call is refused. Salma, a guest, is refused. Maha creates a project naming Layla its project manager, and has no role on it |
| F4, the Organisation area | Faris opens Organisation from the account menu: Members, Projects (Qamar patient portal At risk first, then Wadi Ghaim refill app once created), Templates (step 3c's report templates under Reports) and Settings (the logo). Step 3c's old sheet address opens Templates → Reports. Noura sees Projects only; Layla is offered no Organisation |
| F5, the contract's milestones | Layla confirms the reading's milestone facts; "Add the contract's milestones" previews and adds the three, each with its deadline, clause and party; one undo removes them; with a task on the Schedule, adding again brings the panel that says no work leads to go-live yet, beside what was added and its undo; nothing is linked until "Make go-live wait for: Train the pharmacists" is pressed |
| F6, templates | Layla, the Qamar patient portal's project manager, saves its outline as "Contract delivery, phases" from Project settings, where Yousef, on its team, is offered no such action; Maha finds it under Organisation → Templates; Hana creates a project from it and finds the outline with durations and links, no deadlines, people or progress, and each row's history saying it came from the template |
| F7, the backlog | Yousef adds a story at the top of "Not in a sprint", estimates it at 3 and moves it to the top with the "⋯" menu; Lina adds a bug and is offered no ordering; a direct call by Lina to reorder is refused. The release bars read 60 of 96 and 0 of 60 |
| F8, the client's product owner | Reem sees Release 1's items and not "Set up the build pipeline" or Release 2, with estimates; reorders two shared items and finds the unshared task unmoved in Layla's backlog; asks for "Show the pharmacist's name on the refill"; Layla finds it as a client request in Changes and adds it to the backlog, shared, with one tap; Reem's request reads "Added to the backlog". Direct calls as Reem for a stand-up answer, a retrospective, a comment and an unshared item return nothing |
| F9, the board and its limits | Run → Sprint reads "9 points left with 2 working days to go." over the burndown. On the board Yousef moves "Choose a branch for pick-up" and "Show each branch's opening hours" into In review (3 of 3, "At its limit"), then moves "Reorder a refill from the prescription history" back from Done into it, because the reorder button is missing on a phone: the question, "Move it", and "Over its limit: 4 of 3" with its amber edge; the burndown now reads 14 points left. On a phone the switch reads "In review 4/3" |
| F10, the stand-up | Lina's Today shows "Your stand-up for today"; Lina saves it. Yousef records Tariq's and Sami's answers, Sami's with "Show each branch's opening hours" stuck, "Waiting for the branch hours from Wadi Ghaim."; the summary reads "3 of 4 answers are in. 1 answer is still to come. 1 item is stuck." with no name of who is missing anywhere on the page or in its responses; Yousef makes the stuck item an issue, a draft Layla confirms. Omar's Run → Sprint offers no Stand-up |
| F11, the close, the review and the retrospective | Of Sprint 4's four done items waiting for Reem's acceptance, Reem, signed in, accepts "See when a refill is ready" and the bug, and returns "Pay on pick-up or online" with "The card payment step is missing."; "Reorder a refill from the prescription history" still waits. A feedback line of Sprint 3's review becomes a backlog item. Sprint 3's retrospective holds three notes; Lina sees "Yours" on Lina's own and no name on the others; a "What we will try" note becomes a task in Sprint 4, the next sprint from Sprint 3's, and a "What held us back" note a draft lesson. With the database clock moved to Thursday 11 March 2027, Yousef closes Sprint 4, the unfinished items prepared for Sprint 5; the velocity chart gains its fourth bar |
| F12, status, forecast, reports | Layla and Omar both read On track on Wadi Ghaim; Report → Health's forecast reads "Likely to finish on 15 July 2027 at the pace so far, 10 working days before the contract date, 29 July 2027 (Clause 3.4)." with the releases' lines in its method; "How this status is set" holds version 2's paragraph on Wadi Ghaim and not on the Qamar patient portal. Omar's home lists the Qamar patient portal first and Wadi Ghaim second, and block 2 shows "Release 1, 60 of 96 points · likely 22 Apr · due 29 Apr". Layla drafts a weekly status (the sprint block) and a client progress report for Wadi Ghaim (the releases block, the likely date flagged until included on purpose), and exports the monthly report with a Word template holding `{{chart.burnup}}`. Since you last looked lists Reem's reordering and request for Layla, and the items newly shared for Reem |
| F13, navigation by approach | Signed in as every role on both projects, on phone, tablet and desktop, the sidebar, rail, tab bar, sub-page rows, homes and palette match section 3.4; on the Qamar patient portal no page holds the words "Sprint", "Backlog" or their Arabic |
| **3f-b** | |
| F14, Jira CSV | Layla imports the CSV fixture: the preview of section 16.3, with Waiting for client matched to In progress before "Import 24 items" is offered; Nadia Haroun listed; the 0.5 kept; "12 comments, 3 attachments and 40 labels are not brought in."; 2.1 left without a release. The items land at the foot of the backlog, outside any sprint. Undo removes them; importing again, then again, says "24 issues are already here." |
| F15, Jira XML | On a copy of the database before F14, the XML fixture gives the same items, parents, estimates, links and order |
| F16, continuous flow | Layla converts Jabal Sahr clinics booking to Continuous flow: the preview lists its two tasks becoming items and its milestones staying; Run → Flow shows the board; Flow over time says it shows once five working days hold a move |
| F17, flow charts | With the database clock moved over six working days while Layla moves items, Flow over time draws, its title naming the column that grew; Item age lists each item in progress; the forecast reads "Too early to forecast" |
| F18, converting and back | Jabal Sahr from Step by step to Mixed (its task "Open booking to patients" into a phase that runs in sprints) and back: every name, owner, comment, check-in, link and duration as before; the sprint records kept under "From when the project worked in sprints" |

**Server and database tests:**
- `apps/server/test/new-project.test.ts`: `app.create_project` for each organisation role and both settings; the code made unique; the transaction leaving nothing when any part is refused; an admin naming a project manager holding no role; templates applied; the contract's milestones added from confirmed facts only.
- `apps/server/test/suggest-approach.test.ts`: the task's checks on the fixtures, the dropped case, the word-list passages with Deputy off, and the choice recorded with its match.
- `apps/server/test/backlog.test.ts`, `sprints.test.ts`, `board.test.ts`: ordering, the shared ordering moving only shared items, sprints that would overlap refused, one active sprint, the close with its choices, carry-over marks, limits never refusing, a returned item moving back, `item_state` written by every change and never by a direct insert.
- `apps/server/test/agile-charts.test.ts`: the burndown's day values, the straight line's 3.8, the velocity of 13, 18 and 17, the releases' 22 April and 3 June 2027, the items-count fallback, and the too-little-data cases; the SVG of each chart identical in the app's and an export's drawing.
- `apps/server/test/status.test.ts`, extended: Wadi Ghaim On track with the likely finish of 15 July 2027; the slow fixture's reason first recorded on 25 February 2027, On track with the Today warning on 10 March and Off track from 11 March 2027, read as Layla and as Omar on each working day from 25 February to 15 March, always the same; the Qamar patient portal's snapshots and figures unchanged, at rule version 1; a release's acceptance through step 3a meeting its milestone at once.
- `apps/server/test/standup.test.ts`: answers, records "as told", the summary's count with no names in any response, the stuck item's issue; and `apps/server/test/retrospective.test.ts`: no author returned to anyone but the author.
- `apps/server/test/jira.test.ts` (3f-b): both fixtures, every mapping of section 16.2, the refusals, undo and the second import; `apps/server/test/convert.test.ts` (3f-b): every conversion of section 15, the round trip, and the status after it.
- `packages/domain/src/agile/*.test.ts`, `sprintMoments.test.ts`, `projectTemplates.test.ts`, `packages/documents/src/jira/*.test.ts` (3f-b), `packages/schedule/src/sprints.test.ts` (items fixed to their sprint, a sprint phase as one block, the likely Schedule), and `packages/i18n/src/agileWords.test.ts` for every string of this note in both languages and the plural forms of section 2.
- `packages/db/test/agile.test.ts`, `sponsor.test.ts` and `isolation.test.ts`, extended: section 20 for every new table and function, every role, both organisations.

### 22.4 Checked at build time

The figures in this note are worked out by hand from the fixture as designed. Before the 3f-a gate each is computed again with the code that ships, and this note, its journeys and fixtures are corrected wherever one differs (section 1.1, item 21):
- the sprints' dates on the project's calendar, from Sunday 17 January 2027;
- Sprint 4's burndown: 19, 19, 14, 16, 13, 13, 9 and 9 at the end of each working day, 9 now, and 3.8 on the straight line;
- the velocity of 13, 18 and 17, 16 on average;
- Release 1's 60 of 96 points, 36 left, 3 sprints, 22 April 2027; Release 2's 96 left with Release 1's, 6 sprints, 3 June 2027;
- the likely Schedule: Build to 3 June, training 6 to 17 June, the rollout 20 June to 15 July, Rollout complete on 15 July 2027, 10 working days before 29 July 2027;
- the slow fixture: 8 on average, 128 points left on 10 March (132 on 25 February), 16 sprints to 21 October 2027, Rollout complete likely on 2 December 2027, the reason first recorded on 25 February and counting from 11 March 2027;
- the stand-up's 3 of 4 and 4 of 4;
- the scope ring's one item without criteria;
- Sprint 4's four done items waiting for Reem's acceptance on 10 March;
- a budget line counting Build: 17 of 37 items done, 46%, while "Set up the build pipeline" has no estimate;
- with Deputy off, the passages the word list finds in the contract fixture: clauses 3.1, 3.2, 3.3, 5.1 and 7.1;
- the suggestion's checks on the fixtures: both sentences kept, and "Kept 1, dropped 1" on the dropped case.

The tests of section 22.3 hold these figures, so one that no longer holds fails a test.

**Names.** "Wadi Ghaim refill app", "Wadi Ghaim Pharmacies", "wadi-ghaim.example" and the Jira project's "WGA" are written by us. A web search in English and Arabic on 13 December 2026 found no company, pharmacy or app of those names (section 25); search results are not a register, so before the fixtures are committed each is checked again against public listings of companies, pharmacies and app stores, and renamed if it matches a real one (section 1.1, item 22). The people's names (Reem Khatib, Bilal Saad, Nadia Haroun) are common given and family names, used for fictional people, as the seed's are.

## 23. What is left out, and why

| Left out | Why |
|---|---|
| Several teams on one project, and boards per team | It needs teams as records, capacity split between them and a forecast per team. One team, one board and one active sprint cover a contracted delivery of the size the first customer runs (decision E50) |
| Story points by person, and velocity by person | Principle 5: nothing ranks or scores a person. Velocity is the team's |
| Time logging, hours as estimates, time-tracking fields from Jira | Owner's decision D1 and E8: Almodeer logs no time |
| Deputy drafting stories from the contract's deliverables | Worth doing, and a Deputy task of its own with checks and an evaluation of its own; until it is designed, people write the backlog. Noted for a later step |
| Deputy summarising stand-ups, reviews or retrospectives | Each is a short record people write; a summary of people's own words would put Deputy between them and the reader. The stand-up summary is code, and names nobody missing |
| Meetings for ceremonies, minutes of reviews and retrospectives | Steps 3d and 3e, built last by the owner's order. Section 10.4 says what they connect |
| Spoken stand-ups | After step 3e's speech evaluation (D9) |
| Reminders by push or email | Push needs the store apps; email is Phase 5 (D8). Each reminder is a card on the person's own Today |
| The rhythm engine | Not in the build order; this step's moments are shaped for it (section 11.3) |
| A sync with Jira, or reading Jira through its API | A new outside connection with stored credentials, against owner decision 15; the import is a one-way copy (decision E58) |
| Sprints made from a Jira export, and Jira's velocity history | The exports give sprint names, not dates or estimate history; making them would invent dates (section 16) |
| Azure DevOps, Linear and Microsoft Project agile imports | Microsoft Project's XML import exists for the Schedule. The others were researched for how they model work (section 25), not imported; each is a later importer of the same shape as Jira's, on demand |
| Swimlanes by urgency and classes of service in continuous flow | They need policies each team writes; grouping by epic is offered |
| Probabilistic release forecasts (a date with its chance) | Phase 4's simulation, as for step 3c's finish forecast |
| A client's product owner adding items straight to the backlog | Every new ask from the client goes through the scope guard (section 13.3) |
| Sharing the review record or the retrospective with the client in the app | What reaches the client goes through a report the project manager approves (principle 2); the retrospective stays with the team |
| Billing, sign-in policy and data region in the Organisation area | Billing is in the backlog; the other two need work outside this step (section 4.7) |
| Organisation templates holding register entries, budget lines or people | Templates carry structure, never facts (decision E44) |
| Changing the approach of the Qamar patient portal | Its figures are pinned by step 3c's tests (decision E42) |

### 23.1 Honest limits, for `docs/status.md`

- The release forecast rests on the average of the last three sprints and on the team's own estimates. Things can go worse; work added to a release moves its date.
- It counts from the next sprint, so it can be up to one sprint later than the team will manage.
- Before three sprints have closed there is no release forecast, and a Mixed project's likely finish uses the releases' planned dates until then.
- A Mixed project's likely finish stretches each step-by-step task by the step-by-step pace, where a Step by step project stretches the whole span (step 3c). The two methods differ on purpose and the method text says which applies.
- Points done per sprint follow the items the team marks done. An item left in progress while it is finished makes the sprint look behind.
- A phase that runs in sprints shows a lower percent complete when work is added to it, and so does the budget's work done for it.
- Retrospective notes carry no name, but in a small team wording can still tell who wrote one.
- The stand-up shows how many answers are still to come; in a team of two, that count can tell who.
- A client's product owner orders only the shared items; work we did not share keeps its place, so the client's order is a part of the backlog's order, not all of it.
- The Jira importer is written against hand-made fixtures and Atlassian's public pages, which do not settle every detail of the two formats (section 25); the first real export from a customer's Jira is its real test.
- A Jira import is a copy: changes made in Jira afterwards are not brought in.
- Templates copy structure from the moment they are saved; a project improved afterwards does not change its template.
- The demo calendar holds no holidays, so sprint days around the expected Eid al-Fitr period in March 2027 count as working days, as `docs/living-plans.md` section 16 notes for the Qamar patient portal.

## 24. Other documents, words and decisions

### 24.1 What other documents need to match

- `docs/prd.md` section 2.2: decisions E41 to E62 (section 24.3); section 3.1: the client representative's row gains the backlog items shared with their party; section 3.2: rows for backlog items, sprints and releases, stand-up answers, sprint reviews, retrospectives, sharing items with a party, and project creation, with D11's exception written in; section 5: the words of section 24.2; section 7: step 3f's scope and "Done when", in two parts.
- `docs/architecture.md` sections 3.14 (new), 3.13 (the migrations, 3f before 3d and 3e) and 4.1 (the rules of section 20); section 3.2: the project's new columns; section 5.5: `suggest_approach`.
- `docs/second-additions.md`: the "Delivery approach" and "Agile workflow" rows of section 1 and the step 3f row of section 4 read as this note designs them, with the split into 3f-a and 3f-b; D11's answer points here.
- `docs/design-system.md` section 14.4, when 3f-a is built: the burndown, done per sprint, release progress and release bars; and from 3f-b, flow over time and item age. Section 8.1: Plan → Backlog and Run → Sprint (and Run → Flow) in the sub-page lists. Section 9: the board's column header with its limit.
- `docs/spaces-and-registers.md` section 3.3 and `docs/design-system.md` section 8.1: the sub-pages of section 3.2.
- `docs/reports-and-sponsor.md`: the status rule's version 2 (section 17.3), the three report blocks and their template fields (section 17.5), the five ring checks (section 17.4), and block 2 of the sponsor's home for release milestones.
- `docs/pmi-alignment.md` section 2.3: the approach is chosen at setup from Deputy's suggestion, and what each approach changes is this note's section 5.2.
- `docs/status.md`: the decisions of section 24.3 and the honest limits of section 23.1, in each part's report.
- `docs/deploy-render.md`: the New project screen exists from 3f-a, so a real copy no longer starts unable to create a project.

### 24.2 New words, for `docs/prd.md` section 5

| English | Arabic | Meaning |
|---|---|---|
| How the work runs | طريقة العمل | The project's delivery approach. Replaces "Delivery approach" «نهج التنفيذ» |
| Step by step | خطوة بخطوة | Waterfall: phases and milestones in order (D10) |
| Sprints | دورات قصيرة | Agile, in sprints (D10) |
| Mixed | مختلط | Hybrid: phases outside, sprints inside chosen phases (D10) |
| Continuous flow | تدفّق مستمر | Agile with no sprints, pulled through a board with limits (Kanban) |
| Sprint | دورة (دورات) | A fixed time box of one to four weeks with a goal. Not «سبرنت» |
| Backlog | قائمة العمل | The ordered list of what is still to build |
| Item | بند (بنود) | A story, bug or task in the backlog |
| Epic | محور (محاور) | A large piece of work split into stories |
| Story | قصة (قصص) | A piece of work someone on the client's side would notice |
| Bug | عطل (أعطال) | Something built that does not work as it should |
| Points | نقطة (نقاط) | The team's estimate of an item's size. The glossary keeps «نقطة، نقاط» out of the second opinion; estimates are the one other place the word is used |
| Release | إصدار (إصدارات) | Items handed over together, for a contract milestone |
| Product owner | مالك المنتج | Orders the backlog and accepts finished work (D10) |
| Team lead | قائد الفريق | Keeps the sprints, the board and the team's records (D10) |
| Stand-up | الوقفة اليومية | Each person's short daily answer |
| Stuck | متعثّر | Something holds an item up (D10, for impediment) |
| Sprint review | مراجعة الدورة | The record of what a sprint delivered and the feedback |
| Retrospective | وقفة التحسين | What helped, what held us back, what we will try |
| Definition of done | تعريف الإنجاز | The conditions every item meets to be done |
| Done per sprint | المنجز في كل دورة | Velocity, in plain words |
| Board limit | الحد الأقصى | The most items a column should hold |
| Carried over | مُرحَّل | Moved to the next sprint unfinished |
| Organisation | المؤسسة | The organisation's own pages, outside any project |

`packages/i18n/src/glossary.test.ts` gains «سبرنت» and «ملحمة» among the words it turns down, and lets «نقطة، نقاط» stand in estimate strings only.

### 24.3 Engineering decisions, recorded in `docs/prd.md` section 2.2 and `docs/status.md`

Made under the owner's delegation of 6 December 2026, as E1 to E40 were, on 13 December 2026. The owner can redirect any of them.

| # | Decision | Why |
|---|---|---|
| E41 | Step 3f is built in two parts: 3f-a, new projects and work in sprints; 3f-b, continuous flow, converting and the Jira import, each with its own gate | 3f-a alone lets a project manager create and run a real project; converting and importing write many rows and are safer on a model 3f-a's gate has proved, and flow needs the item history 3f-a starts |
| E42 | The Qamar patient portal stays Step by step; work in sprints is shown on a second project, Wadi Ghaim refill app, created through the New project route and played through the server's routes | Step 3c's figures stay pinned and tested; the second project proves the New project flow and the sprints together |
| E43 | Every member may create a project by default; owners and admins may restrict it to listed members; guests never may; an owner or admin may create a project for a member without joining it | A PMO's project managers start projects without asking; restricting is one switch; creating never gives an admin a view |
| E44 | Templates carry structure, never facts. Built-in templates set the approach and its settings and no task; an organisation's template is a frozen copy of a project's outline, durations and links, made by the project's managers (E62), holding no person, date, deadline, progress, note or entry | Principle 1; a creator never reads the project a template came from |
| E45 | The approach can be chosen after the contract is read; until then the project reads as Step by step. Deputy suggests with at most two sentences citing passages; with Deputy off, code lists passages by a word list and suggests nothing | The suggestion needs the reading; principle 2 leaves the choice to the project manager; nothing is lost by waiting |
| E46 | Words: "How the work runs" «طريقة العمل» replaces «نهج التنفيذ»; Sprints «دورات قصيرة», a sprint «دورة»; Mixed «مختلط»; Step by step «خطوة بخطوة»; Continuous flow «تدفّق مستمر» for agile work with no sprints; backlog «قائمة العمل», epic «محور», story «قصة», bug «عطل», item «بند», retrospective «وقفة التحسين», stand-up «الوقفة اليومية» | D10 gave three English words; «التنفيذ» is the Run space (E11); a project with no sprints cannot be called "Sprints"; plain Arabic over transliteration, as D10 chose "Stuck" |
| E47 | Backlog items are rows of the plan with a kind. An item in a sprint takes its sprint's dates and is not moved by links. A phase that runs in sprints is one block of its planned sprints in the Schedule, lengthened by adding sprints | One record for check-ins, comments, links and commitments; a sprint is a time box, not a chain; the work after a sprint phase schedules before any story exists |
| E48 | Estimates are points or a count of items, per project. A chart, sentence or forecast uses points only when every item it counts has an estimate, otherwise items, and says so | Leaving the unestimated out, or counting them as nought, would make the work look smaller |
| E49 | Product owner and team lead are responsibilities on top of a project role, held in `agile_setup`. The team lead plans, starts and closes sprints, sets columns and limits, moves any item, estimates and records the team's ceremonies; the product owner orders the backlog, writes items' criteria and accepts or returns done items | What a person may read stays set by their role; a team member can lead the team's work without editing the contract's plan |
| E50 | One team, one board and one active sprint per project; sprints of one to four weeks that never overlap; a sprint is cancelled only by the project manager, with a reason | The Scrum Guide's limit of one month or less; several teams are left out; principle 2 for a cancellation |
| E51 | Board limits are soft: moving past a limit asks once and the column says so in amber with words; nothing is refused | As Jira and Azure Boards do; a hard limit pushes urgent work outside the tool |
| E52 | The release forecast: the average of the points done in the last three closed sprints; the points left in the release and those before it; counted from the next sprint; none before three sprints have closed; an average of nought counts as after the milestone's due date. The status rule's version 2, for projects with sprints or flow, adds one paragraph; Step by step projects keep version 1 | The average assumes nothing will change, as step 3c's pace does; three sprints as Linear sizes a cycle from three; counting the current sprint's days again would make the date earlier on paper than the work allows; version 1 kept so step 3c's projects do not change |
| E53 | The client in agile work (D11), narrowed: the project manager alone shares items with a party, by item, epic or release, once for what is added later; a client's product owner sees shared items with estimates, orders them among their own places, accepts and returns them, and asks for new work only as a client request through the scope guard; they never read notes, comments, files, our people's check-ins, stand-ups, reviews or retrospectives | Principle 2: what reaches a client is the project manager's call, given once as D3 gives it for a channel; the scope guard keeps every new ask checked against the contract |
| E54 | The stand-up is an answer each person gives on their own Today, once per working day of a sprint, with the one-tap confidence, a "Stuck" line and a line for the day; the team lead can record answers "as told"; the summary counts answers still to come and names nobody | D6, D9; meetings come after this step |
| E55 | The sponsor reads no stand-up answer and no retrospective; retrospective notes carry no name for anyone but their author; neither is shared with any other party | E32 keeps people's own words about their work from the sponsor; the retrospective is the team's (principle 5) |
| E56 | A client's acceptance of a release goes through step 3a's acceptance of the release's milestone; a product owner's answer on an item is its own append-only record; a manager may record a client's answer said aloud, with its evidence, never as the client's own tap | One acceptance path for anything a contract names; an item's answer is lighter and the product owner's own |
| E57 | On a Mixed project the likely finish stretches each unfinished step-by-step task by the step-by-step pace, measured over step-by-step tasks only, and holds each release's milestone no earlier than its release's likely date; step 3c's method for Step by step projects is unchanged | Stretching the whole span would count the sprints' delay twice, as step 3c avoids counting the design's delay twice |
| E58 | The Jira import is a one-way copy of an uploaded CSV or XML export, with preview, one change and undo; items land in the backlog outside any sprint; Jira's due dates become deadlines only on the manager's choice; comments, attachments, labels and time tracking are left out; nothing is read from Jira's API | No outside connection or stored credentials (owner decision 15); a sprint's dates cannot be made honestly from an export; a Jira due date is not a contract's date |
| E59 | Converting between approaches keeps every row; durations are kept through a round trip; sprint records stay, read-only; a conversion is undone only by converting back; only the project manager converts | Nothing is deleted (`docs/second-additions.md` section 2); people's work between the two would be lost by a one-tap reverse |
| E60 | Flow over time is drawn as one stacked bar per working day, not as filled areas; item age draws a reference line at the age by which 85 of every 100 finished items were done, once ten have finished | The visual language draws no areas; the 85 of 100 line is the one Kanban practice commonly uses, stated on screen in what it means |
| E61 | The forecast in continuous flow: items finished per week, averaged over the last six weeks; none before four of them hold a finished item | Six weeks smooths a single slow week; four with a finish keep a forecast from resting on one or two weeks of work |
| E62 | A project's managers save its outline as a template, from Project settings; owners and admins read and retire saved templates in Organisation → Templates. Decided by the product lead on 13 December 2026, after the review of 3f-a | An owner or admin with no role on a project reads its row and status only; letting them copy its outline gave its content to people with no role on it. Offering a project's outline across the organisation is for those who run it to decide |

## 25. Research, and what could not be confirmed

Written in our own words; nothing is quoted from the sources. The web was searched on 13 December 2026. The pages of scrumguides.org and scrum.org could not be opened from this session (their hosts are outside the session's network), so their content comes from search results and from the guide's well-known text, and is marked so.

**Scrum (the Scrum Guide 2020, scrumguides.org; changes summarised at scrum.org's "Scrum Guide 2020 Updates").** The guide names three accountabilities rather than roles: the product owner, the Scrum Master and the developers, one team with no sub-teams. A sprint is a fixed length of one month or less, and the next starts when one ends. Its events are sprint planning (why, what and how: the 2020 version added the "why", the sprint goal), a daily event of fifteen minutes for the developers whose format the team chooses, the sprint review, a working session with stakeholders rather than a presentation, and the retrospective. Each artifact has a commitment: the product goal for the product backlog, the sprint goal for the sprint backlog, and the definition of done for the increment. An item that does not meet the definition of done returns to the product backlog. Only the product owner can cancel a sprint, when its goal is obsolete. The guide mentions burn-downs, burn-ups and cumulative flow as practices for forecasting, without requiring them, and does not mention story points or velocity. *Confirmed from search results:* the accountabilities, the product goal and the three commitments, the "why" topic of planning, self-managing teams, the fifteen-minute daily event and the four-hour and three-hour caps on the review and retrospective of a one-month sprint. *Not confirmed by opening the guide in this session:* the wording on cancelling, on returning unfinished items and on forecasting practices; they follow the guide as published and are rechecked against scrumguides.org when it can be opened.

**Kanban (kanbanguides.org; Scrum.org's Kanban Guide for Scrum Teams; ProKanban's pocket guide).** Kanban visualises the workflow, limits work in progress, and measures flow by work in progress, throughput, work item age and cycle time; Little's Law ties the first three. *Not confirmed:* the guides' exact definition of when work starts and finishes, which varies between sources; Almodeer counts from an item's first entry into an in-progress column to its entry into the done column.

**PMBOK Guide, Eighth Edition (pmi.org; its second printing's errata; `docs/pmi-alignment.md`).** The guide treats the development approach as a choice tailored to the project: predictive, where scope, time and cost are set early and changes are controlled; adaptive, where the work is refined in short cycles with feedback; and hybrid, a mix. Its table of contents places phases, development approaches, the considerations for choosing one and the delivery cadence in one section. The errata show it handling scope differently for adaptive work, through a backlog rather than a change log. *Not confirmed:* its full text on hybrid configurations and the factors for choosing an approach (secondary sources only), so Almodeer's suggestion cites the contract, never the guide.

**Jira (Atlassian's documentation: "Configure columns", "Analyze team reports", "Export search results", "Export over 10,000 work items in Jira Cloud"; community pages).** Epics, stories, bugs, tasks and sub-tasks are issue types; an epic parents its stories ("Parent", formerly "Epic Link"); sprints hold issues; a release is a version, set on an issue as its fix version; story points are a custom field (company-managed projects use "Story Points", team-managed "Story point estimate"). A board's columns map statuses, and a column constraint sets a minimum and maximum count, which changes the column's colour when broken and does not stop a move. Reports include the burndown, the burnup, velocity, the sprint report, cumulative flow, the version report and the release and epic burndowns. CSV export comes as current fields or all fields, up to 10,000 issues in Cloud, with custom fields headed "Custom field ({name})". *Not confirmed from Atlassian's own pages:* that a field with several values is written as repeated columns with the same heading (seen in community pages, and the importer reads it either way); the date format of exported dates, which follows the exporting person's settings; the exact element names of the XML export's custom fields; and whether a CSV export always includes Rank. The XML export is documented as an RSS feed of the search results, whose fields can be limited by the URL; Atlassian notes its format changes between versions. The importer is written against hand-made fixtures and checked on a customer's real export before it is called finished.

**Azure DevOps Boards (Microsoft Learn: "Set work in progress limits", "Kanban overview", "Choose a process").** The processes name the requirement level differently: user story (Agile), product backlog item (Scrum), issue (Basic), with epics and features above. Sprints are iteration paths. Column limits are soft and shown beside the count; a column can be split into doing and done, and carry its own definition of done. *Not confirmed in this research:* the estimate fields by process (story points, effort, size) and how releases are modelled; Almodeer imports nothing from Azure DevOps in this step.

**Linear (linear.app docs: "Use cycles", "Cycle graph"; its changelog).** Linear's sprints are cycles, scheduled automatically; open issues roll over to the next cycle; capacity is the velocity of the last three completed cycles; estimates use a linear, exponential, Fibonacci or T-shirt scale; the cycle graph can count unestimated issues in scope. Almodeer's three-sprint average follows the same reasoning. *Not confirmed by opening the pages:* the details beyond the search results.

**Microsoft Project (Microsoft Support: "Use task boards in Microsoft Project Online Desktop Client", "Plan a project in sprints in Project for the web").** Task boards and sprints sit over the same tasks as the Gantt view, so one project can be run step by step and in sprints at once, which is Almodeer's Mixed approach; a task shows on the boards when its "Show on board" is on. *Not confirmed:* which plans include these features today (sources differ on the subscription and desktop versions).

**Names.** Web searches for "Wadi Ghaim" with pharmacy and company, in English and in Arabic («وادي غيم»), found no match on 13 December 2026. Search results are not a company register, so the check is repeated before the fixtures are committed (section 22.4).

**Sources:**
- Scrum Guide 2020: https://scrumguides.org/scrum-guide.html and https://scrumguides.org/docs/scrumguide/v2020/2020-Scrum-Guide-US.pdf; Scrum Guide 2020 updates: https://www.scrum.org/scrum-guide-2020; revisions: https://scrumguides.org/revisions.html
- Kanban Guide: https://kanbanguides.org/english/; Kanban Guide for Scrum Teams: https://www.scrum.org/resources/online-kanban-guide-scrum-teams; flow metrics: https://prokanban.org/blog/https-prokanban-org-blog-the-kanban-pocket-guide-chapter-6-the-basic-metrics-of-flow
- PMBOK Guide: https://www.pmi.org/pmbok-guide-standards/foundational/PMBOK; errata, second printing: https://www.pmi.org/-/media/pmi/documents/public/pdf/pmbok-standards/pg8-errata---second-printing.pdf
- Jira: https://support.atlassian.com/jira-software-cloud/docs/configure-columns/; https://confluence.atlassian.com/jirasoftwareserver/analyze-team-reports-938845207.html; https://support.atlassian.com/jira-software-cloud/docs/export-search-results/; https://support.atlassian.com/jira/kb/export-over-10-000-work-items-in-jira-cloud/; https://confluence.atlassian.com/display/JIRA062/Displaying+Search+Results+in+XML
- Azure DevOps: https://learn.microsoft.com/en-us/azure/devops/boards/boards/kanban-overview; https://learn.microsoft.com/en-us/azure/devops/boards/work-items/guidance/choose-process; https://learn.microsoft.com/en-us/previous-versions/azure/devops/boards/boards/wip-limits
- Linear: https://linear.app/docs/use-cycles; https://linear.app/docs/cycle-graph; https://linear.app/changelog/2019-07-04-cycles
- Microsoft Project: https://support.microsoft.com/en-US/project/use-task-boards-in-microsoft-project-online-desktop-client; https://support.microsoft.com/en-us/project/plan-a-project-in-sprints-in-project-for-the-web
