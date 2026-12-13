# Delivery approach and agile work (step 3f)

`docs/prd.md` section 7 sets step 3f and its "Done when". This note designs the build. It covers what the owner's second additions ask of new projects, the delivery approach and agile work (`docs/second-additions.md`: the "Delivery approach" and "Agile workflow" rows of section 1, section 2, row 6 of section 4, and decisions D6, D7, D10 and D11), the owner's decisions of 7 December 2026 (`docs/prd.md` section 2.4, items 6, 7, 10, 11 and 12) and the owner's build order of 13 December 2026 (`docs/prd.md` section 2.5), which brings the New project and Organisation area (UX-42) into this step and puts meetings and minutes after it. Section 24.3 lists what this note decided where those left it open, as E41 to E61; `docs/prd.md` section 2.2 records each of them.

Steps 3a to 3c are built. This step lets a project manager create a real project from a contract, choose how its work will run, and run work in sprints inside Almodeer: a backlog of epics, stories and bugs, sprints and releases tied to the contract's milestones, a board with columns and limits, the stand-up, the sprint review and the retrospective as records, and the charts that answer "Will the sprint land?" and "Will the release land?". The tables, functions and privacy rules are in `docs/architecture.md` sections 3.14 and 4.1, and this note follows them (section 24.2). The visuals are drawn as `docs/design-system.md` section 14 sets.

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
| **3f-a. New projects and work in sprints** | The New project sheet, built-in and organisation templates, the suggested approach, parties and people, the Organisation area; the approach and how navigation follows it; Mixed projects; the backlog, epics, stories and bugs; sprints, the board with its columns and limits, releases tied to milestones; the stand-up, sprint planning, the sprint review and the retrospective; the sprint burndown, velocity and the release progress chart; the client in agile work (D11); the Scrum moments; how all of this joins the Schedule, commitments, the status rule, the forecast, the rings, reports, "Since you last looked" and readiness | A project manager can create a real project from a contract and run it in sprints or mixed, end to end. This is what makes the product useful for a real project now, as the owner asked |
| **3f-b. Continuous flow, converting and Jira** | Continuous flow (Kanban) as a way of running agile work, flow over time and item age; converting a project from one approach to another; importing from Jira's CSV and XML exports | Each rests on 3f-a's model and is safer once 3f-a's gate has proved it. Continuous flow needs the item history 3f-a starts recording. Converting and importing write many rows at once, so they must meet a model that is settled. None of them is needed to create and run a project in sprints |

Where this note says "this step", it means both parts. Each section heading names its part where it holds only one.

## 1. Done when

Checked on the seeded demo, with today pinned to Wednesday 10 March 2027 and Deputy answering from hand-written fixtures. Where an item says so, a server test moves the pinned date. The Qamar patient portal stays a step-by-step project: its figures from steps 3a to 3c do not change. The work in sprints is shown on a second project, Wadi Ghaim refill app, which journey F1 creates through the New project sheet and whose history the fixture plays through the server's routes (section 22.2).

### 1.1 Gate 3f-a: new projects and work in sprints

1. **A project from nothing.** Layla Haddad, a member of Sarab Systems, presses "New project" beside the projects list. In three steps they add the Wadi Ghaim contract fixture, confirm the details the reading fills in (name, client, start 3 January 2027, contract date 29 July 2027), and add Hana Aziz as co-manager and Reem Khatib of Wadi Ghaim Pharmacies as the client's representative. The project is created with the code WGR, Layla as its project manager, and lands on Plan → Documents with the reading under way. It works the same on a 390-wide phone, a tablet and a desktop (section 4.2).
2. **The suggested approach.** With Deputy on, once the reading is done, Layla's Today shows "Choose how the work will run" with Deputy's suggestion, Mixed, in two sentences, each citing a clause of the contract whose quote is found word for word (clauses 3.1 and 3.4). A fixture answer whose quote is not in its passage is dropped, and the card says "Kept 1, dropped 1" on that fixture. Layla chooses Mixed. Until then the project shows no sprint page. With Deputy off, no approach is suggested: the card lists the passages that bear on how the work runs, found by code, and nothing is chosen for Layla (section 4.4).
3. **Who may create a project.** By default every member may. Maha Qasim, the admin, switches Organisation → Settings to "Only the members listed". Yousef Karim, who is not listed, is offered no "New project" anywhere, and a direct call to create one is refused. A guest is always refused. Maha creates a project as an admin, names Layla its project manager, and holds no role on it (section 4.1).
4. **The Organisation area.** Faris Nasser, the owner, and Maha reach Organisation from the account menu and the command palette, with Members, Projects, Templates and Settings. Report templates and the logo, which step 3c put in the Organisation settings sheet, are under Templates and Settings, and the sheet's old address opens them. Noura Al-Faisal, the portfolio lead, is offered Projects only. Layla, a member, is offered no Organisation area (section 4.7).
5. **Templates.** The New project sheet offers the built-in templates Step by step, Sprints and Mixed (section 4.3). Maha saves the Qamar patient portal's outline as an organisation template. A database test reads the saved template and finds phases, tasks, milestones, durations and links, and no person, date, deadline, progress, note, comment, register entry or contract text. A project made from it opens with that outline, starting on its own start date.
6. **The contract's milestones.** Once Layla has confirmed the reading's milestone facts, Plan → Schedule offers "Add the contract's milestones", which adds First release accepted (due 29 April 2027, Clause 3.2), Full release accepted (due 1 July 2027, Clause 3.3) and Rollout complete (due 29 July 2027, Clause 3.4), each owed to Wadi Ghaim Pharmacies. A milestone fact not yet confirmed is not offered (section 4.6).
7. **Navigation follows the approach.** On the Qamar patient portal no role is offered Backlog, Sprint or any sprint word. On Wadi Ghaim refill app the managers, Yousef and Omar Saleh, the sponsor, are offered Plan → Backlog and Run → Sprint, as section 3 sets for each role. A test signs in as each role on each project and compares the sidebar, the rail, the tab bar, the sub-page rows, each space's home and the command palette with the table in section 3.4.
8. **The backlog.** Plan → Backlog lists Wadi Ghaim's items in their order, with their epic, estimate, sprint and release. Yousef, the team lead, adds a story, estimates it and moves it up. Lina Farouk, a team member who is not the team lead (the fixture gives Lina an account on this project only), is offered no control to reorder, and a direct call is refused. On a phone each item's "⋯" menu holds Move up, Move down and Move to the top, so nothing needs dragging (section 6).
9. **The sprint and its board.** Run → Sprint opens on Sprint 4, titled "9 points left with 2 working days to go.", with the burndown beneath. The board's columns are To do, In progress, In review (limit 3) and Done. Moving a fourth item into In review asks once, "In review already holds 3, its limit. Move it anyway?", and the column then reads "Over its limit: 4 of 3" with an amber edge. Nothing is refused (sections 7 and 9).
10. **The charts.** On the fixture, the velocity chart reads "The last three sprints finished 13, 18 and 17 points: 16 on average." Release 1 reads 60 of 96 points done, likely done by Thursday 22 April 2027, planned for Thursday 8 April 2027, against its milestone's contract date of 29 April 2027 (Clause 3.2). Release 2 is likely done by Thursday 3 June 2027, as planned. A server test compares the SVG `packages/charts` gives the app with the one in an exported report, for the burndown, the velocity chart and the release chart (section 12).
11. **Closing the sprint.** With the date moved to Thursday 11 March 2027, Yousef closes Sprint 4. Each unfinished item is prepared for Sprint 5, and Yousef can send any of them back to the backlog instead; one tap closes the sprint. The burndown is kept as it stood at the close, and the velocity chart gains a fourth bar (section 7.3).
12. **The stand-up.** On 10 March, during Sprint 4, Lina answers on Lina's own Today, and Yousef records Tariq Habib's and Sami Odeh's answers, each "as told to Yousef Karim". Yousef's summary then reads "3 of 4 answers are in. 1 answer is still to come. 1 item is stuck." and never names who has not answered. Once Yousef records Dana Yassin's answer, it reads "All 4 answers are in. 1 item is stuck." Each person's reminder is the card on their own Today. `sponsor.test.ts` finds no stand-up answer in any response made as Omar (section 10.1).
13. **Review and retrospective without a meeting.** On 11 March Yousef records Sprint 4's review: who was there, what was shown, and the feedback. Reem accepts three stories in the app and returns one with a reason. A line of feedback becomes a backlog item with one tap. In the retrospective, notes carry no name for anyone but their author; a "We will try" note becomes a task in Sprint 5 with one tap, and a "Held us back" note becomes a draft lesson (sections 10.2 and 10.3).
14. **The client in agile work (D11).** Layla shares Release 1 with Wadi Ghaim Pharmacies. Reem, the client's product owner, then sees only the items in Release 1, with their estimates, reorders them, and asks for something new, which arrives in Plan → Scope and quality → Changes as a client request. Reem reads no check-in, comment, note, stand-up answer, retrospective or unshared item, on screen or by a direct call. Salma Rahman, Qamar's representative, sees nothing of Wadi Ghaim refill app. On a fixture project with the client left out of the agile work, the product owner is on our side and the client accepts at release level through step 3a's acceptance (section 13).
15. **Accepting a release.** On a server test, Layla marks Release 1 delivered, which records step 3a's delivery on First release accepted; Reem accepts it in the app; the milestone counts as met for the status rule at once (section 8.3).
16. **Status and forecast.** Wadi Ghaim refill app reads On track for Layla and for Omar, the same. Its finish forecast reads "Likely to finish on 15 July 2027, 10 working days before the contract date, 29 July 2027 (Clause 3.4)." "How this status is set" shows the rule's version 2, with its paragraph on work in sprints, on Wadi Ghaim, and version 1, unchanged, on the Qamar patient portal. On the slow fixture of section 22.2, the likely finish moves to Thursday 2 December 2027: both screens read At risk until Tuesday 23 March 2027, with the reason under "Not counting yet" for the managers, and Off track from Wednesday 24 March 2027 (section 17.3).
17. **The rings.** Each of the five checks section 17.4 adds fires on a fixture that has the gap and stays silent on one that does not. On the Qamar patient portal the rings hold the same checks as in step 3c.
18. **Reports.** On Wadi Ghaim, the weekly status holds the sprint block; the monthly report holds the releases and velocity blocks; the client progress report for Wadi Ghaim Pharmacies holds the releases shared with them, with no likely date unless Layla includes it on purpose, which is flagged first (section 17.5). A Word template using `{{chart.burnup}}` fills correctly.
19. **Since you last looked** lists a sprint started and closed, an item accepted or returned, and, for the managers, Reem's reordering and request; Reem's lists the items newly shared with Wadi Ghaim (section 17.6).
20. **Readiness.** On Wadi Ghaim, the four keys section 17.7 adds are checked from the records. On the Qamar patient portal readiness is unchanged.
21. **Figures worked out again.** Once the branch is built, every figure listed in section 22.4 is computed again with the code that ships, and this note, its journeys and its fixtures are corrected wherever one differs.
22. **Fictional names checked.** Before their fixtures are committed, "Wadi Ghaim refill app", "Wadi Ghaim Pharmacies" and "wadi-ghaim.example" are checked against public listings of companies, pharmacies and app stores, and renamed if any matches a real organisation or product (section 22.4).

### 1.2 Gate 3f-b: continuous flow, converting and Jira

23. **Jira CSV.** Layla imports the hand-made Jira CSV fixture into Wadi Ghaim's backlog. The preview finds 24 issues: 3 epics, 15 stories, 4 bugs and 2 sub-tasks. The status "Waiting for client" must be matched to a column before the import is offered. The assignee not on the team is listed, and their items come in unassigned. A story estimated at 0.5 keeps 0.5. The repeated Sprint columns are read, and every item lands in the backlog, outside any sprint. The fix version 2.1 is created as a release on Layla's choice. The import is one change, undone with one tap; a second import of the same file adds nothing and says "24 issues are already here." (section 16).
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
| **New project** «مشروع جديد» | `/projects/new`, a sheet over the current page on tablet and desktop and a full page on a phone | Those who may create a project (section 4.1) | Three steps: the contract, the details and the approach, the people (section 4.2) | 3f-a |
| **Organisation** «المؤسسة» | `/organisation`, with `/organisation/members`, `/organisation/projects`, `/organisation/templates` (`?view=projects`, `reports`) and `/organisation/settings` | Owners and admins: every page. Portfolio leads: Projects. Members and guests: none | Members and their roles, every project, the organisation's templates, its name, logo and who may create projects (section 4.7) | 3f-a |
| **Plan → Backlog** «قائمة العمل» | `/plan/backlog`; `?view=epics`, `releases`; an item opens as the task sheet from `?item={id}` | Projects with sprints or continuous flow: managers, team members, the sponsor (read); a client or vendor representative once an item is shared with their party (section 13) | The ordered backlog; epics; releases with their progress and forecast (sections 6 and 8) | 3f-a |
| **Run → Sprint** «الدورة» | `/run/sprint`; `?view=board`, `standup`. A past or planned sprint is `/run/sprint/[number]`; its review `/run/sprint/[number]/review`, its retrospective `/run/sprint/[number]/retrospective`; planning the next sprint `/run/sprint/next` | Projects with sprints: managers, team members; the sponsor, read-only and without Stand-up and the retrospective | The current sprint: its goal, time left and burndown; the board; the stand-up; reviews and retrospectives (sections 7, 9 and 10) | 3f-a |
| **Run → Flow** «التدفّق» | `/run/flow`; `?view=board`, `over-time`, `age` | Projects in continuous flow: as Run → Sprint | The flow board, flow over time and item age (section 14) | 3f-b |
| **Project settings → How the work runs** «طريقة العمل» | `/settings/project`, its card in place of the approach field of Details | The project manager changes it; the co-manager reads it | The approach, sprint length, estimates, product owner, team lead, the client's part, the definition of done; from 3f-b, Convert (sections 5 and 15) | 3f-a; Convert 3f-b |

**Pages that change.**
- **Plan → Schedule.** On a project with sprints, the timeline gains a lane of sprints, each a box named "Sprint {n}" with its dates, and a Mixed project's phase that runs in sprints is drawn as that block of sprints (section 17.1). The grid lists epics and the items in sprints under their phase, each dated by its sprint; items not yet in a sprint are not on the Schedule, which says "{n} backlog items are not in a sprint yet." with a link to Plan → Backlog.
- **Run → Tasks.** On a project in sprints, the Board view is the sprint's board, so Run → Tasks offers All tasks, My tasks and Workload, and its Board view opens Run → Sprint's board. On a Mixed project Run → Tasks keeps its Board for the step-by-step work, and the sprint's items are on Run → Sprint.
- **Report → Health.** On a project with sprints, the finish forecast's card follows section 17.3, and Health adds a card for each release tied to a milestone, with its progress chart (section 12.3).
- **Today.** New cards, by role (section 11.2).
- **Organisation settings sheet** (step 3c). Its Report templates and logo move into the Organisation area. The account menu's "Organisation settings" becomes "Organisation" «المؤسسة», and the sheet's address opens `/organisation/templates?view=reports`. Step 3d's working week and step 3e's audio settings will join Organisation → Settings instead of the sheet (`docs/reports-and-sponsor.md` section 3; `docs/meetings-and-minutes.md` section 3).

### 3.2 Order of the sub-pages

Plan: Schedule, **Backlog**, Contract, Scope and quality, Risks and issues, Team and roles, Stakeholders, Budget, Decisions and lessons, Charter and plans, Documents. Backlog sits beside the Schedule because both answer "how will we deliver it?".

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
- **Who is the team lead and the product owner** is set in Project settings → How the work runs (section 5.3). They are responsibilities held on top of a project role, not roles of their own.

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
- **Where "New project" is offered.** A "+" on the PROJECTS heading of the sidebar and the rail; the main button of the "No projects yet" page; the command palette's action "New project"; Organisation → Projects. On a phone: the project switcher sheet and the "No projects yet" page. It is offered only to those who may create; the server refuses everyone else (`app.create_project`, section 21).

### 4.2 The New project sheet

Three steps, each one screen, with "Back" and the step's one main action. On a phone it is a full page with the main action at the foot, within thumb reach; on tablet and desktop a sheet 640 wide. Nothing is created until the last step's "Create the project" «إنشاء المشروع».

**Step 1. "Start from" «ابدأ من».**
- **A template** (section 4.3), as a list of cards: each card's name, its approach in words and one line of what it sets. The first card is "Blank" «فارغ».
- **The contract** «العقد»: "Add the contract and its annexes" «إضافة العقد وملاحقه», the same upload as Plan → Documents, with its checks and refusals (no scans, `docs/prd.md` owner decision 18). Optional: "No contract yet" «لا يوجد عقد بعد» skips it. Files chosen here are uploaded once the project exists, in the same request that creates it, so no file is ever held without a project.

**Step 2. "About the project" «عن المشروع».**
- Name, client, our side's name (the organisation's name, prefilled), start, contract date, and the short code made from the name ("Wadi Ghaim refill app" gives WGR; the person can change it, two to five capital letters, unique in the organisation).
- **How the work will run** «طريقة العمل», a choice of four rows with one line each (section 5.1): Step by step, Sprints, Mixed, and "Decide after the contract is read" «القرار بعد قراءة العقد». The fourth is offered, and chosen by default, when a contract was added in step 1 and Deputy is on, because the suggestion comes from the reading (section 4.4). The template's approach is otherwise chosen by default.
- With a contract and no details typed yet: "The reading fills these in when it is done. You can type them now and the reading will not change what you typed." «تملأ القراءة هذه الحقول حين تنتهي. ويمكنك كتابتها الآن، ولن تغيّر القراءة ما كتبته.» Fields the reading fills later are marked "From the contract" «من العقد» with their clause, and stay the project manager's to change in Project settings.

**Step 3. "Who is on it" «فريق المشروع».**
- The project manager (section 4.1), then the co-manager, the client's representatives and anyone else, each by name and email, with a role from the existing invitation roles (`docs/architecture.md` section 3.1). Each with an email gets the existing invitation; a person may be added with no email and no account, as on Team now.
- On a project with sprints or Mixed, two optional fields: "Product owner" «مالك المنتج» and "Team lead" «قائد الفريق», chosen from the people above, and "Does the client take part in the sprints?" «هل يشارك العميل في الدورات؟» (section 13), which lets the product owner be the client's representative.
- The main action, "Create the project" «إنشاء المشروع».

**After "Create the project".** `app.create_project` (section 21) creates the project, our party, the client's party, the creator's person and membership, the template's settings and outline, in one transaction, then the invitations and the uploads. The project opens on Plan → Documents with the reading under way, as UX-42 asks, or on Plan → Schedule when no contract was added. A toast says "Wadi Ghaim refill app is ready. The contract is being read." «مشروع Wadi Ghaim refill app جاهز، والعقد قيد القراءة.»

**If something fails after the project exists,** such as one upload refused as a scan, the project stays, and Plan → Documents says what was refused and why, as it does for any upload. Creating never half-happens: the project and its rows are one transaction, and the uploads and invitations are each their own request afterwards, each with its own message.

### 4.3 Templates

A template carries **structure, never facts**: a template that set a date, a person, a deadline, a progress figure or a register entry would put on the project something nobody on it chose or confirmed (principle 1; decision E44).

**Built-in templates**, constants in `packages/domain/src/projectTemplates.ts`, translated in `packages/i18n`:

| Template | Approach | What it sets | One line, English and Arabic |
|---|---|---|---|
| Blank «فارغ» | Chosen in step 2 | Nothing | "Start with an empty Schedule." «ابدأ بجدول زمني فارغ.» |
| Step by step «خطوة بخطوة» | Step by step | Nothing more than the approach | "Phases and milestones in order, like a contract schedule." «مراحل ومعالم متتابعة، كجدول العقد الزمني.» |
| Sprints «دورات قصيرة» | Sprints | Sprints of 2 weeks, points as estimates, the board's four columns of section 9.1, and one line of the definition of done, "Meets its acceptance criteria." «يستوفي معايير قبوله.» | "Work in short sprints from an ordered backlog." «العمل في دورات قصيرة من قائمة عمل مرتّبة.» |
| Mixed «مختلط» | Mixed | As Sprints | "Phases and milestones outside, sprints inside the phases you choose." «مراحل ومعالم في الإطار، ودورات قصيرة داخل المراحل التي تختارها.» |
| Continuous flow «تدفّق مستمر» (3f-b) | Continuous flow | The board's four columns with a limit of 3 on In progress, and the definition of done's one line | "Pull work through a board with limits, with no sprints." «سحب العمل عبر لوحة ذات حدود، بلا دورات.» |

The sprint length, the columns, the limit and the definition of done's line are settings the team changes in their first minute, labelled "From the template" «من القالب» until changed. They are choices about how to work, not facts about the project, so they are not "invented" in the sense of principle 1.

**An organisation's own templates.** Owners and admins save a project's structure as a template, from Organisation → Templates → "Save a project as a template" «حفظ مشروع قالبًا», choosing the project, a name (1 to 80 characters) and a line on when to use it (up to 300).
- **What is copied, once, when it is saved:** the Schedule's outline (phases, tasks and milestones, by name and level), each task's duration and kind, the links between them with their types and lags, the approach and its settings (sprint length, estimates, the board's columns and limits, the definition of done), and the epics' names on a project with sprints.
- **What is never copied:** people and assignments; dates, constraints and deadlines with their sources; progress; notes and comments; stories and bugs; register entries; budget lines; documents and the contract's facts; decisions; anything private.
- **It is a frozen copy** (`project_template`, section 21). Later edits to the project do not change it, and someone creating a project from it never reads the project it came from. That matters: a task name on a project the creator cannot see would otherwise reach them.
- **A project made from it** opens with the outline under the new project's start, every task scheduled from the start by its links, and each row marked "From the template {name}" «من القالب {name}» in its history. The template's milestones come without deadlines; "Add the contract's milestones" (section 4.6) brings the contract's own.
- **Who sees templates:** those who may create a project see the organisation's active templates in step 1, by name and line only; owners and admins see and retire them. A retired template is not offered again.

**Rejected:**
- Durations in the built-in templates. A number nobody on the project chose would be invented. An organisation's template carries durations because people in that organisation chose them on an earlier project, and the row says where it came from.
- A template made by any project manager from their own project, shared with everyone. A project's structure can name things its team should not tell others; owners and admins decide what becomes the organisation's.
- Copying registers, such as a standard risk list. Risks are drafted from each contract (step 3b); a copied list would be confirmed out of habit.

### 4.4 The suggested approach

The contract reading suggests how the work should run, with two sentences of why, and the project manager chooses (`docs/second-additions.md` section 2; decision D10).

**When.** Once the reading of the contract is done (Phase 1a), with Deputy on, a `suggest_approach` job runs as the project manager (section 18). It needs no fact confirmed, because it cites passages, not facts. Its answer waits for the project manager on Today and in Project settings → How the work runs.

**What the project manager sees.** A Deputy card, "Choose how the work will run" «اختر طريقة العمل»:
- "Deputy suggests: {approach}." «يقترح النائب: {approach}.»
- The two sentences, each with its clauses as chips that open the passage, the quote highlighted.
- The four approaches as rows, the suggested one marked "Suggested" «مقترَح», none chosen; a line under each, as in section 5.1; and "Choose" «اختيار».
- Choosing records the approach, who chose and when, and whether it matched the suggestion (`project.approach_chosen_at`, `approach_chosen_by`; the match on the `assistant_action` row). The card leaves Today.

**On the demo,** from the hand-written fixture: "Deputy suggests: Mixed. The contract asks for each release to be built in two-week iterations with the customer's product owner (Clause 3.1). It also fixes acceptance dates for each release and a rollout to every branch by 29 July 2027 (Clauses 3.2 and 3.4)." «يقترح النائب: مختلط. يطلب العقد بناء كل إصدار في دورات مدتها أسبوعان بالتعاون مع مالك المنتج لدى العميل (البند 3.1). ويحدد أيضًا مواعيد لقبول كل إصدار، ولإتمام التشغيل في جميع الفروع بحلول 29 يوليو 2027 (البندان 3.2 و3.4).»

**With Deputy off,** or before the reading is done, nothing is suggested. The card reads "Choose how the work will run." with, when a contract is read, "Passages that bear on it" «مقاطع ذات صلة»: the passages in which code finds the words of a fixed list in either language (sprint, iteration, increment, backlog, product owner, release, agile, Scrum, Kanban, and their Arabic, such as «دورة», «تكرار», «إصدار», «مالك المنتج»), each opening its passage. Code only finds words; it suggests nothing, so a choice is never made for the project manager.

**Reading as Step by step until chosen.** While no approach is chosen, the project reads as Step by step: no sprint page shows, and nothing is lost by waiting, because work can be added to the Schedule either way. The project manager can choose at any time in Project settings (decision E45).

**Rejected:**
- Suggesting from the confirmed facts only. The facts hold dates and deliverables but not how the contract says the work is to be done, which sits in its clauses' words.
- A score or confidence for the suggestion. Two sentences with their clauses say why; a percentage would look surer than it is.
- Choosing by default when the project manager does not answer. The approach shapes the project; principle 2 leaves it to them.

### 4.5 Parties and people

- **Our party** is created with the organisation's name, kind `internal`, as the seed's Sarab Systems is.
- **The client's party** is created from step 2's client name, kind `client`. The reading fills the name when it finds the contract's parties, marked "From the contract", as the details are.
- **People** come from step 3. Each is a `person` on the project, with a role title and email where given, and a `project_member` once they accept an invitation, as now. Other parties (a vendor) are added on Plan → Team and roles afterwards, as now.
- **Stakeholder rows** follow from the people once the registers are started (step 3b), as on any project.

### 4.6 After creation: the contract's milestones into the Schedule

A new project's Schedule starts empty, unless the template gave it an outline. Three ways fill it, each existing or designed here:
- **"Add the contract's milestones"** «إضافة معالم العقد» (new). On Plan → Schedule, for the managers, once at least one milestone fact with a date is confirmed. Code composes one milestone task per confirmed milestone fact: its name from the fact, duration 0, its deadline and the deadline's source (the clause), owed to the client's party, and under no phase. A fact whose date is a rule rather than a date ("30 days after the start") is listed apart, "Needs a date from its rule", and added once step 3a's rule for it is confirmed. A preview lists what would be added, as the import does, and one undo takes them all back out. Nothing is added from a fact not confirmed.
- **Import from Microsoft Project or Excel**, as now (`docs/plan-and-tasks.md` section 3.6), and from Jira in 3f-b (section 16).
- **Typing,** as now.

On the demo, journey F5 adds First release accepted (deadline 29 April 2027, Clause 3.2), Full release accepted (1 July 2027, Clause 3.3) and Rollout complete (29 July 2027, Clause 3.4), each owed to Wadi Ghaim Pharmacies. Rollout complete's deadline is the contract date, so it is the key date (`plan.keyDate`).

### 4.7 The Organisation area

The organisation's own pages, outside any project, reached from the account menu ("Organisation" «المؤسسة») and the command palette. It is not a space: spaces belong to a project. On a phone it is a page pushed from the account menu, with its four rows as an inset list.

| Page | Who | What | Its sentence |
|---|---|---|---|
| **Members** «الأعضاء» | Owners and admins | Each member: name, email, organisation role, "May create projects" when the list applies, and the projects they are on with their role on each. Invite a member (organisation role only), change a role, remove someone. An owner's role is changed only by another owner | "{n} members, {g} guests." «الأعضاء: {n عضو}، والضيوف: {g ضيف}.» |
| **Projects** «المشاريع» | Owners, admins and portfolio leads | Every project: its name, client, approach in words, stage, contract date and status word, worst first, as the sponsor's list is (`docs/reports-and-sponsor.md` section 11.4). Status only, as `docs/prd.md` section 3.2 gives the organisation's leaders. "New project" | "{n} projects: {o} off track, {r} at risk." «المشاريع: {n مشروع}، منها خارج المسار {o}، ومعرّض للخطر {r}.» With none at risk or off track: "{n} projects, all on track." «المشاريع: {n مشروع}، كلها في المسار الصحيح.» |
| **Templates** «القوالب» | Owners and admins | Views: Projects «المشاريع», the organisation's project templates (section 4.3); Reports «التقارير», the report and minutes templates step 3c built | "{n} project templates and {m} report templates." «قوالب المشاريع: {n قالب}، وقوالب التقارير: {m قالب}.» |
| **Settings** «الإعدادات» | Owners and admins | The organisation's name; its logo (step 3c); who may create projects (section 4.1). From step 3d its working week, hours, time zone and prayer setting, and from step 3e its audio settings, join here | None: a form |

- **What the area never shows.** No project's content: a leader without a project role sees a project's row and status only, as now (`docs/architecture.md` section 4.1). Members gives no one's activity, count of work or workload.
- **Removing a member** ends their organisation membership and their project roles in the organisation. What they wrote stays, under their name. A project whose project manager is removed shows on Projects as "Needs a project manager" «بحاجة إلى مدير مشروع» until an owner or admin names one; nothing about the project changes meanwhile.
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

Project settings → How the work runs «طريقة العمل», one card. The project manager changes it; the co-manager reads it; everyone who reads the plan reads the product owner's and the team lead's names on Team. Stored in `agile_setup` (section 21).

| Setting | Values | Default |
|---|---|---|
| How the work runs | The four of section 5.1 | From the New project sheet |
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
| Items open, a release with a forecast | {open} of {total} items are not done yet. {release} is likely done by {likely}. | {open} من أصل {total بند} لم تُنجَز بعد. ويُتوقَّع إنجاز «{release}» بحلول {likely}. |
| Items open, too early to forecast | {open} of {total} items are not done yet. | {open} من أصل {total بند} لم تُنجَز بعد. |
| Every item done | Every item in the backlog is done. | أُنجزت كل بنود قائمة العمل. |
| Empty, for those who add items | The backlog is empty. Add the first item, or import from Jira. | قائمة العمل فارغة. أضف أول بند، أو استورد من Jira. |
| Empty, for everyone else | The backlog is empty. | قائمة العمل فارغة. |

"Import from Jira" appears from 3f-b. {release} is the first release, in order, that is not yet released (section 8).

**The visual: release bars** (Is each release on its way?). One bar per release not yet released, in order, on one points scale: done in `ink`, the rest in `ink-muted`, labelled "{done} of {scope} points" «أُنجز {done} من {scope نقطة}», with the release's milestone due date and its likely date in words beside it. It is the "bars in parts" type of `docs/design-system.md` section 14.4. A release likely after its milestone's due date has "Likely after its due date" «يُرجَّح بعد موعده» in red beside its bar, with the dates, because a forecast past a contract date is late (section 14.2). Tapping a bar opens the release. Phone: 12 thick, one per row, labels beneath. Tablet and desktop: 16 thick, labels at the end. With no release: not drawn, and the line says "No release yet. A release groups items for a contract milestone." «لا إصدار بعد. يجمع الإصدار البنود التي يسلّمها معلَم في العقد.»

**The list.** Every item not done, in the backlog's order: the items in the current sprint first, under "Sprint {n}" «الدورة {n}», then those planned for the next sprint, then the rest under "Not in a sprint" «خارج الدورات». Each row: its kind's mark (a word in `caption`, "Story", "Bug", "Task"), its name, its epic, its estimate, its release, its owner's avatar, and, when shared with a party, "Shared with {party}" «مُشارَك مع {party}». Done items are under "Done" «المنجز», folded. A row opens the task sheet, which gains the item's kind, estimate, criteria, sprint, release and acceptance.

**Adding.** A field at the head of the list, "Add a story" «إضافة قصة», with a kind switch (Story, Bug, Task) and the epic. Enter adds it at the top of "Not in a sprint". Team members may add a bug, kind `bug` only, to the foot of the backlog, because finding faults is everyone's; the product owner, the team lead and the managers add any kind.

**Ordering.** Drag on a pointer; on every input, the row's "⋯" menu holds Move up «نقل لأعلى», Move down «نقل لأسفل», Move to the top «نقل إلى الأعلى» and Move to the bottom «نقل إلى الأسفل», so nothing needs dragging (WCAG 2.5.7). With the keyboard: Alt with the up or down arrow moves the focused row.

**Epics view.** Each epic with its stories' points done of total and the release it mostly belongs to; an epic opens its stories in order. "Add an epic" «إضافة محور».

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
- **Dates.** A sprint starts on the project's first working day of a week and ends on the last working day of its last week: on the demo's calendar, Sunday to Thursday.

### 7.2 Planning a sprint

Run → Sprint → "Plan Sprint {n}" «تخطيط الدورة {n}» (`/run/sprint/next`), for the team lead and the managers, from the day before the sprint ends until the next starts. The Scrum Guide's three topics of sprint planning give its three parts:
1. **Why: the goal** «الهدف». One line, "What this sprint is for." «الغاية من هذه الدورة.»
2. **What: the items.** The backlog, in order, on the left; the sprint on the right. Moving an item in adds it; its estimate adds to "{points} points chosen" «المختار: {points نقطة}». Beside it, the velocity chart (section 12.2) as a guide: "The last three sprints finished {a}, {b} and {c} points: {avg} on average." Planning more than the best of the last three shows, in words and no colour, "More than any of the last three sprints finished." «أكثر مما أنجزته أي دورة من آخر ثلاث.»
3. **How: who.** Each item's owner, and the workload bars for the sprint's weeks (`docs/design-system.md` section 14.4), so a person given more days than they have is seen before the sprint starts.

**Start the sprint** «بدء الدورة» records what was chosen. From then the items are commitments due on the sprint's last day (section 17.2), the burndown starts, and a later addition is counted as added after the start.

### 7.3 Running and closing

- **Adding during the sprint.** The team lead and the managers can add an item; it is marked "Added after the start" «أُضيف بعد البدء», and the burndown steps up on that day.
- **Cancelling** «إلغاء الدورة», for the project manager, with a reason (1 to 500 characters), when the goal no longer makes sense, as the Scrum Guide lets the product owner cancel; Almodeer leaves it to the project manager, who decides (principle 2). Its items return to the backlog.
- **Closing** «إغلاق الدورة», for the team lead and the managers, on or after its last day. One sheet, prepared, done with one tap (D7):
  - each unfinished item, with "Next sprint" «الدورة التالية» chosen, or "Back to the backlog" «العودة إلى قائمة العمل»;
  - each done item not yet accepted or returned by the product owner, listed, staying done;
  - "Close Sprint {n}" «إغلاق الدورة {n}».

  Closing records the sprint's points or items done, which its velocity bar shows, and moves the unfinished items as chosen, each marked "Carried over from Sprint {n}" «مُرحَّل من الدورة {n}». A sprint not closed by the day after its last day shows on the team lead's Today as "Close Sprint {n}" until it is.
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
- **Accept** «قبول» records that it does what was asked. **Return** «إعادة» needs a reason (1 to 500 characters), and moves the item back to the first column whose category is `in_progress`, with its reason shown on the card: "Returned by {name}: {reason}" «أُعيد · {name}: {reason}».
- Each answer is a row of `item_acceptance`, append-only, with who answered, when, and the evidence: in the app, or recorded by a manager for a client's product owner as said in the review, by email or by letter (section 13.4).
- **Accepting is not done.** An item is done by the definition of done, which the team meets; it is accepted by the product owner, who says it is what they asked for. Both show on the card: "Done · Accepted by Reem Khatib" «منجز · قُبل · Reem Khatib».
- **Who answers:** the product owner. When there is none, the project manager, who is offered "Accept" as the product owner would be.

### 8.3 Delivering a release

When a release's items are done, the project manager marks it delivered: "Mark Release {n} delivered" «تسجيل تسليم الإصدار {n}». When it is tied to a milestone owed to a party, this is step 3a's delivery of that milestone (`docs/living-plans.md` section 6): it records the delivery, starts the contract's review period, and the client accepts in the app or the project manager records the acceptance with its evidence, as for any milestone. So the client accepts releases through step 3a's acceptance (D11), and an accepted release meets its milestone for the status rule at once, as step 3c's rule says of an acceptance.

The delivery's evidence lists the release's items and which the product owner accepted; an item not accepted is flagged in the delivery sheet, "{n} items are not accepted by the product owner yet." «لم يقبل مالك المنتج {n بند} بعد.», and the project manager can deliver anyway.

### 8.4 The Releases view

Plan → Backlog → Releases. Each release, in order, as a card: its name, its milestone with the due date and clause, its planned date, its likely date (section 12.3), "{done} of {scope} points" and its delivery and acceptance state in words. A card opens the release's page (`/plan/backlog/releases/[number]`): the release progress chart (section 12.3) as its visual, titled by the forecast, then its items by epic. "Add a release" «إضافة إصدار» and "Tie to a milestone" «ربطه بمعلَم» for the managers. Phone: the cards as rows, each with its sentence.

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

Run → Sprint → Board, the current sprint's items by column.
- **A card**, as the Tasks board's card (`docs/design-system.md` section 9): the item's name on up to two lines, then its kind, its estimate, its owner's avatar, and, when it applies, "Stuck" «متعثّر» in amber with its stand-up line one tap away, "Returned" «مُعاد», "Added after the start", "Accepted". Pressing the card opens the item.
- **Moving.** Drag on a pointer; and on every input, the card's "⋯" holds "Move to {column}" «نقل إلى {column}» for each column, so nothing needs dragging. A team member moves their own items; the team lead and the managers move any.
- **The filter bar** of `docs/plan-and-tasks.md` section 4, with Person, Epic, Kind and the switches; Group by: Person «الشخص» or Epic «المحور», as now. A person's row carries no count, so the board never puts a number beside someone's name.
- **The header** of each column: its name, its count and its limit as above.
- **Phone:** one column at a time, chosen from a switch that carries each column's count and its limit, "In review 3/3"; it opens on the first `in_progress` column holding anything.
- **Tablet and desktop:** every column side by side, 200 wide or more; beyond the width, the phone's switch.

**Rejected:**
- Hard limits that refuse a move. Work that is truly urgent would be moved outside Almodeer, or the limit removed; a warning keeps it in view.
- Limits counted per person. The limit is the team's agreement about the work, never a measure of one person.
- A board per epic or per person. One team, one board (section 23).

## 10. Ceremonies without meetings (3f-a)

Meetings and minutes come after this step (`docs/prd.md` section 2.5). So the stand-up is an answer each person gives in the app, and the sprint review and the retrospective are records the team keeps. Sprint planning is section 7.2. Each works with no calendar, no Teams and no minutes, and section 10.4 says what steps 3d and 3e connect later.

### 10.1 The stand-up «الوقفة اليومية»

The Scrum Guide 2020 gives the developers a short daily event to inspect progress towards the sprint goal and plan the day, and leaves its format to them (section 25). Almodeer's stand-up is asynchronous: each person answers on their own Today, in under a minute, at a time that suits them (owner's decisions 6 and 9).

**Who is asked.** On each working day of an active sprint, everyone with an unfinished item in it. On the demo on 10 March: Tariq Habib, Dana Yassin, Sami Odeh and Lina Farouk.

**The card, on the person's own Today:** "Your stand-up for today" «وقفتك اليومية لهذا اليوم», counted as one item in their Today ring until answered. It holds:
- each of their unfinished items in the sprint, with the one-tap confidence of `docs/commitments.md` section 2, unchanged: a tap saves a check-in, as everywhere;
- "Stuck" «متعثّر» on each item, a switch that asks "What holds it up?" «ما الذي يعيقه؟» (1 to 500 characters);
- "What I will work on today" «ما سأعمل عليه اليوم», optional, one line of up to 280 characters;
- "Save" «حفظ».

Saving with an item stuck says "Thank you for saying so early. It reaches Yousef Karim, the team lead." «شكرًا لقولك ذلك مبكرًا. يصل ذلك إلى Yousef Karim، قائد الفريق.», as lowering confidence is thanked (principle 5). The answer can be changed until the project's day ends.

**Recorded for someone else.** The team lead and the managers can record an answer for a person without an account, or as said in a stand-up held in the room: "Record an answer for {name}" «تسجيل إجابة {name}». It reads "as told to {lead}" «كما أُبلغ به {lead}», as a check-in recorded for someone does (`docs/commitments.md` section 2).

**The summary,** Run → Sprint → Stand-up, for the team lead, the managers and the team members:

| Case | English | Arabic |
|---|---|---|
| Some answers in | {a} of {n} answers are in. | وصلت {a} من أصل {n إجابة}. |
| Some still to come | {m} answers are still to come. | لم تصل بعد: {m إجابة}. |
| All in | All {n} answers are in. | وصلت الإجابات كلها: {n إجابة}. |
| Items stuck | {s} items are stuck. | متعثّر: {s بند}. |
| Nothing stuck | Nothing is stuck. | لا شيء متعثّر. |
| No sprint running | The stand-up runs while a sprint is running. | تُعقد الوقفة اليومية أثناء الدورة. |

- Then the answers, stuck items first, each "{name} · {time}" with the person's items, their latest level and the stuck line, then "Today: {line}".
- **Never who has not answered** (D6). The summary shows a count of answers still to come and no list of names, on screen, in any response and in any export. A person's reminder is the card on their own Today, which nobody else sees.
- **"Make it an issue"** «تحويله إلى مشكلة» on a stuck item: for a manager, a confirmed issue in the issue log, owned by the team lead, linked to the item (`affects`); for a team lead who is a team member, a draft issue that a manager confirms, as every register draft is (`docs/spaces-and-registers.md` section 8). Its title is the person's own choice, prefilled "{item} is held up" «{item} متعثّر»; the stuck line is not copied into it, so the person's own words stay in the stand-up.

**Who reads stand-up answers:** the managers, the team lead and the team members on our side. A vendor's person on the team answers their own and reads their own party's. The sponsor, client representatives, observers and the organisation's leaders read none (decision E55; section 20). The answers hold people's own words about their work, as check-ins do, and the sponsor reads no one else's check-in (E32).

**Phone.** The card is one screen: each item a row with the four confidence buttons and the Stuck switch, the line under them, Save at the foot.

### 10.2 The sprint review «مراجعة الدورة»

The Scrum Guide 2020 makes the review a working session in which the team shows the sprint's results to the people with a stake in them and the backlog is adjusted (section 25). In Almodeer it is a record the team lead or a manager keeps, whether the review was held in a room or on a call, with no calendar.

`/run/sprint/[number]/review`, offered from the sprint's last day:
- **Held on** «عُقدت في» (default the sprint's last day) and **who took part** «المشاركون»: people on the project, chosen from a list.
- **What was done** «ما أُنجز», composed by code: the sprint's done items with their estimates, and "{done} of {scope} points done" «أُنجز {done} من {scope نقطة}».
- **The product owner's answers** «إجابات مالك المنتج»: each done item with Accept and Return (section 8.2), for the product owner in the app; for a client's product owner who said so in the room, a manager records it with the evidence "Said in the review" «في مراجعة الدورة» (section 13.4).
- **Feedback** «الملاحظات»: lines of up to 500 characters, each from a person or from no one named, and each with one tap: "Add to the backlog" «إضافة إلى قائمة العمل» (a story at the foot of the backlog, linked to the review); "A request from {party}" «طلب من {party}» (a client request through the scope guard, `docs/spaces-and-registers.md` section 9); or left as noted.
- **What comes next** «ما التالي», one line.
- **The sentence:** "Sprint {n}: {done} of {scope} points done; {accepted} items accepted, {returned} returned." «الدورة {n}: أُنجز {done} من {scope نقطة}، وقُبل {accepted بند}، وأُعيد {returned بند}.» When no item is returned, the last part is left out; when none is answered yet, "the product owner has not answered yet" «ولم يُجب مالك المنتج بعد».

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
| Planning «تخطيط الدورة» | The next sprint's first day | 2 working days before | The backlog's first items fill the last three sprints' average and are estimated | "Sprint {n} starts on {date} and {u} of the first items have no estimate." «تبدأ الدورة {n} في {date}، و{u بند} من البنود الأولى بلا تقدير.» Options: estimate them, or plan without them | The planning page, with the backlog's first items up to the average chosen | Starting the sprint |
| Stand-up «الوقفة اليومية» | Each working day of an active sprint | That day | – | – | Each person's card | Each answer |
| Review «مراجعة الدورة» | The sprint's last day | 1 working day before | – | "Sprint {n} ends on {date} with {left} points left." «تنتهي الدورة {n} في {date}، والمتبقي {left نقطة}.» Options: move what will not land to the next sprint now, or at the close | The review record, with what was done | The review recorded |
| Retrospective «وقفة التحسين» | The sprint's last day | 1 working day before | – | – | The retrospective, with last time's tries | The retrospective recorded |
| Close «إغلاق الدورة» | From the sprint's last day | That day | – | Past its last day: "Sprint {n} ended on {date} and is not closed." «انتهت الدورة {n} في {date} ولم تُغلَق بعد.» | The close sheet, each unfinished item set for the next sprint | Closing |
| Release «الإصدار» | Its planned date | 5 working days before, as step 3a's reminders | Its items done | "{release} is planned for {date} and {left} points are not done." «موعد «{release}» المخطَّط {date}، ولم يُنجز بعد {left نقطة}.» | The delivery sheet (section 8.3) | Delivered |

### 11.2 Where they show

**On Today**, as cards, each counted as one item in the ring while it applies:

| Card | Who | English | Arabic |
|---|---|---|---|
| Choose the approach | Project manager, until chosen | Choose how the work will run. | اختر طريقة العمل. |
| Stand-up | Each person with an item in the active sprint, until answered | Your stand-up for today. | وقفتك اليومية لهذا اليوم. |
| Stand-up summary | Team lead | {a} of {n} answers are in; {s} items are stuck. | وصلت {a} من أصل {n إجابة}، ومتعثّر: {s بند}. |
| Plan the sprint | Team lead, managers, from the planning reminder | Plan Sprint {n}, which starts on {date}. | خطّط للدورة {n}، التي تبدأ في {date}. |
| Review and retrospective | Team lead, managers, from the reminder | Sprint {n} ends on {date}: record its review and retrospective. | تنتهي الدورة {n} في {date}: سجّل مراجعتها ووقفة التحسين. |
| Close the sprint | Team lead, managers | Close Sprint {n}. | أغلق الدورة {n}. |
| Items to accept | Product owner, ours or the client's | {n} items wait for your acceptance. | بانتظار قبولك: {n بند}. |

**In "Coming up"** (step 3a), for the managers and the team: "Sprint {n} review · {date}" «مراجعة الدورة {n} · {date}», "Sprint {n} starts · {date}" «بدء الدورة {n} · {date}», and a release's planned date.

**On the Schedule,** the sprint lane (section 17.1).

### 11.3 What the rhythm engine changes later

When the engine is built (it is not placed in the build order of `docs/prd.md` section 2.5, so it is noted here, not scheduled), a sprint becomes one of its rules, and these moments its occurrences. Nothing in this step's data changes: the sprint's rows are the rule, and the records are the closing records.

**Rejected:**
- Building the rhythm engine's core here. It serves reports, phases, notices and meetings too, which are designed elsewhere; built for sprints alone, it would be designed twice.
- Sprint moments as step 3a's due rules (`due_rule`). A due rule stores how a date follows from a contract's source and is confirmed by a manager; a sprint's dates are the sprint's own, and each sprint would need a rule confirmed.

## 12. Agile charts (3f-a)

Each chart is drawn by `packages/charts`, the same code in the app and in exports (E12), and follows every rule of `docs/design-system.md` section 14.5. Each is computed on read from `item_state` and the sprint and release rows, by `packages/domain/src/agile/` (`burndown.ts`, `velocity.ts`, `releaseForecast.ts`).

### 12.1 Sprint burndown «العمل المتبقي في الدورة»

**Its question:** "Will the sprint land?"
- **What it counts:** at the end of each working day of the sprint, the points of the sprint's items not done (items, when any item has no estimate, section 6.3); and for today, the points not done now.
- **Drawn as:** a line of what is left (`ink`, 2) over the sprint's working days, from the points at the start; a dashed straight line (`ink-muted`, 2, dashed 4 3) from the points at the start to nought at the end of the last day; an addition after the start as a step up on its day, labelled "+{n} added {date}" «+{n} أُضيفت {date}»; today marked (`link`, 1.5). The axis counts working days, so a weekend is no gap. Values on the line at its start and at today.
- **Colour:** neutral. The straight line is a reference, not a plan anyone made: Scrum work does not burn down evenly, so a line above it is not called "behind" and is not amber. After the sprint's last day, with the sprint not closed and items left, the line past the last day is red, with "Late" «متأخر», because the date has passed.
- **The title** (and Run → Sprint's sentence):

| Case | English | Arabic |
|---|---|---|
| Running | {left} points left with {days} working days to go. | المتبقي {left نقطة}، وأمام الدورة {days يوم عمل}. |
| Running, its last day | {left} points left on the sprint's last day. | المتبقي {left نقطة} في آخر أيام الدورة. |
| Running, nothing left | Every item in the sprint is done, with {days} working days to go. | أُنجزت كل بنود الدورة، وأمامها {days يوم عمل}. |
| Past its last day, not closed | Sprint {n} ended on {date} with {left} points left. | انتهت الدورة {n} في {date}، والمتبقي {left نقطة}. |
| Closed | Sprint {n} closed with {done} of {scope} points done. | أُغلقت الدورة {n} وقد أُنجز {done} من {scope نقطة}. |

  "Points" «نقاط» reads "items" «بنود» when counting items, with `{n بند}`.
- **The line under the title,** in `footnote`, `ink-muted`: "A straight line from the start would leave {ideal} by now. {added} points were added after the start." «ولو سار العمل بخط مستقيم منذ بدايتها لبقي {ideal} حتى الآن. وأُضيف بعد بدايتها {added نقطة}.» Its second sentence is left out when nothing was added.
- **Too little data.** Not started: not drawn, "The burndown starts when the sprint starts." «يبدأ الرسم حين تبدأ الدورة.» No item: "No item in this sprint yet." «لا بند في هذه الدورة بعد.»
- **Text equivalent:** "Sprint {n}: started with {start} points; {added} added on {date}; {left} left on {today}; {days} working days to go."
- **Drawings:** phone, full width by 160, the first day, today and the last day labelled; tablet by 200, every day labelled with its weekday's initial; desktop by 240, every day labelled.
- **On the demo,** Sprint 4 (Sunday 28 February to Thursday 11 March 2027) started with 19 points; a bug of 2 points was added on Wednesday 3 March; at the end of each working day the points left were 19, 19, 14, 16, 13, 13, 9 and 9, and 9 now. The title reads "9 points left with 2 working days to go." «المتبقي 9 نقاط، وأمام الدورة يوما عمل.», and the line under it "A straight line from the start would leave 3.8 by now. 2 points were added after the start." «ولو سار العمل بخط مستقيم منذ بدايتها لبقي 3.8 حتى الآن. وأُضيف بعد بدايتها نقطتان.»

### 12.2 Done per sprint «المنجز في كل دورة»

Velocity in Jira's and Scrum's words; the interface says "done per sprint", and explains "velocity" in the chart's help line only, as step 3c names earned value in plain words.
- **What it counts:** for each closed sprint, the points planned at its start and the points done at its close.
- **Drawn as:** two bars per sprint, the last six: planned at the start in `ink-muted`, done in `ink`, each labelled with its value; a reference line (`ink-muted`, 1.5) at the average of the last three closed sprints, labelled "Average of the last three: {avg}" «متوسط آخر ثلاث: {avg}». Neutral: done below planned is not a fault.
- **The title:** "The last three sprints finished {a}, {b} and {c} points: {avg} on average." «أنجزت آخر ثلاث دورات {a} و{b} و{c نقطة}، بمتوسط {avg}.» With one or two closed: "{n} sprints have closed. The average needs three." «أُغلقت {n دورة}. ويحتاج المتوسط إلى ثلاث.» With none: not drawn, "No sprint has closed yet." «لم تُغلَق أي دورة بعد.»
- **Where:** Plan → Backlog → Releases, and beside the sprint planning page (section 7.2).
- **Drawings:** phone, the last three sprints, bars 12 thick; tablet, the last six, 16 thick; desktop, the last six, 16 thick, with each sprint's dates under it.
- **On the demo:** Sprint 1 planned 16 and finished 13; Sprint 2 planned 18 and finished 18; Sprint 3 planned 20 and finished 17. "The last three sprints finished 13, 18 and 17 points: 16 on average."
- It counts the team's work. Nothing in it, or anywhere in Almodeer, is counted by person.

### 12.3 Release progress and forecast «تقدّم الإصدار»

**Its question:** "Will the release land, and when?"

**The forecast,** in `releaseForecast.ts` (decision E52):
1. **Done per sprint:** the average of the points done in the last three closed sprints (items, if any item it counts has no estimate).
2. **What is left:** the points not done in this release and in every release before it in order, because the team works through the backlog in order and earlier releases come first.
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
> **وبهذه الوتيرة** تحتاج النقاط المتبقية إلى {k دورة} بعد الدورة الحالية، فيُتوقَّع إنجاز الإصدار بحلول {likely}. وكان موعده المخطَّط {planned}.
> ولا يبيّن أيٌّ من الموعدين مدى احتماله. والنقاط تقديرات الفريق نفسه، وإذا أُضيف عمل إلى الإصدار تغيّر الموعد.

**The chart:**
- **Drawn as:** over time, sprint by sprint, the release's scope as a step line (`ink-muted`, 2), the points done as a line (`ink`, 2) to today, and the forecast as a dashed line (`ink-muted`, dashed 4 3) from today to the scope at the likely date; the likely date as an `ink` dot, labelled; the planned date as a tick on the axis, labelled "Planned {date}" «المخطَّط {date}»; the milestone's due date as a reference line (`ink-muted`, 1.5) labelled with its date and clause; today marked.
- **Colour:** when the likely date is after the milestone's due date, the dot and the forecast past the due date are red, with "Likely after its due date" «يُرجَّح بعد موعده». Otherwise neutral.
- **The title:**

| Case | English | Arabic |
|---|---|---|
| Before its due date | {release} is likely done by {likely}, before its due date, {due}. | يُتوقَّع إنجاز «{release}» بحلول {likely}، قبل موعده {due}. |
| On its due date | {release} is likely done by {likely}, its due date. | يُتوقَّع إنجاز «{release}» بحلول {likely}، وهو موعده. |
| After its due date | {release} is likely done by {likely}, after its due date, {due}. | يُتوقَّع إنجاز «{release}» بحلول {likely}، بعد موعده {due}. |
| No milestone | {release} is likely done by {likely}. | يُتوقَّع إنجاز «{release}» بحلول {likely}. |
| Too early | Too early to forecast: done per sprint is measured once three sprints have closed. | من السابق لأوانه التوقّع: يُقاس المنجز في كل دورة بعد إغلاق ثلاث دورات. |
| Nothing done | The last three sprints finished nothing, so no date is given. | لم تُنجز آخر ثلاث دورات شيئًا، لذا لا يُعطى موعد. |
| Delivered | {release} was delivered on {date}. | سُلِّم «{release}» في {date}. |

- **The line under the title:** "{done} of {scope} points are done. It was planned for {planned}." «أُنجز {done} من {scope نقطة}. وكان موعده المخطَّط {planned}.»
- **Drawings:** phone, full width by 140, sprint ends as the axis labels, with only the first, today's and the likely sprint named; tablet by 160; desktop by 200, every sprint named.
- **On the demo,** on 10 March 2027: done per sprint 16; Release 1 holds 96 points, 60 done (48 in Sprints 1 to 3, 12 so far in Sprint 4), so 36 are left; they take 3 sprints after Sprint 4: Sprints 5, 6 and 7, which ends on Thursday 22 April 2027. Release 1 was planned for Thursday 8 April 2027 and its milestone, First release accepted, is due on Thursday 29 April 2027 (Clause 3.2). Title: "Release 1 is likely done by 22 April 2027, before its due date, 29 April 2027." Release 2 holds 60 points, none done; with Release 1's 36 before it, 96 are left, which take 6 sprints, Sprints 5 to 10, ending on Thursday 3 June 2027, its planned date; its milestone, Full release accepted, is due on Thursday 1 July 2027 (Clause 3.3).

**Rejected:**
- The best of the last three sprints as the likely date. It assumes the team's best sprint again and again; the average assumes nothing will change, as step 3c's pace does.
- A range from the slowest to the fastest sprint. With three sprints, a range would look like a measure of spread that three numbers cannot give; Phase 4's simulation is the place for chances.
- Counting the current sprint's remaining days. Its unfinished points are already in what is left; counting its days as well would make the forecast earlier on paper than the work allows. The cost is a forecast that can be up to one sprint late (section 23.1).

## 13. The client in agile work (D11) (3f-a)

The owner decided on 7 December 2026 that the client's part in agile work is the project manager's choice per project. With a client, the client's representative can be the product owner, accept stories and releases, and see the backlog items shared with their party; without one, the product owner is on our side and the client accepts at milestone or release level through step 3a's acceptance (`docs/prd.md` section 2.4, item 11; `docs/second-additions.md` decision D11). `docs/prd.md` section 3.2 gains this exception with this note (section 24.1). This section narrows how it is done (decision E53).

### 13.1 The choice

Project settings → How the work runs → "The client in the sprints" «مشاركة العميل في الدورات», set by the project manager:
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
- **ask for something new** «طلب شيء جديد», up to 4,000 characters, which arrives as a client request in Plan → Scope and quality → Changes, from them, and goes through the scope guard as any client request does (`docs/spaces-and-registers.md` section 9). If it is decided in scope, the managers add it to the backlog, shared with their party, with one tap; if it is a change, it follows the change request's path. The client sees their own request with its state in words: "Being looked at" «قيد الدراسة», "Added to the backlog" «أُضيف إلى قائمة العمل», "Treated as a change" «عُومل بوصفه تغييرًا»;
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
- **No sprints.** The backlog is the same; there is no sprint, no planning and no review. The stand-up runs each working day for everyone with an item in a column of category `in_progress`. The retrospective is offered every four weeks from the project's start, or when the team lead starts one.
- **Run → Flow** «التدفّق»: views Board «اللوحة», Flow over time «التدفّق عبر الزمن», Item age «عمر البنود».
- **The board** is section 9's, the same columns and limits, showing every item not done, and the done items of the last two weeks.
- **Commitments.** An item in continuous flow has no sprint and so no planned date. It is a commitment once it has an owner and is in a column of category `in_progress`, or has a deadline; it is due on its deadline, and with none it reads "In progress since {date}" «قيد التنفيذ منذ {date}» and is never overdue.
- **Releases** keep their milestones and planned dates. Their forecast is section 14.4.

### 14.2 Flow over time «التدفّق عبر الزمن»

**Its question:** "Is work piling up anywhere?"
- **What it counts:** for each working day of the last eight weeks, how many items were in each column at the day's end, the done column counting every item done since the start of the eight weeks.
- **Drawn as:** one stacked bar per working day, its parts the columns from done at the base upward, each part `ink` for done and steps of `ink-muted` and `fill` above, with 2 px gaps between parts. This is the cumulative flow diagram, drawn as bars because the visual language draws no filled areas (`docs/design-system.md` section 14.5; decision E60). Each column's name sits at the end of its part on the last bar. A widening part is work piling up in that column.
- **The title:** "{column} has grown from {a} to {b} items in two weeks." «زاد ما في «{column}» من {a} إلى {b} خلال أسبوعين.» naming the column whose count grew most over the last ten working days; with none grown, "No column has grown in two weeks." «لم يزد ما في أي عمود خلال أسبوعين.»
- **Too little data:** fewer than five working days with a move: not drawn, "Flow over time shows once five working days hold a move." «يظهر التدفّق عبر الزمن بعد خمسة أيام عمل فيها نقل بند.»
- **Drawings:** phone, the last two weeks, bars 8 wide; tablet, the last four weeks; desktop, the last eight weeks.

### 14.3 Item age «عمر البنود»

**Its question:** "What has been in progress too long?"
- **What it counts:** for each item in a column of category `in_progress`, the working days since it first entered such a column.
- **Drawn as:** one bar per item, oldest first, in `ink`, labelled "{n} working days" «{n يوم عمل}» with its column. Once ten items have finished, a reference line (`ink-muted`, 1.5) at the age by which 85 of every 100 finished items were done, labelled "85 of 100 finished items took {d} working days or less." «85 من كل 100 بند مُنجز استغرق {d يوم عمل} أو أقل.» An item older than that line has its part past it in amber, with "Older than most" «أقدم من أغلب البنود». The 85 is the line Kanban practice commonly uses; it is recorded as decision E60, and the screen says what it means.
- **The title:** "{name} has been in progress for {n} working days, the longest." «البند «{name}» قيد التنفيذ منذ {n يوم عمل}، وهو الأطول.» With nothing in progress: "Nothing is in progress." «لا شيء قيد التنفيذ.»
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

A project can change how its work runs. Converting is a change of view and kind, never a copy: nothing is deleted (`docs/second-additions.md` section 2; decision E59). Only the project manager converts, from Project settings → How the work runs → "Convert" «تحويل», with a preview of every row that changes, as the import's preview does, and one confirmation.

| From → to | What happens |
|---|---|
| Step by step → Mixed | The project manager chooses the phases to run in sprints. In each, every leaf task becomes a backlog item of kind `task`, keeping its name, people, links, history, comments, files and check-ins, with its duration kept as `original_duration`. The phase becomes a block of planned sprints covering its current dates, laid out at the chosen sprint length. Unfinished items are placed in the sprints their planned dates fall in, and items already done in the first. Milestones stay where they are |
| Step by step → Sprints | As above for every phase; then each phase becomes an epic, holding its items |
| Mixed → Sprints | Each step-by-step phase is converted as above |
| Sprints or Mixed → Step by step | Each item becomes a task of kind `task`: its duration is its `original_duration` when it has one, or its sprint's working days; it is placed in its sprint's dates by a "start no earlier than" constraint, which is how an imported task keeps its start. Epics become phases. Sprints, reviews, retrospectives and acceptances are kept, read-only, under "From when the project worked in sprints" «من فترة العمل في دورات» on Run → Tasks. Items never in a sprint become tasks of duration 1 under a phase "Not yet scheduled" «لم تُجدوَل بعد», for the managers to plan |
| Sprints ↔ Continuous flow | The sprints end: the active one is closed as in section 7.3 with its unfinished items left on the board; past sprints are kept read-only. Or back: items in progress go into a new first sprint |

- **What never changes:** names, people, comments, files, check-ins, history, links, register entries and their links, decisions, acceptances, documents and contract dates.
- **The status rule** reads the project in its new shape from the next read; the snapshot that records the change records the rule's new version (section 17.3), and "Since you last looked" shows "How the status is set changed on {date}." «تغيّرت طريقة تحديد الحالة في {date}.»
- **Each conversion** is recorded (`approach_change`, append-only), with who, when and how many rows changed, and is shown in Project settings. It cannot be undone as one change; converting back is another conversion, which restores the step-by-step shape as above.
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
| Fix Version/s | A release | Matched by name; otherwise "Create a release" «إنشاء إصدار» or "Leave without a release" «دون إصدار», chosen in the preview |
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
2. **The preview:** the file's name; how many issues of each kind; the statuses found, each matched to a column or waiting for a choice; the sprints found; the fix versions found, each matched to a release or waiting for a choice; the people found on the team and those not; the first items as they would sit in the backlog; and what was left out and why, counted: "12 comments, 3 attachments and 40 labels are not brought in." «لا تُستورد: 12 تعليقًا، و3 مرفقات، و40 وسمًا.» With dates the importer cannot read, it says so with an example and brings the rest in without them.
3. **"Import {n} items"** «استيراد {n بند}»: one change, written as one transaction under the manager's own access, the items at the foot of the backlog in the file's order. One undo takes it all back out, unless someone has changed, commented on or linked to an imported item since, as for the other import.
4. **Again.** A second import of a file holding issues already imported skips them by their key: "24 issues are already here." «موجود هنا بالفعل: 24 بندًا.» In Arabic an issue from Jira is an item «بند», because «مشكلة» names an entry of the issue log (`docs/prd.md` section 5). Changes made in Jira since are not brought in (section 23.1).

The import is recorded in `jira_import` (section 21), as finance's spreadsheet is in `cost_import`: the file, its fingerprint, the choices made and the counts.

**Rejected:**
- Reading Jira through its API. It needs the customer's Jira credentials stored in Almodeer, a new outside connection and network host, and a sync that would have to decide whose change wins; owner decision 15 kept integrations out except Microsoft 365.
- Making sprints from the export's sprint names with guessed dates. A sprint's dates drive commitments and charts; a guessed date would be invented.
- Bringing Jira's history in as velocity. A CSV or XML export holds no sprint dates or estimate history, so the chart would show numbers no record supports. Velocity starts with the first sprint closed in Almodeer.
