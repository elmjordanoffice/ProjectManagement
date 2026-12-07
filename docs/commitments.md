# Commitments and daily use (Phase 2)

`docs/prd.md` section 7 sets the goal: a PM can run a week of the demo project from Today alone; a team member can update every commitment they own in under a minute; people prompts are proven private by tests. The interface says **commitment** for what the brief calls a promise (owner request, 6 December 2026).

## 1. What a commitment is, and where it comes from

A commitment is something one person owes others, by a date, with how sure they are and where it came from. Almodeer builds them from what the project already holds, so nobody types a commitment twice.

- **The Project plan.** Every task that is not a summary and has someone assigned is a commitment.
  - **Owner:** the people assigned to the task. A task can be assigned to someone outside the team, such as the client's director or the hosting company's account manager, because they are people on the project.
  - **Waiting on it:** the people assigned to the unfinished tasks that wait for it. A task waits for another through a finish-to-start or start-to-start link, which is the same rule My tasks uses for "waiting". A task can also be **owed to** a party outside the team: the client, for the contract's milestones. The manager sets this in the task sheet. When no unfinished task is linked after it and nothing is owed outside, the project manager is waiting on it, because the plan is theirs.
  - **Due:** the contract's deadline when the task has one. Otherwise it is the finish in the saved baseline, which is the date that was agreed. A plan with no baseline uses today's planned finish. The plan's current finish is shown beside the due date when they differ.
  - **Source:** the Project plan, with the task's notes, which name the clause where there is one.
- **The contract.** Confirmed obligations from the reading, with their passages. They are commitments between the two sides: a report the supplier owes, data the client must provide. They have rules ("ten working days before testing starts") rather than dates. In this phase they appear in the meeting brief, where they matter most. The calendar of obligations and their notice periods is Phase 3.

Status follows the task. A finished task is **kept**. An unfinished task whose due date has passed is **overdue**. Nothing is called "missed", because that is a judgement for the manager, not a date sum.

## 2. Confidence check-ins

- **What a check-in is.** It is the owner's own estimate that the commitment will land on its due date. There are four levels: sure, likely, at risk and will miss.
- **One tap.** Tapping a level saves it. There is no form and no save button.
- **Each owner has their own.** On a shared task, the commitment shows the lowest level among its owners.
- **History is kept.** Check-ins are never changed or deleted, so the history is honest, and a note cannot be added to one afterwards. In the app, a check-in carries a note when it confirms Deputy's progress draft, as drafted or as the owner changed it (section 3). To say why at any other time, the owner comments on the task: the manager reads it there, and Deputy drafts the next update from it.
- **Honesty is safe.** Lowering confidence is thanked, in words, every time ("Thank you for saying so early. Layla will see it."). The manager sees the change as help: it appears under Today's commitments at risk with the date it was raised. No screen counts how often anyone lowered their confidence.
- **People without an account.** The manager or co-manager can record what someone said at a stand-up. The check-in then says who recorded it, so it is never mistaken for the person's own tap.
- **Dates.** Each check-in records the project's date (the same "today" as the plan), so it sorts and ages correctly when tests pin the date.

## 3. Progress drafted from evidence

Nobody types progress from nothing.

- **Evidence.** The evidence is the owner's comments on the task since their last check-in, plus what the plan knows: the reported percent, the dates and what the task waits on.
- **Deputy drafts.** When there is new evidence, Deputy drafts:
  - a percent complete, or none when the comments do not say;
  - a progress note of at most two sentences;
  - the comments it relied on.
- **The owner decides.** The owner confirms the draft with one tap, changes it, or leaves it. Confirming records a check-in with that note and updates the task's progress.
- **Nothing invented.** Code checks Deputy's draft:
  - every comment it cites must exist;
  - every number and date in the note must appear in those comments or in the plan;
  - a percent must be one a cited comment states, unless it is the percent already reported. So a lower percent is always one the owner wrote down.

  A draft that fails a check is not shown. Deputy sees the comments in order, without their dates, so it never mixes the dates comments were written with the plan's dates.
- **Without Deputy.** When Deputy is not set up, the check-in still works with the confidence levels and a percent stepper that starts at the current value. Nothing has to be typed.

## 4. Commitments at risk, and blocked chains

A commitment is **at risk** for one of these reasons, worded on screen in plain sentences:

1. **Overdue:** its due date has passed.
2. **Will miss:** an owner said so.
3. **Lands late:** on the plan it finishes after it is due.
4. **At risk:** an owner said so.
5. **Behind:** less is done than the plan expects by today.

A **blocked chain** starts at a commitment at risk that nothing earlier explains, its root. It follows the commitments that wait on it.
- **The path shown.** It prefers the critical path, then the least slack, up to six steps. It names how many more commitments wait further on.
- **On phone.** Read top to bottom: the commitment at risk first, then each one that waits on it, with who owns it.
- **Walking it.** Tap any step to open that commitment and its own chain.

## 5. Where it lives

| Page | Who | What |
|---|---|---|
| **Overview** (the brief's "Today") | Manager and co-manager | Waiting for your decision, commitments at risk, what Deputy prepared, and the project at a glance |
| **Tasks → My tasks**, headed "What matters now" | Everyone with tasks | Your next commitment, who waits on you, what you wait on, and a one-tap check-in on each of your open commitments |
| **Commitments** | Everyone on the project | Chains, the full list, and people: who waits on whom |
| **Meeting brief** (`/overview/brief/[id]`, opened from the Overview) | Manager and co-manager | One page before a meeting |

**Landing.** The project manager still lands on the Project plan, as the owner asked on 6 December. The brief's "Today" is the Overview, which the owner renamed. It is one tap away in the sidebar and on phone. Everything a manager does in a week is reachable from it.

**Client and vendor representatives** see the commitments between their organisation and ours on the Commitments page: what their people owe, what is owed to their party, and the unfinished tasks that their people's own unfinished tasks wait on. They check in on their own. They see no plan, no chain beyond their own commitments, and no names of commitments that do not involve them. The database enforces this through `app.my_party_commitments`.

## 6. Today

On the Overview, for the manager and co-manager, in this order:

1. **Next step.** As now: the one most useful action.
2. **Waiting for your decision.** One row per kind, only when there is something, each opening the right place:
   - facts to review;
   - issues to settle;
   - questions to answer;
   - second-opinion points;
   - plans to approve (manager only);
   - commitments an owner says will miss, where the manager decides between a new date, a change to the plan, or accepting the slip;
   - people to talk to (manager only).

   When nothing waits: "Nothing is waiting for your decision." That is said only when everything it reads from has loaded; when something did not load, the card says so and offers to try again. "Commitments at risk" says so too, and leaves trying again to this card, so one failure has one "Try again". "Prepare for a meeting" waits for the commitments, since a brief is built from them; when they did not load, the briefs card says why the button is disabled.
3. **Commitments at risk.** The five that matter most:
   - overdue first;
   - then those more people wait on;
   - then the soonest due.

   Each shows the owner, the reason in words and the date the owner raised it. "See all" opens the Commitments list filtered to risk.
4. **Prepared for you** (Deputy's colour):
   - every meeting brief for the days ahead, the soonest first, and "Prepare for a meeting". Briefs for meetings already held are one tap away ("Show 2 earlier meetings"), the latest first, so they can still be opened or deleted;
   - for the manager only, people prompts under a lock: "Only you can see these".
5. **The project at a glance.** As now.

## 7. Meeting brief

- **Asking for one.** The manager or co-manager chooses who the meeting is with and the day:
  - the client;
  - the sponsor;
  - the team;
  - the vendor.
- **The brief is composed by code from current data**, so it is never stale.
  - **What they are waiting for:** open commitments owed to them, by anyone on our side other than you. For the sponsor, that is what is owed to the sponsor's own party, even one with nobody on the project, and what is owed to the client, which the sponsor answers for.
  - **What you owe them:** the same, where you are the owner, and, for the client, our side's obligations in the contract, with their clauses.
  - **What they owe you:** open commitments their people own and, for the client, the client's obligations in the contract, with their clauses.
  - **Open decisions:** issues from the reading still open. For the team and the sponsor, this also includes commitments an owner says will miss.
  - **The one difficult topic.** Deputy chooses one item from the brief, says in at most two sentences why it is the hard one, and suggests how to open it. The suggestion is coaching, never a script sent anywhere. Code checks that the chosen item exists in the brief and that every number and date in Deputy's words appears in that item.
- **When things change.** If the brief's items change after Deputy chose, the brief says so and offers "Choose again". Deputy's choice stays with the item it chose, wherever that item now sits in the brief; once the item has left the brief, no item is shown as the difficult one.
- **Without Deputy**, the topic is chosen by rule, and the page says so plainly. The rule takes, in order:
  1. the most overdue item they are waiting for;
  2. else the item most at risk among what they are waiting for;
  3. else an item they owe that blocks us;
  4. else the most serious open issue.

  The page says which of these chose the item, so it never calls an item overdue when it is not.

  There is no suggested opening, because that is Deputy's judgement.
- **Section headings for a team or sponsor meeting** are worded for that audience. "They" becomes "the team" or the sponsors' names, joined as the reader's language joins them, or "the sponsor" when the project names none.

## 8. People prompts

- **Private to the project manager.** Prompts belong to the project manager who holds them, and to no one else. That excludes the co-manager, the organisation's owners, admins and portfolio leads, and the person concerned. The database refuses everyone else, and tests prove it (`packages/db/test/commitments.test.ts`).
- **Three kinds**, each judged by code on facts:

| Kind | On screen | When |
|---|---|---|
| `overloaded` | May have too much on | In one of the next four weeks, their assigned working days exceed the working days in the week |
| `quiet` | Has gone quiet | They have an account and open commitments due in the next three weeks, they have checked in before, and they have not checked in for ten working days |
| `conversation` | Worth a conversation | They lowered their confidence to at risk or will miss in the last ten working days, or two or more of their commitments are overdue |

- **What each prompt holds.** It keeps the facts that first raised it (weeks, days, dates and task ids), never a score. The app words the reason and a suggested way to open the conversation from the facts as they are now, in our own words, in English or Arabic. For example: "Open with what you noticed, not a conclusion. Ask which of the April tasks they would move first if they could."
- **Answering a prompt.**
  - "We talked" closes it.
  - "Not now" puts it away. The same signal does not return; a new signal in a later week can.
- **Never a score.** There are no percentages, ranks, colours by person, counts of check-ins or league tables.
- **How prompts are made.** They are created in the project manager's own transaction, when the project manager opens the Overview. They are read only from the table, so the privacy rule is the database's, not the screen's. A prompt is shown only while its signal still holds: when the plan changes and Tariq's April weeks fit again, their prompt goes away without anyone answering it. While it holds, it shows the facts as they are now, so a week that drops from nine days of work to six reads six; the stored facts stay as the record of what first raised it.
- **On a shared computer.** The app keeps an offline copy of what each person last read. When a different account signs in on the same browser, the app asks the server who is signed in before it shows any page, and forgets the earlier person's copy first. While online, if that check fails, the app shows an error with a retry, never the kept copy (`apps/e2e/tests/session.spec.ts`). A browser test proves the prompts never appear, even for a moment, when the co-manager signs in after the project manager (`apps/e2e/tests/commitments.spec.ts`).

## 9. Workload and focus

The workload (Tasks → Workload) already counts working days against capacity. Phase 2 adds two things:
- **An early warning** above the grid: the first week in the next eight in which each person has more work than working days. A team member sees their own.
- **Focus** in What matters now: the commitments others wait on and those on the critical path come first, marked "Others wait on this".

## 10. What Deputy does in this phase

| Task | Input | Output | Checked by code |
|---|---|---|---|
| `draft_progress` | The task, its dates, the last check-in, and the owner's comments since then, numbered C1, C2… | A percent or none, a note, the comments cited | Comments exist; numbers and dates appear in the evidence; a changed percent is one a cited comment states |
| `brief_topic` | The brief's items, numbered W1… (waiting), O1… (you owe), T1… (they owe), D1… (decisions) | The chosen item, why it is hard, a suggested opening | The item exists; numbers and dates appear in that item |

Both run as background jobs, as the person who asked, and record only usage and outcome, never the text sent or received. In end-to-end tests they answer from hand-written fixtures, labelled as such wherever they appear.

## 11. Demo data

The demo plan changes in three ways:
1. **Client tasks are owned by the client.** The two tasks the client owes, the design review and the anonymised test data, are assigned to Salma Rahman, the client's director of digital health.
2. **Milestones are owed to the client.** The contract's milestones, and the handover, are owed to Qamar Health.
3. **History.** There are a few earlier check-ins. Yousef said "likely" on the solution design on 2 March; Salma checked in on the design review on 17 February and has not since. Yousef has two comments on the design document since their last check-in, so Deputy has evidence to draft from.
