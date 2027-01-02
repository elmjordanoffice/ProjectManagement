# Living plans (Phase 3)

`docs/prd.md` section 7 lists Phase 3 but gives it no "Done when". This note supplies one and designs the build. The brief asks for six things:

1. an obligation calendar with early reminders for notice periods;
2. a scope guard: a client request is checked against the contract, the clause is shown, and a change request is drafted;
3. a communication plan that drafts reports and minutes on schedule, for approval;
4. a decision log and a searchable project memory;
5. decision support and follow-up: options and their consequences, the choice and its reason, then how it turned out;
6. payment paperwork prepared when a milestone is accepted.

Phase 3 is built in five steps (`docs/prd.md` section 7). Each step has its own gate, review, journeys and status report.

- **3a, Contract dates and money:** the calendar, acceptance, payment requests, the machinery every outgoing document shares, and the log of what Deputy did. It adds no Deputy task. This note designs it.
- **3b, Spaces and registers:** Today, Plan, Run and Report; the registers and their gap checks; the scope guard and change requests; decisions; and project memory (`docs/spaces-and-registers.md`).
- **3c, Reports and the sponsor:** reports prepared from the communication plan, the sponsor's home and the Report space (`docs/reports-and-sponsor.md`).
- **3d, Meetings:** meetings anyone on the project can propose (`docs/meetings-and-minutes.md`).
- **3e, Minutes:** minutes from notes, transcripts and recordings (`docs/meetings-and-minutes.md` and `docs/speech-evaluation.md`).

This note first planned Phase 3 in two halves: 3a, and a second half called 3b, "Running the project" (decisions, the scope guard and change requests, reports and minutes, and project memory, with four Deputy tasks). The owner's additions of 6 December 2026 folded that second half into steps 3b to 3e, so nothing is built twice. Its designs are kept below. Each section the additions moved opens with a line naming the step that now builds it and the section that supersedes it, and text the new notes changed is marked as superseded. Throughout this note, "3b" on its own means that old second half; "step 3b" means the new step.

Why 3a comes first: its features are worked out by code from the contract and the plan, and everything after it stands on them. The review window decides when a payment falls due, the calendar schedules reports, and the outgoing documents carry change requests, reports and minutes. Shipping 3a first puts the dates and the approval machinery in front of the owner before Deputy writes anything new.

## 1. Done when

Both gates are checked on the seeded Qamar patient portal contract. Today is pinned to Wednesday 10 March 2027, and Deputy answers from hand-written fixtures.

### 1.1 Gate 3a: contract dates and money

1. **Every confirmed obligation and deliverable has a place.** It is in one of these:
   - dated by a rule the manager or co-manager confirmed;
   - under "When it happens";
   - under "Always applies";
   - kept off the calendar by the project manager, with a note.

   Every date names its source: the clause and its quote, the Project plan, or the person who entered it.
2. **Contradictions stay visible.** The release for user acceptance testing shows "15 June 2027 (clause 4.3) or 22 June 2027 (Annex B, B.2)" while that issue is open. Its reminder starts on 8 June 2027, from the earlier date.
3. **The client's test data is dated from the plan.** Clause 5.3 is dated ten working days before User acceptance testing starts in the Project plan. The manager picks that task once. On the seeded plan the date is Monday 24 May 2027 and the reminder starts on 17 May 2027. Moving the task moves the date.
4. **Reminders are honest.**
   - A date that falls on a non-working day is flagged, never moved.
   - Dates that fell before a rule was confirmed are listed under "Earlier", without reminders and without red.
   - Overview → Coming up shows each date from the day its reminder starts, or the next one when none has.
5. **Acceptance to payment.**
   - Layla records the solution design as delivered on 10 March 2027. The review ends on Wednesday 24 March 2027.
   - Salma accepts it in the app.
   - On Layla's next visit, Payment request 1 is composed. It shows SAR 960,000.00: 20% (clause 8.2) of the SAR 4,800,000.00 fee, excluding VAT (clause 8.1), with both quotes.
   - Layla approves it, downloads it in Word and PDF, in English and Arabic, and marks it sent. They record that Qamar received the invoice on 10 March 2027. The payment is due on Saturday 24 April 2027, flagged as not a working day.
   - Counting a delivery as accepted because the client stayed silent is the project manager's act. It needs clause 7.3 cited and a date after the review ended. A server test proves both.
6. **Nothing leaves without approval.** Export, copy and "Mark as sent" are refused unless the latest approval matches the document exactly. The database computes the amount again at approval and refuses a mismatch.
7. **What Deputy did** lists every Deputy job, the Phase 1 and Phase 2 jobs included. It holds no prompt, quote or contract text.
8. Readiness checks acceptance evidence and payments claimed automatically.

### 1.2 Gate 3b: running the project

> **Where this now lives.** This was the gate of the old second half. Items 1, 4 and 5, and item 6 apart from reports, are passed in step 3b (`docs/spaces-and-registers.md` section 1.3). Item 2, and the reports part of item 6, are passed in step 3c (`docs/reports-and-sponsor.md` sections 1, 12.9 and 17). Item 3 is passed in step 3e (`docs/meetings-and-minutes.md` sections 1.2 and 12).

1. **Scope guard.**
   - The manager or co-manager records a client request. It is checked against the contract, and the clauses that apply are quoted word for word.
   - Only the project manager decides, with a reason.
   - A change composes a change request. The project manager enters its effect on scope, dates and fee, then approves it, exports it, marks it sent and later marks it signed.
   - The assessment date comes from clause 10.1 (24 March 2027 for a request received on 10 March). With no such clause, the screen says "no response time in the contract" and the manager enters a date.
2. **Reports on schedule.** A scheduled report row drafts its report when its reminder starts. A server test moves the pinned date week by week and finds the 11 March and 25 March reports drafted exactly once each. A week nobody opened shows as a late report in readiness.
3. **Minutes from notes.** Minutes drafted from the project manager's notes put their decisions in the log and, where the manager ticks them, their actions in the plan. An action has a due date only when the cited note itself gives a date with a year.
4. **Decisions** show, in order:
   - the options and their consequences;
   - the choice and the reason;
   - what happened since;
   - what has changed since the decision;
   - how it turned out.

   Deputy never recommends an option. The two reporting rhythms (6.2 and B.3) are decided from three options worded by code, each citing both clauses.
5. **Memory** finds passages, decisions, reports, minutes, comments and issues in Arabic and English. It works whatever the hamza, the article or a conjunction prefix, and each person finds only what they may read.
6. Readiness checks decisions logged, reports on time, changes handled and requests checked automatically.
7. Every sentence Deputy wrote passed the code checks, and every feature works without Deputy.

### 1.3 For both gates

> These checks now apply to every step of Phase 3, 3a to 3e (`docs/prd.md` section 7).

- Every new screen works in English and Arabic (right to left), in light and dark, on phone, tablet and desktop web. Desktop web is the reference.
- Every new screen passes axe with no violations and is in the screenshot matrix.
- RLS tests cover every new table for every role.
- The journeys in section 15 pass.
- The design review is in `docs/design-review/`, and the report is in `docs/status.md`.

A failure in any of these fails the build.

## 2. Rules this phase keeps

> **Where this now lives.** Three rules below changed with the additions, as the table of rules that change in `docs/prd.md` section 7 sets out, and are marked where they appear: "Almodeer sends nothing" (step 3d), "Postgres only" (steps 3d and 3e), and "The project manager decides", which from step 3c also lets the sponsor approve, decide and comment on what is addressed to them. The other rules stand for every step.

- **Nothing invented.** Every date, amount, clause and obligation comes from one of four sources:
  - a confirmed fact;
  - a quoted passage;
  - the Project plan;
  - something the manager entered.

  When a source is unclear, the screen says so and asks. It never guesses.
- **Code computes dates and amounts.** Deputy's answers have no number or date fields. Deputy's words are checked before anyone sees them: every reference must exist, and every number and date in its words must appear in what it cites.
- **The project manager decides.** Only the project manager decides, approves, marks a document sent or counts a delivery as accepted. The co-manager prepares: confirms dates, records requests, edits drafts. *(Superseded in part from step 3c: the sponsor also approves, decides and comments on what is addressed to them; approving a document that leaves the project stays the project manager's, `docs/prd.md` section 7.)*
- **Deputy gives options and consequences.** Its reasoning is at most two sentences. It never decides, never recommends, and never writes as the project manager.
- **Almodeer sends nothing.** Integrations are Phase 5 (owner decision 15). The project manager approves a draft, copies or exports it in Word or PDF, in English or Arabic, sends it from their own mail, and marks it sent, as with the first email to the client. *(Superseded in part from step 3d: Microsoft 365 sends the Teams invitation when Almodeer creates the event after the proposer confirms. Email and chat stay in Phase 5, `docs/prd.md` section 7.)*
- **Privacy.**
  - RLS enforces tenant and role access, and tests prove it.
  - Only the manager and co-manager see clause text from the reading.
  - Logs hold no contract text, and audit rows hold ids only.
  - Nothing scores individuals.
- **Postgres only.** There is no scheduler, no email and no new service. *(Superseded from steps 3d and 3e: Microsoft Graph and a speech service are added, each behind an interface with a fake provider for tests and the demo. There is still no scheduler and no email service, `docs/prd.md` section 7.)*

## 3. Where it lives

> **Where this now lives.** The 3a rows stand, and their pages move into the spaces in step 3b (`docs/spaces-and-registers.md` section 3.4). The rows marked 3b, and the navigation below, are superseded by the four spaces: there is no Decisions page, every decision is on Run → Decisions (`docs/spaces-and-registers.md` sections 3.3, 3.4 and 10). The Overview becomes Today. The Minutes block is on the meeting page from step 3e (`docs/meetings-and-minutes.md` sections 3 and 10.2), and "Schedule this row" comes with reports in step 3c (`docs/reports-and-sponsor.md` sections 3 and 12.9).

| Where | Who | What | Gate |
|---|---|---|---|
| **Commitments → Contract dates** (`/commitments?view=dates`) | Manager, co-manager | The calendar, and "About the contract" | 3a |
| **Overview** | Manager, co-manager | Coming up; new rows under "Waiting for your decision"; the next step extended | 3a, more rows in 3b |
| **Overview** | Client representative | Waiting for your answer: deliveries to accept | 3a |
| **Overview** | Team member, sponsor | For you: their decisions and the documents shared with them | 3b; superseded: the team member's Today from step 3b and the sponsor's home from step 3c |
| **Task sheet**, on milestones owed to a party | Manager, co-manager | Delivery and acceptance | 3a |
| **Documents → Outgoing** (`/documents?view=outgoing`) | Manager, co-manager | Every outgoing document, by status | 3a |
| **Documents → Sent** (`/documents?view=sent`) | Everyone else on the project | The sent documents they may read. A guest sees those addressed to their organisation. | 3a |
| **Document page** (`/documents/outgoing/[id]`) | As the lists | Draft, approve, export, copy, mark sent, outcome | 3a |
| **Deputy panel → What Deputy did** | Everyone, filtered by RLS | The log of Deputy's jobs | 3a |
| **Decisions** (`/decisions`) and the **decision page** (`/decisions/[id]`) | Manager, co-manager, team member, sponsor | Open decisions, client requests, slips, the log | 3b; superseded in step 3b: Run → Decisions, and Plan → Scope and quality → Changes |
| **Meeting brief** | Manager, co-manager | A Minutes block | 3b; superseded: the meeting page's Minutes block in step 3e |
| **Charter and plans → Communication plan** | Manager, co-manager | "Schedule this row" | 3b; superseded: Plan → People → Stakeholders, its communication plan in step 3c |
| **Command palette** | Everyone, filtered by RLS | Memory results; "Check a client request" and "Record a decision" for managers | 3b |

**Navigation.**
- 3a adds no page. Contract dates is a view of Commitments, and Outgoing and Sent are views of Documents.
- 3b adds **Decisions** «القرارات», after Commitments and before Team, for the plan roles. On phone it sits under More (`PHONE_ORDER` gains `'decisions'` after `'commitments'`). *(Superseded in step 3b: the four spaces replace the sidebar and the phone's More, `docs/spaces-and-registers.md` section 3.)*
- Landing does not change. *(Superseded in step 3b: everyone lands on Today, `docs/prd.md` E1.)*

**The Overview for the manager and co-manager,** in this order. *(Superseded in step 3b: the Overview becomes Today, `docs/spaces-and-registers.md` sections 3.4 and 4.)*

1. **Next step.** As now. Then, when nothing earlier applies, the first of these:
   1. "Set the contract's dates", while a confirmed fact has no place;
   2. "Approve Payment request 1" or another draft waiting for approval (manager only);
   3. "Mark Solution design accepted as done", when an accepted milestone is still open in the plan; *(On Today it is one of the things that need them, section 6.1.)*
   4. "Check the client's request", for the oldest request not yet decided (3b).
2. **Waiting for your decision.** The Phase 2 rows stay. New rows appear only when there is something:
   - "{n} dates to set": the rules whose first day nobody has given, and the promises of the contract that somebody has to date (`undatedPromises`). One that waits for an event, one that holds always, and one that the project shows was kept (its milestone was delivered or is done, or the report that closes the project was given to the client) ask for no date. The Contract page, Plan and Today count by this one rule;
   - "{n} documents to approve" (manager only);
   - "payment request to prepare: {milestone}", or "sum to choose for a payment request: {milestone}" where the clause gives two, for each accepted milestone whose request code can't draft (manager only, section 6.4). It opens the milestone, where they choose or read what is missing;
   - "{n} deliveries the client did not answer in time" (manager only);
   - from 3b: "{n} client requests to check", "{n} decisions to make", "{n} decisions to look back on".

   The rows for documents composed by code are not in Deputy's orange. Orange marks Deputy only.
3. **Commitments late or at risk.** As now.
4. **Passed and not marked** «فات موعده ولم يُسجَّل», then **Coming up** «المواعيد القادمة». Up to five of each, in the groups of section 4.1: a date gone by is never under Coming up. "See all" opens Contract dates. Since step 3b the two stand on Plan's home and in All my projects; Today's card names what comes next and says a passed date apart. That card also holds the meetings with a brief and the days to decide by or to look back on, and says "No contract date, meeting or decision is in the next seven days." only once all three were read.
5. **Prepared for you.** As now. From 3b it also holds a **Reports and minutes** card for drafts waiting for approval.
6. **The project at a glance.** As now.

**Rejected:**
- Separate Calendar, Requests, Reports and Memory pages. That is four more items in the sidebar, and two would repeat lists that exist. *(Superseded in part: client requests are listed on Plan → Scope and quality → Changes from step 3b, and reports on Report → Reports from step 3c.)*
- A month grid. Most squares would be empty, and the manager acts on reminders, not squares.

## 4. The contract's calendar

### 4.1 What the view shows

The header reads, for the demo: "Working days: Sunday to Thursday. Holidays entered on the plan's calendar: none." Beside it is the **About the contract** button.

The groups, in order:

| Group | What is in it |
|---|---|
| **Passed and not marked** «فات موعده ولم يُسجَّل» | Dates gone by, after their rule was confirmed, with nothing recorded against them. Red until they are marked. |
| **Coming up** | From today on: dates whose reminder has started, or the next date there is when none has. |
| **Later** | Future dates, by month. Each row shows the date in words with its weekday, what is due, who owes it (us, the client or both), its source, and when its reminder starts. |
| **Earlier** «سابقًا» | Dates that have passed and are settled: marked done or not needed, or before their rule was confirmed. The last take no reminder and are never red; the manager can mark them. |
| **When it happens** «عند وقوعه» | Rules that run from an event, in words: "Within 24 hours of becoming aware of it". A review window or a payment due date appears here once its event is recorded. The instalments of clause 8.2 are listed here with their triggers, and apart from them how long the contract gives to pay ("45 days to pay: Each valid invoice"), which is no instalment. |
| **Always applies** «سارٍ دائمًا» | Duties with no date, such as confidentiality |
| **Not sorted yet: dated, on an event, or always** «لم يُصنَّف بعد: بموعد، أو عند وقوع حدث، أو سارٍ دائمًا» | Confirmed obligations and deliverables no manager has placed yet, and rules whose anchor is missing. When the clause reads as a day by the grammar of section 4.3, the row says so: "The clause reads as 24 February 2027, already passed. Not confirmed." A reading places nothing and enters no count: only a manager's rule does. |

Rows come from four places:
- confirmed rules;
- the contract dates the Project plan carries, done or not, whoever owes them, read-only and labelled with the clause the deadline was taken from. Where a confirmed rule gives the same day for the same clause, the date stands once: the rule's row, with the plan's task to open from it. Both rows stand only where they differ, as when the plan says it is done and the rule is not marked. While the contract gives two dates for one, the row holds both and links the open issue. A milestone owed to a party that the contract gives no date takes the baseline's, and is labelled "From the Schedule";
- review windows from recorded deliveries;
- payment due dates from payment requests marked sent.

Each row can be marked **Done** or **Not needed**, with an optional note. **Undo** removes the mark. A row that is done says the day it was done when one is recorded, and gives its own date as "Due 30 September 2026", so the due date never reads as the day it was done. A milestone of the plan delivered and waiting for its party (E168) says "Delivered on 10 March 2027, waiting for the client", stands under Earlier once its date has gone by, never under Passed and not marked, and takes no reminder. A confirmed rule's date that a task of the plan carries too, on the same clause and day, is one row; a second task on that clause and day keeps its own. Plan milestones are marked done in the plan, and payments are marked paid on their payment request.

### 4.2 Rules

A rule says how a date follows from its source. It stores no computed dates. Dates are computed whenever the calendar is read, so a new reading of the contract or a change to the plan never leaves a stale date behind.

| Kind of rule | Example | What it needs |
|---|---|---|
| **Once** | "Within five working days of the Start Date" | An anchor and an offset |
| **Repeats** | "Every two weeks" | A first date the manager types, and a step of weeks or months |
| **When it happens** | "Within ten working days of receipt" | An event and an offset |
| **Always applies** | "During the agreement and for five years after" | Nothing more |

- **Anchors.** An anchor is one of four things:
  - another confirmed fact's date, such as the Start Date;
  - the start of a Project plan task;
  - the finish of a Project plan task;
  - a date the manager typed.
- **Offsets.** An offset is an amount with a unit (calendar days, working days, weeks, months, or hours for events only) and a direction (before or after).
- **Events.**
  - **A delivery:** recorded in the task sheet (section 6).
  - **A client request:** recorded with the request (section 8).
  - **Anything else:** listed only.

  A delivery rule may say what silence means. "Counts as accepted" links the clause that says so, clause 7.3 in the demo. The manager picks that clause from the confirmed acceptance criteria. Nothing is picked for them.
- **The reminder** starts a number of working days before the date. The default is five, and the manager can change it.
- **A rule from a clause.** Some rules have no fact behind them. Clause 10.1 gives the supplier ten working days to assess a change, but the reading holds no fact for it. The manager opens the clause, selects the sentence, and confirms the rule. The sentence is stored as a verified quote, so its source is the clause itself.

**Confirming.** Nothing reaches the calendar until the manager or co-manager confirms it. Confirming dates is shared work. Deciding, approving and sending are the project manager's alone.

A rule keeps who confirmed its dates and on which day; dates before that day are "Earlier". Changing when its dates fall, or putting a fact kept off the calendar back on it, confirms it again, by whoever makes the change and on that day. A change that leaves the dates as they were, such as the label, who owes it or the reminder, keeps both, so a date already missed stays red rather than moving to "Earlier".

### 4.3 How a rule is proposed

Code reads the fact's due rule, recurrence and notice period with a closed grammar in English and Arabic. Nothing is read by the model.

| Words | Proposal |
|---|---|
| "within N (working) days of X" «خلال N (أيام عمل) من X» | Once, N units after X |
| "at least N working days before X" «قبل X بـ N أيام عمل على الأقل» | Once, N working days before X |
| "N days after X" «بعد N يومًا من X» | Once, N calendar days after X |
| "every two weeks", "fortnightly", "weekly", "monthly" «كل أسبوعين»، «أسبوعيًا»، «شهريًا» | Repeats |
| "within N hours of …" «خلال N ساعة من» | When it happens, N hours |
| "of receipt", "on delivery" «من الاستلام» | When it happens, after a delivery |
| "during the agreement", "for N years after" «طوال مدة الاتفاقية» | Always applies |
| A date on the fact itself | Once, on that date |

- **Numbers** are read as digits, Western or Arabic-Indic, or as words up to ninety in either language. When a clause gives a word and digits that disagree, such as "ten (11)", no number is proposed and the sheet says so.
- **The anchor.** A phrase naming another fact is matched only when it is that fact's title exactly, after folding and dropping "the". "The Start Date" matches the milestone "Start Date". Anything else, such as "testing starts", leaves the anchor empty for the manager to choose. Code never matches anchors by similar words.
- **What could not be read** is shown as "Almodeer could not read this part", and the field stays empty.
- **The rule sheet** shows the fact's quote, the proposal, and a live preview of the next three dates computed by the same code.

A deliverable with no date in the contract can be dated by **"Follows the Project plan"**: the finish of the task the manager picks.

### 4.4 How dates are computed

- **Calendar days, weeks:** add days.
- **Working days:** counted on the project's working calendar, the one the schedule uses. The anchor day is not counted. "Within five working days of 10 January 2027" is Sunday 17 January.
- **Months:** the same day number in the target month, clamped to its last day. A repeating rule always counts from its first date, so clamping never drifts.
- **Hours:** shown as a duration, never as a date.
- **A non-working day:** the contract does not say whether such a date moves, so code does not move it. Where the work is ours, the date is said with the last working day before it, which is the day it has to be ready by: "15 May 2027 (a Saturday, so by 13 May)". What the client or another party owes, and a payment, says only "(a Saturday, not a working day)": whether theirs is due earlier the contract would have to say. On the payment request's page that has its consequence with it: "24 April isn't a working day. It still counts: the payment is late from 25 April." The reminder counts back from the working day before.
- **A day off behind a due date of the Schedule:** a clause that says "ready by 15 May", a Saturday, is kept in the Schedule as Thursday 13 May, and lateness is counted from there. Code reads the clause that the due date names (`living/daysOff.ts`); where it writes a day off whose last working day before is the due date, the contract page, the reports, Project health, Report's page, the reasons of the status, Scope and quality, Benefits, Plan's page, the Schedule, a task, Tasks, Commitments and their spreadsheet, Run, search, What if and Today say both days; where there is room for one, it is the contract's. The plan's read carries it (`off` on a task of `plan.get`, and by task in What if's plan), and so do a commitment, a matter's task, the days coming up and the sponsor's milestones. Go-live is one of these days: the finish forecast carries it beside its contract date (`contract.off`), so wherever go-live is said against the contract it is the contract's own day, for whoever reads the forecast and the clause. A client or a vendor doesn't read the Schedule, so for the pieces on their own page, in their spreadsheet and in search the clause's number is asked for as the project's manager, and the clause itself is read with their own rights (`withDaysOff`, `commitments/party.ts`). Whoever can read it has the contract's day; whoever can't is told the working day alone, as their own next date, and nothing on the page says that the contract gives it. Go-live is told them the same way: the frame says "31 Aug in the contract", with both days of a day off where there is room, to whoever can read its clause, else "Go-live 31 Aug" (`inContract` and `off` of `status.finishes`, `off` of `projects.get`). The organisation's leaders read no clause and are told the date as the contract's, so where a clause gives the very day the project holds and that is a day off, they are told its working day from the calendar. It is never guessed: a clause that writes a due date on a working day, or no such day, changes nothing.
- **Which of the two days counts:** a mark for the contract's date, on the Schedule, Plan's drawings, go-live's line, What if or a task's own line, stands on the contract's own day for whoever can read the clause (`ownDay`), and on the working day before it for anyone else. How late something is, "7 days late", counts from the working day before, for everyone: it is the day our work has to be ready by, and one lateness stands on every page, whoever reads it and whether or not they can read the clause. What names the contract's date, or what the contract itself counts in days, counts from the contract's own day (`fromOwnDay`, `withOwnDay`): "5 days after its contract date, 15 May" of a project that is finished, in reports and in a closure pack, "2 days before its contract date", and the penalty for lateness, whose weeks run from the day the contract gives and never from the working day before it.
- **A disputed date.**
  - A date is disputed when its fact, or its anchor's fact, cites a passage that an open contradiction or ambiguity issue also cites.
  - The candidates are the dates code finds in that issue's quotes.
  - The row shows every candidate with its clause, and links to the issue. The reminder runs from the earliest.
  - Code never picks a candidate. The dispute ends when the manager settles the issue in the reading review.
  - From then on the date that the answer writes holds (`dateThatHolds`), and a confirmed fact that gives the other one has given way to it (`gaveWay`): rules and promises that count from that fact count from the date that holds, and Facts says beside it "22 June holds, answered 10 March". The fact itself is not changed. An answer that writes neither date, or both, settles none.
  - A settled point can be opened again (`matters.openAgain`), with everything its answer settled in that moment: the issue, the dependencies it met, and the task that kept one of the two dates, which has both again. What was answered stays beside the question, with who and when, until there is another answer. Its document stays among the project's papers, and no later reading takes it for a source. "Not yet" answers nothing: it is kept beside the question in the same way, and the question stays open under its own words.
- **When the source changes.** A rule keeps a link to each fact it relies on: the fact's id, its key and a fingerprint of its fields. After a new reading, or a correction, the link is one of three:
  - **current:** the same fact, unchanged;
  - **changed:** found again by key, but its fields differ. The row shows "Check again" and keeps its reminder, because a dropped reminder is worse than a doubtful one;
  - **gone:** not among the confirmed facts. The rule moves to the group not sorted yet with "Needs a new source".

  The key is that of the fact's words. Where a new reading puts a confirmed fact in other words, the one of its kind with the same name, and else the only one of its kind in the same clause, keeps the key of the one it took the place of (`contract_item.known_as`, `inPlaceOf` in `reading/twins.ts`), so that whatever rested on it finds it again once it is confirmed. Until it is, the link is gone and the row asks for a source. Nothing that rested on a fact is lost without a word.
- **Which reading holds.** The newest one that finished, and what somebody added by hand. An earlier reading's facts keep their confirmation, so that nobody confirms twice, but they no longer count: the newest found the same again, or the contract no longer says it. `reading/shared.ts` is the one place of the server that says so (`latestRun`, `inForce`, `confirmedNow`), as `app.confirmed_facts` is in the database, and `reading/inForce.test.ts` fails on a file that asks for confirmed facts by itself. A record that rests on a fact (a delivery and the payment it releases, a penalty and the date it counts from, a criterion, a message's duty) finds it by its link, as above, and never by the id alone, which every reading gives anew.
- **Holidays.** Clause 1.3 of the demo excludes Saudi public holidays from working days. Holidays count only once entered on the plan's calendar, and the header says how many are entered.

### 4.5 About the contract

The project manager confirms these once. The co-manager can read them.

- **The client party.** It is pre-set when the project has one client party.
- **The fee.** Code looks for an amount next to a currency code in the contract's passages. In the demo it finds clause 8.1: "The total fee is SAR 4,800,000". Every match is listed with its quote, and the manager picks one. Code never picks. The quote is stored as a verified citation. When nothing is found, the screen says so, and the project manager can write the fee and its currency themselves.
- **VAT.** Excluded, included or not stated, read from the same passage ("excluding VAT"). No rate is asked for, because the contract gives none.
- **The payment period.** The payment term that gives days to pay: clause 8.3, 45 days. Where no term gives them, the contract's own sentences that do ("pays each instalment within 30 days", `payPeriodMentions` in `packages/domain/src/payments.ts`) are offered with their clauses, one press each, and a term kept from one quotes it. Otherwise the project manager writes the days and which of them count; that makes a payment term like any other. While nothing of this is known the page says "not read from the contract", never that the contract hasn't it. Where a term's own words don't say which days count, they are asked for that alone.

A figure that was written and not found has no clause beside it. Under the four the page says who wrote it and on which day.

This adds nothing to the reading. The demo still has 33 facts, 4 issues and 3 questions.

**Any fact can be added by hand** (migration 0199), with or without Deputy and with or without the contract's file, by the project manager or the co-manager: a deliverable, an acceptance test, an obligation (the page says "promise"), a milestone, a payment, a penalty, a line of the scope, a party, and what the agreement is for with its dates.

- **It is confirmed as it is added.** It keeps who added it and when, which the database sets and nobody can write (`contract_item.added_by`), and the page says "Added by hand" with both. Its words are never checked against a quote, because it has none.
- **A clause can be named, and doesn't have to be.** The person finds the clause in the documents and marks the words that say it. Those words are then a citation like any other, checked against the passage.
- **It can be changed and taken off the list,** each with Undo. What it said first stays with it, as with a fact that was read and corrected.
- **A deliverable can be added with how it is accepted.** That becomes its first check (section 6). From its panel a milestone can be made for it in the Schedule, with its day and its clause, and from there it is delivered and accepted like any other.
- **It never stands twice.** When Deputy later reads the contract and finds the same fact, the reading keeps what was found as a proposal that points to the one added by hand (`same_as`) and says so beside it. Confirmed, its words and clause take the place of what was written there; the fact keeps its id, so its milestone, its checks and its deliveries stay. This is the rule that the contract's own dates follow: a reading doesn't ask again about a date that was kept.
- **On the client's side nothing changes.** They read the facts that have a clause and no others (`app.my_party_terms`).

### 4.6 The demo's dates

All dates use the project calendar: Sunday to Thursday, no holidays entered. They are the dates journey J1 shows while the reading's two issues about the release dates and the reporting rhythms are open (section 15).

| Clause | What, and who owes it | Rule confirmed | Date | Where |
|---|---|---|---|---|
| 5.1 | Name a sponsor and a single point of contact (client) | 5 working days after the Start Date | Sunday 17 January 2027 | Earlier |
| 5.2 | Access to test environments (client) | 20 working days after the Start Date | Sunday 7 February 2027 | Earlier |
| 4.2 | Solution design document (us) | 45 calendar days after the Start Date | Wednesday 24 February 2027 | Earlier |
| 4.3, B.2 | Release for user acceptance testing (us) | The date on the fact | 15 June 2027 or 22 June 2027, not settled | Later; reminder from 8 June 2027 |
| 5.3 | Anonymised test data (client) | 10 working days before User acceptance testing starts in the plan (7 June 2027) | Monday 24 May 2027 | Later; reminder from 17 May 2027 |
| 6.2 | Written progress report (us) | Every 2 weeks from 11 March 2027, typed by Layla | Thursday 11 March, Thursday 25 March… | Coming up, with the two rhythms notice |
| B.3 | Progress to the steering committee (us) | Monthly from 31 March 2027, typed by Layla | Wednesday 31 March, Friday 30 April (not a working day)… | Later, with the two rhythms notice |
| 7.1, 7.3 | Review each deliverable (client); silence counts as accepted | 10 working days after a delivery | For the design delivered on 10 March: review ends Wednesday 24 March 2027 | When it happens; reminder from 17 March 2027 |
| 10.1 | Assess a requested change (us) | 10 working days after a request is received, from the clause | For a request received on 10 March: 24 March 2027 | When it happens |
| 11.3 | Notify a personal data breach (us) | Within 24 hours of becoming aware of it | | When it happens |
| 13.1 | Confidentiality (both) | During the agreement and for five years after | | Always applies |
| 8.3 | Pay Payment request 1 (client) | 45 calendar days after the client receives the invoice (10 March 2027) | Saturday 24 April 2027, not a working day | Later; reminder from 15 April 2027 |

The production release, the training materials and the operations handbook follow the Project plan. Clause B.5's 15 May 2027 (hosting ready, a Saturday) is not an obligation in the reading, so it is not on the calendar. The plan's hosting task carries it, on 13 May, the last working day before, and its row says both days.

**The two rhythms.** Clauses 6.2 and B.3 are both cited by the open issue "Two reporting rhythms". Rows that rely on them say so and link to it: "The contract gives two reporting rhythms (clauses 6.2 and B.3). This issue is still open." Nothing is chosen for the manager. Section 10.4 shows how it is decided.

**Rejected:**
- Letting the model turn due rules into dates.
- Confirming rules automatically.
- Moving dates off weekends.
- Storing computed dates, which go stale after a new reading or a plan change.
- Matching the 5.3 anchor by words. "Testing starts" could match the release deliverable or the testing task, and a wrong anchor would be quietly wrong.
- A calendar file export. Calendar integration is Phase 5. *(Changed from step 3d: Microsoft 365 calendar integration moves to step 3d, for meetings, as section 16 records.)*

## 5. When things are prepared

> **Where this now lives.** Items 1 to 3 (step 3a) stand, and so does item 5, which no new note redesigns. Item 4, reports, is superseded by step 3c: a sweep every 15 minutes queues a job for each report due in the project's own today, run as the manager who confirmed the rule, and preparing on open stays as the catch-up (`docs/reports-and-sponsor.md` section 12.9; `docs/prd.md` E27). The honest limit and the rejected background tick below are answered there for reports. From step 3e the Teams transcript is also fetched by a job after the meeting (`docs/prd.md` section 7).

Almodeer prepares work **when the manager or co-manager opens the project**, as people prompts and progress drafts do now. Opening the Overview or Contract dates runs one step that is safe to repeat. It runs as the person who opened, so the database checks it like any other request.

It does three things in 3a:
1. refreshes each rule's links to facts after a new reading;
2. composes the payment request for an acceptance the client gave in the app, which a client representative cannot do. A request the project manager cancelled is not composed again on opening: cancelling is their decision, and they draft a new one when they want it (section 6.4);
3. nothing else. Reminders, review windows and due dates are computed when read.

3b adds two more:

4. **Reports.** For each report rule, it takes each date whose reminder has started, that is no more than one step before today, and that is on or after the day the rule was confirmed. There is no catching up on older dates. It composes the report and, when Deputy is set up, asks Deputy for a summary. *(Superseded from step 3c by the sweep, with this step kept as the catch-up, `docs/reports-and-sponsor.md` section 12.9.)*
5. **Meetings.** For each meeting rule, it prepares the meeting brief within the reminder window, as "Prepare for a meeting" does.

Unique keys make two managers opening at once harmless: the second does nothing and starts nothing.

Each thing it prepares is held apart from the others: a payment request, a report or a slip decision that fails is undone by itself and logged, the rest are kept, and the next opening tries it again.

**An honest limit.** Nothing is drafted while nobody opens the project. Readiness counts a report as late from its due date, not from its draft, so a missed week still shows. `docs/status.md` will say this. *(Superseded for reports from step 3c: they are prepared without anyone opening the project, and a report counts as late from the day after its date, `docs/reports-and-sponsor.md` sections 12.9 and 17.)*

**Rejected:**
- A background tick. It would need a system user to write rows under RLS, and would spend model calls on projects nobody opens. *(Answered for reports in step 3c: the sweep runs in the existing job queue, each job as the manager who confirmed the rule, so no system user is needed, and Deputy is asked only for reports the communication plan schedules, `docs/reports-and-sponsor.md` section 12.9.)*
- Jobs scheduled for later, which go stale when a rule changes.
- `pg_cron`, an extension that would still need a system user.

## 6. Acceptance and payment paperwork (3a)

### 6.1 Delivery and acceptance

The task sheet of a milestone owed to a party gains **Delivery and acceptance**.

1. **Recording the delivery.** The manager or co-manager records:
   - **Delivered on:** a date they enter. From 3b it defaults to the day the delivering task was marked done;
   - **Review rule:** pre-set when there is exactly one active delivery rule (clause 7.1). Where none is confirmed and the contract gives one, the panel says so ("Clause 7.1 gives 10 working days from each delivery.") and opens it to confirm in the same place;
   - **Instalment:** the payment term this acceptance releases, pre-set when the words of exactly one name this milestone. The others can be picked instead. A share that another delivery releases isn't offered, and the panel says which one does. How long there is to pay ("45 days from each valid invoice") is no instalment, and isn't listed. One that was asked for by hand before says so, with its request's number and day, and can still be this delivery's payment: that request stands, and no other is drafted (`instalmentClaim` in `apps/server/src/living/payments.ts`, migration 0233).

   Code computes **Review ends**. For the demo that is Wednesday 24 March 2027.
2. **Asking the client in the app.** The project manager can tap **"Ask Qamar to answer in Almodeer"**. Until then, the client sees nothing.
3. **The client answers.** Salma Rahman sees it under **Waiting for your answer** on their Overview. They tap **Accept** or **List defects**, with a note. Their answer is recorded through a database function that checks that they represent the party the milestone is owed to. It records only their answer. It changes nothing in the plan and creates no document.
4. **Answers received outside the app.** The manager or co-manager can record an acceptance with its evidence (a letter, an email, a signed form, minutes or other), or defects with a note. When the work is delivered again, the new delivery replaces the one before it, which is kept with it for its Undo; the audit keeps the history.
5. **Counting a delivery as accepted.** Once the review has ended with no answer, the project manager sees "Qamar did not answer by 24 March 2027. Clause 7.3: 'the deliverable is deemed accepted'." **Record it** asks for the date, which must be after the review ended and no later than today. It needs the rule to link clause 7.3. Code never records it alone, and never picks the day.
6. **What was recorded by mistake** is taken back a step at a time (`acceptanceActions` in `packages/domain/src/acceptance.ts`; migration `0183`), each step once and by its version, from the task's "⋯" or, just after recording, by "Undo" beside "Delivered":
   - *A delivery made again* gives way to the one before it, which stands as it stood: its day, its review, whether the client was asked, the changes they asked for, in whose words and on which day. The manager or co-manager may, while nobody has answered the new one and the client wasn't asked about it. Only the last step is kept. A new delivery that a release gave isn't taken back here, since the release would still say it was delivered.
   - *A list of defects a manager recorded* is taken back, and the delivery waits for an answer again. What the client answered in Almodeer stays as given, and so does an acceptance, whoever recorded it.
   - *The whole delivery* goes only while it is the first and has no answer, and only by the project manager. **What a client told us doesn't go by one press,** so it is refused once they have answered in any round. An answer recorded by mistake is taken back first, and then nothing stands in the way.

   Every page reads the delivery as it stands, so Today, the client's page and "Since you last looked" go back to the one that stands now. A release is said to be accepted there only where the answer accepted it, and not where it asked for changes.

**After an acceptance:**
- the payment request is composed, at once when a manager recorded it, or on the manager's next visit when the client answered in the app;
- the milestone counts as done on every page, on the day it was delivered, and the Schedule stays the managers' own to edit. So until one of them marks it met it is one of the things that need them on Today, "An accepted milestone still open in the Schedule" «مَعلَم مقبول ما زال مفتوحًا في الجدول الزمني», with its name and the day it was accepted, or counts as accepted from. "Mark it met" «تسجيل تحققه» does it there, with Undo, which puts back what the Schedule held; "Not this week" puts it off; and the task's own panel offers the same. It never leads the page, since nothing waits on it. All my projects lists it, and opens the task (`acceptedStillOpen` of `acceptance.forProject`; the matter `accepted`).

An acceptance is frozen once its payment request is approved.

### 6.2 The payment request, composed by code

| Block | Content |
|---|---|
| Heading | "Payment request 1", the project, from our organisation to the client party |
| Milestone | Its name, with "Accepted on 10 March 2027 in Almodeer by Salma Rahman", or the evidence, or "Counted as accepted on {date} under clause 7.3" with the quote |
| Basis | The instalment's quote (8.2: "20% on acceptance of the solution design document") and the fee's quote (8.1) |
| Amount | Total fee SAR 4,800,000.00; instalment 20%; amount SAR 960,000.00; "Not included; the invoice adds it (clause 8.1)" |
| When it is due | The quote from 8.3. Before the invoice is received: "Due 45 days after Qamar receives the valid invoice". After: "Due by Saturday 24 April 2027 (not a working day)" |
| Signature | One block, for our organisation |

- **The amount** is computed in whole halalas with exact integer arithmetic: 480,000,000 halalas × 20% = 96,000,000 halalas. A percentage is kept to four decimal places, and rounding is half up to the smallest unit. A rounded amount says so.
- **A fixed amount** in the contract's currency is used as stated. When a term gives a percentage and an amount that disagree, both are shown with the sum each would ask for, and the project manager chooses. No request is drafted until then, and the co-manager reads whose choice it is.
- **VAT** is shown as the contract states it. No VAT figure is computed.
- **The due date.** Clause 8.3 runs from the client's receipt of a valid invoice. So the date counts from the day the project manager records that Qamar received the invoice. It uses calendar days unless the quote says working days. A non-working day is flagged, not moved.
- **The draft says plainly:** "This is a payment request, not a tax invoice. Issue the invoice from your finance system."
- **The database checks the amount again** when the project manager approves. It refuses the approval if the fee, the instalment or the amount no longer agree ("The amount no longer matches the contract. Compose it again.").

### 6.3 Payments not tied to an acceptance

The signature, Go-live and end-of-warranty instalments have no acceptance. The project manager opens the instalment under "When it happens" and taps **Prepare the payment request**. They enter the date the event happened, with a note of what happened. The note is for the managers: it stands beside the request on its page, and is in neither its title nor its content, so it reaches nobody the request or a report goes to (migration 0220). Every list calls the request by its share and what releases it, "10% of the fee: Signature", and the paper says what released it in the contract's words. The share paid on signature starts from the day the contract's own words say it was made ("is made on 1 December 2026", `packages/domain/src/agreementDay.ts`), which the project manager can change. The day the contract starts is never taken for it: where the contract gives both, the start is refused, and where it gives only the start, a person says that it was signed on that day too. Code never computes such a date: clause 4.4, for example, sets Go-live "no later than 31 August 2027", which is a deadline, not a day it happened.

### 6.4 Lifecycle

Draft → approved → sent (with the invoice receipt date, now or later) → paid on a date. Or cancelled.

**A day that was recorded can be corrected.** The project manager, who records the day the invoice arrived and the day it was paid, can undo either right after the press, where nothing had come after all. Later the page's menu gives it another day ("Correct the day it was paid"): one that has come, and for the payment none before the request was sent. The due date follows the invoice's day. The request itself stays sent, as it was. The audit log keeps the day it was, the day it is now, who changed it and when. Everything that counts from the day reads it as it stands now; a report or a closure pack that was given keeps what it said (`app.correct_payment_day`, migration 0232).

**An accepted delivery whose payment nothing asks for** (`unrequested` in `apps/server/src/living/payments.ts`) says why where a manager meets it: on the milestone's way to its acceptance, on its share in Contract, and on the page of a request that was cancelled. The request couldn't be drafted, the clause gives two sums, or the project manager cancelled the last one. The project manager chooses the sum or drafts a new one there, and it is a draft like any other. A term that was corrected since the delivery counts as it stands now, since they ask for it by hand and read it before they approve it; for the co-manager it waits. Today names the milestone for the project manager when code can't draft its request (`requestsToPrepare`), and opens it: in the list of what can wait, or in the dark tile when the milestone was just met. A request they cancelled isn't named there. In that tile "Prepare the payment request" opens the milestone's own draft, or its own panel where one is begun (`paymentOf` in `apps/app/src/today/manager/leading.ts`), and never another draft of the project: with nothing of its own left to prepare, the tile doesn't offer it. Its other button is "Read the acceptance" only where the client's acceptance is kept (`acceptanceOf`); a milestone met with nothing delivered, or whose delivery waits for its answer, has none, and the button is "Open the milestone".

**A draft names its own milestone.** It is tied to one delivery, and the database refuses to approve it for another. It keeps the milestone's name as it was when it was composed, so where the plan has renamed the milestone since, the draft's page says so beside that name (`renamed`) and offers the plan's. That changes the paper and its line in Documents, unless somebody typed that line. It doesn't hold the approval back: the client may know the milestone by the name that was there.

**A cancelled request for a day given by hand** is made again from its own page, with the day and the note as they were given, or from its share in Contract. Once another request stands for the same share, the cancelled one says so and leads to it. A share that a recorded delivery releases is no longer asked for by hand.

**Rejected:**
- Deputy drafting payment paperwork. It is all figures and quotes.
- Issuing invoices. Tax invoicing belongs to the finance system.
- A VAT rate entered by the manager. The contract gives none.
- A fee kind of fact. It would change the reading and its tested counts. The fee is quoted from clause 8.1 directly.
- The client's answer marking the milestone done. Only the milestone's owner or the manager may change the plan.

## 7. Documents that leave the project

> **Where this now lives.** The lifecycle and the approval fingerprint stand, built in step 3a. Change requests are outgoing documents from step 3b (`docs/spaces-and-registers.md` section 9), reports from step 3c (`docs/reports-and-sponsor.md` section 12.1, which widens the language to English, Arabic or both and adds the frozen list of recipients), and minutes from step 3e (`docs/meetings-and-minutes.md` section 12.7, which lets one set of minutes be addressed to more than one party and lets each attendee receive them in the app, `docs/prd.md` section 2.2, E38).

Payment requests (3a), and change requests, reports and minutes (3b), are **outgoing documents**. *(Superseded in part: change requests from step 3b, reports from step 3c and minutes from step 3e.)* They share one lifecycle and one page.

- **Statuses:** draft → approved → sent, or cancelled.
- **Who does what:**
  - the manager and co-manager edit drafts and "Compose again";
  - only the project manager approves, reopens an approved document as a draft, cancels, marks sent and records the outcome. Each is a database function that checks the role, the status and the version.
- **The approval matches the document.** Approving stores a fingerprint of exactly what was approved. Copy, export and "Mark as sent" are refused unless the latest approval's fingerprint equals the document's current one. A document is edited only as a draft, so an approved document that needs a change is reopened, changed and approved again.
- **The sources must still hold.** Approving and marking sent are refused with "A fact this relies on changed. Check it again." when a fact the document relies on has changed or gone.
- **Quotes are not stored in the document.** It refers to quotes by citation, and they are filled in when the document is shown or exported, under the reader's own access. The project manager's export carries the quotes, because sending it is their own act. A sponsor or client representative opening it in the app sees "Clause 8.1" without the words, and the note "The full text is in the copy Layla sent you."
- **Exports:** Word and PDF, in English or Arabic, with the plan export machinery. *(Reports add PowerPoint and both languages side by side from step 3c, `docs/reports-and-sponsor.md` section 12.7; minutes add both languages from step 3e.)* Two new blocks: label and value pairs, and signature blocks. Download links are signed for five minutes and checked again when used. The links for plans do not change.
- **A paper that was sent is the paper that was sent (decision E184, migration 0216).** The first file made of an approval, in one format and language, is kept and is given again from then on, byte for byte: a payment request, a change request and a request for word alike. So a request approved on 10 March and taken along to be sent reads the same in June, though the client has another name by then; that it was sent, and by when it is due since the invoice came, stand on its page. Opened and approved again, its earlier files go.
- **Names are not part of the fingerprint.** The names of the organisation, the project, the party it is addressed to and the people who approved and sent it are read when the document is shown, and when the first file is made of its approval, which then keeps them. They say who the parties are, not what is asked of them: renaming a party changes how it is written, never the amount, the basis, the quotes or the dates the approval covers.
- **Marking sent** records the date and who may read it in the app:
  - the party it is addressed to;
  - the team, the sponsor or observers, when the project manager ticks them.

**Sent** in Documents lists, for everyone who is not a manager, the sent documents they may read. A guest sees those addressed to their organisation, read-only.

## 8. Scope guard and change requests (3b)

> **Where this now lives: step 3b**, `docs/spaces-and-registers.md` section 9, which reuses this section and supersedes it where they differ. Superseded here: "Check a client request" on Decisions, because requests are recorded on Plan → Scope and quality → Changes and each has its own page that holds its decision; and the rejected separate change request table, because a `change_request` row now holds each request, so the change log can list requests that have no outgoing document.

### 8.1 The flow

1. **Recording the request.** "Check a client request" is in the command palette and on Decisions, for the manager and co-manager. *(Superseded: on Plan → Scope and quality → Changes, not on Decisions.)* The sheet asks for:
   - the request, pasted as received (up to 4,000 characters);
   - the day it was received (today by default);
   - who it is from (optional).

   A request is not filed as a document. The reading reads every parsed document, so a request filed as one would be read as part of the contract.
2. **The assessment date.** When a rule from a clause runs from a client request (10.1 in the demo), code computes the date: 24 March 2027 for a request received on 10 March. Otherwise the request shows "No response time in the contract", and the manager enters a date.
3. **The check.** A request decision opens with three options from code. When Deputy is set up, it is asked to check the request (section 12).
4. **The decision page shows** *(superseded: the request's own page, which holds its decision)*:
   - the request, quoted;
   - **What the contract says about scope:** the confirmed scope facts with their quotes;
   - Deputy's reading, in orange: "Deputy reads this as a change", with the clauses it relies on quoted word for word, its reason in at most two sentences, and the clauses on how changes are agreed;
   - the options.
5. **Deciding.** Only the project manager decides, with a reason. The co-manager can record the request, ask Deputy and prepare the options.
6. **A change.** Choosing "Treat it as a change" composes the change request in the same step.

### 8.2 The options, worded by code

| Option | Consequence |
|---|---|
| Treat it as in scope | "The work is done under the contract, with no change to the fee or the dates." |
| Treat it as a change | "Almodeer drafts a change request for you to complete and approve." Then the approved scope plan's text on how changes are agreed, labelled "From our scope plan" |
| Ask the client first | "The request waits for the client's answer. Nothing is agreed yet." |

Deputy's reading marks one option "Deputy reads it this way". The project manager may choose any option. When the client answers an "Ask the client first", **Decide again** opens a new decision that replaces the first.

**Two figures, side by side.** The demo's scope plan says changes are assessed in five working days. Clause 10.1 says "ten (10) working days". Both are shown with their sources, and nothing reconciles them. The assessment date uses the rule the manager confirmed from the clause.

### 8.3 The change request

| Block | Content |
|---|---|
| Heading | "Change request 1", the project, from our organisation to the client party |
| The request | From whom, received on what day, and the request quoted |
| Why it is a change | The project manager's reason, and the clauses Deputy relied on, with their numbers, where it read the request as a change too. Decided against its reading, the paper has the reason and none of the reading: its clauses speak for the other answer |
| The change | Deputy's checked summary where it read a change, or else the request; the manager can edit it |
| Effect on scope, dates and fee | Three fields the project manager types. **All three are required before approval.** A fee figure is formatted, never computed. |
| How changes are agreed | The procedure quotes (10.1, 10.2), when Deputy cited them; else the scope plan's text, labelled; else nothing |
| Signatures | One block for our organisation and one for the client |

Lifecycle: draft → approved → sent → signed, declined or withdrawn. Updating the plan after signature is the project manager's own edit.

**What a signed change leaves to do** (migration 0222). Signing changes nothing in the project by itself, so the request's page then lists what is left, from the paper's own three effects and in its words: the contract's date, the fee and the work. An effect that says in so many words that there is none ("None.", "No change") isn't asked for (`changeLeft`, `packages/domain/src/decisions.ts`). Each has one press, which opens the form where the project keeps that fact, with the change's words over it: the date with the project's dates (an agreed change, section 12 of `docs/ui/pages/sheets-states.md`, with the day filled in where the words name one whole date; who agreed for the client isn't on the paper, and is asked), the fee with the contract's terms, and the work as a task in the Schedule, or an item of the backlog where the work runs in sprints. What is saved there marks the part done in the same transaction. Each can also be marked done, or set aside, and taken back. Until then Today has it as a matter of the project manager's. A change that was signed before this was kept asks for nothing: nobody can say any more what was done for it.

### 8.4 The demo

| Request | Deputy's fixture reads it as | Clauses quoted |
|---|---|---|
| "Please train 60 of our staff as trainers before go-live." | A change | 2.3 "train up to forty (40) Client staff as trainers before Go-live"; 2.4 "is outside the scope of this Agreement and may be added only through clause 10"; procedure 10.1 "Either party may request a change in writing" and 10.2 "No change is binding until both parties have signed a change order" |
| "Connect the portal to our pharmacy stock system so patients can see if a medicine is available." | Unclear | 2.2 "through the interfaces listed in Annex A"; 1.1 "described in Annex A". Annex A is missing. |
| "Patients should be able to request prescription renewals from the app." | In scope | 2.1 "prescription renewal requests" |

**Without Deputy,** the request still gets the scope facts with their quotes, the three options, the decision with its reason, and the change request.

**Rejected:**
- A separate change request table. The classification is a decision and the paper is an outgoing document. *(Superseded in step 3b: see the line at the top of this section.)*
- Deputy drafting the change request. Every part of it is a quote, the manager's words or the manager's figures.
- Classifying without the project manager.

## 9. The communication plan drafts reports and minutes (3b)

> **Where this now lives.** Reports are built in step 3c and minutes in step 3e. Section 9.1 is reused and widened by `docs/reports-and-sponsor.md` section 12.9. The client progress report keeps the sections of 9.2 (same file, sections 12.2 and 12.3). Section 9.3 is widened by the same file's section 14, which applies where they differ. Sections 9.4 and 9.5 are reused by `docs/meetings-and-minutes.md` sections 10.2 and 12, which supersede them where they differ. The rejected "Minutes from uploaded files" is superseded: step 3e accepts a Teams transcript file (VTT), stored as a transcript and never as a source document (`docs/prd.md` section 7).

### 9.1 Scheduling the plan's rows

Each row of the approved communication plan has **Schedule this row**. It opens the rule sheet already filled in:

| Field | Filled from |
|---|---|
| Kind | A meeting when the row's channel or name says meeting or committee («اجتماع», «لجنة»); otherwise a report. The manager can change it. |
| For whom | The party whose name the audience names |
| How often | The row's frequency, read by the grammar of section 4.3 |
| Prepared by | The person the row names |
| First date | **Required**, typed by the manager |
| Reminder | Five working days, or what the manager sets |
| Language | The project's language |

When the row cites an obligation that already has a rule, the two become one rule. The demo's progress report row and clause 6.2 share the rule Layla confirmed in 3a.

A row can be kept off the calendar, such as the daily stand-up, or the breach notice that applies only when it happens. When the plan is approved again without the row, its rule says "This row is no longer in the approved communication plan", and the manager can stop it.

### 9.2 What a report holds, composed by code

1. **Heading:** the project, the party it is for, the period, who prepared it, the language.
2. **Milestones:** those finished in the period, by the day each was marked done, and the next two open milestones owed to that party, each with its due date and planned date.
3. **What we owe you:** open commitments owed to that party, and our contract duties dated in the next two periods. They are shown by name and clause number, never with quotes.
4. **What we need from you:** open commitments that party's people own, and their contract duties in the same window, overdue first.
5. **Decisions and changes in the period:** change requests sent, signed or declined, and decisions from minutes of meetings with that party. For a report to our own side, every decision made in the period.

Each line is numbered E1… for Deputy. While the report is a draft, "Compose again" brings the lines up to date. Deputy's summary then offers "Draft again", because the lines it cited have changed.

### 9.3 Deputy's part

> Widened in step 3c by `docs/reports-and-sponsor.md` section 14.

Deputy adds a summary and up to four points. Each must cite E lines, and each number and date in them must appear in the lines it cites. Deputy writes impersonally: no "I", no signature, never as the project manager. Without Deputy, the report is the code sections, and the manager can add a summary.

### 9.4 Minutes from the project manager's notes

> Reused in step 3e by `docs/meetings-and-minutes.md` sections 10.2 and 12.

The meeting brief gains a **Minutes** block, for the manager and co-manager *(superseded: from step 3e the Minutes block is on the meeting page, and the notes field also stays on the meeting brief, `docs/meetings-and-minutes.md` sections 3 and 10.2)*:
- the attendees, picked from the people on the project;
- a notes field that saves as the manager types;
- **Draft the minutes**, or **Write the minutes** when Deputy is not set up.

The notes stay on the brief, which only managers can read. The minutes hold only what is approved, so raw notes never reach anyone else.

Deputy returns a summary, decisions with their reasons, and actions with an owner, each citing the note lines. *(Widened in step 3e: commitments in place of actions, and open questions and risks, each citing note lines or transcript moments, `docs/meetings-and-minutes.md` section 12.1.)* An action's due date is taken by code, never by Deputy: only when the cited note lines contain exactly one date, and that date includes its year. A note that says "by Sunday" or "14 March" gives no due date, and the manager can add one.

### 9.5 Approving minutes

> Reused in step 3e by `docs/meetings-and-minutes.md` sections 12.4 and 12.5, which supersede the action rules below.

The project manager approves. In the same step:
- each decision joins the log as decided on the meeting day, with the attendees as the people involved, and its reason, or "Recorded in the minutes of {date}";
- each action ticked **Add as a task** becomes a plan task, named for the action, assigned to its owner, from today to its due date (or for one day), with the note "From the minutes of {date}". An action with an owner is ticked by default. *(Superseded in step 3e: actions are commitments; one is ticked by default only when it has an owner and a due date, and a due date is needed before it can be ticked, so there is no "or for one day"; it is planned from the approval day to its due date, `docs/meetings-and-minutes.md` sections 12.4 and 12.5.)*

**Rejected:**
- Reports written wholly by the model. The facts in a report are data, and code states them better.
- A blank template, which means typing progress from nothing.
- Minutes from uploaded files, which would be read as part of the contract. *(Superseded in step 3e: an uploaded Teams transcript file is stored as a transcript, never as a source document, `docs/meetings-and-minutes.md` section 10.3.)*

## 10. Decisions: the log, support and follow-up (3b)

> **Where this now lives: step 3b**, `docs/spaces-and-registers.md` section 10, which reuses this section and supersedes it where they differ. Superseded here: the Decisions page, because every decision is on Run → Decisions; the slip row, which now opens the slip decision's page; and decisions from approved minutes, with the "From minutes" row of 10.6, which come with step 3e (`docs/meetings-and-minutes.md` section 12.5).

### 10.1 What a decision holds

- the question and its context;
- optionally a task, and the people involved;
- a "decide by" date, set by the manager, or the assessment date for a request;
- options, each with consequences and the sources they cite;
- Deputy's reading, for requests only;
- once decided: the option chosen, **the reason (required)**, who agreed, who decided and on which day, and a date to look back on;
- later: how it turned out (as expected, better, worse or mixed), with a note;
- the decision it replaces, if any.

An open decision can be deleted, and the deletion is audited. A decided decision is frozen: only its outcome and its look-back date can change. A later decision can replace it.

### 10.2 Kinds

| Kind | Started by | Options |
|---|---|---|
| **General** | "Record a decision", or "Decide this issue" on an open issue from the reading | The manager's own, and Deputy's on request |
| **Request** | A client request (section 8) | The three of section 8.2 |
| **Slip** | An owner says a commitment will miss. The Phase 2 row now opens Decisions *(superseded: it opens the slip decision's page)*. | Move the date (the manager types it), change the plan, or accept the slip. Each shows, from code, how many commitments wait on it, whether it is on the critical path, and its contract deadline and clause. Today says who said so and when, and asks no more once it is decided, until its owner says so again. The decision then leads to the work: "Move it to 18 March" opens the task at that day with what it does to go-live, and "Change the plan" opens its row in the Schedule; nothing in the Schedule moves until the manager saves it. A day off given as the new date is named as it is given. |

Decisions from approved minutes are general decisions. *(Built in step 3e, `docs/meetings-and-minutes.md` section 12.5.)*

### 10.3 Options from code, Deputy and the manager

Each option records where it came from: code, Deputy or the manager.

**Ask Deputy for options** gives two to four options with consequences, and up to three questions worth asking first. Deputy's options sit beside the others on the same neutral card, marked with Deputy's mark (the orange stone) and "Suggested by Deputy". *(Corrected in step 3b: they were to sit in orange, but the redesign keeps orange for the one main action and the current place.)*
- **No option is recommended.** The answer has no field for a recommendation.
- **An option is dropped** when it uses words that judge: "recommend", "you should", "best option", «نوصي», «الأفضل», «ننصح». Words such as "accepted" or "approved" are allowed only when the evidence it cites already says so.

### 10.4 Issues decided with options worded by code

"Decide this issue" on an open contradiction or ambiguity composes options from what code can read in the issue's quotes.

- **Two rhythms** (6.2 every two weeks, B.3 monthly). Each option cites both clauses:
  - "Keep both: a written report every two weeks (clause 6.2) and progress to the steering committee each month (B.3)." Consequence: "Two report schedules to keep."
  - "One report every two weeks." Consequence: "Clause B.3 asks for monthly progress to the steering committee. Using the two-weekly report for it means asking Qamar to agree."
  - "One report each month." Consequence: "Clause 6.2 asks for a report every two weeks. Sending one monthly means asking Qamar to agree."
- **Two dates** (4.3 on 15 June 2027, B.2 on 22 June 2027): work to 15 June; work to 22 June; ask the client to confirm in writing.

After deciding, **Settle the issue with this decision** fills in the issue's resolution in the reading review for the manager to confirm. Code does not settle it alone.

### 10.5 Deciding

Only the project manager decides, through one database function. It checks the version and the option, requires a reason of 1 to 2,000 characters, and records who agreed and the look-back date. It also keeps a snapshot of the evidence: the facts the options cite, the contract dates and the task dates.

### 10.6 After the decision

**What happened since,** composed by code when read:

| Kind | What is shown |
|---|---|
| A change | The change request's status and dates |
| A slip | The task's progress and finish against the new date |
| From minutes (step 3e) | The tasks the minutes created, and their progress |
| With a task | That task's progress |

**What has changed since you decided** «ما تغيّر منذ قرارك» compares the snapshot with today, for example:
- a fact that changed or is gone after a new reading;
- a contract date that moved;
- a task finish that moved.

It says what changed, not what to do.

**Looking back.** A decided decision whose look-back date has come and that has no outcome is listed under "Decisions to look back on". A slip's look-back date defaults to the day after its new date. The manager picks the outcome and adds a note. The decision then shows **How it turned out** «ما آل إليه».

The meeting brief's open decisions gain open decisions as a fourth source, after issues and will-miss commitments.

**Rejected:**
- A free-text log, from which nothing can be learned.
- Deputy recommending an option.
- Editing a decided decision.
- Moving the issues' resolutions here. They stay in the reading review.

## 11. Project memory (3b)

> **Where this now lives: step 3b**, `docs/spaces-and-registers.md` section 11, which reuses this section. It adds register entries and stakeholders to what is searched; reports join in step 3c and minutes in step 3e.

Memory is full-text search in Postgres, reached from the command palette, including the search button in the phone header.

- **Arabic is folded by our own functions:**
  - hamza forms become alif;
  - alif maqsura becomes ya, and ta marbuta becomes ha;
  - diacritics and tatweel are removed;
  - Arabic-Indic digits become Western digits.

  A light stemmer then strips one common prefix (و، ال، بال، لل…) and one common suffix (ات، ون، ين…) when at least three letters remain. English uses Postgres's English stemming.
- **Postgres's own Arabic stemmer is not used.** It was checked on our database: it turns «بيانات» into «يانا» and «البيانات» into «بيان», so the same word in its common forms would not match.
- **What is searched:**
  - passages;
  - decisions: the question, the context, the request, the choice, the reason, the outcome;
  - outgoing documents;
  - task comments;
  - issues from the reading.
- **Access.** Each search runs as the person searching, so the database filters every result. Passages follow document sharing; issues, requests and change and payment requests reach managers only; reports and minutes reach those they were shared with.
- **Results** come five to a group, with "Show more", and a snippet around the words found.

**Limits, stated in `docs/status.md`.** Broken plurals such as «مواعيد» and «موعد» do not share a stem. Prefix search finds most other forms.

**Rejected:**
- `pg_trgm` and `unaccent`, which do not handle Arabic word forms and are extensions.
- Embeddings, which need an outside service and cannot show why something matched.
- A question-and-answer chat over memory, whose answers could not be checked as citations are.

## 12. What Deputy does

> **Where this now lives.** "3b adds four" is superseded. Step 3b adds `draft_registers` and keeps `check_request` and `decision_options` (`docs/spaces-and-registers.md` section 15). `draft_report` moves to step 3c, widened (`docs/reports-and-sponsor.md` section 14). `draft_minutes` moves to step 3e, widened to transcripts (`docs/meetings-and-minutes.md` section 14). Section 12.1, What Deputy did, stays in step 3a.

3a adds no Deputy task. 3b adds four, and reuses the Phase 2 brief topic for scheduled meetings. *(Superseded: see the line above.)*

| Task | Input | Output | Checked by code | Without Deputy |
|---|---|---|---|---|
| `check_request` | The latest reading's passages, numbered P1… in the same order as the reading, so the cached part is reused; the request, fenced as data; the confirmed scope facts, numbered S1… | A reading (in scope, a change, unclear); a reason; the clauses it relies on and the clauses on agreeing changes, each a passage and a quote; a summary of the change | Each quote is word for word in its passage. At least one clause, or nothing is shown. Numbers and dates in the reason and summary appear in the request, the quotes or the clause numbers. At most two sentences. No judging words, no first person. A failing part is dropped. | The scope facts with quotes and the three options |
| `decision_options` | The question and context, fenced; facts F…, issues G…, answers A…; contract dates C… computed by code; tasks T…; earlier decisions D…; the options already listed | Two to four options, each with a reason and consequences that cite references; up to three questions | References exist. Numbers and dates appear in what is cited. A consequence without a reference is dropped, and an option left with none is dropped. Judging words drop the option. Fewer than two options and nothing is shown. | Options from code (requests, slips, issues) or the manager's own |
| `draft_report` | The report's lines E…, the party, the period, the language | A summary and up to four points, each citing E lines | References exist. Numbers and dates appear in the cited lines. Words like "accepted" only when a cited line says so. Impersonal. | The code sections |
| `draft_minutes` | The notes, numbered N1… by line; the people, T…; the meeting day, the party, the language | A summary; decisions with reasons; actions with an owner | References exist. Numbers and dates appear in the cited notes. The owner exists. The due date is taken by code from the notes. | The manager fills in the same fields |
| `brief_topic` (Phase 2) | Unchanged, for briefs prepared from a meeting rule | Unchanged | Unchanged | The Phase 2 rule |

**Common to all four:**
- Answers have no number or date fields.
- Each task runs as a background job, as the person who asked, and records usage and outcome only, never the text sent or received.
- A part that fails a check is dropped, and the screen says how many were dropped.
- In end-to-end tests the answers come from hand-written fixtures, labelled as such wherever they appear.

### 12.1 What Deputy did

Every Deputy job writes one row to an append-only log, in the same step that stores its result:
- the task, and what it was about;
- who asked;
- the model and prompt version;
- a fingerprint of the input, which proves what was sent without keeping it;
- the outcome, how much was kept and how much dropped, and the token counts;
- the project's Deputy authority setting at that moment.

For the 3b tasks the log also keeps the checked answer as it was shown, with citations as passage ids and offsets, never as quote text.

The jobs that already exist write to it too: reading the documents, drafting and challenging plans, the kickoff drafts, progress drafts and meeting topics. Events record what became of an answer: approved, rejected, or replaced by a later answer.

**What Deputy did** «ما أنجزه النائب», in the Deputy panel, lists the latest 50. Each shows the task in words ("Checked a client request"), a link to what it was about, the date, "4 of its 5 lines kept", what became of it, and the mark "Demo" for answers written by hand. Several of one kind on one day stand in one row that opens ("Second opinions, 4"). It shows no prompt text and no scores.

**Deputy's authority** (suggest, act after approval, act alone on routine internal items) is recorded with each action, but the setting is not shown yet. Nothing in Phase 3 acts on its own: every answer waits for the manager. The setting arrives with the first action that does something, in Phase 5.

## 13. Who sees what

> **Where this now lives.** The 3a rows stand. The rows marked 3b are superseded by `docs/spaces-and-registers.md` section 16 for step 3b, `docs/reports-and-sponsor.md` section 15 for reports, and `docs/meetings-and-minutes.md` section 15 for minutes and meeting notes. From step 3c the sponsor also approves, decides and comments on what is addressed to them (`docs/architecture.md` section 4.1).

| | Project manager | Co-manager | Team member | Sponsor | Client representative | Vendor representative | Observer | Owner, admin, portfolio lead without a project role |
|---|---|---|---|---|---|---|---|---|
| About the contract | Confirms | Reads | – | – | – | – | – | – |
| Contract dates, rules and marks | All | All | – | – | – | – | – | – |
| The reading's facts, issues and quotes | All | All | – | – | – | – | – | – |
| Delivery and acceptance | All; asks the client; counts as accepted | Records deliveries and answers | – | – | Deliveries they were asked about; accepts or lists defects | – | – | – |
| Payment requests | All; approves and sends | Drafts | When shared | When shared | Sent to their party | – | When shared | – |
| Change requests (3b) | All; approves and sends | Drafts | When shared | When shared | Sent to their party | – | When shared | – |
| Reports and minutes (3b) | All; approves and sends | Drafts | When shared | When shared | Sent to their party | Sent to their party | When shared | – |
| Client requests (3b) | All; decides | Records; asks Deputy | – | – | – | – | – | – |
| Other decisions (3b) | All; decides | Prepares; records outcomes | Those involving them, read-only | Those involving them, read-only | – | – | – | – |
| Meeting notes (3b) | All | All | – | – | – | – | – | – |
| Memory results (3b) | What they may read | Same | Same | Same | Same | Same | Same | – |
| What Deputy did | All | All | Their own | Their own | – | – | – | – |
| Readiness | As now | As now | As now | As now | – | – | As now | As now |

All of this is enforced by RLS and tested for every role.
- Documents keep their own sharing. A team member, sponsor or guest reads a contract passage only where that document is shared with them, as now.
- A quote inside an outgoing document is shown only to the manager and co-manager. Everyone else sees the clause number.
- Team members and sponsors see no calendar rows, because the rows carry fact titles and clause numbers from the reading.
- No one outside the project roles reads decisions, requests or drafts. The portfolio lead's count of open decisions arrives with the portfolio view in Phase 5.

## 14. Readiness that becomes automatic

> **Where this now lives.** The 3a keys stand. Decisions recorded, changes handled and requests checked become automatic in step 3b (`docs/spaces-and-registers.md` section 17), and reports going out on schedule in step 3c (`docs/reports-and-sponsor.md` section 17), where a report counts as late from the day after its date. Superseded here: "risks reviewed" is checked automatically from step 3b, so the test this section moved to it moves again, to "Early warning on slipping commitments"; and from step 3b one rule Almodeer chose, which cells of the risk map need attention, decides which risks the top-risks key reads (`docs/spaces-and-registers.md` sections 6.2 and 17).

Readiness keeps one database function that returns counts only, so the people who see readiness learn no content. A mark of "not applying" still wins over a check, and a ready mark already saved on these keys stops counting once the key is checked, as for every checked key.

| Key | Gate | Ready when | Otherwise |
|---|---|---|---|
| Acceptance evidence for every deliverable | 3a | At least one delivery is recorded, and every recorded delivery is accepted or counted as accepted | How many are waiting for an answer, or none recorded yet |
| Final payments claimed | 3a | Every acceptance with an instalment, and every payment event entered, has its payment request sent | How many are not yet sent |
| Decisions recorded with their reasons | 3b | At least one decision is decided, and no open decision is past its "decide by" date | How many are past their date, or none decided yet |
| Reports going out on schedule | 3b; now step 3c | A report schedule exists, every report due since it was confirmed has been sent, and the latest was sent by its date | How many are unsent, or the latest went late, or no schedule yet |
| Changes handled as changes | 3b | Every request decided as a change has its change request sent | How many are not yet sent |
| Requests checked against the contract | 3b | No request is open past its assessment date, and every open request has one | How many are late, and how many have no date |

There are no thresholds that Almodeer chose. Every date comes from a clause, a schedule or the manager. *(Superseded in part from step 3b: see the line at the top of this section.)*

**Still marked by the manager:** commitments tracked, early warning, risks reviewed, handover and lessons. *(Superseded: risks reviewed is checked from step 3b.)*

**Tests that change with 3b:** two tests marked "Decisions recorded with their reasons" ready by hand, which the server refuses from step 3b, because the key is checked from the decision log.
- `apps/e2e/tests/startup.spec.ts`, in "readiness follows the approved plans", marks "Commitments tracked with honest confidence" instead, and reads the decision log's line for the decided design review.
- `packages/domain/src/plans.test.ts`, in "leaves what Almodeer cannot see to the manager", moves to the monitoring stage and marks "Early warning on slipping commitments", which stays the manager's mark. It does not mark "Risks reviewed on their dates", which this section first chose: that key is checked from step 3b (`docs/spaces-and-registers.md` section 17).

## 15. Demo data and journeys

> **Where this now lives.** J1 to J3 stand, in step 3a. The 3b journeys move: J4 becomes R6, J7 becomes R7, J8 becomes R8 and J9 becomes R11, in step 3b (`docs/spaces-and-registers.md` section 18.3), with the privacy of reports and minutes tested in steps 3c and 3e; J5 moves to step 3c (`docs/reports-and-sponsor.md` section 18.3); J6 becomes N1, on the meeting page, in step 3e (`docs/meetings-and-minutes.md` section 16.3). The seeded decision stays (`docs/spaces-and-registers.md` section 10).

**The seed** changes in two ways:
1. One decided decision, in 3b: "How do we run the client's design review?"
   - for the task "Client review of the design", involving Layla Haddad and Yousef Karim;
   - two options: "One review workshop with the client" and "Written comments on each section";
   - decided by Layla on 24 February 2027 for "One review workshop with the client", with the reason "A workshop gathers all comments in one sitting, inside the ten working days clause 7.1 allows.";
   - to look back on, on 10 March 2027.
2. Nothing else. The seed confirms no contract content. The reading exists only after the fixture runs, and rules, contract basics, deliveries and requests are created in the journeys, or by test helpers through the same API.

The clause references in the plan's task notes were already corrected. The hosting question is not seeded as decided, because the reading's open question asks whether Qamar has approved Bayan Hosting in writing.

**Journeys** (gate 3a in `apps/e2e/tests/living.spec.ts`. Files in a Playwright project run in name order, which would put it before the reading and the plan set it builds on, so it is a second project also named journeys, listed after the first; `--project=journeys` runs both, in that order):

| Journey | Gate | What it proves |
|---|---|---|
| J1, contract dates | 3a | Layla confirms the contract basics and each proposed rule, picks User acceptance testing for 5.3, adds 10.1 from the clause, and types the first dates for 6.2 and B.3. The release shows both dates; 5.3 shows 24 May 2027; 5.1, 5.2 and 4.2 sit under Earlier, and Layla marks 5.1 and 5.2 done; the breach notice is under When it happens and confidentiality under Always applies; the 11 March report is under Coming up. The reading journey settled the two issues; J1 reopens them so the rules show both dates and the two rhythms notice, and ends by settling them again, so the release then shows 15 June 2027 alone. A later journey that needs an issue open, such as J5 or J7 in gate 3b, reopens it first. |
| J2, acceptance to payment | 3a | Layla marks the design document done and records its delivery on m2 on 10 March; the review ends on 24 March. They ask Qamar to answer, and Salma accepts. Layla's next visit composes Payment request 1 for SAR 960,000.00; they approve it, download Word and PDF in both languages, and mark it sent with the invoice received on 10 March; it is due on Saturday 24 April 2027, flagged, and on the calendar. Salma sees it under Sent. |
| J3, privacy for 3a | 3a | Hana changes a rule, stops one and confirms a new one in its place, records the kick-off's delivery and edits a draft request, but sees no Approve, Mark as sent, Ask Qamar, Record it or Keep off the calendar, and a direct call is refused. Layla counts the silent kick-off review as accepted, on a day they enter. Yousef and Omar see no Contract dates. Rami sees no acceptance and no payment request. |
| A delivery made again, undone (6.1, item 6) | 3a | Before Hana records the kick-off's delivery, Layla records it on 17 January and presses Undo; the answer comes only after the project's news has had the page read again, and what went is said all the same. They record it again, with the changes Qamar asked for on 24 January, and then a new delivery on 7 February by mistake. Undo beside "Delivered" brings the first one back with its day and what was asked for, and it stands so when the task is opened again. No removal is offered while the answer stands: Layla takes back the answer by its name, then removes the delivery, and the kick-off is as it was. |
| J4, request to signed change | 3b | Hana records the training request; Deputy's fixture reads it as a change, quoting 2.3 and 2.4; the assessment date is 24 March 2027. Layla decides "change" with a reason, enters the three effects, approves, exports, marks sent, then signed. The pharmacy request reads as unclear and is logged as "Ask the client first"; the renewals request reads as in scope. |
| J5, report on schedule | 3b; now step 3c | Layla schedules the progress report row, which joins the 6.2 rule. The two rhythms notice shows. The 11 March report is drafted with Deputy's summary; Hana edits it; Layla approves and marks it sent, shared with the team. Yousef sees it under For you, and Salma under Sent. |
| J6, minutes to decisions and tasks | 3b; now step 3e | Layla prepares a brief for a sponsor meeting today, picks the attendees and types the notes. The minutes have one decision and two actions; the action whose note gives 14 March 2027 has that due date, the other has none. They approve with one action as a task. The decision is in the log, the task is in the plan, and Omar sees the minutes. |
| J7, options and looking back | 3b | Layla records how the seeded decision turned out. They decide the two rhythms from the three code options. They record the hosting decision, ask Deputy for options (three, with consequences, and the question about written approval) and decide. Yousef, who is involved, sees it; Rami does not. A will-miss check-in becomes a slip decision. |
| J8, memory | 3b | "Annex" finds the passages and the issue for Layla. An Arabic decision is found with «الاشعار», typed without the hamza, and «الاستضافه». Yousef finds no issues and no change requests; Rami finds no decisions. |
| J9, privacy for 3b | 3b | Hana sees no Decide, Approve or Mark as sent, and direct calls are refused. Salma and Rami see no Decisions page and no requests; their calls return nothing. Salma reads the sent change request without clause text. |

The demo still shows 33 facts to review.

## 16. What is left out, and why

> **Where this now lives.** Five rows below change with the additions, as the table of rules that change in `docs/prd.md` section 7 sets out, and are marked: sending (the Teams invitation, step 3d), the background tick (the report sweep, step 3c), a sponsor approving in the app (step 3c), risk review dates (step 3b) and calendar integration (step 3d, for meetings, with no month grid and no calendar file export; its one calendar-like view is the two-week strip of meetings on Run → Meetings, `docs/meetings-and-minutes.md` section 3.1). Client views also grow: from step 3d client and vendor representatives propose meetings and answer the times offered (`docs/meetings-and-minutes.md` section 4.2). The honest limit "Nothing is drafted while nobody opens the project" no longer holds for reports from step 3c, or for the Teams transcript, fetched by a job after the meeting from step 3e.

| Left out | Why |
|---|---|
| Sending email, or any other channel | Owner decision 15 puts integrations in Phase 5. *(Changed from step 3d: Microsoft 365 sends the Teams invitation when Almodeer creates the event after the proposer confirms; email and chat stay in Phase 5.)* |
| A background tick and push notifications | Work is prepared on open (section 5). A tick needs a system user; notifications need the store apps. *(Changed for reports from step 3c: a sweep in the job queue prepares them, each job as the manager who confirmed the rule. Push notifications still need the store apps.)* |
| The Deputy authority setting | Nothing in Phase 3 acts on its own |
| A sponsor approving in the app, and the co-manager approving for the project manager | The PRD allows approval to be delegated. Until a delegation exists, approval stays with the project manager. *(Changed from step 3c: the sponsor approves, decides and comments on what is addressed to them; approving a document that leaves the project stays the project manager's. The co-manager still does not approve for the project manager.)* |
| Client views beyond acceptance and sent documents | The client sees what reaches them. Guest workflows such as answering a change request in the app need an agreed process first. *(Changed from step 3d: client representatives also propose meetings and answer the times offered.)* |
| Recording other events, such as a data breach | Listed under When it happens with their rule, so the duty is visible |
| Risk review dates | The risk register holds no dates yet; "Risks reviewed" stays a manager's mark. *(Changed in step 3b: each risk in the live register has a review date, and readiness checks it.)* |
| A calendar grid and calendar file export | Calendar integration is Phase 5. *(Changed from step 3d: Microsoft 365 calendar integration moves to step 3d, for meetings. Step 3d draws the two-week strip of meetings on Run → Meetings (`docs/meetings-and-minutes.md` section 3.1). There is still no month grid, no calendar to browse beyond those two weeks or to edit, and no calendar file export; a booked meeting is moved or cancelled in Outlook.)* |
| A memory chat | Not in the brief, and its answers could not be checked |
| Deputy drafting change or payment requests | Every part is a quote, a figure or the manager's words |
| New kinds of fact in the reading | The reading and its 33 tested facts stay as they are |
| A scored evaluation of request checking | It needs recordings from the live model. It will be added when the key exists, as for the Phase 1b and Phase 2 tasks |
| Approving or deciding while offline | Both need the server. The offline copy shows what was last read |

**Honest limits, for `docs/status.md`:**
- Nothing is drafted while nobody opens the project. *(No longer true for reports from step 3c, or for the Teams transcript from step 3e.)*
- Working days follow the plan's calendar, and the demo has no holidays entered. 10 March 2027 falls in the expected Eid al-Fitr period, which the demo calendar does not hold.
- The light stemmer misses broken plurals.
- Our organisation is assumed to be the supplier, as in Phase 2. A project manager on the client's side would need the sides swapped.
- Milestone m2 is due on 7 March 2027 and accepted on 10 March. It shows as late, which is correct.
