# One Today across a person's projects

`docs/prd.md` section 7 sets this step and its "Done when". This note designs the build. It answers the owner's second additions, item 8: "one Today across all of a PM's projects and portfolio view worst first". The portfolio half is built: Phase 5c made Organisation → Projects the organisation's portfolio, worst first, for its leaders (`docs/closure-and-portfolio.md` section 6). This note designs the other half. The owner's build order puts it straight after Phase 5's project-management parts and before step 3g (`docs/prd.md` section 2.5, item 4a; section 2.6, question 2, taken as recommended on 20 December 2026). Section 14 lists what this note decided where those left it open, as E132 to E143; `docs/prd.md` section 2.2 records each of them.

Steps 3a to 3c, 3f, 3h, Phase 4 and Phase 5's project-management parts are built. In a project manager's words, this step answers two questions:
- **"What needs me now, on any of my projects?"** One list, the most urgent first, each line naming its project, so a project manager with several projects stops opening each one in turn to find out.
- **"Which of my projects needs me most?"** The person's own projects, worst first, each with its status and how many things need them there, one tap from its own Today.

It is still Today, the space that answers "What needs me now?" (`docs/spaces-and-registers.md` section 3.1), with its scope widened from one project to every project the person holds a role on. Nothing in it is new information: every line is something one of the person's projects already shows them, on its own Today or, for a manager's own commitments that others wait on, on its Run home, read as them, under the role they hold there.

It reuses, without building again:
- Today as built (`apps/app/app/(app)/today/index.tsx`): its cards, rows and words, the Today ring and the items it counts (`apps/app/src/overview/useToday.ts`, `answers.ts`), "Waiting for your decision" (`apps/app/src/commitments/Today.tsx`, `decisions.ts`), the people prompts, the Scrum moments (`apps/app/src/rituals/`), the foresight cards (`apps/app/src/foresight/TodayCards.tsx`) and values due (`apps/app/src/benefits/DueCards.tsx`);
- the server routes each of those reads, unchanged, called in process as the person (section 9.3), as the register exports already call them (`apps/server/src/registers/exportRoutes.ts`);
- the sponsor's short list, worst first, and its order (`docs/reports-and-sponsor.md` section 11.4; `apps/server/src/routers/sponsor.ts`; `worstFirst` in `packages/domain/src/portfolio.ts`);
- the status pipeline, which already runs as a manager for every reader (`docs/architecture.md` section 3.9.2), and the portfolio's way of reading several projects four at a time (`apps/server/src/portfolio/read.ts`);
- the project switcher, the sidebar's projects list and the session that holds the project open (`apps/app/src/shell/Projects.tsx`, `apps/app/src/kit/frame/`; `apps/app/src/state/session.tsx`), and the navigation's one list (`apps/app/src/shell/navOrder.ts`).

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
2. **Layla lands on it.** Layla signs in on a fresh browser and lands on Today scoped to All my projects: the line above the title reads "All my projects", the sentence counts what needs her on QPP and WGR in the forms of section 4.5, and the ring is QPP's ring and WGR's added together. Layla chooses QPP in the switcher: QPP's own Today opens, as before. On her next sign-in on that browser she lands on QPP's Today, as she left it; choosing All my projects again brings her back to it (section 4.2).
3. **Each line names its project.** Every line leads with its project's colour dot and code, "QPP" or "WGR", and a screen reader reads the project's name before the line ("Qamar patient portal: …"). In Arabic the code keeps its own direction and sits at the line's right (section 5.2).
4. **The same lines as each project's Today.** A server test signs in as Layla, Hana, Yousef, Omar and Salma and, for each project they hold, compares the digest of `today.project` with what the routes that project's own Today reads return for the same person on the same day: the counts behind every row of "Waiting for your decision", the ids of the commitments, deliveries, questions, Not heard yet lines, private reviews and values due, and the Scrum moments. An app test runs `decisionRows` and `todayItems` on both and finds the same rows in the same order with the same keys. The ring's total on All my projects equals the sum of the rings of each project's Today (section 5.4; decision E138).
5. **Worst first.** Your projects «مشاريعك» lists Hana's projects as the portfolio and the sponsor's list order them: QPP "At risk", with "26 Sep 2027 if the rest goes to plan, or 8 Dec 2027 at the pace so far" and its contract date, 31 Aug 2027; then QLR "Finished", with "Finished on 3 November 2026, 34 days after its contract date" and no other date; then WGR "On track", with 15 Jul 2027 and its contract date, 29 Jul 2027 (the finish's words are `finishWords.ts`'s; `docs/architecture.md` section 3.19); Layla's lists QPP, then WGR. Salma, who reads no live status (`docs/prd.md` section 3.1), sees no status or likely date: her rows follow the contract date, QLR, then QPP. A unit test of `acrossOrder` on generated lines finds dated lines ordered by date with past ones first, undated lines by their project's place, and a project's own lines in its own order (section 5.3).
6. **A line opens its project, in the right role.** Layla presses a WGR line: WGR becomes the project open, so Plan, Run and Report show WGR; the line's target opens as WGR's own Today would open it; and the Today tab returns to All my projects. Hana opens a QLR line as its project manager and a QPP line as co-manager. An end-to-end test opens every line of every seeded person's All my projects and meets no page that refuses them or sends them elsewhere (section 4.3).
7. **Acting in place.** From All my projects, Yousef records a check-in on QPP's Write the solution design document in the check-in sheet without leaving the page; the line is handled, the ring fills, and QPP's own Today then counts it handled too. Omar answers a QPP question in its answer sheet in place. The project open does not change for a sheet (section 4.3).
8. **What waits on you.** Layla's "Your commitments" «التزاماتك» holds "QPP · Solution design accepted", past its due date of 7 March 2027, which three people wait on (Tariq Habib, Sami Odeh and Yousef). Yousef's holds "QPP · Write the solution design document", past its due date of 14 February 2027, with its one-tap check-in, counted in his ring as QPP's Today counts it. Salma's holds "QPP · Client review of the design", due 28 February 2027, as waiting for the two late pieces of ours before it, never as late, as her page on QPP tells it (section 5.1); it is not counted in her ring.
9. **The sponsor's short list gains what waits.** Omar, sponsor of all three projects, still opens on the short list worst first. Above its rows, "Waiting for your decision" lists the questions addressed to him across projects, the earliest "decide by" date first: "QPP · Approve · Needed by Monday 15 March 2027" and "QPP · Escalated to you · Needed by Wednesday 24 March 2027", each with its button, which opens the answer sheet in place. A row still opens that project's home. A sponsor of one project still opens on its home (section 5.6).
10. **Mixed roles.** Hana's QPP and WGR lines are a co-manager's: no row that only the project manager acts on (plans to approve, documents to approve, people to talk to) and no private review. Her QLR lines are a project manager's, people prompts and private reviews among them where QLR's own Today shows them (section 3).
11. **The warning, across projects.** A server test moves the date to 17 March 2027. Layla's and Hana's All my projects open with "QPP · From Wednesday 24 March 2027, Omar Saleh will see Off track unless the likely finish comes back to 31 August 2027 or earlier.", counted once in the ring; Yousef's and Omar's hold no warning (`docs/reports-and-sponsor.md` section 10).
12. **Values due, archived projects included.** A server test moves the date to 2 April 2027. Hana's All my projects shows "QLR · Clinic staff print fewer results: the value for March 2027 is due." with "Record a value", recorded in place; Omar's short list shows "QLR · Record a value · Due since 1 April 2027" for Fewer calls to clinics asking for results. The test then archives QLR: QLR leaves Your projects for everyone, and the two value lines stay until recorded; once they are, nothing of QLR is left on All my projects (section 5.7; decision E142).
13. **Private reviews stay the holder's.** Layla's All my projects shows "QPP · Your private review of Project kick-off is ready. Only you can see it." and the card for Solution design accepted, each with its lock. Hana's shows none of QPP's. A server test reads every `today.*` response as Hana, Yousef, Omar, Faris, Maha and Noura and finds no private review of Layla's, and as Layla none of Hana's (section 7).
14. **People prompts stay in their project, and nothing is by person.** Layla's "people to talk to" row appears once per project where QPP's or WGR's own Today shows it, with "Only you can see these", and opens that project's Today with its prompts; no prompt, name or reason leaves its project's response. A server test reads every `today.*` response for every seeded person and finds no count, group, order or filter keyed by a person across projects, and no field that joins one person's records on two projects (section 7; decision E137).
15. **The sponsor reads no one's check-in.** As Omar, no `today.*` or `sponsor.projects` response holds another person's check-in, a confidence level, an at-risk or will-miss mark from a check-in, a people prompt or a private review: the test of decision E32 now covers the new routes. A server test also makes Yousef the sponsor of Jabal Sahr clinics booking (the existing fixture project of `apps/e2e/fixtures/second-project.ts`): in Yousef's All my projects that project gives its questions and values due only, though Yousef reads check-ins on QPP (section 5.6).
16. **A guest sees their own side only.** Salma's lines are those her guest home shows her on QPP and on QLR, and nothing else: no status, likely date, readiness, register entry or our side's work. A direct call to `today.project` for WGR as Salma, or for any project as someone who holds no role on it, Faris included, is refused (section 7).
17. **Not heard yet, the soonest first.** Layla's and Hana's All my projects show the three Not heard yet lines needed soonest across their projects, each with its project's code; "Show more" shows each project's own three, each opening that project's Run → Not heard yet. On the seed the first is "QPP · Nothing recorded from Qamar Health Cluster since 17 February 2027.", needed by 28 February 2027 (worked out again at build, section 11.4). Yousef, Omar and Salma have no Not heard yet lines (decision E102).
18. **Since you last looked, as a mark only.** A server test changes a WGR task's date as Hana. Layla's Your projects marks WGR's row "Changes since your last visit" «تغييرات منذ زيارتك الأخيرة», with no count; pressing it opens WGR's Today at its list. Opening All my projects starts no "Since you last looked" list and clears no line: a project Layla has never opened has no mark, and its first visit still reads "Nothing yet. From now on, this lists what changes between your visits." (section 5.1; decision E140).
19. **Offers under "Show more".** Under "Show more", "From earlier projects" «من مشاريع سابقة» holds "QPP · Training clinic staff in groups of eight worked." for Layla, the first of the three lessons QPP's Today offers her, with "2 more", among them "Hosting approval took seven weeks, not ten working days." (`docs/knowledge-and-archive.md` section 1, item 18; worked out again at build, section 11.4); answering it there answers it on QPP. Yousef has no such card.
20. **What opening prepares, once.** Layla opens All my projects: the page shows at once from what is stored; then, once per project for the app's session, the steps each project's Today runs on opening run as Layla, one project at a time, and the people prompts and private reviews appear once theirs have run. Opening QPP's Today afterwards runs none of them again. A server test finds `today.prepare` as Yousef or Omar runs no manager's step (section 5.5; decision E140).
21. **Phone, tablet and desktop.** On a 390-wide phone: the large title "Today" with "All my projects" over it; the sentence and the ring; the three cards; Your projects as an inset grouped list; every control at least 44 points; and, for a person with two or more projects, the homes of Plan, Run and Report name the project open above their large title, with its switcher. On a tablet the cards and Your projects sit side by side; on a desktop the bar above the page reads "All my projects" (section 4.4).
22. **Fast enough for ten projects.** The bench of section 8 measures, on the development machine, ten projects the size of QPP held by one project manager, and four times as many for 25, and meets every number of section 8.2; the figures are recorded in `docs/status.md`. Opening All my projects sends one HTTP request for every project's lines.
23. **With Deputy off,** everything in this step works. A server test with the fake AI provider counting calls opens All my projects as every seeded person with two or more projects and finds no call made by this step's routes (section 10).
24. **One organisation at a time.** `isolation.test.ts` finds that `today.project`, `today.archivedDue` and `today.prepare` return or touch nothing of the second test organisation, and a person who belongs to both sees, in each, only that organisation's projects (decision E132).
25. **Figures worked out again.** Every figure section 11.4 lists is computed again with the code that ships, and this note, its journeys and fixtures are corrected wherever one differs.

### 1.1 For the whole step

- Every new or changed screen works in English and Arabic (right to left), in light and dark, on phone, tablet and desktop web, passes axe with no violations, and is in the screenshot matrix. The design review is in `docs/design-review/one-today/`, and the step's report is in `docs/status.md`.
- No new visual is drawn: All my projects uses the Today ring and Today's cards as `docs/design-system.md` sections 14.4 and 14.5 already set them, and Your projects is a list with the status stones and words the sponsor's short list uses.
- No table is added, so no row-level security policy changes; the privacy tests of section 7 cover every new route for every role, and `isolation.test.ts` covers both organisations.
- The journeys of section 11.3 pass.

## 2. Rules this step keeps

- **Nothing invented.** Every line is a line one of the person's projects shows them, on its own Today or, for a manager's own commitments others wait on, on its Run home, in the same words, with the project named. Every count is that project's count. Nothing is added up across projects except the ring's and the sentence's number of things, and how many projects hold them.
- **The PM decides.** All my projects acts on nothing by itself. There is no bulk action: no "approve all", "mark all as seen" or check-in on several projects at once, because each of those is a decision about one project and its people.
- **No data entry for its own sake.** Nothing new is asked of anyone. The person's choice of scope is remembered on the device, as "Show more" is.
- **Honesty is safe.** Nothing here builds a picture of one person across projects: no line, count, order, group or filter by person crosses a project's edge. A person's check-ins on one project never reach someone who reads them on no project; a sponsor reads no one's check-in anywhere.
- **No scores.** Projects are ordered by their status and dates, never by who runs them. The ring stays the person's own, on their own device, with no history.
- **Calm.** The same colours as Today: the status stones and the two attention colours, with words. A project with nothing for the person shows its row and no line. The page never lists more of a project than its own Today and Run's home would; "Show more" holds the rest.
- **One next step.** The first line is the most urgent thing across every project, and its button is the screen's one main action.

## 3. Who gets it

**Everyone with a project role on two or more projects of the organisation open that are not archived** (decision E132): a project manager first, and equally a co-manager, a team member, a sponsor, a client's or vendor's representative or an observer. The roles may differ from project to project, as Hana's do; each project's lines come from the role held there.

| Person | What they get |
|---|---|
| Project manager or co-manager on two or more | All my projects, with each project's managers' lines; a project manager's people prompts and private reviews only on the projects they manage as project manager |
| Team member on two or more | All my projects with their own commitments that need a word, their stand-ups, the asks for word to them and the values due to them |
| Sponsor on every project they hold, two or more | Their short list, worst first, as now, which is already their view across projects; above its rows, the questions addressed to them and the values due to them across projects (section 5.6) |
| Sponsor on some projects and another role on others | All my projects; a project where they are sponsor gives its questions and values due, and its row reads the status in the sponsor's words |
| Client or vendor representative on two or more | All my projects with what their side owes and, for a client, the deliveries waiting for their answer, project by project, read through their party as now |
| Observer on two or more | All my projects with the rows of Your projects and the status in the sponsor's words; nothing needs an observer, so the sentence reads that nothing needs them |
| Anyone with one project | **No change.** Today is as it is now, the switcher offers no All my projects, and `/today/all` opens Today |
| Owner, admin or portfolio lead with no project role | **No change.** They land on the portfolio (decision E125). Projects they hold no role on never appear in All my projects, even when they also hold roles on two others |

Archived projects do not count towards the two and are not listed, with one exception, values due (section 5.7). A guest's access to a project ends when it is archived (decision E70), so Salma, once QLR is archived, holds one project and is no longer offered All my projects.

**One organisation at a time.** The app acts in one organisation per request (`setRequestOrg`; every transaction sets `app.org_id`), and a person's personal organisation and their employer's are kept apart by design (`docs/prd.md` section 3.4). All my projects covers the organisation open; the switcher's Organisation group still moves between them. Owner question 2 asks whether the owner wants more.

## 4. Where it lives

### 4.1 Today, scoped to All my projects

All my projects is a scope of Today, not a new space or a new top level (decision E133). Today answers "What needs me now?"; across projects the question is the same, so the place is the same. A fifth space or a top level of its own would make the person choose between two places that answer one question. Knowledge sits outside the spaces because it answers questions about no project (decision E78); this answers Today's question about every project the person is on.

- **The address** is `/today/all` (`apps/app/app/(app)/today/all.tsx`). `/today` stays one project's Today. A person offered no All my projects who follows the address lands on `/today`.
- **The session keeps two things apart** (`apps/app/src/state/session.tsx`): the project open, which Plan, Run, Report and every project page show, as now; and Today's scope, `all` or `project`, which only Today reads. Choosing All my projects changes the scope and opens `/today/all`; the project open stays as it was. Choosing a project, in the switcher or from a row of Your projects, sets the scope to that project and opens its Today, as choosing one does now.
- **Where it is chosen.** "All my projects" «كل مشاريعي» is the first choice of the Projects group in the project switcher (`ContextSwitcher`), on the phone's action sheet and in the desktop sidebar's and tablet rail's projects list, with a mark when chosen; and a Go to entry in the command palette. The words are the ones search already uses for the same set of projects (decision E79; `packages/i18n/src/messages/askEn.ts`), so one name means one thing.
- **What the bars say.** On a phone the line over Today's large title reads "All my projects" and opens the switcher. On a desktop and tablet the bar above the page reads "All my projects" with no colour dot while Today is in that scope, and names the project open on every other page, as now.
- **The Today tab and the sidebar's and the rail's Today** open Today in the scope last chosen (`todayHref` beside `landingFor` in `apps/app/src/shell/navOrder.ts`). The Today badge counts the same things as the sentence (section 5.4). (The app has no "G then 1" shortcut, which this note first named.)
- **The sponsor.** For a person who is sponsor on every project they hold, All my projects is the short list at `/sponsor`, which is already their Today; the switcher's All my projects opens it. For anyone else it is `/today/all`.

### 4.2 Landing

- A person offered All my projects lands on Today in the scope they last chose on that device, kept per organisation in `local` (`todayScope:{org}`, beside the `project:{org}` key the session keeps now) and forgotten at sign-out with the rest of the device's copy.
- The first time on a device, that is All my projects: the person the step is for is the one with several projects, and the scope that shows all of them is where they should start. The choice is then theirs.
- A sponsor on every project they hold lands on the short list, as now; leaders with no project role on the portfolio; everyone else on Today, as now (`landingFor` in `apps/app/src/shell/navOrder.ts` and `apps/app/app/(app)/index.tsx` gain the scope).

### 4.3 Opening a line, in the right role

Each line was composed under the role the person holds on its project, so it opens only what that role may open.
- **A line that opens a page** (a register filtered to what it counts, a plan at its second opinion, Run → Not heard yet, a document to approve, the people prompts) makes the line's project the project open (`setProject(id, { stay: true })`), then opens the page the line opens on that project's own Today. Plan, Run and Report follow that project. Today keeps its scope, so the Today tab returns to All my projects. On a phone the page is pushed in its own space, with its back button naming its space's home, as a page opened from a project's Today is now.
- **A line that opens a sheet** (a task, a check-in, a stand-up answer, a sponsor's answer, a delivery to answer, a value to record) opens it over All my projects for the line's project, without changing the project open. `CheckIn` (`apps/app/src/commitments/CheckIn.tsx`), the benefits' value sheet (`apps/app/src/benefits/DueCards.tsx`), the sponsor's answer sheet (`apps/app/src/status/AnswerSheet.tsx`) and the task sheet take the project's id from the line instead of the session.
- **A line of a project where the person is sponsor** opens that project's home, `/sponsor?project={id}`, or its answer sheet in place.
- **A row of Your projects** opens that project's Today, in the role held there, and sets Today's scope to it, as the switcher does.
- **The people prompts** open only on their own project's Today: the row opens it with the prompts' sheet, as the row does there.
- An end-to-end test opens every line and row of every seeded person (gate item 6), so a line can never lead to a page its role is not offered (`pagesFor` in `navOrder.ts`).

On iOS, from the store release gate, opening a line on a project where the person's role is offered a different set of spaces rebuilds the native tabs, as moving to such a project does now (`docs/design-system.md` section 8.3).

### 4.4 By device

The order of the page, on every width:
1. the header: on a phone the large title "Today" with "All my projects" over it; on a tablet and desktop the eyebrow "Today · {date}" and the greeting, as now;
2. **the answer**: the sentence of section 4.5 beside the Today ring, on its card, as on Today;
3. notices, only when they apply: an invitation waiting, and each project's sponsor-change warning (section 5.1);
4. **at most three things**: the first three cards of section 5.1 that hold a line;
5. the private review cards, Not heard yet and values due, when they hold a line, as Today shows them below its three things;
6. **Your projects**, worst first;
7. "Show more" «عرض المزيد», which opens the rest of the cards in place and is remembered as Today's is.

- **Phone.** One column in that order. The three cards are stacks of action cards (`ActionStack`), each line with its code and dot as its eyebrow and its one button within the thumb's reach. Your projects is an inset grouped list (`Group`, `GroupRow`): the colour dot, the name, the finish with what it rests on and the contract date ("26 Sep 2027 if the rest goes to plan, or 8 Dec 2027 at the pace so far · contract 31 Aug 2027"), then "Since {date} · {n} things need you" and, where it applies, "Changes since your last visit", the status's stone with its word at the end, and a chevron. As built, the status's word is on its stone and read with the row, not repeated in the row's lines, which wrapped badly beside it. The sentence, the ring and the first card fit the first screen, 390 × 844, in both languages. For a person with two or more projects, the homes of Plan, Run and Report carry the project open above their large title with its switcher, as Today does now, so a page is never in doubt about which project it shows. As built, the shell draws that line (`namesProjectOpen` in `apps/app/src/shell/navOrder.ts`, used by `apps/app/src/shell/Shell.tsx`), where Today's line already is, rather than `apps/app/src/spaces/SpaceHome.tsx`, which draws Plan's and Run's homes but not Report's.
- **Tablet.** The answer across the top; beneath it two columns, the cards at the start and Your projects at the end, as Today puts its Next step beside "Waiting for your decision".
- **Desktop.** As the tablet, wider; the three cards side by side when the window allows, as Today's are (`docs/design-system.md` section 8.1), never more of them.

### 4.5 The question and the sentence

| Screen | Question | Answer-first sentence |
|---|---|---|
| All my projects | What needs me now, on any of my projects? | The sentence below |

| Case | English | Arabic |
|---|---|---|
| Nothing on any project | Nothing needs you today on any of your projects. | لا شيء ينتظرك اليوم في أيٍّ من مشاريعك. |
| One thing | 1 thing needs you today, on {project}. | ينتظرك اليوم أمر واحد في {project}. |
| Several, on one project | {n} things need you today, all on {project}. | ينتظرك اليوم {n أمر} في مشروع واحد هو {project}. |
| Several, on some projects | {n} things need you today, on {p} of your {total} projects. | ينتظرك اليوم {n أمر} في {p} من أصل {total مشروع}. |
| Several, on every project | {n} things need you today, across all your projects. | ينتظرك اليوم {n أمر} في مشاريعك كلها. |
| Nothing open, things to set up | Today's own sentence: "Nothing is late; {k} things to set up.", only when every project here is the person's to manage and none has late work; otherwise "Nothing waits for your decision; {k} things to set up." | Today's own: «لا شيء فات موعده، وثمة {k أمر} للإعداد.»، أو «لا شيء ينتظر قرارك، وثمة {k أمر} للإعداد.» |

`{n أمر}` takes the forms and the verb's agreement of Today's sentence (`docs/spaces-and-registers.md` section 3.2): «ينتظرك اليوم أمران»، «تنتظرك اليوم 3 أمور»، «ينتظرك اليوم 12 أمرًا». `{total مشروع}` follows «من أصل»: «من أصل مشروعين»، «من أصل 3 مشاريع»، «من أصل 12 مشروعًا». A project's name keeps its own direction. The case "on every project" leaves the count of projects out, because "on 2 of your 2 projects" reads as a puzzle.

### 4.6 States

- **Loading.** The ring's and the cards' skeletons, as Today's; the device's kept copy shows at once on a later visit and is replaced when the answer comes.
- **A project that did not load.** Its row says "Couldn't load {project}." «تعذّر تحميل {project}.» with "Try again", which asks for that project alone. The sentence is left out while any project failed, as Today leaves its sentence out rather than count wrongly, and the ring is not drawn.
- **Nothing for the person on any project.** The sentence of section 4.5 and Your projects; no empty cards.
- **Offline.** The kept copy, with the app's offline line, as every page.

## 5. What it holds

### 5.1 Each kind of Today line

Each kind keeps its own rule for who gets it, from the role on the project (`docs/spaces-and-registers.md` section 4 and the notes it names). "Rolls up" means each project's lines of that kind appear on All my projects, each led by its project; "Counted" means it counts in the ring and the sentence, which it does exactly where the project's own Today counts it (decision E135).

| Card, in order | Kind | Who has it on a project's Today | Rolls up | Order across projects | Counted |
|---|---|---|---|---|---|
| (notice) | The sponsor-change warning | Managers | Yes, one line per project | The day of the change, soonest first | Yes, as on Today |
| 1. Waiting for your decision «بانتظار قرارك» | Its rows: facts, issues, questions, second-opinion points, plans to review and to approve, dates, documents, unanswered deliveries, client requests, decisions to make and to look back on, drafts to confirm, entries past their date, commitments that will miss | Managers; some rows the project manager's alone | Yes, one line per row per project, in the row's own words | Undated rows by the project's place, then the project's own row order | Yes |
| 1. | People to talk to (the people prompts' row) | The project manager | Yes, as a row of its project only, "Only you can see these"; the prompts themselves never leave their project | By the project's place | No: shown, never counted, as on Today |
| 1. | Choose how the work runs, and the Scrum moments for those who keep the sprint: the stand-up's summary, plan the sprint, the review and retrospective, close the sprint, items to accept | The project manager; the team lead, managers, product owner (`docs/delivery-and-agile.md` section 11.2) | Yes | Dated moments by their date, then by the project's place | As on Today |
| 1. | Questions addressed to the sponsor ("Approve · Needed by {date}") | Sponsor, on their home | Yes | The "decide by" date, past first | Yes (section 5.4) |
| 1. | Deliveries waiting for the client's answer | Client representative | Yes | Their review's end, soonest first | Yes |
| 2. Your commitments «التزاماتك» | Waiting on you: the person's own open commitments at risk, each with how many people wait on it (never who, across projects) and the one-tap check-in | Team member: their Today's first things, the ring's items. Managers: Run home's "your own stuck commitments that others wait on", which their Next step also names first; the one-line summary under Today's "Show more" is not repeated. A guest: their side's, as their guest home shows them | Yes | `byRisk`: overdue first, then those more wait on, then the soonest due; then the project's place | Team member and guest: yes; managers: no, as on Today |
| 2. | The stand-up for today | Each person with an item in the active sprint | Yes | By the project's place | Yes |
| 2. | Asks for word to the person ("{manager} asks for word on {task}.") | An owner on our side | Yes | The ask's date, oldest first | As on Today |
| 3. Commitments late or at risk «التزامات فات موعدها أو في خطر» | The five that matter most | Managers | Yes: the five that matter most across the projects they manage; "Show more" lists each project's own five | `byRisk`, then the project's place | No |
| (below the three) | Private reviews ready, with the lock | The project manager | Yes, theirs alone | The milestone's date, oldest first | No |
| (below the three) | Not heard yet, at most three | Managers | Yes: the three needed soonest across projects; "Show more" each project's three | The date the word is needed, soonest first | No |
| (below the three) | Values due ("{benefit}: the value for {period} is due.") | A benefit's owner, any role; for a sponsor, as "Record a value · Due since {date}" | Yes, archived projects included (section 5.7) | Due since, oldest first | No |
| Show more | Contract dates gone by and not marked, under their own heading; then Coming up: contract dates whose reminder started, or the next one, and sprint dates | Managers; team for sprint dates | Yes: up to five soonest across projects | The date, soonest first | No |
| Show more | Prepared for you: meeting briefs | Managers | Briefs for meetings in the next two working days | The meeting's day, soonest first | No |
| Show more | From earlier projects; Rehearse how the project could fail; Move unfinished work to after today | Managers | Yes, each under its own title | By the project's place | No |
| Your projects | Since you last looked | Everyone with a project role | **As a mark only**: "Changes since your last visit" on the project's row, with no count; the lines stay on the project's Today, where opening one clears it | – | No |
| – | The Next step | Everyone | **No.** It picks one thing per project; ten "one next things" are not one. Its first rules reach All my projects as lines of their own kinds (an own milestone past its date in Your commitments; setup work in Waiting for your decision; the stage ready to move as Report's readiness) | – | – |
| – | The status strip, the work bar, the milestone track, the people who need me, the next thing coming, the project at a glance | Those who read the plan | **No.** Your projects carries each project's status and finish in words; the rest is the project's own | – | – |
| – | Risks and issues; For you; a guest's "what lies between their side and the project team"; an observer's tiles | As on Today | **No.** None asks for anything today; across ten projects they would bury what does | – | – |

**From step 3d,** the next meeting rolls up as briefs do: meetings in the next two working days, soonest first, each with its project.

### 5.2 How a line names its project

- **The project's colour dot and its code** lead each line, as an eyebrow over the line's words on a phone ("QPP"), or before them on wider screens ("QPP · 33 facts to review"). A line with a caption of its own, a question's kind and date or a value's "Due since", leads its caption with the code on every width ("QPP · Approve · Needed by Monday 15 March 2027"), so the code is always the line's first word. The code is short enough for a phone line, the dot ties the line to its row in Your projects (`docs/design-system.md` section 3.5), and both are already the project's marks (the code on Today's glance, the dot everywhere).
- **Its accessible name** begins with the project's name, "Qamar patient portal: 33 facts to review" «Qamar patient portal: 33 معلومة للمراجعة», because a code read aloud is a string of letters.
- In Arabic the code is isolated in its own direction (`isolate` in `apps/app/src/plan/format.ts`), so «QPP · …» reads from the right with the code whole.
- A line about a person keeps the words it has on its project's Today: names first or the passive (`docs/prd.md` section 5).

### 5.3 Order: worst first, the soonest date

- **Cards** keep Today's order (section 5.1), so the same kind of thing sits in the same place whichever scope Today is in.
- **Inside a card,** lines with a date come first, ordered by it: past ones first, the longest past first, then the soonest. Then lines without a date, by their project's place. A project's own lines keep the order its own Today gives them.
- **A project's place** is the sponsor list's and the portfolio's: off track, then at risk, then on track, then no status (or a status the person does not read); then the nearest contract date; then the name (`worstFirst`, `packages/domain/src/portfolio.ts`). For a guest, who reads no status, this is the contract date, then the name.
- **Your projects** uses the same place. Archived projects are not listed (section 5.7).
- **Nothing is ordered by person.** No line moves because of who owns it, and no card groups by owner (section 7).
- The rule is one function, `acrossOrder` in `packages/domain/src/today.ts`, tested on generated lines (gate item 5).

### 5.4 The ring, the sentence and the badge

- **The ring is the sum of each project's ring** (decision E141). Each project's items are kept on the device under the same key that project's Today uses (`keptKey(user, project, 'todayRing')`, `apps/app/src/overview/useToday.ts`), so an item handled from All my projects fills that project's own ring, and one handled on the project counts as handled here. A project where the person is sponsor adds its questions waiting, which its row already counts as "{n} things need you"; the sponsor's own home draws no ring, and still draws none.
- **The sentence** counts the same open items and names how many projects hold them (section 4.5); with none, it counts what is offered to set up, as Today's does.
- **The number beside Today** in the frame counts what the frame's head names: every project while All my projects is shown, and otherwise the project open. It is the number of matters the server counts for the person (`matters.list`, `docs/ui/house-style.md` section 8), read by `useNeeds` in `apps/app/src/shell/useFrameFacts.ts`. The page as this document has it counts its own lines, so the two can differ until Today is rebuilt on the same matters.
- Nothing about the ring reaches the server, as now.

### 5.5 What opening it prepares

A project's Today does some work when it opens: it records the project manager's new people prompts and prepares their private reviews in their own transaction (`people.refresh`, `privateReview.prepare`), and for the managers it runs the contract's step (`dates.prepare`, which composes a payment request for an acceptance given in the app, opens a slip decision for a will-miss check-in and prepares a report due) and keeps the registers current (`drafting.prepare`) (`apps/app/src/living/data.ts`, `apps/app/src/registers/data.ts`).

All my projects runs the same steps (decision E140): once per project for the app's session, after the page is shown, one project at a time, as the person, through `today.prepare`. The guards are shared with each project's Today, so opening a project's Today afterwards runs none of them again in that session. The lines that rest on them (people to talk to and private reviews) wait for their project's step, as on Today, where the prompts are read only once refreshed; the rest show at once.

Opening All my projects is never a visit to a project: it does not start a "Since you last looked" list, move its `seen_at` or clear a line (gate item 18).

### 5.6 The sponsor

The sponsor already has a view across projects: the short list worst first, which takes the place of their Today (`docs/reports-and-sponsor.md` section 11.4). It stays (decision E134).
- **Above its rows** it gains "Waiting for your decision" «بانتظار قرارك»: the questions addressed to them across their projects, each captioned as block 5 captions it ("Approve · Needed by {date}", "Escalated to you · Needed by {date}", "Was needed by {date}" in red when past), with the question and why, and its button, which opens the answer sheet in place; and the values due of the benefits they own ("Record a value · Due since {date}"). Each is led by its project's dot and code. The earliest date first.
- `sponsor.projects` already reads each project's questions to count them (`asksOf`); it returns them, with the values due from `benefits.due`, so the list needs no new request.
- A row still opens the project's six blocks; a sponsor of one project still opens on its home.
- **In anyone else's All my projects** a project where they are sponsor gives these two kinds and nothing more, and its row reads the status in the sponsor's words. No commitment, check-in, confidence, people prompt or private review of that project reaches them through this step, whatever they read on their other projects (decision E32).

### 5.7 Archived projects

Archived projects leave All my projects, as they leave the sponsor's worst-first list and every reminder (decision E69), with one exception: **values due** (decision E142). Benefits are measured after a project closes (decision E122), and the person who owns one has usually moved to other projects by then, which is exactly when one place for everything due helps. `today.archivedDue` reads, in one request, the values due on the archived projects where the person holds a role on our side and owns a benefit or manages the project, through the same `benefits.due` the archived project's Today reads. Each line opens the benefit on its archived project, where recording is allowed.

## 6. Who sees what

| Item | PM | Co-manager | Team | Sponsor | Client / vendor | Observer | Owner, admin, portfolio lead without a role |
|---|---|---|---|---|---|---|---|
| All my projects, with two or more projects | Yes | Yes | Yes | The short list with its lines, or All my projects when they hold another role too | Yes | Yes | Never, for projects they hold no role on |
| Each project's lines | The lines that project's Today shows them | The same | The same | Questions to them and values due | Their side's, as their guest home shows them | None | – |
| Your projects: status and likely finish | Yes | Yes | In the sponsor's words | In the sponsor's words | **Never** (no live status, `docs/prd.md` section 3.1); name and contract date only | In the sponsor's words | – |
| "{n} things need you" on a row | Yes | Yes | Yes | Yes | Yes | – | – |
| "Changes since your last visit" | Yes | Yes | Yes | Not on the short list; each project's home keeps its block 6, as now; on a mixed person's All my projects, as for everyone | Yes | Yes | – |
| People to talk to | **Their own projects' row only** | Never | Never | Never | Never | Never | Never |
| Private review cards | **Their own only** | Never | Never | Never | Never | Never | Never |
| Not heard yet lines | Yes | Yes | Their own asks for word | Never | Never | Never | Never |
| Values due | Those they own, and on archived projects those of benefits they manage | The same | Those they own | Those they own | Never | Never | Never |

## 7. Privacy

Each line comes from the person's own role on its project, read as them, never widened (decision E137).

- **Read as the person, project by project.** Each project's digest is composed in transactions as the person (`ctx.run`, `app.user_id` set), by calling the routes that project's own Today calls, in process (section 9.3). Each route keeps its own checks: `app.project_role`, row-level security, the definer functions' rules. So a digest can never hold what the same person's project Today would not show them. Nothing reads across projects in one query, and nothing runs as anyone else, except the status pipeline's run as a manager, which every reader's status already uses and which returns to the reader only what `app.project_status` gives them (`docs/architecture.md` section 3.9.2).
- **Only projects the person holds a role on.** `today.project` refuses a project where `app.project_role` is null (`notOnProject`), so an owner, admin or portfolio lead never reaches a project's lines through this step, even where they could read its row.
- **People prompts and private reviews stay the holder's.** They are read only where `owner_user_id = app.user_id()`, as now. They appear only in the holder's own response, each inside its own project's digest: the prompts as a count on the project's row of "Waiting for your decision", the reviews as their cards. No prompt is ever joined with another project's: there is no "may have too much on across your projects", and no line says the same person was raised on two projects (owner question 1). Neither is cached anywhere a different person's request could read: the server keeps no digest, and the device's copy is the person's own and forgotten when another account signs in (`apps/e2e/tests/session.spec.ts`).
- **Nothing ranks people.** No line, count, order, group or filter is keyed by a person across projects; projects are ordered by their status and dates, never by their project manager, and no row names one. Commitments late or at risk keep the owner's name each line has on its project's Today, and the card's order never depends on it. A server test reads every `today.*` response for every seeded person and finds no such key (gate item 14).
- **A sponsor never sees another person's check-in.** A sponsor's project gives only its questions and values due (section 5.6). The test of decision E32 covers `today.project`, `today.archivedDue` and `sponsor.projects` (gate item 15). A person who is team on one project and sponsor on another reads check-ins on the first and none on the second.
- **Guests through their party.** A guest's lines come from `app.my_party_commitments` and their party's deliveries, project by project; a guest of two projects reads each through the party they represent there.
- **One organisation.** Every request acts in the organisation open; `isolation.test.ts` covers the new routes (gate item 24).
- **The ring** stays on the device; no server response carries it.

## 8. Speed

### 8.1 How it stays fast

Today for one project is composed in the app from about thirty queries for a project manager, fewer for other roles: the commitments, the reading's counts, the plans, the contract's dates, documents and deliveries, the decision and change logs, the registers' drafting state, the warning, the Scrum moments, Not heard yet, private reviews, values due, the offers and more (`apps/app/app/(app)/today/index.tsx` and the hooks it calls). Ten projects asked that way would be two to three hundred requests from a phone. So (decision E139):

- **One digest per project, composed on the server.** `today.project({ projectId })` calls the routes that project's Today calls, as the person, in process, and returns only what Today's composers need: counts, ids, dates, names and the few words a line shows (section 9.2). A digest is a few kilobytes, where the lists behind it are tens.
- **One request for all of them.** The app asks for every project's digest at once; the app's batching link (`httpBatchLink`, `apps/app/src/lib/trpc.ts`) sends them as one HTTP request.
- **Four at a time per person.** The server composes at most four of one person's digests at once, as the portfolio reads four projects at a time (`BATCH` in `apps/server/src/portfolio/read.ts`), with the calls inside a digest one after another, so one person's All my projects holds at most four of the pool's ten connections (`packages/db/src/client.ts`) and never starves other requests.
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
| A later visit, from the device's copy | The sentence, ring and cards shown within 300 ms, then replaced |
| HTTP requests on opening | 1 for every project's lines; `today.prepare` after it |
| After a check-in on one project | 1 request, that project's digest |
| Database connections held by one person's All my projects | At most 4 |
| `today.prepare` for 10 projects | Within 5 s, in the background, never holding the page |

If the bench misses a number, the slowest sources move first from calls in process to shared loaders that read in one transaction per project; then, if still needed, a cache of digests on the server keyed by person, project and the project's last change. Either is recorded in `docs/architecture.md` section 3.18 with the figures that called for it.

**Measured at build** (22 December 2026, the development machine: four cores shared by the server, Postgres and the bench; `apps/server/scripts/bench-today.ts`, copies of QPP of 28 tasks and 32 assignments each). The first run missed the project manager's digest (611 ms at the 95th percentile), ten projects (3.2 s) and the connections (ten at once, the organisation's check of each batched call taken outside the four). So the slowest sources moved to loads shared within each digest, and the person's place among their four is taken before the organisation's check (`docs/architecture.md` section 3.18.1). Then:

| Measure | Number to meet | Measured |
|---|---|---|
| One project's digest, as its project manager, warm | 400 ms p95 | 275 ms median, 375 ms p95 |
| One project's digest, as a team member, warm | 200 ms p95 | 122 ms median, 189 ms p95 |
| All my projects, 10 projects, the one request, warm | 1.5 s p95 | 1.68 s median, **1.86 s p95: missed** |
| All my projects, 10 projects, cold | 2.5 s | 1.80 s median, 2.12 s p95 |
| All my projects, 25 projects, warm | 4 s | 3.97 s median, **4.60 s p95: missed** |
| HTTP requests on opening | 1 for every project's lines | 1 |
| Database connections held by one person's All my projects | At most 4 | 4 |
| `today.prepare` for 10 projects | Within 5 s | 3.68 s median, 3.84 s at most |
| A later visit, from the device's copy; after a check-in, one request | 300 ms; 1 | The app's to measure (track B) |

Ten projects warm misses by about 0.36 s at the 95th percentile, twenty-five by about 0.6 s. What is left of a digest is mostly reading (`app.not_heard` about 66 ms of a manager's digest, the status's evidence about 40 ms) and one process's thread working out every digest's schedule and status. The second step above, a cache of digests on the server, is not built: the project has no "last change" to key it by without a column or function this step does not add (section 9.1), and a cache keyed by less would show a line already handled. Whether to accept these figures, add that key in a later step, or move the heaviest reads is the owner's to decide.

## 9. The data model and routes

### 9.1 No table

No table, column, function or migration is added. The scope is kept on the device. The digests are composed on read from the routes Today already reads. Row-level security is unchanged.

### 9.2 Domain

`packages/domain/src/today.ts`, pure, with `today.test.ts`:
- `TodayDigest`, the shape both tracks agree on first (section 15): the project's id, the person's role there, the project's day, the row's status as the person reads it (`app.project_status`'s word, which orders the rows, `shown`, the word the row prints, since, updated, `finish` as `finishOf` gives it, contract; absent for a guest), and, by kind, only what the composers need: the counts behind "Waiting for your decision", the warning, the Scrum moments, the person's own commitments at risk (id, name, due, reasons, how many wait on it, the person's id for the check-in), the commitments at risk that matter most, a guest's side and deliveries, a sponsor's questions, Coming up, Not heard yet's three, the asks for word, private reviews ready (id, milestone, date), values due, briefs in the next two working days, the offers, and whether "Since you last looked" holds an unopened line.
- `todayCounts(sources)`: the counts behind "Waiting for your decision", moved from the app's hooks (`useMoneyCounts` in `apps/app/src/money/counts.ts`, `useRegisterCounts` in `apps/app/src/registers/counts.ts` with `registerCounts`, and `useContractDecisions` in `apps/app/src/living/data.ts`) so the app's per-project Today and the server's digest count with one rule (decision E138). `decisionRows` keeps their words in the app. As built, the hooks became `useMoneySources`, `useRegisterSources` and `useContractSources`, which give `todayCounts` what they read; `registerCounts` and its tests moved into the domain's rule and `decisions.test.ts`; `decisionRows` words the domain's `waitingRows`.
- `acrossOrder(lines, places)`: the order of section 5.3, over `worstFirst` and `byRisk`.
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

- `apps/app/app/(app)/today/all.tsx`, the route; `apps/app/src/today/` with `AllToday.tsx` (the screen), `data.ts` (`useAllToday`: the held projects from the session's `projects.list`, one `today.project` query each, `today.archivedDue`, and `today.prepare` once per session), `lines.ts` (turning digests into lines with the existing `decisionRows`, `todayItems`, `sprintCardItems` and Today's card words, then `acrossOrder`) with `lines.test.ts`, and `ProjectRows.tsx` (Your projects, from the sponsor list's row).
- `apps/app/src/state/session.tsx`: Today's scope, kept per organisation, and `setTodayScope`.
- `apps/app/src/shell/navOrder.ts` and `nav.ts`: `ALL_TODAY`, `todayHref`, `landingFor` with the scope, `isLanding` for `/today/all`; `navOrder.test.ts`.
- `apps/app/src/shell/Projects.tsx`, `Search.tsx`, `useFrameFacts.ts` and `badges.ts`: the choice in the project's menu, search's entry, the head's words, the Today tab and its count.
- `apps/app/src/overview/useToday.ts`: `useTodayRing` takes a project, so the ring across projects reads and writes each project's kept items.
- `apps/app/src/commitments/CheckIn.tsx`, `apps/app/src/benefits/DueCards.tsx`, `apps/app/src/status/AnswerSheet.tsx` and the task sheet: a project's id from the line.
- `apps/app/src/status/SponsorScreens.tsx`: the short list's "Waiting for your decision".
- `apps/app/src/kit/frame/PageBar.tsx`: on a phone, the bar names the project open on every space's home (`docs/ui/house-style.md` section 11), where section 4.4 had it above the large title.
- `apps/app/src/money/counts.ts`, `apps/app/src/registers/counts.ts` and `apps/app/src/living/data.ts`: the sources `todayCounts` counts.

As built, `apps/app/src/today/` also holds `Sheets.tsx` (the check-in sheet, the stand-up sheet and a client's answer to a delivery, each over All my projects for the line's project), `SponsorWaiting.tsx` (the short list's "Waiting for your decision", one line in `SponsorScreens.tsx`) and `prepared.ts` (the opening steps' guard per person and project for the app's session, which each project's own Today reads too: once All my projects has run a project's steps, its Today runs none of them again in that session; a project's Today opened first still runs them as before). A sheet acts on the line's project through `InProject` in `apps/app/src/state/session.tsx`, which gives the part of the page under it that project and the role held there; the task sheet adds that project's own undo and person sheet. `DueCards.tsx` needed no change: the value sheet reads its benefit by id, and opens inside `InProject`. `AnswerSheet.tsx` takes the question's project only to ask that project's lines again after the answer. The people prompts' row opens its project's Today at `/today?people=open`, which opens the prompts as the row there does. Under "Show more", a lesson offered, the rehearsal and moving unfinished work are drawn by their project's own cards inside `InProject` (`OfferCard`, `RehearsalOfferCard`, `MoveUnfinishedPrompt`), so "Not now" and every answer work as on the project's Today; the rehearsal and the move each read their own route when "Show more" is open, which is the one place opening All my projects sends more than the digests.
- `packages/i18n`: the words of section 13, in `todayAllEn.ts` and `todayAllAr.ts`.

### 9.5 Routes, in one list

`today.project`, `today.archivedDue`, `today.prepare` (new); `sponsor.projects` (returns more); every route of section 9.3's list, unchanged, called in process.

## 10. What Deputy does

Nothing (decision E143). No line, order or sentence here needs judgement: every one is a line a project's Today already composes, ordered by dates and statuses. A summary of the day in Deputy's words would repeat what the sentence says, and would add a reader of every project's lines to one request. Lines that come from Deputy's work on a project (drafts to confirm, a brief's difficult topic, a lesson offered) appear as their project's Today shows them, and with Deputy off as it shows them then. The opening steps of section 5.5 are the project's own: `drafting.prepare` drafts with Deputy only when Deputy is on, as it does when the project's Today opens.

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
| T2 | Hana's mixed roles; Yousef's check-in and stand-up in place; Omar's short list answered in place; Salma's guest lines | `apps/e2e/tests/today-all-roles.spec.ts` | `today-all` |
| T3 | The phone: the switcher's sheet, the three cards, Your projects, a space home naming the project open | `apps/e2e/tests/today-all.spec.ts` | `today-all` (390-wide phone) |
| T4 | Server: parity with each project's Today, for every seeded person (gate item 4); the order (item 5); the openings once (item 20); Deputy off (item 23) | `apps/server/test/today-all.test.ts` | (server) |
| T5 | Server: privacy (items 13 to 16), refusals, nothing by person | `apps/server/test/today-all-privacy.test.ts` | (server) |
| T6 | Server: dates moved, the warning on 17 March 2027, values due on 2 April 2027, QLR archived (items 11, 12, 18) | `apps/server/test/today-all-dates.test.ts` | (server) |
| D1 | The new routes in `isolation.test.ts` (item 24) | `packages/db/test/isolation.test.ts` | (database) |
| U1 | `todayCounts`, `acrossOrder`, `heldProjects`; the app's lines and the scope's navigation | `packages/domain/src/today.test.ts`; `apps/app/src/today/lines.test.ts`; `apps/app/src/shell/navOrder.test.ts` | (unit) |
| B1 | The bench (item 22) | `apps/server/scripts/bench-today.ts` | (by hand, at build; figures in `docs/status.md`) |
| S1 | Screenshots and axe: All my projects for Layla, Hana, Yousef and Salma, Omar's short list with its lines, a project that failed to load, nothing on any project, both languages, light and dark, three widths | `apps/e2e/tests/todayAllShots.ts` in `screenshots.spec.ts`; `accessibility.spec.ts` | `screenshots`, `accessibility` |

### 11.4 Checked at build time

Computed again with the code that ships, and this note corrected wherever one differs:
- each seeded person's lines on 10 March 2027, project by project, and the sentence each reads;
- the rows of Your projects and their order, for Layla, Hana, Yousef and Salma;
- the first Not heard yet line across Layla's projects (item 17);
- the warning on 17 March 2027 and the values due on 2 April 2027;
- the bench's figures, recorded in `docs/status.md` beside the numbers of section 8.2.

Worked out by the server's digests on 22 December 2026 (track A; the app's lines are track B's to check at the join):
- **What the ring counts on 10 March 2027**, the opening steps run: Layla 6 things, on both her projects (QPP 4: facts to review, issues, questions, a decision to look back on; WGR 2: plan sprint 5, the review and retrospective of sprint 4; the people to talk to are a row on each and count on neither), so "6 things need you today, across all your projects."; Hana 8, on all three (QPP 4, WGR 2, QLR 2: dates to set, a decision to look back on); Yousef 5, on 2 of his 3 (QPP 2: his own commitments at risk; WGR 3: the stand-up's summary, plan sprint 5, the review and retrospective), so "5 things need you today, on 2 of your 3 projects."; Omar's short list, 2 questions on QPP; Salma 1, on QPP ("Client review of the design"), so "1 thing needs you today, on Qamar patient portal.". Lina, Rami and Reem, with one project each, are not offered All my projects.
- **Your projects:** Hana's QPP (At risk, 26 September 2027 if the rest goes to plan or 8 December 2027 at the pace so far, contract 31 August 2027), QLR (Finished on 3 November 2026, 34 days after its contract date), WGR (On track, 15 July 2027, contract 29 July 2027); Layla's QPP, WGR; Yousef's and Omar's QPP, QLR, WGR; Salma's QLR, QPP, by the contract date. As item 5 says.
- **Item 8:** Layla's QPP "Solution design accepted", due 7 March 2027, three waiting; Yousef's "Write the solution design document", due 14 February 2027, counted in his ring; Salma's "Client review of the design", due 28 February 2027, waiting. As the item says.
- **Item 17:** the first Not heard yet line across Layla's projects is QPP's Qamar Health Cluster, last word 17 February 2027, needed by 28 February 2027. As the item says.
- **Item 19:** QPP's first lesson offered is "Training clinic staff in groups of eight worked.", with two more; corrected above.
- **Items 11 and 12:** on 17 March 2027, "From Wednesday 24 March 2027, Omar Saleh will see Off track unless the likely finish comes back to 31 August 2027 or earlier."; on 2 April 2027, Hana's "Clinic staff print fewer results: the value for March 2027 is due." and Omar's "Record a value · Due since 1 April 2027" for "Fewer calls to clinics asking for results.". As the items say.
- **The bench:** section 8.2.

As the app composes them on 10 March 2027, once the opening steps have run, on the demo as `pnpm db:seed` alone leaves it, where QPP's documents are not read yet, so QPP has no rows of facts, issues or questions; with the reading done, as the server's figures above have it, Layla's and Hana's counts each gain those three rows (track B, 22 December 2026):
- **Layla**: "3 things need you today, across all your projects." Waiting for your decision: QPP · 1 decision to look back on; QPP · 4 people to talk to and WGR · 1 person to talk to, neither counted; WGR · Plan Sprint 5, which starts on 14 March 2027; WGR · Sprint 4 ends on 11 March 2027: record its review and retrospective. Your commitments: QPP · Solution design accepted, past its due date, 3 people waiting on it (not counted, as on her Run's home). Commitments late or at risk: QPP's five. Not heard yet: QPP · Nothing recorded from Qamar Health Cluster since 17 February 2027, needed by 28 February 2027, then QPP · Build secure messaging. Your projects: QPP (At risk · 26 Sep 2027 if the rest goes to plan, or 8 Dec 2027 at the pace so far · contract 31 Aug 2027 · 1 thing needs you), then WGR (On track · 15 Jul 2027 · contract 29 Jul 2027 · 2 things need you).
- **Hana**: "5 things need you today, across all your projects": QPP 1, QLR 2 and WGR 2; Your projects QPP, then QLR (Finished on 3 November 2026), then WGR, as item 5 has it.
- **Yousef**: "5 things need you today, on 2 of your 3 projects": WGR's stand-up summary, Plan Sprint 5 and Sprint 4's review and retrospective, which he keeps as WGR's team lead, and his own QPP commitments at risk, Write the solution design document (2 people waiting) and Integrate with the hospital information system (1 waiting); QLR holds nothing for him.
- **Salma**: nothing needs her today: QPP · Client review of the design waits for our two late designs, and QPP · Anonymised test data from the client, not yet due, is what else her side owes; her rows QLR (Contract date 30 Sep 2026), then QPP (Contract date 31 Aug 2027).
- **Omar**: his short list opens with "Waiting for your decision": QPP · Approve · Needed by Monday 15 March 2027, then QPP · Escalated to you · Needed by Wednesday 24 March 2027.

## 12. What is left out, and why

| Left out | Why |
|---|---|
| A view of one person's workload, or their signals, across projects | It would build a picture of a person no single project holds, which principle 5 guards against; owner question 1 |
| Bulk actions across projects | Each is a decision about one project (section 2) |
| The Next step across projects | Section 5.1 |
| Since you last looked's lines across projects | Section 5.1: up to 200 lines a project, and a visit would have to clear lines on projects the person did not open; the mark says where to look |
| A fifth space, or a page outside the spaces | Section 4.1 |
| Projects of another organisation | Section 3; owner question 2 |
| Archived projects, other than values due | Section 5.7 |
| Health rings, budgets, forecasts or charts on All my projects | They answer "is the project healthy?", not "what needs me now?"; they stay on each project's Report, and the leaders' portfolio is Organisation → Projects |
| A server cache of digests | Section 8.1; added only if the bench calls for it |
| The project's own Today reading the digest | It would remove twenty requests from every Today, but it changes built work; the parity test holds the two equal until a later step chooses to |

### 12.1 Honest limits, for `docs/status.md`

- A change someone else makes shows on the next read, when the page regains focus or within 30 seconds, not as it happens.
- A digest calls each route in its own transaction, so a project's lines are read a few milliseconds apart rather than at one instant; a line changed in between shows as it was a moment earlier until the next read.
- The work a project's Today prepares on opening runs once per project per app session; a payment request composed for an acceptance shows once its project's step has run, as it does on the project's Today.
- The ring is each device's own, as now: a row emptied on a laptop counts as handled on the phone only as gone.
- With many projects the first visit waits for every project's digest, four at a time: on the development machine, about 1.7 s for ten projects and 4 s for twenty-five (section 8.2).

## 13. Words

### 13.1 New words, for `docs/prd.md` section 5

| English | Arabic | Meaning |
|---|---|---|
| All my projects | كل مشاريعي | Today's scope across every project the person holds a role on; the same words, for the same projects, as search's scope (decision E79) |
| Your projects | مشاريعك | The person's projects on All my projects, worst first, as the sponsor's list names them |
| Changes since your last visit | تغييرات منذ زيارتك الأخيرة | The mark on a project's row while its "Since you last looked" holds a line not yet opened |
| Couldn't load {project}. | تعذّر تحميل {project}. | A project whose lines did not arrive, with "Try again" |

The sentence of section 4.5, Today's card titles ("Waiting for your decision" «بانتظار قرارك», "Your commitments" «التزاماتك», "Commitments late or at risk" «التزامات فات موعدها أو في خطر», "Coming up" «المواعيد القادمة», "Prepared for you" «أُعدّ لك»), the finish with what each date rests on (`finishWords.ts`), the contract date and "{n} things need you" «ما ينتظرك: {n أمر}», and every line's own words are reused as they are. A line's accessible name is "{project}: {line}" «{project}: {line}».

### 13.2 For the glossary test

`packages/i18n/src/glossary.test.ts` turns down «جميع مشاريعي» and «كافة مشاريعي» for All my projects, so the scope has one name in Arabic, the one search already uses.

## 14. Decisions, recorded in `docs/prd.md` section 2.2

Settled by engineering while designing this step, under the owner's delegation of 6 December 2026 ("you are the expert, do what you see fit"). The numbers in E139 are first versions that can be changed with a dated note.

| # | Question | Decision |
|---|---|---|
| E132 | Who gets it | **Everyone with a project role on two or more projects of the organisation open that are not archived,** whatever the roles: the project manager first, and equally a co-manager, team member, sponsor, guest or observer. A person with one project sees no change. Leaders with no role on a project keep the portfolio for it. One organisation at a time, because every request acts in one |
| E133 | Where it lives | **Today, scoped to "All my projects" «كل مشاريعي»,** chosen first in the project switcher, the sidebar's and rail's projects list and the palette, at `/today/all`. Not a fifth space or a top level: the question is Today's. Plan, Run and Report stay one project's, the project open; on a phone each space's home names it for a person with two or more projects. The scope is remembered on the device per organisation, and the first landing on a device is All my projects |
| E134 | The sponsor | **A person who is sponsor on every project they hold keeps the short list worst first** as their All my projects; it gains, above its rows, the questions addressed to them and the values due to them across projects, answered in place. In anyone else's All my projects a sponsor's project gives those two kinds only, so no check-in of it reaches them (E32) |
| E135 | What rolls up | **Every kind on a project's Today that asks the person to act or is kept for them alone:** the warning, Waiting for your decision with people to talk to, the Scrum moments, questions to a sponsor, their own commitments at risk, stand-ups and asks for word, a guest's side and deliveries, commitments at risk, private reviews, Not heard yet, values due, Coming up, briefs for the next two working days, and the offers. **Not:** the Next step, the status strip and Today's visuals, the project at a glance, Risks and issues, For you, and Since you last looked's lines, which become a mark on the project's row. A kind counts in the ring exactly where its project's Today counts it. No bulk action |
| E136 | How a line names its project, and the order | **Its project's colour dot and code lead it,** and it is read aloud with the project's name. Cards keep Today's order; inside a card, dated lines by their date with past ones first, then undated lines by the project's place; a project's place is the sponsor list's (off track, at risk, on track, no status; the nearest contract date; the name); Your projects in the same order |
| E137 | Privacy | **Each project's lines are composed under the person's role there, as them, through the routes that project's Today calls,** and only for projects where they hold a role; nothing reads across projects in one query or under another's access beyond the status pipeline every reader already uses. Nothing by person crosses a project's edge; people prompts and private reviews stay the holder's and are never joined across projects; a sponsor's project gives no check-in; a guest reads through their party |
| E138 | The same lines as each project's Today | **One counting rule:** the counts behind Waiting for your decision move from the app's hooks to `packages/domain`, used by the app's Today and the server's digest; a test holds every seeded person's All my projects equal, line for line and key for key, to each project's own Today |
| E139 | Speed | **One digest per project, composed on the server as the person; the app asks for all in one batched request; at most four per person at a time; kept on the device and asked again one project at a time; no server cache of digests and no database function.** For a project manager with 10 projects: the request within 1.5 s warm and 2.5 s cold; one digest within 400 ms; 25 projects within 4 s; a later visit from the device's copy within 300 ms; at most 4 database connections |
| E140 | What opening it prepares | **The steps each project's own Today runs on opening,** once per project for the app's session, after the page is shown, one project at a time, as the person: people prompts and private reviews for the project manager; the contract's step and the registers' step for the managers. Opening All my projects is never a visit to a project: it starts, moves and clears no "Since you last looked" list |
| E141 | The ring, the sentence and the badge | **The sum of each project's ring,** kept under each project's own key on the device, so an item handled in either place is handled in both, plus a sponsor project's questions waiting; the sentence and the Today badge count the same, and the sentence names how many projects hold them |
| E142 | Archived projects | **Left out, except values due** on an archived project, to the benefit's owner or its managers on our side (E122), read in one request |
| E143 | Deputy | **No part.** Nothing in this step calls Deputy; it works in full with Deputy off; lines from Deputy's work on a project appear as their project shows them |

## 15. Building it

Two tracks side by side, joined, as Phase 5's parts were. The one thing they share is `TodayDigest` in `packages/domain/src/today.ts`, written first by track A on its first day; track B builds against a stub of it until the join.

| Track | Owns | Rough size |
|---|---|---|
| **A. The digest: domain and server** | `packages/domain/src/today.ts` and `today.test.ts`; `apps/server/src/today/` (`digest.ts`, `limit.ts`, `prepare.ts`); `apps/server/src/routers/today.ts` and its line in `apps/server/src/router.ts`; the read-only option of `apps/server/src/since/compose.ts`; `sponsor.projects` in `apps/server/src/routers/sponsor.ts`; the server tests T4 to T6 and D1; the bench B1 | About 1,500 to 2,000 lines, more than half of them tests; three to four days for one builder |
| **B. The screen: app and words** | `apps/app/app/(app)/today/all.tsx`; `apps/app/src/today/`; the session's scope; `navOrder.ts`, `nav.ts`, `Switchers.tsx`, `Sidebar.tsx`, `TabBar.tsx`, `CommandPalette.tsx`, `badges.ts`; `useToday.ts`'s ring by project; the project id in `CheckIn.tsx`, `DueCards.tsx`, `AnswerSheet.tsx` and the task sheet; `SponsorScreens.tsx`'s lines; `SpaceHome.tsx` on a phone; the count hooks moved onto `todayCounts`; `packages/i18n`'s words; journeys T1 to T3, U1's app tests and the screenshots S1 | About 2,000 to 2,500 lines with tests; four to five days for one builder |

**The join:** the parity test (item 4) run end to end against the real app composers, the screenshot matrix and the design review in `docs/design-review/one-today/`, the bench's figures, and the report in `docs/status.md`. As one track instead, the step is about a week and a half for one builder.

## 16. Questions for the owner

Two, each with the recommended answer, which this note follows until the owner says otherwise:

1. **Should a project manager be told when someone is overloaded across the projects they manage?** Today a people prompt sees one project: "May have too much on" counts a person's working days in that project only (`docs/commitments.md` section 8), so Tariq Habib with three days a week on QPP and three on WGR raises no prompt on either. Recommended: **not in this step, and later only narrowly**: a prompt of its own kind for a project manager, counting only the projects they themselves manage, private to them like every prompt, and never a count, list or comparison of people. Building it means reading one person's work across projects, which nothing does today. Until answered: nothing joins a person's work across projects.
2. **Should All my projects reach across organisations,** for a person with a personal organisation and their employer's? Recommended: **no.** Each organisation's projects are its own (`docs/prd.md` section 3.4), every request acts in one organisation under its own isolation, and a personal project moves into the company only with both sides' consent. The switcher already moves between organisations in one tap. Until answered: one organisation at a time (E132).
