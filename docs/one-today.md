# One Today across a person's projects

`docs/prd.md` section 7 sets this step and its "Done when". This note designs the build. It answers the owner's second additions, item 8: "one Today across all of a PM's projects and portfolio view worst first". The portfolio half is built: Phase 5c made Organisation → Projects the organisation's portfolio, worst first, for its leaders (`docs/closure-and-portfolio.md` section 6). This note designs the other half. The owner's build order puts it straight after Phase 5's project-management parts and before step 3g (`docs/prd.md` section 2.5, item 4a; section 2.6, question 2, taken as recommended on 20 December 2026). Section 14 lists what this note decided where those left it open, as E132 to E143; `docs/prd.md` section 2.2 records each of them.

Steps 3a to 3c, 3f, 3h, Phase 4 and Phase 5's project-management parts are built. In a project manager's words, this step answers two questions:
- **"What needs me now, on any of my projects?"** One list, the most urgent first, each line naming its project, so a project manager with several projects stops opening each one in turn to find out.
- **"Which of my projects needs me most?"** The person's own projects, worst first, each with its status and how many things need them there, one tap from its own Today.

It is still Today, the space that answers "What needs me now?" (`docs/spaces-and-registers.md` section 3.1), with its scope widened from one project to every project the person holds a role on. Nothing in it is new information: every line is something one of the person's projects already shows them, on its own Today or, for a manager's own commitments that others wait on, on its Run home, read as them, under the role they hold there.

It reuses, without building again:
- Today as built (`apps/app/src/today/`): the list of what needs the person that the server gives (`matters.list`), with its words and its ways to act (`says.ts`, `visit.ts`), its tiles, the people prompts, the Scrum moments (`apps/app/src/rituals/`) and values due (`apps/app/src/benefits/Sheets.tsx`);
- the server routes each of those reads, unchanged, called in process as the person (section 9.3), as the register exports already call them (`apps/server/src/registers/exportRoutes.ts`);
- the sponsor's short list, worst first, and its order (`docs/reports-and-sponsor.md` section 11.4; `apps/server/src/routers/sponsor.ts`; `worstFirst` in `packages/domain/src/portfolio.ts`);
- the status pipeline, which already runs as a manager for every reader (`docs/architecture.md` section 3.9.2), and the portfolio's way of reading several projects four at a time (`apps/server/src/portfolio/read.ts`);
- the project switcher, the sidebar's projects list and the session that holds the project open (`apps/app/src/shell/Projects.tsx`, `apps/app/src/kit/frame/`; `apps/app/src/state/session.tsx`), and the navigation's one list (`apps/app/src/shell/navOrder.ts`).

**Rebuilt on 24 December 2026.** The step was first built as cards, a ring and a sentence over them, each worked out in the app. It now stands on the same list as every Today, `matters.list`, one project at a time, put in one order, and is drawn as tiles (`docs/design-system.md` section 15). This note says what is built; sections 11.4 and 14 keep what was found and decided on the way, with a line where the rebuilding changed it.

It adds no table, no column and no migration, and nothing in it calls Deputy. It is built in two tracks side by side and joined (section 15). **Meetings, minutes and the conversation come after this step**; when step 3d adds the next meeting to Today, it rolls up as briefs do (section 5.1).

## 1. Done when

Checked on the seeded demo, with today pinned to Wednesday 10 March 2027. Where an item says so, a server test moves the pinned date. The demo's projects keep their figures from the earlier steps: the Qamar patient portal (QPP), Wadi Ghaim refill app (WGR) and Qamar lab results app (QLR), each made by `pnpm db:seed`. The seed's roles on them are:

| Person | QPP | WGR | QLR | Projects held |
|---|---|---|---|---|
| Layla Haddad | Project manager | Project manager | – | 2 |
| Hana Aziz | Co-manager | Co-manager | Project manager | 3 |
| Yousef Karim | Team (technical lead) | Team (team lead) | Team | 3 |
| Omar Saleh | Sponsor | Sponsor | Sponsor | 3 |
| Salma Rahman | Client representative | – | Client representative | 2 |
| Lina Farouk | – | Team | – | 1 |
| Rami Aoun | Vendor representative | – | – | 1 |
| Reem Khatib | – | Client representative (product owner) | – | 1 |
| Faris Nasser, Maha Qasim, Noura Al-Faisal | No project role (owner, admin, portfolio lead) | | | 0 |

This step adds no new fictional organisation, person or project (section 11).

1. **Offered to those with two or more projects.** Layla, Hana, Yousef, Omar and Salma are offered "All my projects" «كل مشاريعي» as the first choice of the project switcher, on the phone's action sheet, in the desktop sidebar's projects list and the tablet rail's, and under Go to in the command palette. Lina, Rami and Reem are not: their Today is unchanged (its screenshot matches the baseline taken before this step), and `/today/all` opens their Today. Faris, Maha and Noura still land on the portfolio and are offered no All my projects (section 3).
2. **Layla lands on it.** Layla signs in on a fresh browser and lands on Today scoped to All my projects: the page's line counts what needs her on QPP and WGR in the forms of section 4.5, and the number beside Today in the sidebar, on the rail and on the phone's tab is the same one. Layla chooses QPP in the switcher: QPP's own Today opens, as before. On her next sign-in on that browser she lands on QPP's Today, as she left it; choosing All my projects again brings her back to it (section 4.2).
3. **Each line names its project.** The dark tile and every row of the list say the project's whole name, "Qamar patient portal" or "Wadi Ghaim refill app", for the eye and the ear alike. In Arabic the name keeps its own direction and has a line to itself (section 5.2).
4. **The same lines as each project's Today.** A server test signs in as Layla, Hana, Yousef, Omar and Salma and, for each project they hold, compares the digest of `today.project` with what the project's own routes return for the same person on the same day: the commitments, deliveries, questions, Not heard yet lines, private reviews and values due, and the Scrum moments. What needs the person comes from `matters.list` on both pages, one read for each project, so the two can't differ; the number on All my projects is the sum of the numbers of each project's Today (section 5.4; decision E138).
5. **Worst first.** Your projects «مشاريعك» lists Hana's projects as the portfolio and the sponsor's list order them: QPP "At risk", with "26 Sep 2027 if the rest goes to plan, or 8 Dec 2027 at the pace so far" and its contract date, 31 Aug 2027; then QLR "Finished", with "Finished on 28 October 2026, 28 days after its contract date" and no other date; then WGR "On track", with 15 Jul 2027 and its contract date, 29 Jul 2027 (the finish's words are `finishWords.ts`'s; `docs/architecture.md` section 3.19); Layla's lists QPP, then WGR. Salma, who reads no live status (`docs/prd.md` section 3.1), sees no status or likely date: her rows follow the contract date, QLR, then QPP. A unit test of `acrossMatters` finds what is late first, then by day, then what has no day, with a project's own things in its own order (section 5.3).
6. **A line opens its project, in the right role.** Layla presses a WGR line: WGR becomes the project open, so Plan, Run and Report show WGR; the line's target opens as WGR's own Today would open it; and the Today tab returns to All my projects. Hana opens a QLR line as its project manager and a QPP line as co-manager. An end-to-end test opens every line of every seeded person's All my projects and meets no page that refuses them or sends them elsewhere (section 4.3).
7. **Acting in place.** From All my projects, Yousef says when QPP's Write the solution design document will be done, in a panel over the page; the row keeps its place and says what he said, the number goes down, and QPP's own Today no longer asks him. Omar answers a QPP question in the same way. The project open does not change for a panel (section 4.3).
8. **What waits on you.** The line "When you have time" under Layla's tiles says "Solution design accepted: 3 people wait on you", of the Qamar patient portal, past its due date of 7 March 2027, counted and not named, and opens it. Yousef's first thing is "Write the solution design document", past its due date of 14 February 2027, with the way to say when it will be done, counted as QPP's Today counts it. Salma is told that "Client review of the design" waits for two late pieces of ours, never that it is late, as her page on QPP tells it (section 5.1); it is not counted, since nothing is asked of her.
9. **The sponsor's page holds what waits.** Omar, sponsor of all three projects, opens on the same page at `/sponsor`. Its dark tile holds the question he must answer first, by 15 March 2027, and the list beside it the one by 24 March 2027. The dark tile's "Give your answer", or a press on the row, opens the question in a panel over the page. A project's row still opens that project's home. A sponsor of one project still opens on its home (section 5.6).
10. **Mixed roles.** Hana's QPP and WGR lines are a co-manager's: no row that only the project manager acts on (plans to approve, documents to approve, people to talk to) and no private review. Her QLR lines are a project manager's, people prompts and private reviews among them where QLR's own Today shows them (section 3).
11. **The warning stays with its project.** A server test moves the date to 17 March 2027. The digests of Layla and Hana hold "From Wednesday 24 March 2027, Omar Saleh will see Off track unless the likely finish comes back to 31 August 2027 or earlier."; Yousef's and Omar's hold none (`docs/reports-and-sponsor.md` section 10). It is a dated row of "Coming up" on the project's own Today and is not counted: what would change it is already in the list.
12. **Values due, archived projects included.** A server test moves the date to 2 April 2027. Hana's All my projects shows "QLR · Clinic staff print fewer results: the value for March 2027 is due." with "Record a value", recorded in place; Omar's page asks for the value of Fewer calls to clinics asking for results, due since 1 April 2027. The test then archives QLR: QLR leaves Your projects for everyone, and the two value lines stay until recorded; once they are, nothing of QLR is left on All my projects (section 5.7; decision E142).
13. **Private reviews stay the holder's.** Nothing on Layla's page says that a review is there. "Private to you" «خاص بك» at its foot opens a panel that lists the reviews of Project kick-off and Solution design accepted, under "Nobody else can open these." Hana's panel shows none of QPP's. A server test reads every `today.*` response as Hana, Yousef, Omar, Faris, Maha and Noura and finds no private review of Layla's, and as Layla none of Hana's (section 7).
14. **People prompts stay in their project, and nothing is by person.** Layla's "Private to you" holds "Prompts about people" once for each project that has some, and it opens that project's Today with its prompts; no prompt, name or reason leaves its project's response. A server test reads every `today.*` response for every seeded person and finds no count, group, order or filter keyed by a person across projects, and no field that joins one person's records on two projects (section 7; decision E137).
15. **The sponsor reads no one's check-in.** As Omar, no `today.*` or `sponsor.projects` response holds another person's check-in, a confidence level, an at-risk or will-miss mark from a check-in, a people prompt or a private review: the test of decision E32 now covers the new routes. A server test also makes Yousef the sponsor of Jabal Sahr clinics booking (the existing fixture project of `apps/e2e/fixtures/second-project.ts`): in Yousef's All my projects that project gives its questions and values due only, though Yousef reads check-ins on QPP (section 5.6).
16. **A guest sees their own side only.** Salma's lines are those her guest home shows her on QPP and on QLR, and nothing else: no status, likely date, readiness, register entry or our side's work. A direct call to `today.project` for WGR as Salma, or for any project as someone who holds no role on it, Faris included, is refused (section 7).
17. **Not heard yet, the soonest first.** On Layla's and Hana's All my projects the line "When you have time" says what was not heard, by its name where it is one thing and by their number where there are more. It opens that project's Run → Not heard yet, or a panel of them, soonest first, each with its project's name, where they stand on several. On the seed there is none: what Qamar Health Cluster owes QPP waits for two designs of ours that are late, and held-up work is not asked about (`docs/foresight.md` section 8.2). Yousef, Omar and Salma have no Not heard yet lines (decision E102).
18. **Since you last looked, as a mark only.** A server test changes a WGR task's date as Hana. The way at the foot of Layla's All my projects then reads "Changes on one project" «تغييرات في مشروع واحد», with how many projects changed and not how much; it opens WGR's list in a panel. Before that it reads "What changed" «ما تغيّر». Opening All my projects starts no "Since you last looked" list and clears no line: a project Layla has never opened has no mark, and its first visit still reads "Nothing yet. From now on, this lists what changes between your visits." (section 5.1; decision E140).
19. **A lesson that fits.** The line "When you have time" says "3 past lessons" «3 دروس سابقة» for Layla, and opens the three that are offered on QPP in a panel, first "Training clinic staff in groups of eight worked.", and among them "Hosting approval took seven weeks, not ten working days." (`docs/knowledge-and-archive.md` section 1, item 18; worked out again at build, section 11.4); answering it there answers it on QPP. Yousef has no such link.
20. **What opening prepares, once.** Layla opens All my projects: the page shows at once from what is stored; then, once per project for the app's session, the steps each project's Today runs on opening run as Layla, one project at a time, and the people prompts and private reviews appear once theirs have run. Opening QPP's Today afterwards runs none of them again. A server test finds `today.prepare` as Yousef or Omar runs no manager's step (section 5.5; decision E140).
21. **Phone, tablet and desktop.** On a 390-wide phone: the bar with "All my projects" and the project open under it; the page's line; the dark tile, whose button is whole above the tab bar at 390 × 664 and at 375 × 553, in both languages; the list; the projects on one calendar; every control at least 44 points. On a desktop the dark tile and the list stand side by side, and the head of the sidebar reads "All my projects" (section 4.4).
22. **Fast enough for ten projects.** The bench of section 8 measures, on the development machine, ten projects the size of QPP held by one project manager, and four times as many for 25, and meets every number of section 8.2; the figures are recorded in `docs/status.md`. Opening All my projects sends one HTTP request for every project's lines.
23. **With Deputy off,** everything in this step works. A server test with the fake AI provider counting calls opens All my projects as every seeded person with two or more projects and finds no call made by this step's routes (section 10).
24. **One organisation at a time.** `isolation.test.ts` finds that `today.project`, `today.archivedDue` and `today.prepare` return or touch nothing of the second test organisation, and a person who belongs to both sees, in each, only that organisation's projects (decision E132).
25. **Figures worked out again.** Every figure section 11.4 lists is computed again with the code that ships, and this note, its journeys and fixtures are corrected wherever one differs.

### 1.1 For the whole step

- Every new or changed screen works in English and Arabic (right to left), in light and dark, on phone, tablet and desktop web, passes axe with no violations, and is in the screenshot matrix. The design review is in `docs/design-review/one-today/`, and the step's report is in `docs/status.md`.
- One drawing is the page's own: the projects on one calendar, each with its contract date and where the pace so far takes it (`Ends`). Everything else is Today's own tiles and rows (`docs/design-system.md` section 15).
- No table is added, so no row-level security policy changes; the privacy tests of section 7 cover every new route for every role, and `isolation.test.ts` covers both organisations.
- The journeys of section 11.3 pass.

## 2. Rules this step keeps

- **Nothing invented.** Every line is a line one of the person's projects shows them, on its own Today or, for a manager's own commitments others wait on, on its Run home, in the same words, with the project named. Every count is that project's count. Nothing is added up across projects except the number of things in the page's line, and how many projects hold them.
- **The PM decides.** All my projects acts on nothing by itself. There is no bulk action: no "approve all", "mark all as seen" or check-in on several projects at once, because each of those is a decision about one project and its people.
- **No data entry for its own sake.** Nothing new is asked of anyone. The person's choice of scope is remembered on the device.
- **Honesty is safe.** Nothing here builds a picture of one person across projects: no line, count, order, group or filter by person crosses a project's edge. A person's check-ins on one project never reach someone who reads them on no project; a sponsor reads no one's check-in anywhere.
- **No scores.** Projects are ordered by their status and dates, never by who runs them. The number is the person's own, with no history.
- **Calm.** The same colours as Today: the status stones and the two attention colours, with words. A project with nothing for the person shows its row and no line. The page never lists more of a project than its own Today would, and three rows of a list show before the rest are asked for.
- **One next step.** The dark tile holds the most urgent thing across every project, and its button is the page's one orange action.

## 3. Who gets it

**Everyone with a project role on two or more projects of the organisation open that are not archived** (decision E132): a project manager first, and equally a co-manager, a team member, a sponsor, a client's or vendor's representative or an observer. The roles may differ from project to project, as Hana's do; each project's lines come from the role held there.

| Person | What they get |
|---|---|
| Project manager or co-manager on two or more | All my projects, with each project's managers' lines; a project manager's people prompts and private reviews only on the projects they manage as project manager |
| Team member on two or more | All my projects with their own commitments that need a word, their stand-ups, the asks for word to them and the values due to them |
| Sponsor on every project they hold, two or more | The same page, at `/sponsor`: the questions addressed to them and the values due to them across projects, then their projects, worst first (section 5.6) |
| Sponsor on some projects and another role on others | All my projects; a project where they are sponsor gives its questions and values due, and its row reads the status in the sponsor's words |
| Client or vendor representative on two or more | All my projects with what their side owes and, for a client, the deliveries waiting for their answer, project by project, read through their party as now |
| Observer on two or more | All my projects with the rows of Your projects and the status in the sponsor's words; nothing needs an observer, so the page's line reads that nothing needs them |
| Anyone with one project | **No change.** Today is as it is now, the switcher offers no All my projects, and `/today/all` opens Today |
| Owner, admin or portfolio lead with no project role | **No change.** They land on the portfolio (decision E125). Projects they hold no role on never appear in All my projects, even when they also hold roles on two others |

Archived projects do not count towards the two and are not listed, with one exception, values due (section 5.7). A guest's access to a project ends when it is archived (decision E70), so Salma, once QLR is archived, holds one project and is no longer offered All my projects.

**One organisation at a time.** The app acts in one organisation per request (`setRequestOrg`; every transaction sets `app.org_id`), and a person's personal organisation and their employer's are kept apart by design (`docs/prd.md` section 3.4). All my projects covers the organisation open; the switcher's Organisation group still moves between them. Owner question 2 asks whether the owner wants more.

## 4. Where it lives

### 4.1 Today, scoped to All my projects

All my projects is a scope of Today, not a new space or a new top level (decision E133). Today answers "What needs me now?"; across projects the question is the same, so the place is the same. A fifth space or a top level of its own would make the person choose between two places that answer one question. Knowledge sits outside the spaces because it answers questions about no project (decision E78); this answers Today's question about every project the person is on.

- **The address** is `/today/all` (`apps/app/app/(app)/today/all.tsx`). `/today` stays one project's Today. A person offered no All my projects who follows the address lands on `/today`.
- **The session keeps two things apart** (`apps/app/src/state/session.tsx`): the project open, which Plan, Run, Report and every project page show, as now; and Today's scope, `all` or `project`, which only Today reads. Choosing All my projects changes the scope and opens `/today/all`; the project open stays as it was. Choosing a project, in the switcher or from a row of Your projects, sets the scope to that project and opens its Today, as choosing one does now.
- **Where it is chosen.** "All my projects" «كل مشاريعي» is the first choice of the Projects group in the project's menu, on the phone's action sheet and in the desktop sidebar's and tablet rail's projects list, with a mark when chosen; and a Go to entry in the command palette. The words are the ones search already uses for the same set of projects (decision E79; `packages/i18n/src/messages/askEn.ts`), so one name means one thing.
- **What the bars say.** The head of the sidebar, and on a phone the pill at the top, reads "All my projects" while Today is in that scope, with the project open named under it on a phone, and opens the project's menu. On every other page it names the project open.
- **The Today tab and the sidebar's and the rail's Today** open Today in the scope last chosen (`todayHref` beside `landingFor` in `apps/app/src/shell/navOrder.ts`). The number beside Today counts the same things as the page's line (section 5.4). (The app has no "G then 1" shortcut, which this note first named.)
- **The sponsor.** For a person who is sponsor on every project they hold, All my projects is the same page at `/sponsor`, their Today's address; the menu's All my projects opens it. For anyone else it is `/today/all`.

### 4.2 Landing

- A person offered All my projects lands on Today in the scope they last chose on that device, kept for the person per organisation (`lib/choice.ts`, beside the project they chose there) and forgotten at sign-out with the rest of the device's copy. A tab reads both once, as it opens, and keeps to them: what is chosen in another tab is for tabs opened later.
- The first time on a device, that is All my projects: the person the step is for is the one with several projects, and the scope that shows all of them is where they should start. The choice is then theirs.
- A sponsor on every project they hold lands on `/sponsor`, as now; leaders with no project role on the portfolio; everyone else on Today, as now (`landingFor` in `apps/app/src/shell/navOrder.ts` and `apps/app/app/(app)/index.tsx` gain the scope).

### 4.3 Opening a line, in the right role

Each line was composed under the role the person holds on its project, so it opens only what that role may open.
- **A line that opens a page** (a register filtered to what it counts, a plan at its second opinion, Run → Not heard yet, a document to approve, the people prompts) makes the line's project the project open (`setProject(id, { stay: true })`), then opens the page the line opens on that project's own Today. Plan, Run and Report follow that project. Today keeps its scope, so the Today tab returns to All my projects. On a phone the page is pushed in its own space, with the way back it came by, as a page opened from a project's Today is now.
- **A line that is answered in place** (a day for the person's own work, a sponsor's decision, how a decision turned out, a value to record, a task) opens a panel over All my projects for the line's project, without changing the project open (`apps/app/src/today/all/MatterPanel.tsx`). What was done is then said in the row, in the place of its button, with Undo where it can be undone.
- **A line of a project where the person is sponsor** opens that project's home, `/sponsor?project={id}`, or its question in a panel.
- **A row of Your projects** opens that project's Today, in the role held there, and sets Today's scope to it, as the switcher does.
- **The people prompts** open only on their own project's Today: the row opens it with the prompts' panel, as the button does there.
- An end-to-end test opens every line and row of every seeded person (gate item 6), so a line can never lead to a page its role is not offered (`spacesFor` in `navOrder.ts`).

On iOS, from the store release gate, opening a line on a project where the person's role is offered a different set of spaces rebuilds the native tabs, as moving to such a project does now (`docs/design-system.md` section 8.3).

### 4.4 By device

The page is made of tiles (`docs/design-system.md` section 15), at most nine of them, in one order on every width:
1. **the head**: today's date, and the page's line, "6 things need you on two projects" (section 4.5), with the greeting and the day under it, or the projects that aren't counted because they didn't load;
2. **the dark tile**: the first thing that needs the person, whichever project it stands on, with its facts and its one orange button;
3. **"5 more things need you"**: the others, one row each, in the order of section 5.3 and in two lines: what is to be done, then one fact of it with its project, and its day, if it has one, at the end. What belongs to a question or a decision is read where the row opens it. The whole row opens it. Beside a taller dark tile the rows stand a little further apart, so that both tiles end together. Four show, and the rest are one press away;
4. **Your projects**, worst first, on one calendar: each with its status, its contract date and where the pace so far takes it;
5. what can wait, in one line of links under the tiles, **"When you have time"**: the person's own work that others wait on, what to check in Knowledge, what was not heard yet, values due on archived projects, and the lessons of earlier projects. One of a kind is named and opens itself; of several, the number opens them all in a panel;
6. at the other end of the same line: "Private to you" for whoever manages a project, and "What changed", which says on how many projects something did.

- **Phone.** One column in that order. The bar at the top names the scope and the project open, and holds search and the person's menu. The page's line is one line, with the projects it counts under it, so the dark tile's button is whole above the tab bar, on 390 × 664 and on 375 × 553, in both languages.
- **Tablet and desktop.** The dark tile and the list stand side by side until the whole list is asked for; then each takes the page's width.

### 4.5 The question and the page's line

| Screen | Question | The page's line |
|---|---|---|
| All my projects | What needs me now, on any of my projects? | One of the lines below |

| Case | English | Arabic |
|---|---|---|
| Several things | {n} things need you on two projects | {n} أمور بحاجة إليك في مشروعين |
| One thing | One thing needs you on one project | أمر واحد بحاجة إليك في مشروع واحد |
| Nothing on any project | Nothing needs you on any project | لا شيء بحاجة إليك في أي مشروع |
| Every project began this week | Two projects began this week | بدأ مشروعان هذا الأسبوع |
| A project that didn't load | {n} things need you on what was loaded | {n} أمور بحاجة إليك فيما حُمّل |

The words are `headlines.all` in `packages/i18n/src/headlines.ts` and `allDayEn.ts` with `allDayAr.ts`; the count agrees with its noun in both languages. The number is how many matters are open (section 5.4), and the projects are those that hold one. What the first thing is, is said by the dark tile: "19 commitments wait on two late tasks".

### 4.6 States

- **Loading.** The page's outline, its head and three tiles; the device's kept copy shows at once on a later visit and is replaced when the answer comes. The page waits for every project's matters, so a smaller number is never shown first. What is quieter comes after and holds nothing up.
- **A project that did not load.** Its row in Your projects says so with "Try again", which asks for that project alone, and the page's line says that what needs the person there isn't counted. Where none loaded, the page says so with one "Try again" for all.
- **Nothing for the person on any project.** The line of section 4.5, and Your projects as the page's first tile.
- **Offline.** The kept copy, with the app's offline line, as every page.

## 5. What it holds

### 5.1 Each kind of Today line

What needs the person is one list, `matters.list`, which the server composes for each project as the person (`apps/server/src/matters/compose.ts`, `packages/domain/src/matters.ts`). Each project's own Today reads the same list, so nothing here is worked out twice. Everything in it counts; nothing beside it does.

| Where it stands | What it is | Who has it |
|---|---|---|
| The dark tile and the list | Late tasks that others wait on; questions the contract leaves open; facts to check; unfinished work to move; a decision to look back on or to make; a task that will miss its date; an entry past its date; a delivery without an answer; an accepted milestone still open in the Schedule; a client's request; a signed change whose date, fee or work the project doesn't have yet (the project manager's alone) | Managers |
| The same | The person's own work that is past its date or due this week; a manager's ask for a date; the day's stand-up; the sprint's moments (`docs/delivery-and-agile.md` section 11.2) | Whoever's work or sprint it is |
| The same | A decision addressed to them; a value due on a benefit they own | The sponsor; a benefit's owner |
| The same | A delivery that waits for their answer, by the deliverable it hands over once a manager tied the milestone to one, or as what the milestone hands over: its own name often says "accepted" already. Where silence accepts it, there is no "Not this week". What their side owes and can give now; a review waits for nothing once what it is of was delivered | A client's or vendor's representative |
| When you have time | The person's own work that others wait on, with how many and never who. What stands in the list already isn't said twice | Everyone on our side |
| The same | What a colleague asked the person to check in Knowledge, with who asked and when. It is of no project, so nothing goes from one project to another with it (`docs/knowledge-and-archive.md` section 15) | Whoever keeps the item |
| The same | Whom nothing was heard from, needed soonest first | Managers |
| The same | Values due on an archived project (section 5.7) | The benefit's owner, or its managers |
| The same | The lessons of earlier projects that may fit, each with its three answers | Managers |
| Private to you, a panel | Private reviews that are ready, and prompts about people, each under its project | The project manager; a co-manager's own reviews |
| What changed since you last looked, a panel | Each project's list, project by project. The way to it reads "Changes on one project" while a list holds something, and "What changed" while none does | Everyone with a project role |

**What stays on the project's own Today:** where the project stands, its commitments and its cost in figures, Coming up, with the warning that the sponsor will read a worse status, the meetings to prepare, and unfinished setup. None of it needs the person by a day, and across ten projects it would bury what does.

**"Not this week"** puts a thing off here as it does on its project's Today (`matters.putOff`): it leaves the list and the number on both, and comes back next week, or as soon as something new is in it.

### 5.2 How a line names its project

- **By its whole name**, on the dark tile and last among a row's facts, quieter than the thing itself. A code would have to be learnt, and two projects are told apart by their names.
- In Arabic a name keeps its own direction (`isolateName`) and has a line to itself.
- What the dark tile's buttons are about is said with them for whoever hears the buttons one after the other. A row is one press, and its name says what it does: "Record the review of Sprint 4".
- A line about a person keeps the words it has on its project's Today.

### 5.3 Order: late first, then the soonest day

- **The list** is ordered by one rule, `acrossMatters` in `packages/domain/src/matters.ts`: what is late first, then what its owner says will miss its date, then by the day it is needed, then what can be done any day. Things that tie keep the order their project's own Today gives them.
- **What was dealt with on a project's Today leaves the page**, and the next thing takes its place on the dark tile, for the project manager, a co-manager, the sponsor, the client and a vendor. The page's own line then says the last thing that was done, in words, with Undo where it can be undone; the earlier ones are behind "and 1 more". Nothing is counted over days, and nobody else sees it. What was done in part, such as asking one of two people, stays in hand.
  - **Why it changed.** It used to keep its place until the page was left, so that nothing moved under the hand. With five things to do, that left a page of finished tiles, and the next thing had to be looked for. The reason itself is kept in another way: only the tile that was answered goes, everything else is seen on its way to its new place, a second press on the same spot within 400 ms is held back, and Undo brings the thing back into hand.
  - **What the line says is what the server did**, "Asked Yousef and Dana for a date", never what was pressed. Where the server refuses, the thing stays in hand and says so. Where a thing can't be taken back because somebody has read or answered it, the line says that and offers no Undo.
- **On All my projects and on the Today of someone on the team** it keeps its place and says there what was done, until the page is opened again.
- **A project's place** in Your projects is the sponsor list's and the portfolio's: off track, then at risk, then on track, then no status (or a status the person does not read); then the nearest contract date; then the name (`placeOrder`, `packages/domain/src/today.ts`). For a guest, who reads no status, this is the contract date, then the name. Archived projects are not listed (section 5.7).
- **What comes next from a client's or a vendor's side** stands under their list, one line for each project: its day, its name, how many things from the project team come first, and the project. It is what that project's own Today has as what comes next (`comesNext`, `apps/app/src/today/all/across.ts`), so a page with nothing to answer still says what they are to bring.
- **Nothing is ordered by person.** No line moves because of who owns it, and nothing groups by owner (section 7).

### 5.4 The number

- **One number**, `matters.length`: the things that need the person and are still open. The page's line, the sidebar, the rail and the phone's tab all say it (`useNeeds` in `apps/app/src/shell/useFrameFacts.ts` reads the same lists).
- **Across projects it is the sum** of what each project's own Today says, because it is the same list read once for each. While a project's Today shows, the number is that project's.
- A project that did not load isn't counted, and the page says so.

### 5.5 What opening it prepares

A project's Today does some work when it opens: it records the project manager's new people prompts and prepares their private reviews in their own transaction (`people.refresh`, `privateReview.prepare`), and for the managers it runs the contract's step (`dates.prepare`, which composes a payment request for an acceptance given in the app, opens a slip decision for a will-miss check-in and prepares a report due) and keeps the registers current (`drafting.prepare`) (`apps/app/src/living/data.ts`, `apps/app/src/registers/data.ts`).

All my projects runs the same steps (decision E140): once per project for the app's session, after the page is shown, one project at a time, as the person, through `today.prepare`. The guards are shared with each project's Today, so opening a project's Today afterwards runs none of them again in that session. Where a step recorded something, that project's list and digest are read again; the rest show at once.

Opening All my projects is never a visit to a project: it does not start a "Since you last looked" list, move its `seen_at` or clear a line (gate item 18).

### 5.6 The sponsor

A person who is sponsor on every project they hold has the same page, at `/sponsor` (decision E134; `docs/reports-and-sponsor.md` section 11.4).
- **What waits for them** are the questions addressed to them and the values due of the benefits they own, the earliest day first. "Give your answer" opens the question in a panel with its answers, and what they answered is said where the button was.
- **Their projects** stand under it, worst first, with the status in the sponsor's words. A row opens that project's home; a sponsor of one project opens on its home.
- **In anyone else's All my projects** a project where they are sponsor gives these two kinds and nothing more, and its row reads the status in the sponsor's words. No commitment, check-in, confidence, people prompt or private review of that project reaches them through this step, whatever they read on their other projects (decision E32).

### 5.7 Archived projects

Archived projects leave All my projects, as they leave the sponsor's worst-first list and every reminder (decision E69), with one exception: **values due** (decision E142). Benefits are measured after a project closes (decision E122), and the person who owns one has usually moved to other projects by then, which is exactly when one place for everything due helps. `today.archivedDue` reads, in one request, the values due on the archived projects where the person holds a role on our side and owns a benefit or manages the project, through the same `benefits.due` the archived project's Today reads. Each line opens the benefit on its archived project, where recording is allowed.

## 6. Who sees what

| Item | PM | Co-manager | Team | Sponsor | Client / vendor | Observer | Owner, admin, portfolio lead without a role |
|---|---|---|---|---|---|---|---|
| All my projects, with two or more projects | Yes | Yes | Yes | Yes, at `/sponsor`, or at `/today/all` when they hold another role too | Yes | Yes | Never, for projects they hold no role on |
| Each project's lines | The lines that project's Today shows them | The same | The same | Questions to them and values due | Their side's, as their guest home shows them | None | – |
| Your projects: status and likely finish | Yes | Yes | In the sponsor's words | In the sponsor's words | **Never** (no live status, `docs/prd.md` section 3.1); name and contract date only | In the sponsor's words | – |
| "Changes on one project" | Yes | Yes | Yes | Yes | Yes | Yes | – |
| People to talk to | **Their own projects' row only** | Never | Never | Never | Never | Never | Never |
| Private reviews | **Their own only** | **Their own only** | Never | Never | Never | Never | Never |
| Not heard yet lines | Yes | Yes | Their own asks for word | Never | Never | Never | Never |
| Values due | Those they own, and on archived projects those of benefits they manage | The same | Those they own | Those they own | Never | Never | Never |

## 7. Privacy

Each line comes from the person's own role on its project, read as them, never widened (decision E137).

- **Read as the person, project by project.** Each project's digest is composed in transactions as the person (`ctx.run`, `app.user_id` set), by calling the routes that project's own Today calls, in process (section 9.3). Each route keeps its own checks: `app.project_role`, row-level security, the definer functions' rules. So a digest can never hold what the same person's project Today would not show them. Nothing reads across projects in one query, and nothing runs as anyone else, except the status pipeline's run as a manager, which every reader's status already uses and which returns to the reader only what `app.project_status` gives them (`docs/architecture.md` section 3.9.2).
- **Only projects the person holds a role on.** `today.project` refuses a project where `app.project_role` is null (`notOnProject`), so an owner, admin or portfolio lead never reaches a project's lines through this step, even where they could read its row.
- **People prompts and private reviews stay the holder's.** They are read only where `owner_user_id = app.user_id()`, as now. They appear only in the holder's own response, each under its own project, in the panel that "Private to you" opens: the prompts as one line that opens the project's own Today, the reviews by the milestone they are of. Until it is opened the page doesn't say that either is there. No prompt is ever joined with another project's: there is no "may have too much on across your projects", and no line says the same person was raised on two projects (owner question 1). Neither is cached anywhere a different person's request could read: the server keeps no digest, and the device's copy is the person's own and forgotten when another account signs in (`apps/e2e/tests/session.spec.ts`).
- **Nothing ranks people.** No line, count, order, group or filter is keyed by a person across projects; projects are ordered by their status and dates, never by their project manager, and no row names one. Late work keeps the owner's name it has on its project's Today, and the order never depends on it. A server test reads every `today.*` response for every seeded person and finds no such key (gate item 14).
- **A sponsor never sees another person's check-in.** A sponsor's project gives only its questions and values due (section 5.6). The test of decision E32 covers `today.project`, `today.archivedDue` and `sponsor.projects` (gate item 15). A person who is team on one project and sponsor on another reads check-ins on the first and none on the second.
- **Guests through their party.** A guest's lines come from `app.my_party_commitments` and their party's deliveries, project by project; a guest of two projects reads each through the party they represent there.
- **One organisation.** Every request acts in the organisation open; `isolation.test.ts` covers the new routes (gate item 24).

## 8. Speed

### 8.1 How it stays fast

Today for one project was first composed in the app from about thirty queries for a project manager: the commitments, the reading's counts, the plans, the contract's dates, documents and deliveries, the decision and change logs, the registers' drafting state, the warning, the Scrum moments and more. Ten projects asked that way would be two to three hundred requests from a phone. So (decision E139):

- **One digest per project, composed on the server.** `today.project({ projectId })` calls the routes that project's Today calls, as the person, in process, and returns only what Today's composers need: counts, ids, dates, names and the few words a line shows (section 9.2). A digest is a few kilobytes, where the lists behind it are tens.
- **One request for all of them.** The app asks for every project's matters and digest at once; the app's batching link (`httpBatchLink`, `apps/app/src/lib/trpc.ts`) sends them as one HTTP request. The matters are what the page waits for; what the digests hold stands under them.
- **Four at a time per person.** The server composes at most four of one person's digests at once, as the portfolio reads four projects at a time (`BATCH` in `apps/server/src/portfolio/read.ts`), each digest reading over one connection, so one person's All my projects holds at most four of the pool's ten connections (`packages/db/src/client.ts`) and never starves other requests.
- **Kept on the device, refreshed one project at a time.** Each digest is a query of its own, kept with the app's offline copy, fresh for 30 seconds and asked again when the window regains focus. After a change made in the app to one project, that project's digest alone is asked again.
- **No cache of digests on the server.** A digest is one person's and holds private kinds; a shared cache would have to be cleared on every other person's change on the project. The expensive parts are already kept: the status pipeline records its snapshot under the evidence's fingerprint, and the replay is kept under its own (`docs/foresight.md` section 15.1).
- **Not a database function.** The rules behind Today's lines live in TypeScript: commitments' reasons come from the schedule engine, the counts from `packages/domain`, the Scrum moments and Not heard yet from their domain modules. Writing them again in SQL would make a second rule that could disagree with the first.

### 8.2 Numbers to meet

Measured by `apps/server/scripts/bench-today.ts` on the development machine, as the portfolio's figures were (`docs/closure-and-portfolio.md` section 13.1), with the statuses already recorded ("warm") and again after a change in every project ("cold"). The bench's projects are copies of QPP, about 35 tasks and 28 commitments each, held by one project manager.

| Measure | Number to meet |
|---|---|
| Projects served for one project manager | 10, the design load; checked at 25 |
| One project's digest, as its project manager | 400 ms at the 95th percentile, warm |
| One project's digest, as a team member | 200 ms at the 95th percentile, warm |
| All my projects, 10 projects, the one request | 1.5 s at the 95th percentile warm; 2.5 s cold |
| All my projects, 25 projects | 4 s warm |
| A later visit, from the device's copy | The page's line and its tiles shown within 300 ms, then replaced |
| HTTP requests on opening | 1 for every project's lines; `today.prepare` after it |
| After a check-in on one project | 1 request, that project's digest |
| Database connections held by one person's All my projects | At most 4 |
| `today.prepare` for 10 projects | Within 5 s, in the background, never holding the page |

If the bench misses a number, the slowest sources move first from calls in process to shared loaders that read in one transaction per project; then, if still needed, a cache of digests on the server keyed by person, project and the project's last change. Either is recorded in `docs/architecture.md` section 3.18 with the figures that called for it.

**Measured** by `apps/server/scripts/bench-today.ts` with copies of QPP of 28 tasks and 32 assignments each, on the development machine, whose four cores the server, Postgres, the bench and other work share: at build, on 22 December 2026, once the loads of a digest were shared (`docs/architecture.md` section 3.18.1), and again on 24 December 2026, once the routes of a digest read together in one reading.

| Measure | Number to meet | 22 December | 24 December |
|---|---|---|---|
| One project's digest, as its project manager, warm | 400 ms p95 | 375 ms (median 275) | 238 ms (median 180) |
| One project's digest, as a team member, warm | 200 ms p95 | 189 ms (122) | 127 ms (78) |
| All my projects, 10 projects, the one request, warm | 1.5 s p95 | 1.86 s (1.68): missed | 1.21 s (0.96) |
| All my projects, 10 projects, cold | 2.5 s | 2.12 s (1.80) | 1.04 s (0.90) |
| All my projects, 25 projects, warm | 4 s | 4.60 s (3.97): missed | 2.38 s (2.01) |
| HTTP requests on opening | 1 for every project's lines | 1 | 1 |
| Database connections held by one person's All my projects | At most 4 | 4 | 4 |
| `today.prepare` for 10 projects | Within 5 s | 3.84 s at most | 2.18 s at most |

Every number is met, so the second step above, a cache of digests on the server, is not built.

## 9. The data model and routes

### 9.1 No table

No table, column, function or migration is added. The scope is kept on the device. The digests are composed on read from the routes Today already reads. Row-level security is unchanged.

### 9.2 Domain

`packages/domain/src/today.ts`, pure, with `today.test.ts`:
- `TodayDigest`, the shape both tracks agree on first (section 15): the project's id, the person's role there, the project's day, the row's status as the person reads it (`app.project_status`'s word, which orders the rows, `shown`, the word the row prints, since, updated, `finish` as `finishOf` gives it, contract; absent for a guest), and, by kind, only what the composers need: the counts behind "Waiting for your decision", the warning, the Scrum moments, the person's own commitments at risk (id, name, due, reasons, how many wait on it, the person's id for the check-in), the commitments at risk that matter most, a guest's side and deliveries, a sponsor's questions, Coming up, Not heard yet's three, the asks for word, private reviews ready (id, milestone, date), values due, briefs in the next two working days, the offers, and whether "Since you last looked" holds an unopened line.
- `todayCounts(sources)`: the counts behind "Waiting for your decision", moved from the app's hooks (`useMoneyCounts` in `apps/app/src/money/counts.ts`, `useRegisterCounts` with `registerCounts`, and `useContractDecisions` in `apps/app/src/living/data.ts`) so the app's per-project Today and the server's digest count with one rule (decision E138). As built, `useMoneySources` gives `todayCounts` what the app still counts itself, for the number beside Plan; `registerCounts` and its tests moved into the domain's rule and `decisions.test.ts`. The matters are composed from the same counts (`apps/server/src/matters/compose.ts`).
- `placeOrder(places)`: the order of Your projects (section 5.3). The order of what needs the person is `acrossMatters`, beside the matters in `packages/domain/src/matters.ts`.
- `heldProjects(projects)`: the projects that count towards All my projects (a role, not archived), and whether it is offered.

### 9.3 Server

- `apps/server/src/routers/today.ts`, registered in `apps/server/src/router.ts`:
  - `today.project({ projectId })`, a query: the person's `TodayDigest` for one project; refused (`notOnProject`) where they hold no role; for an archived project, refused (its values due come from `today.archivedDue`).
  - `today.archivedDue()`, a query: values due on the person's archived projects (section 5.7).
  - `today.prepare({ projectIds, language })`, a mutation: the opening steps of section 5.5 for the projects named, one at a time, as the person; for each project only the steps its role runs on its own Today; returns the projects where something was recorded, so the app asks those digests again.
- `apps/server/src/today/digest.ts` composes a digest by calling the routes each project's Today calls through `appRouter.createCaller` with the person's own context, as `apps/server/src/registers/exportRoutes.ts` does, and reducing their answers with `todayCounts` and the domain's rules: `commitments.list` or `commitments.party`, `reading.state`, `plans.list`, `dates.view`, `outgoing.list`, `acceptance.forProject` and `acceptance.waiting`, `decisions.list`, `changes.list`, `drafting.state`, `people.prompts`, `status.read`, `status.warning`, `sprintMoments.today`, `notHeard.list` and `notHeard.mine`, `privateReview.list`, `benefits.due`, `briefs.list`, `dates.comingUp`, `lessons.offers`, `rehearsal.offer`, `approach.get` and `plan.moveUnfinishedPreview`, each only for the roles whose Today asks it.
- `apps/server/src/today/limit.ts`: at most four digests at once for one person in one server process, the place taken before the organisation's check. `apps/server/src/today/shared.ts`: within one digest, the loads its routes make of the same project as the same person (the organisation's check, the plan, the contract calendar, the status's run) made once (section 8.2; `docs/architecture.md` section 3.18.1).
- **"Since you last looked" without a visit.** The mark reads the person's own `last_seen` row for the project's Today and whether the window holds a line newer than `seen_at` and not opened, through `composeSince` (`apps/server/src/since/compose.ts`) with a new read-only option that does not call `app.visit_seen`; with no row, there is no mark.
- `apps/server/src/routers/sponsor.ts`: `sponsor.projects` returns each project's questions (it already reads them to count them) and the values due of benefits the sponsor owns.

### 9.4 App

- `apps/app/app/(app)/today/all.tsx`, the route, and `/sponsor` for a sponsor of several projects, both drawing `AllDay` (`apps/app/src/today/all/AllDay.tsx`). Beside it: `useAllDay.ts` (every project's matters, then its digest, the values due on archived projects, and `today.prepare` once per session), `across.ts` with its tests (one list out of several projects, what a row says and what it offers), `List.tsx` (the dark tile and the list), `Rest.tsx` and `Lessons.tsx` (what is quieter, and the two panels at the foot), `MatterPanel.tsx` (what a row opens over the list) and `useOpens.ts` (what a line opens, with its project).
- Shared with each project's own Today, in `apps/app/src/today/`: `says.ts` (the words of a matter), `visit.ts` (what was done on this visit, and its undo), `Ends.tsx` (the projects on one calendar) and `prepared.ts` (the opening steps' guard per person and project for the app's session: once All my projects has run a project's steps, its Today runs none of them again in that session; a project's Today opened first still runs them).
- `apps/app/src/state/session.tsx`: Today's scope, kept per organisation, and `setTodayScope`; `InProject`, which gives the part of the page under it the line's project and the role held there.
- `apps/app/src/shell/navOrder.ts` and `nav.ts`: `ALL_TODAY`, `todayHref`, `landingFor` with the scope, `isLanding` for `/today/all`; `navOrder.test.ts`.
- `apps/app/src/shell/Projects.tsx`, `Search.tsx` and `useFrameFacts.ts`: the choice in the project's menu, search's entry, the head's words, the Today tab and its count.
- The people prompts' row opens its project's Today at `/today?people=open`, which opens the prompts as the button there does.
- `packages/i18n`: the page's words in `allDayEn.ts` and `allDayAr.ts`, its line in `headlines.ts`, and the scope's name in `todayAllEn.ts` and `todayAllAr.ts`.

### 9.5 Routes, in one list

`today.project`, `today.archivedDue`, `today.prepare` (new); `sponsor.projects` (returns more); every route of section 9.3's list, unchanged, called in process.

## 10. What Deputy does

Nothing (decision E143). No line, order or sentence here needs judgement: every one is a line a project's Today already composes, ordered by dates and statuses. A summary of the day in Deputy's words would repeat what the page's line says, and would add a reader of every project's lines to one request. Lines that come from Deputy's work on a project (drafts to confirm, a brief's difficult topic, a lesson offered) appear as their project's Today shows them, and with Deputy off as it shows them then. The opening steps of section 5.5 are the project's own: `drafting.prepare` drafts with Deputy only when Deputy is on, as it does when the project's Today opens.

## 11. Demo data and journeys

### 11.1 The seed

Unchanged. The seed already gives five people two or more projects with different roles (section 1), three people one project each, and three leaders none. No name is added.

### 11.2 Fixtures

- **Yousef as a sponsor** (gate item 15): `apps/server/test/today-all-privacy.test.ts` adds Yousef as sponsor of Jabal Sahr clinics booking, the existing fixture project (`apps/e2e/fixtures/second-project.ts`, written by `apps/server/scripts/fixture-projects.ts`), for that test only.
- **The bench** (`apps/server/scripts/bench-today.ts`): in a throwaway database, copies of QPP's rows written by the database's owner, as `scripts/fixture-projects.ts` writes fixture shells, ten and then twenty-five, named by their codes only (BPA, BPB, …), as the finished-projects fixture's are, with Layla as each one's project manager. It is never run against the demo organisation.

### 11.3 Journeys and tests

| Id | Journey | File | Playwright project |
|---|---|---|---|
| T1 | Layla lands on All my projects, reads it, opens a WGR line in place and a QPP page, returns by the Today tab, chooses QPP and lands there next time; Lina, Rami and Reem see no change | `apps/e2e/tests/today-all.spec.ts` | `today-all` (desktop) |
| T2 | Hana's mixed roles; Yousef's check-in and stand-up in place; Omar's questions answered in place; Salma's guest lines | `apps/e2e/tests/today-all-roles.spec.ts` | `today-all` |
| T3 | The phone: the project's menu, the first thing with its button whole on the screen, Your projects, and the bar that names the project open on every other page | `apps/e2e/tests/today-all.spec.ts` | `today-all` (390-wide phone) |
| T4 | Server: parity with each project's Today, for every seeded person (gate item 4); the order (item 5); the openings once (item 20); Deputy off (item 23) | `apps/server/test/today-all.test.ts` | (server) |
| T5 | Server: privacy (items 13 to 16), refusals, nothing by person | `apps/server/test/today-all-privacy.test.ts` | (server) |
| T6 | Server: dates moved, the warning on 17 March 2027, values due on 2 April 2027, QLR archived (items 11, 12, 18) | `apps/server/test/today-all-dates.test.ts` | (server) |
| D1 | The new routes in `isolation.test.ts` (item 24) | `packages/db/test/isolation.test.ts` | (database) |
| U1 | `todayCounts`, `placeOrder`, `heldProjects`, `acrossMatters`; the page's rows and the scope's navigation | `packages/domain/src/today.test.ts` and `matters.test.ts`; `apps/app/src/today/all/across.test.ts`; `apps/app/src/shell/navOrder.test.ts` | (unit) |
| B1 | The bench (item 22) | `apps/server/scripts/bench-today.ts` | (by hand, at build; figures in `docs/status.md`) |
| S1 | Screenshots and axe: All my projects for Layla, Hana, Yousef and Salma, Omar's page, a project that failed to load, nothing on any project, both languages, light and dark, three widths | `apps/e2e/tests/todayAllShots.ts` in `screenshots.spec.ts`; `accessibility.spec.ts`; the stories `p1-all` in `apps/e2e/sheet/stories/` | `screenshots`, `accessibility` |

### 11.4 Checked at build time

Computed again with the code that ships, and this note corrected wherever one differs:
- each seeded person's lines on 10 March 2027, project by project, and the sentence each reads;
- the rows of Your projects and their order, for Layla, Hana, Yousef and Salma;
- the Not heard yet lines across Layla's projects (item 17);
- the warning on 17 March 2027 and the values due on 2 April 2027;
- the bench's figures, recorded in `docs/status.md` beside the numbers of section 8.2.

**Since 24 December 2026** what needs a person is worked out by `matters.list` alone, and the browser journeys check it: on 10 March 2027, with the reading done, Layla reads "6 things need you on two projects", the first of them "19 commitments wait on two late tasks"; Omar "2 things need you on one project". What follows is how the first build counted, kept for its figures of the projects' dates.

Worked out by the server's digests on 22 December 2026 (track A; the app's lines are track B's to check at the join):
- **What the ring counts on 10 March 2027**, the opening steps run: Layla 6 things, on both her projects (QPP 4: facts to review, issues, questions, a decision to look back on; WGR 2: plan sprint 5, the review and retrospective of sprint 4; the people to talk to are a row on each and count on neither), so "6 things need you today, across all your projects."; Hana 8, on all three (QPP 4, WGR 2, QLR 2: dates to set, a decision to look back on); Yousef 5, on 2 of his 3 (QPP 2: his own commitments at risk; WGR 3: the stand-up's summary, plan sprint 5, the review and retrospective), so "5 things need you today, on 2 of your 3 projects."; Omar's short list, 2 questions on QPP; Salma 1, on QPP ("Client review of the design"), so "1 thing needs you today, on Qamar patient portal.". Lina, Rami and Reem, with one project each, are not offered All my projects.
- **Your projects:** Hana's QPP (At risk, 26 September 2027 if the rest goes to plan or 8 December 2027 at the pace so far, contract 31 August 2027), QLR (Finished on 28 October 2026, 28 days after its contract date), WGR (On track, 15 July 2027, contract 29 July 2027); Layla's QPP, WGR; Yousef's and Omar's QPP, QLR, WGR; Salma's QLR, QPP, by the contract date. As item 5 says.
- **Item 8:** Layla's QPP "Solution design accepted", due 7 March 2027, three waiting; Yousef's "Write the solution design document", due 14 February 2027, counted in his ring; Salma's "Client review of the design", due 28 February 2027, waiting. As the item says.
- **Item 17:** no Not heard yet line across Layla's projects, since held-up work is not asked about. As the item says.
- **Item 19:** QPP's first lesson offered is "Training clinic staff in groups of eight worked.", with two more; corrected above.
- **Items 11 and 12:** on 17 March 2027, "From Wednesday 24 March 2027, Omar Saleh will see Off track unless the likely finish comes back to 31 August 2027 or earlier."; on 2 April 2027, Hana's "Clinic staff print fewer results: the value for March 2027 is due." and Omar's "Record a value · Due since 1 April 2027" for "Fewer calls to clinics asking for results.". As the items say.
- **The bench:** section 8.2.

As the app composes them on 10 March 2027, once the opening steps have run, on the demo as `pnpm db:seed` alone leaves it, where QPP's documents are not read yet, so QPP has no rows of facts, issues or questions; with the reading done, as the server's figures above have it, Layla's and Hana's counts each gain those three rows (track B, 22 December 2026):
- **Layla**: "3 things need you today, across all your projects." Waiting for your decision: QPP · 1 decision to look back on; QPP · 4 people to talk to and WGR · 1 person to talk to, neither counted; WGR · Plan Sprint 5, which starts on 14 March 2027; WGR · Sprint 4 ends on 11 March 2027: record its review and retrospective. Your commitments: QPP · Solution design accepted, past its due date, 3 people waiting on it (not counted, as on her Run's home). Commitments late or at risk: QPP's five. Not heard yet: nothing, since what is due on QPP waits for our two late designs. Your projects: QPP (At risk · 26 Sep 2027 if the rest goes to plan, or 8 Dec 2027 at the pace so far · contract 31 Aug 2027 · 1 thing needs you), then WGR (On track · 15 Jul 2027 · contract 29 Jul 2027 · 2 things need you).
- **Hana**: "5 things need you today, across all your projects": QPP 1, QLR 2 and WGR 2; Your projects QPP, then QLR (Finished on 28 October 2026), then WGR, as item 5 has it.
- **Yousef**: "5 things need you today, on 2 of your 3 projects": WGR's stand-up summary, Plan Sprint 5 and Sprint 4's review and retrospective, which he keeps as WGR's team lead, and his own QPP commitments at risk, Write the solution design document (2 people waiting) and Integrate with the hospital information system (1 waiting); QLR holds nothing for him.
- **Salma**: all that needs her is to read what she was given on QLR and hasn't opened, a payment request and a report; then nothing does: QPP · Client review of the design waits for our two late designs, and QPP · Anonymised test data from the client, not yet due, is what else her side owes; her rows QLR (Contract date 30 Sep 2026), then QPP (Contract date 31 Aug 2027).
- **Omar**: his short list opens with "Waiting for your decision": QPP · Approve · Needed by Monday 15 March 2027, then QPP · Escalated to you · Needed by Wednesday 24 March 2027.

## 12. What is left out, and why

| Left out | Why |
|---|---|
| A view of one person's workload, or their signals, across projects | It would build a picture of a person no single project holds, which principle 5 guards against; owner question 1 |
| Bulk actions across projects | Each is a decision about one project (section 2) |
| Since you last looked's lines across projects | Section 5.1: up to 200 lines a project, and a visit would have to clear lines on projects the person did not open. The mark says where to look, and a panel at the foot lists them project by project |
| A fifth space, or a page outside the spaces | Section 4.1 |
| Projects of another organisation | Section 3; owner question 2 |
| Archived projects, other than values due | Section 5.7 |
| Health rings, budgets, forecasts or charts on All my projects | They answer "is the project healthy?", not "what needs me now?"; they stay on each project's Report, and the leaders' portfolio is Organisation → Projects |
| A server cache of digests | Section 8.1; added only if the bench calls for it |
| The project's own Today reading the digest | Both read what needs the person from `matters.list`, so nothing is worked out twice; the digest holds only what stands beside it here |

### 12.1 Honest limits, for `docs/status.md`

- A change someone else makes shows on the next read, when the page regains focus or within 30 seconds, not as it happens.
- A digest calls each route in its own transaction, so a project's lines are read a few milliseconds apart rather than at one instant; a line changed in between shows as it was a moment earlier until the next read.
- The work a project's Today prepares on opening runs once per project per app session; a payment request composed for an acceptance shows once its project's step has run, as it does on the project's Today.
- With many projects the first visit waits for every project's digest, four at a time: on the development machine, about 1 s for ten projects and 2 s for twenty-five (section 8.2).

## 13. Words

### 13.1 New words, for `docs/prd.md` section 5

| English | Arabic | Meaning |
|---|---|---|
| All my projects | كل مشاريعي | Today's scope across every project the person holds a role on; the same words, for the same projects, as search's scope (decision E79) |
| Your projects | مشاريعك | The person's projects on All my projects, worst first, as the sponsor's list names them |
| Changes on one project | تغييرات في مشروع واحد | The way to "Since you last looked", while any project's list holds a line not yet opened |

Beside them the page has "Others wait on you" «آخرون ينتظرون عملك», "From an earlier project" «من مشروع سابق» and "Due on an archived project" (`allDayEn.ts`, `allDayAr.ts`). What a matter says, and what can be done about it, are its project's own Today's words, reused as they are.

### 13.2 For the glossary test

`packages/i18n/src/glossary.test.ts` turns down «جميع مشاريعي» and «كافة مشاريعي» for All my projects, so the scope has one name in Arabic, the one search already uses.

## 14. Decisions, recorded in `docs/prd.md` section 2.2

Settled by engineering while designing this step, under the owner's delegation of 6 December 2026 ("you are the expert, do what you see fit"). The numbers in E139 are first versions that can be changed with a dated note. They are kept as they were decided. The rebuilding of 24 December 2026 changed what E134 to E136, E138 and E141 say of cards, codes and the ring, not what they protect: a sponsor of every project has this same page, a line names its project by its whole name, the order is late first and then by day, one list counts for every page, and one number takes the ring's place (sections 4 and 5).

| # | Question | Decision |
|---|---|---|
| E132 | Who gets it | **Everyone with a project role on two or more projects of the organisation open that are not archived,** whatever the roles: the project manager first, and equally a co-manager, team member, sponsor, guest or observer. A person with one project sees no change. Leaders with no role on a project keep the portfolio for it. One organisation at a time, because every request acts in one |
| E133 | Where it lives | **Today, scoped to "All my projects" «كل مشاريعي»,** chosen first in the project switcher, the sidebar's and rail's projects list and the palette, at `/today/all`. Not a fifth space or a top level: the question is Today's. Plan, Run and Report stay one project's, the project open; on a phone each space's home names it for a person with two or more projects. The scope is remembered on the device per organisation, and the first landing on a device is All my projects |
| E134 | The sponsor | **A person who is sponsor on every project they hold keeps the short list worst first** as their All my projects; it gains, above its rows, the questions addressed to them and the values due to them across projects, answered in place. In anyone else's All my projects a sponsor's project gives those two kinds only, so no check-in of it reaches them (E32) |
| E135 | What rolls up | **Every kind on a project's Today that asks the person to act or is kept for them alone:** the warning, Waiting for your decision with people to talk to, the Scrum moments, questions to a sponsor, their own commitments at risk, stand-ups and asks for word, a guest's side and deliveries, commitments at risk, private reviews, Not heard yet, values due, Coming up, briefs for the next two working days, and the offers. **Not:** the Next step, the status strip and Today's visuals, the project at a glance, Risks and issues, For you, and Since you last looked's lines, which become a mark on the project's row. A kind counts in the ring exactly where its project's Today counts it. No bulk action |
| E136 | How a line names its project, and the order | **By its project's whole name, in words.** (First decided: its project's colour dot and code lead it. Changed on 25 December 2026, with the new look: a project has no colour there, on purpose (`docs/design-system.md` section 3.5), and a code would have to be learnt.) The thing itself leads a line and its project's name stands last among what is said under it; on the dark tile the name stands over the thing, on a phone under it. Where the projects themselves are listed, each is led by its name. Cards keep Today's order; inside a card, dated lines by their date with past ones first, then undated lines by the project's place; a project's place is the sponsor list's (off track, at risk, on track, no status; the nearest contract date; the name); Your projects in the same order |
| E137 | Privacy | **Each project's lines are composed under the person's role there, as them, through the routes that project's Today calls,** and only for projects where they hold a role; nothing reads across projects in one query or under another's access beyond the status pipeline every reader already uses. Nothing by person crosses a project's edge; people prompts and private reviews stay the holder's and are never joined across projects; a sponsor's project gives no check-in; a guest reads through their party |
| E138 | The same lines as each project's Today | **One counting rule:** the counts behind Waiting for your decision move from the app's hooks to `packages/domain`, used by the app's Today and the server's digest; a test holds every seeded person's All my projects equal, line for line and key for key, to each project's own Today |
| E139 | Speed | **One digest per project, composed on the server as the person; the app asks for all in one batched request; at most four per person at a time; kept on the device and asked again one project at a time; no server cache of digests and no database function.** For a project manager with 10 projects: the request within 1.5 s warm and 2.5 s cold; one digest within 400 ms; 25 projects within 4 s; a later visit from the device's copy within 300 ms; at most 4 database connections |
| E140 | What opening it prepares | **The steps each project's own Today runs on opening,** once per project for the app's session, after the page is shown, one project at a time, as the person: people prompts and private reviews for the project manager; the contract's step and the registers' step for the managers. Opening All my projects is never a visit to a project: it starts, moves and clears no "Since you last looked" list |
| E141 | The ring, the sentence and the badge | **The sum of each project's ring,** kept under each project's own key on the device, so an item handled in either place is handled in both, plus a sponsor project's questions waiting; the sentence and the Today badge count the same, and the sentence names how many projects hold them |
| E142 | Archived projects | **Left out, except values due** on an archived project, to the benefit's owner or its managers on our side (E122), read in one request |
| E143 | Deputy | **No part.** Nothing in this step calls Deputy; it works in full with Deputy off; lines from Deputy's work on a project appear as their project shows them |

## 15. Building it

How the step was first built, on 22 December 2026: two tracks side by side, joined, as Phase 5's parts were. The one thing they share is `TodayDigest` in `packages/domain/src/today.ts`, written first by track A on its first day; track B builds against a stub of it until the join.

| Track | Owns | Rough size |
|---|---|---|
| **A. The digest: domain and server** | `packages/domain/src/today.ts` and `today.test.ts`; `apps/server/src/today/` (`digest.ts`, `limit.ts`, `prepare.ts`); `apps/server/src/routers/today.ts` and its line in `apps/server/src/router.ts`; the read-only option of `apps/server/src/since/compose.ts`; `sponsor.projects` in `apps/server/src/routers/sponsor.ts`; the server tests T4 to T6 and D1; the bench B1 | About 1,500 to 2,000 lines, more than half of them tests; three to four days for one builder |
| **B. The screen: app and words** | `apps/app/app/(app)/today/all.tsx`; `apps/app/src/today/`; the session's scope; `navOrder.ts`, `nav.ts`, `Switchers.tsx`, `Sidebar.tsx`, `TabBar.tsx`, `CommandPalette.tsx`, `badges.ts`; `useToday.ts`'s ring by project; the project id in `CheckIn.tsx`, `DueCards.tsx`, `AnswerSheet.tsx` and the task sheet; `SponsorScreens.tsx`'s lines; `SpaceHome.tsx` on a phone; the count hooks moved onto `todayCounts`; `packages/i18n`'s words; journeys T1 to T3, U1's app tests and the screenshots S1 | About 2,000 to 2,500 lines with tests; four to five days for one builder |

**The join:** the parity test (item 4) run end to end against the real app composers, the screenshot matrix and the design review in `docs/design-review/one-today/`, the bench's figures, and the report in `docs/status.md`. As one track instead, the step is about a week and a half for one builder.

## 16. Questions for the owner

Two, each with the recommended answer, which this note follows until the owner says otherwise:

1. **Should a project manager be told when someone is overloaded across the projects they manage?** Today a people prompt sees one project: "May have too much on" counts a person's working days in that project only (`docs/commitments.md` section 8), so Tariq Habib with three days a week on QPP and three on WGR raises no prompt on either. Recommended: **not in this step, and later only narrowly**: a prompt of its own kind for a project manager, counting only the projects they themselves manage, private to them like every prompt, and never a count, list or comparison of people. Building it means reading one person's work across projects, which nothing does today. Until answered: nothing joins a person's work across projects.
2. **Should All my projects reach across organisations,** for a person with a personal organisation and their employer's? Recommended: **no.** Each organisation's projects are its own (`docs/prd.md` section 3.4), every request acts in one organisation under its own isolation, and a personal project moves into the company only with both sides' consent. The switcher already moves between organisations in one tap. Until answered: one organisation at a time (E132).
