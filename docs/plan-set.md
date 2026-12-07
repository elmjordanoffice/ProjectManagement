# The plan set (Phase 1b)

`docs/prd.md` section 7 sets the goal. The contract's confirmed facts become the documents the project is run by. Deputy challenges each plan, the project manager approves it, and readiness shows what is really done.

## 1. Where it lives

There is a new page, **Charter and plans** (الميثاق والخطط). It is named for what is on it, and it is kept apart from the **Project plan**, which is the schedule a manager edits.

- **Sidebar.** It sits after Documents, because plans are drafted from what the documents say. The order is:
  1. Project plan
  2. Tasks
  3. Overview
  4. Documents
  5. Charter and plans
  6. Commitments
  7. Team
  8. Stages
- **Phone.** It is listed under More.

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
- **Facts come from code.** Sections that come from facts are composed by code (`packages/domain/src/planCompose.ts`), not written by the model. A plan drafted while Deputy is not set up still has all of them.
- **Acceptance goes to one deliverable.** A criterion the contract gives for a named deliverable goes to the deliverable with that exact name, or else to the closest name that contains it or is part of it. A name with a word left out counts as part of the longer one, so a criterion on "Mobile app guide" is not handed to "Mobile app" when there is also a "Mobile app user guide". A criterion that could belong to two deliverables goes to neither, so the check asks for acceptance instead of showing terms the contract gave another deliverable.
- **Deputy cites by number.** Deputy refers to facts, answers and issues by the numbers they carry in its brief (F3, A1, G2). Code checks that each number exists. An entry with an unknown number loses that reference. An entry with a number or date, in its text or in Deputy's reason for it, that is not in its sources is marked for the manager to check. For a row of the responsibility matrix, its sources include the deliverable's own fact. A point of the second opinion lists the numbers and dates that neither its sources nor the plan contain, for the manager to check before acting on it. The plan's dates count there only as whole dates: the day and month of 2027-03-15 in the plan do not vouch for "by the 3rd" or "15 days" in a point. In a point, as in a kickoff draft, a number standing alone is checked even when the text also writes a date with the same day. The brief's reference numbers, such as F4 or T2, name a source or a person, not a figure, so both sides of these checks leave them out.
- **Only confirmed facts are used.** These are facts the manager confirmed or corrected, and answers the manager gave. Deputy never sees an unreviewed fact.

## 4. Editing, versions and approval

- **Edit any section in place.** Text is edited as text. Lists and tables are edited entry by entry. In the matrix, the manager taps a cell to choose a letter. An edited entry becomes the manager's.
- **Two kinds of version.**
  - A **draft** version is edited freely.
  - **Approving** it freezes it as an approved version. Editing an approved plan starts the next draft, and the approved version stays in force until the new one is approved.
- **Who may do what.** The project manager approves; the co-manager edits. Team members and the sponsor read approved versions only. From step 3b, team members read every approved version of the responsibility matrix and no version of the stakeholder register, the risk register or the communication plan, because those hold entries they may not read; they see their own entries in the risk register and the communication plan instead, and no stakeholder row at all (`docs/prd.md` section 2.2, E37). The sponsor reads no stakeholder register version approved before step 3b (`docs/prd.md` section 3.2; `docs/architecture.md` section 3.8.1).
- **What is approved is what was seen.** Approval names the version as the project manager saw it when they chose Approve. An edit saved meanwhile, even one still being saved or one the page has since shown while the confirmation was open, stops the approval and the latest text is shown: as a conflict, or, when the version had a second opinion, as a plan that changed after its second opinion.
- **Approving the Schedule baseline** also saves a baseline of the Project plan, so later slips are measured against what was approved. For the two to agree, the Schedule baseline is approved only while its milestones show the Project plan's contract and planned dates. When they no longer match, because the Project plan moved or because the Schedule baseline's milestone rows were edited, the page says so, and "Update the milestones" takes the rows from the Project plan again, replacing the Schedule baseline's own. Like any edit, that calls for a new second opinion, or a confirmation to approve without one.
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
   - the facts it relies on.

The manager answers each point:
- **Accept.** The manager will fix it.
- **Adjust.** The manager fixes it differently, and says how.
- **Dismiss.** The manager says why.

Every answer is kept with the version. Approving with a point still unanswered is refused. Approving a version that never had a second opinion asks for confirmation first.

## 6. Readiness

- **What it is.** Readiness lists, for the current stage, what a strong project manager has ready (`packages/domain/src/readiness.ts`).
- **Starting up and Planning are checked automatically.** The evidence:
  - the reading and its review;
  - the issues and questions settled, or the first email to the client marked as sent;
  - a sponsor on the team;
  - the approved plans.
- **Later stages are confirmed by the manager.** Their evidence arrives in later phases (commitments, decisions, reports), so until then the manager marks those items with a note.
- **Not applying.** Any item can be marked as not applying, with a note. An item that is checked automatically cannot be marked ready by hand.
- **What the evidence holds.** It is counts and approved plans only, read through one database function, so everyone on our side of the project sees the same readiness without seeing the contract. Client and vendor representatives do not see it: readiness is the manager's own checklist.
- **When it does not load.** The Stages page says so and offers to try again. It never shows the checklist as if nothing were checked.
- **Moving stage.** The project manager moves the project to the next stage from the Stages page. When items are still missing, the move asks for confirmation first.

## 7. Drafts for the kickoff

From Charter and plans, Deputy drafts two things:
- the **kickoff deck outline**: slides with their points;
- the **first email to the client**: an introduction, the kickoff, and the open issues and questions that only the client can settle.

Both are drafts. Almodeer sends neither. The manager copies the email and sends it from their own mail. "Mark as sent" records that, which counts as raising the gaps with the client.

Drafting one again replaces it, with any edits the manager made, and no earlier copy is kept, so Almodeer asks first.

Saving an edit, or marking the email as sent, refers to the draft as it was when the manager opened the editor or the confirmation. If the co-manager's edit or Deputy's new draft arrives meanwhile, the save fails as a conflict and the latest draft is shown, so nothing the manager has not seen is overwritten or recorded as sent.

## 8. Exports

Each version exports to Word and to PDF, with headings in English or Arabic.

- **Word.** Built with the `docx` library. Arabic paragraphs are right to left.
- **PDF.** An HTML page printed by headless Chromium, which shapes Arabic correctly, with IBM Plex Sans Arabic embedded.
- **Direction.** Each paragraph takes its direction from its own text, so English facts in an Arabic export read correctly.
- **Downloads.** A download is a signed link valid for five minutes. It is issued after a permission check and checked again when used. On the web the file is fetched before it is saved, so a link that fails shows a message and the plan stays open.
- **The PDF printer.** One Chromium is kept for printing. If it stops, the next export starts a new one.

## 9. In tests

The end-to-end server answers with hand-written texts for every Deputy task (`apps/e2e/fixtures/`), through `AI_PROVIDER=fixture`. The server refuses that setting in production. The runs record the model as `hand-written-e2e-fixture`, and the texts are labelled as hand-written wherever they appear.
