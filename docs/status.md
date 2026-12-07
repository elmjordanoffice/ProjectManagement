# Almodeer: status

Updated 7 December 2026 (the audit of Phases 0 to 2 is fixed and tested; Phase 3 is in progress; Phases 1a, 1b and 2 wait on the Anthropic key).

## Where we are

- **Phase 0** (foundation) is complete and its gate is passed.
- **Phase 1a** (contract to facts) is built and tested end to end (report below). Its gate is **not passed** until the evaluation set is read by the live model, which needs the Anthropic key, and the owner agrees the thresholds.
- **Owner request, 6 December:** clear page names, a Project plan page first (with the scheduling of MS Project), and task allocation based on Asana and improved. **Built and tested end to end** (report below). It brings forward the schedule from Phase 1b and the workload view from Phase 2.
- **Phase 1b** (facts to plan) is built and tested end to end (report below). In the tests, hand-written answers stand in for Deputy. Its gate is **not passed** until Deputy drafts and challenges the demo's plan set with the live model, which needs the Anthropic key, and you have read the result.
- **Phase 2** (commitments and daily use) is built and tested end to end (report below). The three things the PRD asks of it are proven by browser tests: the project manager runs the demo week from the Overview, a team member updates every commitment they own in under a minute, and people prompts reach the project manager alone. In the tests, hand-written answers stand in for Deputy's progress drafts and meeting topics. Its gate is **not passed** until Deputy drafts progress and chooses a brief's topic on the live model, which needs the Anthropic key, and you have read the result.
- **Phase 3** (living plans) is in progress. The owner chose on 6 December to build it before the store release gate, because the store gate needs the owner's Expo, Apple Developer and Google Play accounts and cannot be built or run from the cloud session.
- **The earlier phases were audited and fixed** (report below): 64 problems found by an independent audit, 58 fixed in the product, 5 where the documents were wrong and are now corrected, and 1 that needs the native app builds.
- **Next:** finish Phase 3. With the key, run Phases 1a, 1b, 2 and 3 on the live model and agree the thresholds. The store gate follows when the accounts are ready.

The owner can still redirect anything below, and the open decisions can be answered at any point.

## Audit of the earlier phases (report, 7 December 2026)

**What happened.** Independent reviewers went through everything built in Phases 0 to 2, looking for things that were wrong rather than things that worked. They reported 69 problems, 5 of them twice, so 64 different ones. Each fix came with a test that fails without it. A second reviewer then checked every fix, and sent several back until they held.

**The result.**
- **58 fixed in the product.**
- **5 corrected in the documents.** In these, the product was right and the document described it wrongly.
- **1 partly fixed.** On iPhone and Android the app does not yet remember your chosen organisation and project between launches, and does not switch to right to left for Arabic. Both need the native app builds, so they are scheduled for the store release gate. The web is not affected.

**The ones that mattered most, in plain words.**
- **Security.**
  - The production server's safeguards were off unless someone remembered a setting. They are now on unless the server is explicitly told it is a test.
  - An invitation could be accepted with an email address nobody had confirmed. Now it cannot.
  - A client's or vendor's representative could become a full member of your organisation by accepting an invitation. That is now closed.
- **Work that could be lost or overwritten.**
  - In the Project plan, a field could save twice, or save over a teammate's change without a warning.
  - Undo could change the wrong project, link the wrong tasks after rows moved, or undo the wrong change from a notice.
  - Two progress updates arriving together could lose one.
  - A manager could approve a plan that someone had edited in the meantime, without seeing the edit.
  - All of these are fixed, each with a browser or database test.
- **Reading contracts.**
  - Review decisions made while a new reading ran were lost.
  - Hijri dates written in one common way were read as Gregorian.
  - Word files could cite the wrong page.
  - A document whose reading failed could never be added again.
  - All fixed.
- **Plans.**
  - Approving the schedule saved the wrong baseline.
  - Numbers in Deputy's reasons were not checked against the sources; now they are.
  - PDF export stopped working after one failure until the server restarted.
  - All fixed.
- **Accessibility and Arabic.**
  - Screen readers can now hear column names in the plan grid, and menus behave as menus.
  - Every page has its own title, in your language.
  - The plan accepts Arabic-Indic digits, and Arabic dates use the right calendar and digits.
- **Visual regression is now checked on every push.** The brief asked for it and it was missing. 21 pictures of the core screens are compared on every push. A deliberate one-shade change in a text colour made 17 of them fail, which shows the check is sensitive enough. Two screens that had been missed by the accessibility checks (the document reader and the invitation page) are now checked too.

**Tested.**
- 842 unit and database tests pass.
- 77 browser journeys, 112 accessibility checks and the 21 visual pictures pass together.
- The visual pictures passed twice more on their own, and once more on a second build of the browser.

**Something I got wrong, and fixed.** The automatic tests on GitHub had been failing since the Phase 1b gate for a reason I had not caught. The tests that print PDFs ran before GitHub's machine had installed the browser they print with. My reports said all tests passed. That was true on our machine, but GitHub's run was failing on this step, not only on the contract-reading evaluation step that is expected to fail until the Anthropic key is in place. The browser is now installed before the tests run.

**Decisions I made on the reviewers' questions** (as engineering, under your delegation):
- **Undo is strict.** If something changed after you did it, undo refuses and says why, rather than overwriting the newer change.
- **Who can raise an organisation role.** Only owners and admins may raise an existing person's organisation role through an invitation. A client's or vendor's representative stays a guest. This is built as part of the Phase 3a merge.
- **Contract readings.** Only confirmed facts carry over from one reading of a contract to the next. A settled issue or an answered question can come back open if a new reading raises it again. Carrying those over by matching is in the backlog.
- **Shared computers.** Starting a Google or Microsoft sign-in clears this device's saved copy of the previous person's data, even if the sign-in is then abandoned.
- **Check-in notes.** A note cannot yet be added to a check-in later the same day. That is in the backlog.
- **Microsoft sign-in and invitations.** The fix needs an extra setting in your Microsoft app registration, which your IT administrator adds with the Microsoft 365 setup (Known gaps below).

## Phase 2 report

**What you can do now.**
- **Commitments, without typing them twice.** Every task in the Project plan that has someone assigned is a commitment: who owes it, who waits on it, and by when. The date is the contract's deadline where there is one, else the agreed baseline. A milestone can be owed to the client, the sponsor or the vendor, so the people outside the team appear where they belong. A finished task is kept, an unfinished one past its date is overdue, and nothing is ever called "missed": that is your judgement to make (`commitments.md` section 1).
- **One-tap check-ins.** Each owner says how sure they are it lands on time: sure, likely, at risk or will miss. One tap saves it, with no form. Saying it is at risk is thanked every time, and no screen counts how often anyone did. Check-ins are never changed or deleted. For someone without an account, you can record what they said at a stand-up, and the check-in says who recorded it.
- **Progress drafted from evidence.** When an owner has commented on a task since their last check-in, Deputy drafts the progress: a percent if the comments say one, and a note of two sentences at most. Code checks that every comment it cites exists and every number and date in the note is in the comments or the plan, and a draft that fails is never shown. The owner confirms it with the same one tap, or changes it.
- **What matters now**, at the top of My tasks for everyone with tasks: your next commitment, who waits on you, what you wait on, and the check-in for each of your open commitments. Commitments others wait on come first, marked "Others wait on this".
- **Commitments at risk and blocked chains.** A commitment is at risk when it is overdue, an owner says it will miss or is at risk, the plan has it finishing late, or less is done than the plan expects by today. Each reason is a plain sentence. A blocked chain starts at the commitment at risk that nothing earlier explains, and follows what waits on it. Every step opens that commitment and its own chain.
- **The Commitments page** has three views: the chains, the full list with filters, and people, who waits on whom. Client and vendor representatives see only the commitments between their side and ours, and check in on their own.
- **Today, on the Overview**, for you and the co-manager:
  - **Waiting for your decision**, one line per kind and only when something waits: facts to review, issues, questions, second-opinion points, plans to approve, commitments an owner says will miss, and people to talk to;
  - **Commitments at risk**, the five that matter most, with the owner, the reason and the date it was raised, and "See all";
  - **Prepared for you**: meeting briefs, "Prepare for a meeting", and, for you alone, the people to talk to.
- **Meeting briefs.** Choose who the meeting is with, the client, the sponsor, the team or the vendor, and the day. Almodeer composes one page from the project as it is now:
  - what they are waiting for, and what you owe them;
  - what they owe you, with the contract's obligations and clauses for the client;
  - the open decisions;
  - **the one difficult topic**, chosen by Deputy with why it is hard and a way to open it. Code checks that the item exists in the brief and that every number and date Deputy writes is in that item. Without Deputy, a simple rule chooses, and the page says so.

  When the project changes after Deputy chose, the brief says so and offers "Choose again". The opening is coaching for you; nothing is sent to anyone.
- **People prompts, private to you.** Three kinds, each judged by code on facts, never a score:
  - someone may have too much on in one of the next four weeks;
  - someone with commitments coming up has gone quiet for ten working days;
  - someone lowered their confidence, or has two or more commitments overdue.

  Each one says what was noticed and suggests a way to open the conversation. "We talked" closes it, "Not now" puts it away, and the same reason does not come back. A prompt goes away by itself when its reason no longer holds.
- **Workload early warning.** Above the workload grid, the first week in the next eight in which each person has more work than working days. A team member sees their own.

**What proves it works.**
- 732 unit and database tests, 94 more than at the Phase 1b gate. Among them:
  - 19 for the commitment logic: risk and its reasons, chains, focus, briefs and the signals behind people prompts (`packages/domain/src/commitments.test.ts`);
  - 18 database tests for check-ins, drafts, briefs and the privacy of people prompts (`packages/db/test/commitments.test.ts`). The project manager holds a prompt, and every other person on the project and in the organisation sees nothing of it: the co-manager, the organisation's owner and admins, and the person it is about. Nobody else can create, change or remove one, and the audit log records an answer by id alone;
  - 19 for the API and its jobs (`apps/server/test/commitments.test.ts`);
  - 12 for Deputy's two new tasks and the checks on what they write (`packages/ai/src/daily.test.ts`).
- 38 browser journeys. The 5 new ones are the three things the PRD asks of this phase, plus two:
  - **the project manager runs the week from the Overview**: the decisions waiting, the commitments at risk, a commitment's chain and check-ins in the task panel, the full list one tap away, a meeting brief for the client with its difficult topic, and a person to talk to, answered;
  - **a team member updates every commitment they own in under a minute**, confirming Deputy's draft on one and tapping how sure they are on the rest, and the test reads back that every one carries their word and the drafted note is in the record;
  - a client representative sees what their side owes and is owed, and is thanked for saying their commitment is at risk;
  - **people prompts never reach the co-manager**, on screen or through the API;
  - **what the project manager saw stays with them** when the co-manager signs in next on the same browser. The test watches the page for the private section and fails if it shows even for a moment.
- Accessibility checks on every screen in both languages and appearances, now including the Commitments list and people views, a meeting brief, a commitment in the task panel, the plan's menus, a team member's check-ins, a client representative's commitments, the document reader (at a cited passage and with a search) and an invitation (from its link, and as the only thing waiting for someone with no organisation yet) (112 tests).
- Visual regression on the core screens: 21 pictures, compared on every CI run with the ones committed in `apps/e2e/tests/visual.spec.ts-snapshots/`. They show sign-in, Project plan, My tasks, the task board, Overview, Documents, Charter and plans, the charter, Commitments, Team and Stages in English and light appearance, four of them also in Arabic and in dark appearance, and the Overview and My tasks at phone width. The test gives the browser only the fonts the app bundles and pins the date, so the pictures come out the same from one Linux machine to the next, CI included (`architecture.md` section 11).
- 168 screenshots reviewed (`design-review/phase-2/`, with the five questions answered for every screen in `review.md`). The earlier versions of the Overview, Commitments, the task panel, My tasks and Workload are in `before/`.

**Found and fixed while testing.**
- **On a shared computer, the next person could see the last person's screen.** The app keeps an offline copy of what it read, so it still works without a connection. When someone else signed in on the same browser, that copy showed for a moment, with the sidebar still naming the person before. Now the app asks the server who is signed in before it shows any page, and forgets the earlier person's copy first. The test above fails without the fix.
- **Overview could say "Nothing is waiting" while there were people to talk to.** The list of prompts was read at the moment new prompts were being worked out, and kept the older, empty answer. It is now read once they are recorded. Deputy's drafts on My tasks had the same race and the same fix.
- **Arabic lines that start with an English name** read in the wrong order. Every line now runs in the interface's direction, and each name keeps its own.
- **A whole line turned red** when one date in it was past. Now only the date is red, so the line says which fact is the problem.
- **Red text was too faint on grey panels** in light appearance: 4.39:1 against the 4.5:1 the build requires. Red text on light grounds now uses a deeper shade, #C42532 (5.27:1); the stone and buttons keep the brand red. Open decision 2 lists it with the other shades.
- **The Overview showed "Nothing is waiting" for a moment** while it loaded. It now shows grey bars until it knows.
- **The server warned about running database queries at the same time on one connection.** They now run in turn.
- **The meeting sheet ran off a phone's edge.** Its four choices of who the meeting is with now wrap.

**What is honest to say about it.**
- **Deputy's progress drafts and meeting topics have only been seen as hand-written test answers.** They are labelled as test text on every screen where they appear. With the key, the same jobs call the live model. Their schemas and checks are tested, but their writing has not been read yet.
- **The project manager still lands on the Project plan**, as you asked on 6 December. Today is the Overview, one tap away, and the journey above runs the week from there.
- **The contract's obligations appear in meeting briefs only.** Their calendar and notice periods are Phase 3.
- **People prompts are made when the project manager opens the Overview**, not by a schedule, so a prompt waits until the next visit.
- **The workload follows the planned dates**, as before: late, unfinished work stays in the weeks it was planned for until its dates change.

## Phase 1b report

**What you can do now.**
- **Charter and plans**, a new page after Documents. Once the facts are reviewed, one button has Deputy draft all seven plans, in English or Arabic:
  - the charter;
  - the scope statement;
  - the schedule;
  - the stakeholder register;
  - the responsibility matrix;
  - the risk register;
  - the communication plan.

  The page shows each plan's state at a glance: not drafted, draft, approved, or approved with a new version in draft. It also shows how many sections are written and how many second-opinion points wait for you.
- **Nothing invented.** Sections that come straight from the contract, the team list or the Project plan are filled by code from confirmed facts, so they exist even with Deputy switched off. Every entry says where it came from: "From the contract" with the clause, "From the Project plan", "From the team list", "Suggested by Deputy" with its reason, or "Edited by hand". Deputy sees only facts you confirmed and answers you gave.
- **Each plan is a document you edit section by section.** Text is edited as text. Lists and tables are edited entry by entry, and the matrix row by row, with a choice of none, R, A, C or I for each person. An edited entry becomes yours.
- **Versions and approval.** Only the project manager approves. The co-manager edits and starts new versions. An approved version is read-only and stays in force until the next one is approved, and every earlier version can be opened. Approving the schedule also saves a baseline of the Project plan.
- **A second opinion on every plan.** It has two parts:
  - **Almodeer's checks.** These are certain, such as a deliverable with no acceptance criteria or a matrix row without exactly one person accountable.
  - **Deputy's points.** Each one says the weak point, why it matters, what usually goes wrong and a suggested fix, with the facts it relies on.

  You accept, adjust or dismiss each point. Adjusting or dismissing needs a reason, and every answer is kept with the version. Approval waits until every point is answered. It asks you to confirm when the plan never had a second opinion, or changed after its last one.
- **Word and PDF**, in English or Arabic, for any version. Arabic reads right to left, and English facts inside an Arabic document keep their own direction. A download link is checked when issued and again when used, and lasts five minutes.
- **Readiness on Stages.** The list for each stage is checked against the project itself. For Starting up and Planning it uses:
  - the reading and its review;
  - the issues and questions settled, or the first client email marked sent;
  - a sponsor on the team;
  - the approved plans, such as acceptance criteria for every deliverable, time held back in the schedule, and one person accountable on every row.

  Later stages are marked by you, with a note. Any item can be marked as not applying, with a note. The project manager moves the stage, and is warned about what is still missing.
- **Kickoff drafts.** Once the charter is approved, Deputy drafts an outline for the kickoff deck and the first email to the client, raising the issues and questions only the client can settle. Almodeer sends nothing. You edit the draft, copy it, and send it from your own mail. "Mark as sent" records that you did.
- **The Overview's next step** now leads through the plans: draft them, answer the second opinion, then approve.
- **Who sees what.** The manager and co-manager see everything here. Team members and the sponsor read approved versions only. Client and vendor representatives see no plans. The database enforces this, and tests prove it.

**What proves it works.**
- 638 unit and database tests, 105 more than at the last gate. They cover:
  - the plan contents, how they are composed from facts, and the checks (`packages/domain/src/plans.test.ts`);
  - row-level security, version locking, approval, readiness and the audit trail (`packages/db/test/plans.test.ts`);
  - the API, drafting, the second opinion, kickoff drafts and the exports (`apps/server/test/plans.test.ts`);
  - Deputy's planning tasks and their schemas (`packages/ai/src/planning.test.ts`).
- 33 browser journeys. The 9 new ones take the demo contract to an approved plan set:
  - drafting all seven plans;
  - editing sections;
  - answering a second opinion with accept, adjust and dismiss, including a dismissal refused without a reason;
  - every plan challenged and then approved;
  - a Word export in English and a PDF in Arabic, downloaded through the app and checked: the file type, the file name in each language, and the Arabic font embedded in the PDF;
  - the kickoff drafts, copied and marked as sent;
  - readiness that turns ready as the plans are approved, and a stage move;
  - what a team member, the co-manager and a client representative may do;
  - on a phone, the link from the status card to the second opinion;
  - the plans in Arabic.
- Accessibility checks on every signed-in screen in both languages and appearances, now including Charter and plans, three plan pages and the kickoff drafts (76 checks).
- Every plan was exported in both formats and both languages, 28 files. All 14 Word files open in LibreOffice and match their PDFs page for page. An Arabic page was read by eye: right to left, with the table columns in the right order.
- 180 screenshots reviewed (`design-review/phase-1b/`, with the five questions answered for every screen in `review.md`). The earlier versions of the Overview, Stages and Commitments are in `before/`.

**Found and fixed while testing.**
- **Text spilled out of narrow fields.** On a phone, a long entry in a narrow field ran past its border and covered the button beside it. Fields now keep their text inside them, everywhere in the app.
- **Dates in plan tables showed as 2027-06-15.** They now read as "15 Jun 2027" in English and in Arabic, as the exports already did.
- **The matrix editor** listed its columns under the label "Add a column", and a chosen "none" looked unchosen on a white card. The columns now sit under "Columns", a chosen "none" is filled, and each row's move and remove buttons sit on their own line so the activity has the full width.
- **On a phone, the second opinion was far from the button it blocks.** It comes after the whole document, while the status card at the top says to answer it first. The card now offers "Go to the second opinion".
- **Accessibility.**
  - The plan tiles now take their spoken name from what they show.
  - The selected version's grey date was too faint in dark appearance; it now uses full ink.
- **Exports with Arabic names downloaded as "download"** in the test browser. That browser had no language set, so the tests now give it one, as a person's computer has. The server's file names were right.
- **The test note showed twice** on a plan page. It now shows once.

**What is honest to say about it.**
- **Deputy's drafts and second opinions have only been seen as hand-written test answers.** They are labelled as test text on every screen where they appear. With the key, the same pipeline calls the live model. Its schemas and checks are tested, but its writing has not been read yet.
- Four plans are in the backlog, as the design note explains (`plan-set.md` section 2):
  - budget and cash flow, and the resource plan, which need rates and costs Almodeer does not hold;
  - the quality plan, which needs the standards the work is held to;
  - change control, which is a section of the scope statement until then.
- Commitments are still empty. The PRD tracks them from Phase 2. The Phase 0 report was wrong to say a Phase 1b approval would fill them, and the page now says plainly that they are not tracked yet.
- On test servers, approvals carry the real date while the demo's "today" is pinned to 10 March 2027, so an approval can look older than the project's start. A real server uses the real date for both.

## Project plan and Tasks report

**What you can do now.**
- **Clear page names.** Project plan, Tasks, Overview, Documents, Commitments, Team, Stages, in the order a manager works. The project manager and co-manager land on the Project plan, team members on their tasks, everyone else on the Overview (`plan-and-tasks.md` section 1).
- **The Project plan**, the first thing a manager sees:
  - the task list and the timeline side by side, with the divider between them dragged to taste;
  - every cell edits in place: name, length, start, finish, predecessors typed as MS Project writes them (`5SS+2d`), and % done;
  - drag a bar to move it, or its end to change its length, and the tasks after it move while you drag; drag from a bar's dot to another bar to link them;
  - all four link types (finish-to-start, start-to-start, finish-to-finish, start-to-finish) with a lead or a lag in days or as a percentage; the eight date rules; manual scheduling; deadlines; working days and holidays; the critical path and slack; baselines with the variance against them;
  - add tasks and milestones, indent, outdent, move and delete. Ctrl+Z and the toolbar's Undo take back the last 30 changes in the project on screen, newest first, and the Undo in a change's confirmation takes back that change; each only while what it changed is still as that change left it. Deleting a task (which asks first), saving a baseline, changing the working days, and an indent or outdent that removed links or took the tasks below along cannot be undone;
  - weeks, months or quarters; Today; show all, mine, late or critical;
  - the keyboard works the plan: arrows, Enter, Insert, Delete, Alt+Shift+arrows, Ctrl+Z, Escape;
  - in Arabic the whole chart reads right to left;
  - on a phone the plan is an outline with each task's dates and a small bar, and a tap opens the task.
- **The task panel**, the same from the plan, the task lists and the board: status and %, dates, date rule, deadline, people (with how busy each is over the task's dates before you assign them), what it waits for and what comes after it with each link's type, notes, comments and history.
- **Tasks**, built on Asana and better than it:
  - **My tasks**: grouped by when they are due, the work you can start now listed first, and "waiting for …" naming what holds the rest. Tick one done, with Undo.
  - **All tasks**: by phase, with filters (mine, late, critical, no one assigned, waiting); add a task to a phase by typing its name.
  - **Board**: not started, in progress, done, moved with buttons named for the next column.
  - **Workload**: each person's working days, week by week, against the days they can work (weekends and holidays left out), the numbers written in every cell, amber from 80% and red above 100%; the tasks behind a week one press away.
- **Working together.** Everyone with the plan open sees each change within a second, and who else is looking; rows someone has just changed light up for a moment. A change is refused with "Someone changed this a moment ago. The plan now shows the latest." when someone else changed the same field of that task while it was being edited, or changed the task's links or people after the person last saw them. Predecessors typed by row number are not saved when those rows were renumbered while the person typed, and the cell says so. A person's own changes to a task's fields, progress, people and predecessors are not taken for someone else's: each is saved on top of the ones they made just before, even before the plan on screen shows them (`plan-and-tasks.md`, Conflicts).
- **Who sees what.** The manager and co-manager change the plan. Team members update their own tasks and comment. The sponsor reads, without the team's workload. Client and vendor representatives and everyone else do not see the plan. The database enforces this, and tests prove it.

**What proves it works.**
- 533 unit and database tests, among them:
  - 111 for the scheduling engine: every link type with leads and lags, the date rules, working calendars, the critical path and slack, summaries, milestones, baselines and cycles refused;
  - row-level security for the plan, the tasks, comments and progress updates;
  - the API, including live updates.
- 24 browser journeys. The 9 new ones cover: lengthening a task and seeing the tasks after it move, then undoing it; typing links in the predecessors column; two people seeing each other's changes live; a team member ticking a task done; the board; the workload's numbers; the sponsor's read-only view; a client representative kept out; and the plan in Arabic.
- Accessibility checks on every signed-in screen in both languages and appearances, now including the plan and the four task views (56 checks).
- 156 screenshots reviewed (`design-review/plan-and-tasks/`, with the five questions answered for every screen in `review.md`), and the earlier version of the five renamed pages in `before/`.

**Found and fixed while testing.**
- **Live updates stopped reaching people.** When someone closed the plan, the server stopped their stream twice, and the second stop could unsubscribe whoever had opened the plan since. Stopping is now safe to repeat, and a test fails without the fix.
- **A role without the plan saw a page that never loaded.** A client representative opening the plan's address directly now reads that their role does not include it, with a button to the Overview.
- **Accessibility.** The timeline now scrolls from the keyboard; the outline's arrows are buttons; task rows and cards are named by what they show; workload cells say their numbers first, in higher contrast.
- **The Overview and the plan disagreed about today.** The Overview counted days from the device's clock, while the plan judged progress against the project's date, so on the demo the Overview said the project had not started while the plan showed late tasks. Both now take today from the server, in the project's time zone, and tests check they match.
- **Workload on a phone** cut "10 of 5 days" short. The cells are now wide enough for the whole caption in both languages.

**What is honest to say about it.**
- The workload follows the planned dates. Late, unfinished work stays in the weeks it was planned for until the manager changes its dates; the late tasks are marked red in the plan and the lists.
- On a phone, links are added in the task panel rather than drawn; drawing needs a wider screen.
- The demo plan is fictional data written for the product. On test servers its "today" is fixed at 10 March 2027, two months into the project, so the screens and tests stay the same; a real server uses the real date.

## Phase 1a report

**What you can do now.**
- **Add documents.** Add a PDF or Word contract, annex or other document to a project:
  - Almodeer splits it into passages, clause by clause;
  - it refuses scanned, password-protected, oversized or empty files with the reason;
  - it recognises a file already in the project;
  - the original can be downloaded through a link that expires after five minutes.
- **Ask Deputy to read the documents.** From Sources, the project manager asks Deputy to read the documents. Deputy lists:
  - the facts: scope, deliverables, acceptance criteria, milestones, payment terms, penalties and obligations, each with the exact passage it comes from;
  - the issues: contradictions, gaps and ambiguities across the documents;
  - the questions only the manager can answer.
- **Review what it read.** One fact at a time, beside its passage. Confirm, correct or reject:
  - a correction keeps what was read beside it;
  - a fact whose date or number is not in its quoted words is marked for checking;
  - issues are settled with a note;
  - an answer to a question becomes a source of its own for the next reading.
- **Today follows the reading.** Today's next step leads through the reading, from adding the contract to the last question.
- **Who sees the reading.** Only the project manager and co-manager. The database refuses everyone else, and the tests prove it.

**What proves it works.**
- 355 unit and database tests, among them:
  - quote verification: a fact whose quote is not word for word in its passage is never shown;
  - parsing of English and Arabic PDF and Word files, including Arabic marks, kerning and clause numbers;
  - row-level security for the reading.
- 15 browser journeys. The 5 new ones cover:
  - asking for a reading, then confirming, rejecting and correcting facts;
  - settling an issue and answering a question;
  - opening a cited passage;
  - adding and downloading a Word file;
  - refusing a scanned PDF;
  - keeping a team member out, in Arabic.
- Accessibility checks on every screen, including the three review tabs, in both languages and appearances (36 checks).
- 192 screenshots reviewed (`design-review/phase-1a/`). The review found two faults, fixed: the chosen option was invisible in dark segmented controls, and the upload sheet repeated its own text.
- An evaluation set of 12 fictional contracts (the demo, 6 English, 5 Arabic: hosting, fit-out, facilities, marketing, medical supply, research, maintenance, training, events, digital, cleaning), with hand-written expected facts, issues and passages, and a scorer.

**What is honest to say about it.**
- **No live model has read the evaluation set yet.** The scores, and so the Phase 1a gate, need the Anthropic key.
  - The CI step "Contract reading evaluation" replays recorded responses. It fails until a live run has recorded them, as the brief's rule that "a regression fails the build" requires.
  - I did not weaken that check.
- **The demo reading in the browser journeys and screenshots is hand-written test data.** It is replayed through the real pipeline and labelled as hand-written wherever it appears. It is not Deputy's work and is not presented as such.
- **Arabic PDFs.** One glyph in one Arabic test file (a combined shadda and fatha that the PDF maps to no character) cannot be recovered. The two marks are lost, and the letters around them are kept.

**Thresholds to agree.** These are proposed, not agreed. A full evaluation run fails below any of them, or below the last recorded baseline.

| Measure | Proposed |
|---|---|
| Precision (facts found that are right) | 0.85 |
| Recall (expected facts found) | 0.80 |
| Citation accuracy (quote verified and the expected passage) | 0.95 |
| Issue recall (expected issues found) | 0.60 |
| Recall for each kind with at least 5 expected facts | 0.60 |

**To finish the Phase 1a gate.**
1. Add `ANTHROPIC_API_KEY`:
   - in this environment's settings ("ProjectManagement"), as a network secret for `api.anthropic.com`;
   - as the GitHub repository secret for the nightly live evaluation.
   Also set `AI_MODEL` to the model id: in the environment settings as a variable, and as the GitHub repository variable `AI_MODEL`. The code holds no model name; without this setting the AI features say they are unavailable.
2. I then record the evaluation set with `pnpm --filter @almodeer/eval eval:record`, report the scores against the thresholds, and commit the recordings, so CI replays them.
3. Server-side fallbacks are on (`fallbacks: "default"`): if a safety classifier declines a request, it is retried on another model, and the run records the model that answered.
4. Until the recordings exist, CI's "Contract reading evaluation" step stays red. It was left as it is, not weakened.

**To finish the Phase 1b gate.** With the key in place, I have Deputy draft and challenge the demo's plan set and its kickoff drafts with the live model, check every number and date against the facts, and give you the drafts and second opinions to read.

## Phase 0 report

Page names here are as they were then; they were renamed on 6 December (Project plan and Tasks report).

**What you can do now.**
- Sign in, with Google or Microsoft once their keys are added, or with the development sign-in on test servers.
- Switch between English and Arabic, and light and dark.
- Open the demo project, "Qamar patient portal" for the fictional Qamar Health Cluster:
  - Today: the next step and the countdown to the start;
  - Path: the four stages and what should be ready at each;
  - People: everyone, by party;
  - Sources: the contract and its annex, read clause by clause.
- Invite someone to the project. What they then see depends on their role: a client representative sees only what is shared with the client; a vendor representative sees only what is shared with their company.
- Find anything with ⌘K or Ctrl+K.

**What proves it works.**
- 141 automated tests. Among them, the isolation tests prove one organisation cannot read another's rows: the database itself refuses, not just the app.
- 10 browser journeys that walk the demo end to end: sign in, language and appearance, path, people, reading and searching the contract, inviting a client representative and checking their limited view, a vendor's view, an owner's view, and signing out.
- Accessibility checks on every screen in both languages and both appearances.
- 120 screenshots reviewed (`design-review/phase-0/`).
- All of this runs on every push (`.github/workflows/ci.yml`).

**What is not in Phase 0, by design.**
- Real Google and Microsoft sign-in needs the owner's keys.
- Email sending: invitations give you a link to send yourself.
- Deputy says when it will start, and does nothing else yet.
- Promises are empty until Phase 1b approves a plan. (Corrected in the Phase 1b report: commitments are tracked from Phase 2.)

## Done

- Brand: name, logo, palette, type, app icons and brand book (`brand/`).
- Plan documents.
- Research, with sources: PMBOK Guide Eighth Edition structure (`pmi-alignment.md`), Apple's guidelines and Liquid Glass (`design-system.md`), the Expo, Better Auth and Anthropic platform facts below.
- Phase 0, built and tested:
  - the monorepo;
  - the database with row-level security and isolation tests;
  - the API server with sign-in, roles and invitations;
  - the app shell and Phase 0 screens for phone, tablet and desktop, in English and Arabic, light and dark;
  - the tests: 141 unit and database tests, 10 browser journeys, axe on every screen in both languages and appearances, and the 120-image screenshot matrix;
  - CI on every push.
- Design system version 2: after Phase 0 the owner found the interface boring and pointed to a frosted-glass floating sidebar.
  - The redesign adds a lit canvas, floating glass navigation with an icon rail, bento cards, display titles, a "next step" spotlight, identity colours for projects and parties, and entrance motion.
  - Before and after screenshots and the five-question review: `design-review/phase-0/`.
- Phase 1a, contract to facts: built and tested; its gate waits on the Anthropic key (Phase 1a report).
- The owner's request of 6 December: clear page names, the Project plan and Tasks, built and tested (`plan-and-tasks.md`, `design-review/plan-and-tasks/`).
- Phase 1b, facts to plan: built and tested; its gate waits on the Anthropic key (Phase 1b report, `plan-set.md`, `design-review/phase-1b/`).
- Phase 2, commitments and daily use: built and tested; its gate waits on the Anthropic key (Phase 2 report, `commitments.md`, `design-review/phase-2/`).
- Audit of Phases 0 to 2: 64 problems found, 58 fixed with tests, 5 corrected in the documents, 1 waiting on the native builds; visual regression added to CI (audit report above).

## In progress

Phase 3, living plans: the design note comes first (`living-plans.md`), then the build. The gates of Phases 1a, 1b and 2 wait on the Anthropic key; the store gate waits on the owner's accounts.

## Open decisions for the owner

| # | Question | My recommendation | Until decided |
|---|---|---|---|
| 1 | On iPhone, the brief puts Deputy as a centre button in the tab bar. Apple's system tab bar (the one with real Liquid Glass) cannot hold a centre action | Put Deputy in the tab bar's bottom accessory: a glass strip above the tabs, tap to open, hold to talk (`design-system.md` 8.2) | Web and Android are built with the centre button as asked; iOS is decided before the store release gate |
| 2 | Five brand colour uses fail contrast (`design-system.md` 3.3) | Use the proposed shade for each failing use only: link text #0066CC on light grounds, red text #FF6961 in dark and #C42532 in light (added in Phase 2: a date past due on a grey panel measured 4.39:1 with the brand red), green text #167A39 / #30D158, an amber stone edge #9A6700, and muted text #636366 in light appearance. Version 2 widened that last use: graphite (#6E6E73) on the lit canvas measures 3.89:1, so all muted text in light appearance uses #636366 | The proposed shades are used |
| 3 | The brief lists glass, blur, gradients and shadow as decoration among the things not to do; the owner's redesign request asks for a frosted-glass look | Keep version 2 as built: glass only on navigation and menus, content always on solid cards, every text colour measured over the worst point beneath it with the build failing below 4.5:1, and solid fallbacks under Reduce Transparency and Increase Contrast (`design-system.md` 2.1) | Version 2 is used |
| 4 | The Phase 1a evaluation thresholds (Phase 1a report above) | Agree them as proposed; revisit after the first live run if a measure is far above or below | The proposed values are used |

## Decisions made, and why

| Decision | Why |
|---|---|
| **One Expo app** (SDK 58) for web, iOS and Android | The owner asked for one app. SDK 58 gives the real system glass on iOS (native tabs, glass headers, `GlassView`, the system sheet) and SwiftUI glass morphing through Expo UI, so the brief's iOS standard is reachable without a separate SwiftUI app. This is confirmed on a device at the store release gate; if morphing or gestures fall short there, I will say so and recommend a native SwiftUI iOS app, as the brief asks |
| **Desktop web first** | Owner decision 11. Phone layouts are designed in Phase 0 for the web; native-only features (scan, share-in, voice, widgets, actionable notifications) come at the store release gate after Phase 2 |
| **Web build as a single-page app** served by our own server, not Expo's server rendering or API routes | Almodeer is a signed-in tool, so server rendering brings little; Expo API routes are still beta and bundle into one file that cannot use native packages. Our API is a separate Hono service the app and the phones share |
| **Our own offline layer** (persisted query cache plus an outbox), not PowerSync or Zero | Expo's own guide calls local-first tooling early. PowerSync's web support is beta; Zero brings its own permission model, which would duplicate the database's row-level security. An outbox with idempotency keys and version checks is small, testable and keeps the database as the one place permissions live |
| **Better Auth for sign-in only**; organisations, memberships, invitations and project roles in our own tables | Our roles are organisation-level and project-level, guests represent a party, and every one of these rows must be under our row-level security policies. Better Auth's organisation plugin models only organisation roles in its own tables |
| **Development sign-in** works only when `NODE_ENV` is `development` or `test` and `ALMODEER_DEV_SIGNIN=1`. The server's entry sets an unset `NODE_ENV` to production before any library loads, so the server's own checks, Better Auth and tRPC (no stack traces in error responses) all agree; `pnpm dev:server` runs in development. The server refuses to start in production with dev sign-in, `ALMODEER_TODAY` or `AI_FIXTURES` set. The database scripts `pnpm db:setup` and `pnpm db:seed` are development tools run by hand, and refuse only an explicit `NODE_ENV=production` | Lets tests and local work sign in without real Google or Microsoft accounts, with no way to switch it on in production, even if someone forgets to set `NODE_ENV` |
| **Phase 1 split** into 1a (contract to facts) and 1b (facts to plan) | Extraction with provable citations is the riskiest part; it is gated on its own before any plan is drafted from it |
| **First plan set in 1b**: charter, scope statement, schedule, stakeholder register, responsibility matrix, risk register, communication plan | These carry the most value from the contract. The other plans are added only when they can be made as good |
| **Citations verified by code**, not Claude's citation feature | The citation feature cannot be combined with structured outputs; our verifier checks every quote word for word (`architecture.md` 5.2) |
| **Icons: Phosphor everywhere**, including native tab icons | One family, MIT licence, no Apple artwork in the product |
| **Type:** system font for Latin text on every platform; IBM Plex Sans Arabic on web and Android, SF Arabic on Apple platforms; Inter for display moments | The brief asks for each platform's native face; the owner asked to keep the brand fonts, which are used for Arabic and display. Fonts are bundled, not loaded from a CDN |
| **Phase 3 before the store gate** (owner, 6 December 2026) | The store gate needs native builds, devices and store accounts. From the cloud session, Google's Android downloads and Expo's build service are blocked and there is no emulator, so the native work could be written but not built or run. Phase 3 can be built and tested end to end here |
| **Hosting recommendation:** one container on AWS in the region nearest the first customer, PostgreSQL on RDS, S3 with KMS | Portable pieces only (`architecture.md` 10). Owner answer 12 asked me to recommend |

## Known gaps and what they need

| Gap | Needed from | When |
|---|---|---|
| Anthropic API key and model for live AI calls and recording the evaluation set | Owner: add `ANTHROPIC_API_KEY` in this environment's settings ("ProjectManagement") as a network secret for `api.anthropic.com`, and as the GitHub repository secret `ANTHROPIC_API_KEY` for the nightly run. Set `AI_MODEL` to the model id in the same two places (an environment variable, and a GitHub repository variable): the code names no model | Now: the Phase 1a, 1b and 2 gates wait on it |
| Google and Microsoft OAuth client IDs and secrets to test real sign-in. In Microsoft Entra, the app registration also needs the optional ID-token claims `verified_primary_email` and `verified_secondary_email`: a Microsoft sign-in counts as confirming its address only when the token carries one of them (or `email_verified`), Entra sends none of these unless asked, and invitations open only on a confirmed address | Owner (Google Cloud console, Microsoft Entra) | Before the first deployment; development sign-in covers tests until then |
| Apple Developer Program and Google Play accounts | Owner | Store release gate |
| An iPhone or iOS simulator to verify glass, morphing and gestures | Expo cloud builds plus the owner's device | Store release gate |
| Right-to-left layout on iOS and Android, and settings kept between launches there. Today native layouts stay left to right, and the language, organisation and project a person picks are kept only while the app runs (the web keeps them). Needs a native key-value store and the I18nManager direction switch with a reload, checked on a device | Native builds and a device | Store release gate |
| Exact wording of the six PMBOK principles | A copy of the guide | Before any principle is quoted (none is quoted today) |
| Manual screen reader passes (VoiceOver on macOS and iOS, NVDA on Windows) to add to the automated axe checks | A Mac and a Windows machine; I can script VoiceOver on a Mac attached to this session | Phase 0 report |

## Verified platform facts

Checked on 5 December 2026 against current documentation and the npm registry.

| Fact | Detail | Source | Confidence |
|---|---|---|---|
| Expo SDK | SDK 58 (October 2026), `expo@58.1.1`; React Native 0.88, React 19.3, react-native-web 0.21, Reanimated 4.7; built against the iOS 27 SDK; New Architecture only | expo.dev/changelog/sdk-58, npm | High |
| System glass on iOS 26+ | `expo-glass-effect`: `GlassView` (regular, clear, none; tint; interactive) and `GlassContainer` (shapes merge within a spacing); falls back to a plain view on other platforms | docs.expo.dev/versions/latest/sdk/glass-effect | High |
| Glass morphing | Expo UI SwiftUI modifiers `glassEffect` and `glassEffectId` with a shared namespace | docs.expo.dev/versions/latest/sdk/ui/swift-ui/modifiers | High |
| Native tabs | Stable in SDK 58 (`expo-router/native-tabs`): the system tab bar with Liquid Glass, minimise on scroll, a search-role tab and a bottom accessory. Limits: tabs fixed at build time, at most five on Android, a basic fallback on the web (we draw our own web tab bar) | docs.expo.dev/router/advanced/native-tabs | High |
| Glass headers and sheets | Native stack headers adopt glass on iOS 26; Expo UI's bottom sheet uses the system material with detents | docs.expo.dev/router/advanced/stack, …/swift-ui/bottomsheet | High (sheet glass for router form sheets: medium) |
| Web output | `single`, `static` or `server`; set explicitly because the docs disagree on the default. API routes still beta | docs.expo.dev/guides/publishing-websites | High |
| react-native-web styles | `boxShadow` strings, `filter` and `backdropFilter` strings are passed to CSS (prefixed); no pseudo-classes or media queries, so hover, focus and breakpoints are handled in code; `role` and `aria-*` map to HTML | react-native-web docs and source | High |
| Cloud iOS builds | EAS Build runs iOS builds on macOS in the cloud; no Mac needed. Store builds need the Apple Developer Program | docs.expo.dev/build-reference/ios-builds | High |
| Better Auth | 1.7.29 with `@better-auth/expo`; Google and Microsoft (Entra, with tenant) providers; on phones Microsoft uses the browser redirect flow | better-auth.com/docs | High |
| Local-first options | Expo's guide still calls the area early; PowerSync web support beta; Zero has React Native support | docs.expo.dev/guides/local-first | Medium |
| Claude API | Model set only in `AI_MODEL` (never written in the code), adaptive thinking, default effort medium (we set it per task), structured outputs with Zod through `messages.parse`, server-side fallbacks (`fallbacks: "default"`), refusal stop reason checked before reading output, prompt caching | Anthropic SDK reference (TypeScript) | High |
