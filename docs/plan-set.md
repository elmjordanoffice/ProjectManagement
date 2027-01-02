# The plan set (Phase 1b)

`docs/prd.md` section 7 sets the goal. The contract's confirmed facts become the documents the project is run by. Deputy challenges each plan, the project manager approves it, and readiness shows what is really done.

## 1. Where it lives

There is a new page, **Charter and plans** (الميثاق والخطط). It is named for what is on it, and it is kept apart from the **Project plan**, which is the schedule a manager edits.

- **Taglines (UX-32).** The page's line is "The charter and 6 plans you approve, from the contract, the Schedule and the registers." for the project manager, and "…the project manager approves…" for everyone else ("الميثاق و6 خطط تعتمدها أنت، ومصدرها العقد والجدول الزمني والسجلات."). It counts the plans the reader reads, as the sentence and the bar under it do: a team member, who reads four (E37), reads "The charter and 3 plans". A plan has one name on every page, Documents and the closure pack included. It never calls the plans "documents" ("الوثائق"), which is the Documents page's word. The Schedule card adds "Dates from the Project plan", as its milestone rows already say. The Project plan's own tagline is "The schedule: tasks, dates, links and the critical path.", and Documents reads "The contract and other files, and the facts read from them."

- **Sidebar.** It sits after Documents, because plans are drafted from what the documents say. The managers' order is below; other roles have their own order (`docs/design-system.md` section 8), and clients and vendors are not offered it. The order is:
  1. Project plan
  2. Tasks
  3. Overview
  4. Documents
  5. Charter and plans
  6. Commitments
  7. Team
  8. Stages
- **Phone.** It is listed under More.
- **Icon.** A clipboard, so it does not look like Documents (a stack of files) at icon size.
- **Each plan's next action (UX-50).** Each card ends in the one thing the plan needs next, worded by `planAction` in `apps/app/src/plans/nextAction.ts`: "6 points to answer", "Ask for a second opinion", "Changed since its second opinion: ask again", "Ready to approve" (for the project manager; the co-manager reads "Ready for the project manager to approve"), "Second opinion in progress" or "Deputy is drafting" with a spinner, or "Not drafted yet". An action that waits on the reader carries an arrow. The cards are ordered by it: the plans that wait on the manager first (points to answer, then a second opinion to ask for, then approval), then what waits on someone else, then what is done, in the plan set's own order within each. People who only read the plans see when each was approved. The bar that shows how much of a plan is filled in is always ink, and a section with something missing in it is not counted as written: the scope statement with "5 deliverables have no acceptance criteria" reads "7 of 8 sections written", with that line under it. The gaps are the second opinion's own checks (`planGaps`), so the card, the plan's page and the second opinion give one number, and the page says it beside what the section asks for; green is kept for an approved plan. A plan's Draft status, and a second-opinion point still waiting for an answer, are grey, not amber, by the one map of status colours (`docs/design-system.md` section 3.2, UX-46): amber means at risk or behind and nothing else.
- **Found by typing.** In the command palette, typing a plan's name, or words from its description such as "risk", lists it under Charter and plans. Managers find every plan; others find the approved ones, which are all they can open. The sections of the plans that have more than one are found too ("Charter: Objectives"), and open the plan at that section (`/plans/charter?focus=section-objectives`). The risks in the risk register are found by their words, owner, warning sign or response ("risks" lists them all), and open the register at that entry; the manager and co-manager find those of the version they are working on, marked "In the draft register" while it is a draft, and everyone else who reads plans those of the approved version (UX-17).

**Names from step 3b.** The four spaces replace this sidebar (`docs/spaces-and-registers.md` section 3.4), and Charter and plans moves into Plan. The page called the Project plan becomes the **Schedule** «الجدول الزمني» inside Plan (`docs/prd.md` section 2.2, E11). So the plan this note first called Schedule is renamed the **Schedule baseline** «خط الأساس للجدول الزمني» (E22), and "Schedule" names only the page. Below, "Project plan" is the page's name as built in Phase 1b. The interface's names change in the step 3b build.

## 2. The seven plans

Every heading, explanation and template below is written in our own words (`docs/pmi-alignment.md` section 3).

| Plan | Sections | Filled from |
|---|---|---|
| Charter | purpose, objectives, scope in brief, deliverables, milestones, payments, who leads and decides, success, assumptions, constraints, main risks, authority | deliverables, milestones and payments from the facts; people from the team list; the rest by Deputy |
| Scope statement | summary, included, excluded, deliverables with acceptance, how acceptance works, assumptions, constraints, how changes are agreed | included, excluded and deliverables from the facts; the rest by Deputy |
| Schedule baseline ("Schedule" until step 3b) | approach, milestones (contract date against planned date), time held back, what the schedule waits on | milestones from the Project plan, or from the contract when the plan is empty; the rest by Deputy |
| Stakeholder register | name, organisation, role, what they need, influence, how to engage them | people from the team list; needs, influence and engagement by Deputy |
| Responsibility matrix | responsible, accountable, consulted and informed, for each deliverable and activity | columns are the team; rows are the deliverables; letters by Deputy |
| Risk register | risk, likelihood, impact, owner, response, early sign | Deputy, from the facts and the issues found |
| Communication plan | what, for whom, why, how often, how, who prepares it | Deputy, from the reporting duties in the contract |

**Moved to the backlog.** Four plans move to the backlog, as the PRD allows when a plan cannot yet be made excellent:
- **Budget and cash flow, and the resource plan.** These need rates, costs and availability that Almodeer does not hold yet.
- **Quality plan.** This needs the quality standards the work is held to.
- **Change-control plan.** How changes are agreed is a section of the scope statement until then, so readiness can check it.

From step 3b three of these find a home in the registers: budget and cost tracking takes the place of the budget part of the budget and cash flow plan, the quality and acceptance checklist the quality plan, and the change log with change requests the change-control plan (`docs/prd.md` section 7, step 3b). A cash-flow forecast and the resource plan stay in the backlog.

## 3. Nothing invented

- **Entries say where they came from.** Every entry carries its origin:
  - the contract (with the facts it cites);
  - the Project plan;
  - the team list;
  - Deputy (with its reason, in at most two sentences);
  - or the manager.

  A row that Deputy suggested and a manager confirmed in its register reads "Suggested by Deputy, confirmed" in the plan composed from that register. In a version whose drafted text was written by hand for the tests or the demo, every such row reads "Written by hand for the demo" with the hand's icon, never Deputy's name or mark, for every reader of the version.

  Under a list entry the origin is a line of its own. In the responsibility matrix on a tablet or desktop it is a mark alone at the start of the row's one line (UX-65): Deputy's orange stone, or the contract's, plan's, team's or manager's icon, named for screen readers ("Suggested by Deputy"), with the activity and the clause tags beside it on the same line. A key above the table names each mark once, so Deputy's words are not repeated on every row. Deputy's reason and anything to check follow under the line.
- **Facts come from code.** Sections that come from facts are composed by code (`packages/domain/src/planCompose.ts`), not written by the model. A plan drafted while Deputy is not set up still has all of them. A day the contract gives for a milestone or a deliverable is the one the Project plan's milestone of that name carries as its contract date once an open point about it was settled or a change agreed: the charter's tables never go on with the other. A charter's open risk that rests on an issue already settled is left out of what Deputy drafts.
- **Acceptance goes to one deliverable.** A criterion the contract gives for a named deliverable goes to the deliverable with that exact name, or else to the closest name that contains it or is part of it. A name with a word left out counts as part of the longer one, so a criterion on "Mobile app guide" is not handed to "Mobile app" when there is also a "Mobile app user guide". A criterion that could belong to two deliverables goes to neither, so the check asks for acceptance instead of showing terms the contract gave another deliverable.
- **Deputy cites by number.** Deputy refers to facts, answers and issues by the numbers they carry in its brief (F3, A1, G2). Code checks that each number exists. An entry with an unknown number loses that reference. An entry with a number or date, in its text or in Deputy's reason for it, that is not in its sources is marked for the manager to check. For a row of the responsibility matrix, its sources include the deliverable's own fact. A point of the second opinion lists the numbers and dates that neither its sources nor the plan contain, for the manager to check before acting on it. The plan's dates count there only as whole dates: the day and month of 2027-03-15 in the plan do not vouch for "by the 3rd" or "15 days" in a point. In a point, as in a kickoff draft, a number standing alone is checked even when the text also writes a date with the same day. The brief's reference numbers, such as F4 or T2, name a source or a person, not a figure, so both sides of these checks leave them out.
- **Only confirmed facts are used.** These are facts the manager confirmed or corrected, and answers the manager gave. Deputy never sees an unreviewed fact.

## 4. Editing, versions and approval

- **Edit any section in place.** Text is edited as text. Lists and tables are edited entry by entry. In the matrix, the manager taps a cell to choose a letter. An edited entry becomes the manager's.
- **Section headings on a phone** (UX-72). A section's title and the line on why it matters take the full width; the count of second-opinion points waiting and the edit pencil sit on a line of their own below, so the title is never squeezed into a narrow column.
- **Two kinds of version.**
  - A **draft** version is edited freely.
  - **Approving** it freezes it as an approved version. Editing an approved plan starts the next draft, and the approved version stays in force until the new one is approved.
- **Who may do what.** The project manager approves; the co-manager edits. Team members and the sponsor read approved versions only. From step 3b, team members read every approved version of the responsibility matrix and no version of the stakeholder register, the risk register or the communication plan, because those hold entries they may not read; they see their own entries in the risk register and the communication plan instead, and no stakeholder row at all (`docs/prd.md` section 2.2, E37). The sponsor reads no stakeholder register version approved before step 3b (`docs/prd.md` section 3.2; `docs/architecture.md` section 3.8.1).
- **What is approved is what was seen.** Approval names the version as the project manager saw it when they chose Approve. An edit saved meanwhile, even one still being saved or one the page has since shown while the confirmation was open, stops the approval and the latest text is shown: as a conflict, or, when the version had a second opinion, as a plan that changed after its second opinion.
- **Approving the Schedule baseline** also saves a baseline of the Project plan, so later slips are measured against what was approved. Its milestones take the Project plan's dates when it is drafted. Their contract column holds only what the contract says (`contractDays` in `packages/domain/src/planCompose.ts`): the task's due date where it names the clause that sets it, or is the project's finish date; the clause's own day where the due date is the working day before a day off (15 May, a Saturday, where the task is due on 13 May); the confirmed milestone of the same name where the task has no due date; and "None given" otherwise. For the two to agree, the Schedule baseline is approved only while its milestones show the Project plan's contract and planned dates. When they no longer match, because the Project plan moved or because the Schedule baseline's milestone rows were edited, a draft says so, "The Project plan's milestone dates have changed since this draft", and approving it is refused. "Use the plan's dates" takes the rows from the Project plan again, replacing the Schedule baseline's own. Like any edit, that calls for a new second opinion, or a confirmation to approve without one.
- **The Schedule baseline and late work.** While unfinished work is still planned before today, the plan's forecast assumes it catches up, so the Schedule baseline's page and its Word and PDF exports carry the warning "Planned dates assume late work catches up. 8 unfinished tasks are still planned before today." The manager and co-manager are offered "Open the Project plan", where "Move unfinished work to after today" gives a forecast that reaches the Schedule baseline through "Use the plan's dates" (`docs/plan-and-tasks.md` section 3.5). People who do not see the plan never get the warning or the forecast.
- **What the records say today of a plan's dates.** A plan gives a contract date as it was drafted; the project's records may question it since. `planDateMarks` (`packages/domain/src/planCompose.ts`) finds, row by row, the Project plan's milestone a row carries the date of and names, and says up to three things of it, in the words every page shares (`packages/i18n/src/planWords.ts`):
  - the contract gives a second date and neither is settled: "Due 15 June 2027 (Clause 4.3) or 22 June 2027 (Annex B, M4); the contract gives two dates", in the charter's deliverables and milestones, the scope's deliverables, and the Schedule baseline's milestones and releases;
  - the date has passed and the milestone is not done: "7 March 2027, 3 days late", on the Schedule baseline's milestones, by the one test of late (`docs/architecture.md` section 3.19);
  - the contract's one day is a day off: "15 May 2027 (a Saturday, so by 13 May)", in the same tables, whether or not a milestone of the Project plan stands behind the row.

  In the communication plan, a regular message whose rhythm the contract gives in two ways is never given one of them as settled while the issue is open: "Not settled: the contract gives “Every two weeks” (Clause 6.2) and “Monthly” (Annex B, clause B.3)". The issues are the managers', so only they read that note. On a draft, all of this stands in the row, on the page and in Word and PDF. An approved version keeps the words and the checksum it was approved with, in its files too; the page shows the same words beside the section, under "What the project's records say today. The approved version itself has not changed." A version that has been replaced says nothing of today.
- **Four plans drawn from the registers, from step 3b.** The stakeholder register, responsibility matrix, risk register and communication plan are drawn from the live registers, with a frozen copy kept at each approval (`docs/prd.md` section 7, step 3b; `docs/architecture.md` section 3.8.1; `docs/spaces-and-registers.md` section 13).
  - They are edited in the registers, so these four plans lose their own editor, "Start a new version" and "Draft again".
  - Opening one composes a draft version from the confirmed entries, in the same content schema, each row keeping its entry's id. The second opinion and approval work as in this section and section 5.
  - The approved version is the frozen copy: it stays as it was approved while the registers move on, and the plan shows what has changed since.
  - The stakeholder register's copy leaves out the assessments of people, and the influence and interest of people on our side, which only the managers read. The second opinion's engagement check reads the assessments instead, for the managers who run it.
  - Readiness reads the live registers for these four plans and still asks for the plan to be approved (`docs/spaces-and-registers.md` section 17).
- **Live.** An open plan, the Charter and plans page and the kickoff drafts refresh when someone else edits, approves or answers, on the Project plan's live channel. A section open for editing keeps what the manager has typed: if someone else saves that section meanwhile, the editor says so, in a live region that screen readers announce, and the manager either saves over it or starts from the saved version.

## 5. Second opinion

Asking for a second opinion runs two things on the current version.

1. **Almodeer's checks.** These are certain, and run without Deputy:
   - empty sections;
   - deliverables with no way to accept them;
   - a matrix row without exactly one person accountable;
   - risks without an owner or a response;
   - milestones planned after the contract's date;
   - stakeholders with no way to engage them;
   - communications with no one preparing them;
   - numbers not found in their sources.
2. **Deputy's challenge.** Up to six weak points. For each one, Deputy says:
   - why it matters;
   - what usually goes wrong;
   - the fix it suggests;
   - where one more line would settle it, that line, ready to add. A figure, date or name that no record gives is left blank in it for the manager;
   - the facts it relies on.

The manager answers each point:
- **"I will fix it".** A promise, kept as "To fix". Nothing checks it again, so the approval's confirmation lists the points still kept that way. For a gap the checks found, the answer is to fill it in, and it is then kept as "Filled in".
- **Adjust.** The manager fixes it differently, and says how.
- **Dismiss.** The manager says why.

Every answer is kept with the version. Approving with a point still unanswered is refused. Approving a version that never had a second opinion asks for confirmation first.

**Answering many points at once (UX-58).**
- **Opening at the second opinion.** The Overview's rows and Deputy's panel open a plan at `?focus=second-opinion`; the page scrolls to the second opinion once the plan has loaded.
- **Show it in the plan.** Each point says where it is ("In Deliverables and acceptance") as a button that scrolls to the section, or to the very entry, puts focus on it and outlines it for two seconds (without the movement when the person has asked for less motion).
- **Identical checks are grouped.** Two or more checks of the same kind on the same section become one group: "4 deliverables have no acceptance criteria", how many are still open, the suggested fix, and the entries, each opening its place in the plan. "Answer all" answers every open point in the group in one go (`plans.respondAll`, one transaction); points already answered one by one keep their answers, so exceptions stand. "Answer one by one" opens the usual answer for each.
- **A gap is closed by filling it.** For a check that names something missing (an empty section, a row with no one accountable, a deliverable with no acceptance, a risk with no owner or response, a stakeholder with no way to engage them, a message with no one preparing it), "Fix now" takes the place of "I will fix it". For an empty cell it opens a sheet to fill that cell in ("Fill in “Accepted when”"); for the rest it opens the section's editor. Saving fills the gap and closes the point. "I will fix them all" is not offered for such a group; Adjust all and Dismiss all are. The server refuses "accepted" while the gap is still in the plan (`gapRemains` in `packages/domain/src/plans.ts`, error "stillMissing"), so a plan can never be approved with the very gap its check found; and when a later second opinion finds the same gap again, the earlier "accepted" is not carried forward. A fix changes the plan, so, as after any edit, the second opinion then reads as out of date and is asked again before approval: every answer already given carries over, and the gaps that were filled are no longer found.
- **Acceptance from the contract.** When a scope statement's deliverable has no acceptance criteria, the sheet offers the contract's confirmed acceptance criteria under "From the contract", those that name the deliverable first ("For Data migration"), then those for every deliverable, each with "Use this". Only the manager of a draft is sent them, and only confirmed facts are used.

## 6. Readiness

- **What it is.** Readiness lists, for the current stage, what a strong project manager has ready (`packages/domain/src/readiness.ts`).
- **Starting up and Planning are checked automatically.** The evidence:
  - the reading and its review;
  - the issues and questions settled, or the first email to the client marked as sent. A deadline the contract gives two dates for (the plan's milestone shows "15 Jun (Clause 4.3) or 22 Jun (Annex B, M4), open with the client") counts as an issue not yet settled until the manager keeps one date. The second date comes from an issue the reading raised, so the two are one matter and count once. Open issues and open questions are said apart, "4 issues and 3 questions are still open." «ما زال مفتوحًا: 4 مسائل و3 أسئلة.», never as one total, because a question often asks about an issue and the reading does not say which;
  - a sponsor on the team;
  - the approved plans. While the scope statement is a draft, its managers also read how many of its deliverables have no acceptance criteria, the number Health gives, beside its waiting to be approved.
- **Later stages are confirmed by the manager.** Their evidence arrives in later phases (commitments, decisions, reports), so until then the manager marks those items with a note.
- **Two answers, two buttons.** What only a person can tell has "Mark it ready" «تأكيد جاهزيته» and "Not needed here" «غير لازم هنا», each opening its own question and "Save" «حفظ». The handover to one party is told by its closure pack alone: that there is none yet, or where the latest one stands; the packs before it stand behind "Earlier closure packs" «حزم الإغلاق السابقة». Where the pack couldn't be read, "Try again" «إعادة المحاولة» is the first button.
- **Not applying.** Any item can be marked as not applying, with a note. An item that is checked automatically cannot be marked ready by hand, with one exception: while no reading has finished and facts were added by hand, "The contract read and understood" and "Gaps in the contract raised with the client" are the manager's to confirm, since only a person who read the contract can say that everything is there. That word stands until a reading has finished, should Deputy come later. Where nothing has been added yet there is nothing to vouch for, and on a copy without Deputy both say so and lead to the contract's page, where facts are added.
- **What the evidence holds.** It is counts and approved plans only, read through one database function, so everyone on our side of the project sees the same readiness without seeing the contract. Client and vendor representatives do not see it: readiness is the manager's own checklist. On Stages they see the stage strip and its one-line summary only ("Where the project stands: its four stages, and the one it is in now."), with no readiness panel and no fixed list in its place, because an empty circle beside "The client's real objective in one sentence" reads to a client as "not done". The same applies to anyone the database does not show readiness to (`app.sees_readiness`), such as someone outside the organisation.
- **When it does not load.** The Stages page says so and offers to try again. It never shows the checklist as if nothing were checked.
- **Moving stage.** The project manager moves the project to the next stage from the Stages page. The button says when items are still open ("Start Planning with these open"), and what it did has an Undo. While the stage is Starting up or Planning, the tile that offers it counts the tasks that have started already (`begun` in `readiness.get`), so a stage nobody has moved is not read as work that hasn't begun.
- **Almodeer's own note on how the list is checked** ("Almodeer checks the items it can see in the project; the project manager confirms the rest.") carries a plain information icon, not Deputy's orange mark: it is the product speaking, not Deputy (UX-66).
- **What clears each item (UX-25).** For whoever can mark items, each item not ready yet carries a link to the page that clears it, worded for what it does: "Open the charter", "Review the facts", "Settle the issues", "Name the sponsor", "Open the documents" (`clearLink` in `apps/app/src/plans/readinessNext.ts`). An item only the project manager's mark clears has none.
- **Words on the page (UX-68).** Stages' eyebrow is "Management stage 1 of 4 · Starting up" ("مرحلة الإدارة 1 من 4"), so a stage is not mistaken for a phase of the Project plan, and the Overview's stage tile is headed "Management stage" with "Stage" over "1 of 4" inside its ring, never "1/4", which reads in Arabic as the fraction a quarter. The Delivering readiness item says "Every change goes through a change request" ("كل تغيير يمرّ بطلب تغيير معتمد"). A stage's one-line summary is its aim, never a claim that it is met ("The work is to be accepted, paid for and handed over…", «المطلوب: قبول العمل…»), and a stage behind the current one reads "Passed on 15 March, 5 still open" «اجتازها المشروع في 15 مارس، بقيت 5 بنود مفتوحة», never how much of it was ready. The day is the last one a manager moved the project on from it (`left` in `readiness.get`, from `app.stages_left`, migration 0207); one that was skipped, or moved on from before the trail kept it, reads "Passed" «مرحلة سابقة» without a day.
- **When the stage is ready.** Stages says "Planning can start" «يمكن بدء التخطيط» with what Planning is for, and "Start Planning" «بدء التخطيط» is the page's one action, for the project manager; the other managers read that the project manager moves the project on. The project manager's Today says so too, under "When you have time": "1 stage ready, so Planning can start" «مرحلة جاهزة، ويمكن بدء التخطيط», which opens Stages, where the move is made and can be undone. Both use one test (`readyToMove` in `packages/domain/src/readiness.ts`): nothing in the stage's list is missing, and a stage follows it.

## 7. Drafts for the kickoff

Once the kick-off was held, the page is a record of it. It says "Held on 21 January" before anything else (the day the Schedule's kick-off was done; "The work has started" when tasks have started and the Schedule has no kick-off, or no day for it), and nothing on it or on Charter and plans asks for more: copying a draft, changing it and having it written stand under "More". An email that nobody marked as sent says so in one line, with "Mark as sent" under it. While the Schedule's own kick-off is still ahead the page helps to prepare it, whatever else has started.

From Charter and plans, Deputy drafts two things:
- the **kickoff deck outline**: slides with their points;
- the **first email to the client**: an introduction, the kickoff, and the open issues and questions that only the client can settle.

Each is written in the charter's language, and the page has a switch to the other: the client may read Arabic while the charter is in English. Having it written in the other language replaces the draft, so it is asked first.

Both are drafts. Almodeer sends neither. The manager copies the email and sends it from their own mail. "Mark as sent" records that, which counts as raising the gaps with the client.

Drafting one again replaces it, with any edits the manager made, and no earlier copy is kept, so Almodeer asks first.

Saving an edit, or marking the email as sent, refers to the draft as it was when the manager opened the editor or the confirmation. If the co-manager's edit or Deputy's new draft arrives meanwhile, the save fails as a conflict and the latest draft is shown, so nothing the manager has not seen is overwritten or recorded as sent.

## 8. Exports

Each version exports to Word and to PDF, with headings in English or Arabic. A charter's deliverables and milestones stand by their days, as on its page; what the contract only counts from an event comes after them.

- **Word.** Built with the `docx` library. Arabic paragraphs are right to left.
- **PDF.** An HTML page printed by headless Chromium, which shapes Arabic correctly, with IBM Plex Sans Arabic embedded.
- **Direction.** Each paragraph takes its direction from its own text, so English facts in an Arabic export read correctly.
- **Downloads.** A download is a signed link valid for five minutes. It is issued after a permission check and checked again when used. On the web the file is fetched before it is saved, so a link that fails shows a message and the plan stays open.
- **The PDF printer.** One Chromium is kept for printing. If it stops, the next export starts a new one.
- **The same machinery elsewhere (UX-41).** The Project plan's PDF and Excel exports, the Commitments spreadsheet and the files on task comments (UX-55) use the same signed five-minute links, re-checked as the person when used, and the plan's PDF the same headless Chromium and embedded Arabic face (`docs/plan-and-tasks.md` section 3.6, `docs/commitments.md` section 5).

## 9. In tests

The end-to-end server answers with hand-written texts for every Deputy task (`apps/e2e/fixtures/`), through `AI_PROVIDER=fixture`. The server refuses that setting in production. The runs record the model as `hand-written-e2e-fixture`, and the texts are labelled as hand-written wherever they appear.
