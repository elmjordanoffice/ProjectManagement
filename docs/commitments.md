# Commitments and daily use (Phase 2)

`docs/prd.md` section 7 sets the goal: a PM can run a week of the demo project from Today alone; a team member can update every commitment they own in under a minute; people prompts are proven private by tests. The interface says **commitment** for what the brief calls a promise (owner request, 6 December 2026).

## 1. What a commitment is, and where it comes from

A commitment is something one person owes others, by a date, with how sure they are and where it came from. Almodeer builds them from what the project already holds, so nobody types a commitment twice.

- **The Project plan.** Every task that is not a summary and has someone assigned is a commitment.
  - **Owner:** the people assigned to the task. A task can be assigned to someone outside the team, such as the client's director or the hosting company's account manager, because they are people on the project.
  - **Waiting on it:** the people assigned to the unfinished tasks that wait for it. A task waits for another through a finish-to-start or start-to-start link, which is the same rule My tasks uses for "waiting". A task can also be **owed to** a party outside the team: the client, for the contract's milestones. The manager sets this in the task sheet. When no unfinished task is linked after it and nothing is owed outside, the project manager is waiting on it, because the plan is theirs. An item of a backlog has its product owner to wait on it first (`docs/delivery-and-agile.md` section 17.2).
  - **Due:** the contract's deadline when the task has one. Otherwise it is the finish in the saved baseline, which is the date that was agreed. "Due" is only ever this agreed date. Where the plan's current finish differs, it is shown on the same line, "Due 18 Apr · planned 25 Apr", with the planned date in red when it is later. A plan with no baseline has nothing agreed, so its commitments read "Planned 25 Apr". Tasks, the Board and the meeting brief use the same words.
  - **Source:** the Project plan, with the task's notes, which name the clause where there is one.
- **The contract.** Confirmed obligations from the reading, with their passages. They are commitments between the two sides: a report the supplier owes, data the client must provide. They have rules ("ten working days before testing starts") rather than dates. In this phase they appear in the meeting brief, where they matter most. The calendar of obligations and their notice periods is Phase 3.

Status follows the task. A finished task is **kept**. An unfinished task whose due date has passed is **late** (`isLate` in `packages/domain/src/trouble.ts`, the one rule for a task and for the commitment it is), by its calendar days from the due date to today. A milestone delivered and waiting for its party is not late, whatever today is (E168): how late it was stops on the day it was delivered. Nothing is called "missed", because that is a judgement for the manager, not a date sum.

## 2. Confidence check-ins

- **What a check-in is.** It is the owner's own estimate that the commitment will land on its due date. There are four levels: sure, likely, at risk and will miss.
- **One tap.** Tapping a level saves it. There is no form and no save button.
- **Percent done goes with the tap (UX-05).** The percent is saved only with a level, so it comes first: "Done so far" sits above the four levels on a phone, with the line "Set how much is done, then tap how sure you are.", and before them on a wider screen. It moves in steps of ten or by quick values (25%, 50%, 75%, 100%). Once it changes, the line under the levels says "Tap how sure you are to save 40%" and the current level is marked "Tap to save". Leaving with it unsaved is never silent: closing the browser tab asks first, and moving to another screen says "Not saved: 40% done on Hypercare support." with "Save as Likely", which saves it with the last answer (or, with no answer yet, asks for the tap).
- **The last answer, and the same again (UX-15).** Under their own choices, an owner sees what they said last and when ("You said Likely on 2 Mar"), with one tap to say it again: "Still likely". It is a new check-in dated today, with any percent set above it. On a phone the four levels are one full-width row of large buttons.
- **Each owner has their own.** On a shared task, the commitment shows the lowest level among its owners.
- **History is kept.** Check-ins are never changed or deleted, so the history is honest, and a note cannot be added to one afterwards. In the app, a check-in carries a note when it confirms Deputy's progress draft, as drafted or as the owner changed it (section 3), or when a client's or vendor's representative says what would help (below). To say why at any other time, a team member comments on the task: the manager reads it there, and Deputy drafts the next update from it. Every check-in on a task is listed in the task's Activity, with its comments and changes, and its Check-ins filter shows them alone (UX-55); the Commitment block no longer keeps a list of its own.
- **What would help? (UX-57, the owner's decision).** A client's or vendor's representative cannot comment on a task, so when they pick At risk or Will miss, the check-in offers one optional line, "What would help?", with "Layla Haddad will see it beside your check-in." It is saved with the check-in (the note `app.check_in` already stores, so no new table), and "Save as At risk" saves both. While their confidence stays at risk or will miss, the project manager reads it beside it: on the commitment's row ("Salma Rahman: “Two reviewers are away until next week.”") and in the task panel under the owner. The representative sees it back as "Your note". It goes when they next say Sure or Likely. Nothing is sent to anyone.
- **Honesty is safe.** Lowering confidence is thanked, in words, every time, naming the project manager who will see it ("Thank you for saying so early. Layla Haddad will see it."), for clients and vendors too. The manager sees the change as help: it appears under Today's commitments at risk with the date it was raised. No screen counts how often anyone lowered their confidence.
- **People without an account.** The manager or co-manager can record what someone said at a stand-up. So can they for somebody who was removed from the project and still owns the work (`docs/delivery-and-agile.md` section 4.7). Wherever the check-in sits, including the task panel, it says "Record an update for Tariq Habib" and "One tap records it for Tariq Habib." (UX-26). Saving says "Saved for Tariq Habib: Likely, as told to you today.", and the owner's line then reads "Checked in 10 Mar, as told to Layla Haddad", so it is never mistaken for the person's own tap. The check-in in the task's Activity says who recorded it too.
- **One percent control in the task panel (UX-26).** The panel's percent is set once, with − and + and the quick values beside Status, and saved a moment after the last press as one change with one undo. The check-in in the panel's Commitment block asks only how sure the owner is.
- **Dates.** Each check-in records the project's date (the same "today" as the plan), so it sorts and ages correctly when tests pin the date.
- **Whose estimate, and when.** A confidence is the owner's answer and carries the day it was given, in words that never read as the day the work lands: "Sure, said on 17 February" / "مؤكد، قيل ذلك في 17 فبراير". When nobody who owns the work has an account, no answer is awaited: the row says "No account" «لا حساب», and the task panel and the person's sheet say "No account, so no check-in. Record what they tell you." «لا حساب، فلا تقدير يُنتظر. سجّل ما يصلك من المسؤول.», where the manager records it. Under a person's own choices, the check-in says "You said Sure on 17 Feb". Once the due date has passed and the owner has not said when the work will land, an estimate of landing on time answers nothing: it is greyed and marked "Out of date". Never while the work is held up by earlier work (section 4): its owner cannot say more until it can start.
- **When will it land?** Once a commitment is late and can start, the check-in no longer asks how sure the owner is. It asks "When will it land?", with a date (today or later) and an optional note, and confirms Deputy's draft with it when there is one. The row then shows "Expected 18 Mar" in red. Only the owner gives it, for themselves; it is recorded as a check-in that says the work will land late, and like every check-in it is never changed afterwards (`app.expect_landing`, migration 0015). The plan takes the date only when the manager uses it in the task sheet.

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

## 4. Commitments at risk, and what holds others up

A commitment is **late** once its due date has passed, and **at risk** while it is not late and at least one of the other reasons holds, so it is counted in one of the two and never in both (`placeOf` in `packages/domain/src/trouble.ts`: done, late, at risk, on track, or starting later). On the demo at 10 March 2027, 24 are open: 5 late and 3 at risk. Work the plan lands after its due date is at risk until that day passes. The reasons, worded on screen in plain sentences (`packages/i18n/src/troubleWords.ts`):

1. **Late:** its due date has passed.
2. **Will miss:** an owner said so.
3. **Lands late:** on the plan it finishes after it is due.
4. **At risk:** an owner said so.
5. **Stuck today:** in work that runs in sprints or in continuous flow, an owner said on today's stand-up that something holds it up. Only whoever reads the team's own records is told, and only that it is stuck, never what was said of it (`docs/delivery-and-agile.md` section 17.2).
6. **Held up:** it cannot start until earlier work is done, and that is why it is late or will be.
7. **Behind:** less is done than the plan expects by today, on work that can start. An item in a sprint never is.

**Waiting and held up.** Work **waits** while it has not started and something before it still keeps it from starting: a piece before it by a finish-to-start link that is not done, or by a start-to-start link that has not started, whether or not anyone is assigned to that piece. It is **held up** when it waits and its own due date has passed, a piece it waits for is late, or the plan lands it late because of work further back. Nothing is then asked of its owner: no check-in "When will it land?", no "Out of date", no prompt to talk to them, and it is never the difficult topic of a meeting with them. The project's count of late work still includes it.

**Held up by.** The reason a held-up row gives, and the first line of the task panel, names every late or at-risk piece before it that nothing earlier explains (`heldUpBy`), in the plan's order, each with all its owners and its calendar days late: "Held up by Write the solution design document (Yousef Karim, 24 days late)", or "Held up by two late pieces: Write the solution design document (Yousef Karim, 24 days) and UX design and clickable prototype (Dana Yassin, 28 days)". One piece opens from the line; several open from the chain below it, which the panel reads from the commitment in each direction: "What it waits on" «ما يجب أن يُنجز قبله» lists each piece with the steps from it to this one, and "What waits on it" «ما ينتظر إنجازه» what comes after, each only when it holds something. When every owner of the piece also owns the row, nobody holds them up: the row reads "Waits for Write the solution design document, 24 days late", and to one of those owners "Waits for your own ...". With nothing late before it: "It cannot start until earlier work is done". The same sentence is on Today, One Today, the brief and the spreadsheet.

A **chain** starts at a commitment at risk that nothing earlier explains, its root. It follows the commitments that wait on it.
- **The path shown.** It prefers the critical path, then the least slack, up to six steps. It names how many more commitments wait further on.
- **Paths that meet are one card** (UX-56). When two roots hold up the same work, the "Holding others up" tab shows one card for them, worked out by `mergeChains` in `packages/domain`: its heading "Held up by 2 commitments" lists the roots, each with its owners, dates and why it is at risk; under "What waits on it" the steps that wait are listed once, then "In all, 19 commitments are held up", counted without repeating any commitment. The card is a region named "Held up by Write the solution design document and UX design and clickable prototype". The server's chains are unchanged.
- **Across or down.** On a desktop 1100 or more wide, a card reads across in the reading direction, the roots on a red edge and an arrow between each step; elsewhere it reads top to bottom, the commitment at risk first, then each one that waits on it, with who owns it.
- **Walking it.** Tap any step to open that commitment. The task panel's commitment section shows the card the commitment sits in, with the commitment itself marked.

## 5. Where it lives

| Page | Who | What |
|---|---|---|
| **Today** | Manager and co-manager | What needs them, then how the project stands, then what can wait (section 6.1) |
| **Today** | Team member | Their own work: what needs a word from them, who waits on it, and what comes next (section 6.2) |
| **Today** (`/sponsor`) | Sponsor | The decisions that wait for them, how the project stands, and the contract's other dates (`docs/reports-and-sponsor.md` section 11) |
| **Today** | Client and vendor representatives, observers | What is asked of their side, and what they wait for (section 6.3) |
| **Tasks → My tasks**, headed "What matters now" | Everyone with tasks | Your next commitment, who waits on you and on what, what you wait on, and a one-tap check-in on each open commitment that needs a word now, with the rest folded under "Later commitments" |
| **Commitments** | Everyone on the project | What holds others up, the list, by party, and who waits on whom |
| **Meeting brief** (`/today/brief/[id]`, opened from Today) and the **brief for a call** with the client (`/today/brief/call`) | Manager and co-manager | One page before a meeting, and one page to talk from |

**Landing.** Everyone with a role on a project lands on Today: the project's own, the sponsor's, or, with two projects or more, All my projects (`docs/one-today.md` section 4.2). Each role's pages and phone tabs are in `docs/design-system.md` section 8.

**What matters now (UX-15, UX-27),** on My tasks. The check-ins open only for what needs a word now (`checkInReason` in `packages/domain`): it is late, its owner said at risk or will miss, it is due within four weeks, it holds someone up now (someone waits on it and it is under way or has nothing unfinished before it), or the last answer is two weeks old. Work held up by earlier work asks for none of these. The rest fold under "Later commitments (6)", which opens in place in two groups (`laterGroups`): what earlier work holds up, under "Waiting for earlier work, so nothing is asked of you yet.", each with what it waits for, and what is not due for four weeks or more, which can still be answered there. The second group says that it holds nobody up only when nobody waits on any of it. A commitment asked about stays in place for the visit once answered, so nothing jumps under the person's finger. When nothing needs a word: "Nothing needs a word from you today." The task lists below show the person's own last answer as a coloured dot and its level ("Likely", "Expected 18 Mar", or greyed "Likely · Out of date") rather than repeating the controls. "Waiting on you" names what each person waits on: one commitment, "Salma Rahman · Waits on Write the solution design document", opening it; several, "Waits on 2 of yours", opening a short list by due date where each opens its commitment. A commitment of the reader's that is itself held up is left out (`waitingOnMe`): whoever comes after it waits for the work that holds it up, so nobody is told that the owner of that work waits on them. The columns are "Waiting on you" and "You're waiting on" ("ينتظرون منك" and "تنتظر من غيرك"); an Arabic row reads "بانتظار التزامين منك", which needs no gender for the person waiting.

**The Commitments page** has the compact header of a working page, with what it holds: "11 open · 3 at risk", and Export to Excel as its action (UX-62). **Its tabs** are Holding others up, List, By party and Who waits on whom. Moving between them adds to the history, so Back returns to the tab before. The List has the same filter bar as All tasks and the Board (UX-45, plan-and-tasks.md section 4): Person ("(you)" after the reader's own name, so it is not read as the "My tasks" tab, UX-71), Party, Phase, Status and Due, and the switches Late, Critical, Waiting and At risk, which combine, with one line above the bar saying what the list holds. It opens on At risk when anything is at risk, and on everything otherwise, until the person chooses; their last filter is then remembered on this device, apart from All tasks' own, and kept in the address (`/commitments?view=list&filter=late,risk`), where the older `?filter=risk` still opens what is at risk. On a desktop with 880 or more for it, the List is a table (UX-48): Commitment, Owner, Owed to, Due, Why at risk and Confidence, each heading sorting the rows (Why at risk by how serious the reason is, Confidence from will miss to kept), with the heading row in view while the page scrolls; the commitment's name opens it. Narrower, each row reads the name, then its owners and dates with the confidence beside them, then why it is at risk.

**By party** (UX-18) has one panel for each outside party with a commitment either way, in the plan's order of parties, listing what they owe us and what we owe them, as their own Commitments page does, with "Open Qamar Health Cluster" to the party's page. What we owe them is read from the plan, so a date owed to them that nobody is assigned to is listed too, with "No one owns it yet" «لا أحد مسؤول عنه بعد», and opens the task, where someone is assigned. A side with nothing says so ("Nothing is owed by Qamar Health Cluster in the plan yet."); with no outside party in the plan's commitments, the tab says that instead.

**A party's page** (`/plan/team/<party>`, UX-18) is opened from the party's name on Team and roles, from a person's panel and from the search. Its large words count what each side owes the other. Under them stand both sides on one line of time, theirs over it and ours under it, each piece at its date: ours is red with its days when it is late, and theirs is never called late here, because the page may be open on a call with them; a piece that waits for work of ours says for how much of it, in amber. *Show as a list* gives the same pieces as rows, and a row opens its task. Then come their people, and, for the managers, what they can read and what was last heard from them. The client's page leads to the message with the questions the contract leaves open, the same draft as Today's; without a question, or for a vendor, the message is an email of the manager's own. The page comes from the plan, so it is for those who see the plan; anyone else who comes by its address is told that it isn't shared with them, and Team shows them no way to it. Our own party has no such page: its address opens Team and roles.

**Export to Excel (UX-41).** The Commitments page offers "Export to Excel" to everyone who sees it, whenever it lists anything. The spreadsheet holds what the reader's page holds, with headings in their language. The team's has every commitment, with its owners, who it is owed to, its due date and where that date comes from, the planned finish, % complete, its state (done, late, at risk, on track or starts later), the day it was done, what the owner last said and when, the date they now expect, why it is late or at risk, and who waits on it. A client's or vendor's representative gets their own side only, from `app.my_party_commitments`: what their side owes and what is owed to it. A row of their own has its group, owners, due date and where that date comes from, % complete, state (done, late, waiting or open), the day it was done, what the owner last said and when, the date they expect, what it waits for and who waits on it (their own people by name, and ours as "The project team", E165). A row owed to them has its name, the day that was promised and where that day comes from, and whether it is open, delivered or done: never whose it is, how far it is or that it is late. Nothing about the rest of the plan is in it. The file comes through a link signed for the person, which lasts five minutes, and the server checks again, as that person, what they may see when the link is used.

**Client and vendor representatives** see the commitments between their organisation and ours on the Commitments page: what their people owe and what is owed to their party. They check in on their own. They see no plan, no chain beyond their own commitments, and no names of commitments that do not involve them. Who waits on their work is said as "The project team waits on it." «ينتظره فريق المشروع.», never which of our people, and never how many; someone of their own side who waits is named (E165). The database enforces this through `app.my_party_commitments`, and what of it leaves the server is decided once, by `betweenSides` (`packages/domain/src/betweenSides.ts`), for their page, their Today, their spreadsheet, their search and One Today.
- **Nothing of ours is said to be late (24 December 2026).** A client or vendor is never told that something of ours is late, nor given what would let them work it out. What we owe them comes with its name, the contract's date (or the one first agreed) and whether it was delivered or done; who has it, how far it is and its lateness are not sent to their browser at all. Of the work of ours that theirs waits for, they are told how many pieces come first, and not which, whose or how they stand. An observer reads no commitments, whichever party they come from (`docs/prd.md` section 3.2). `apps/server/test/what-guests-read.test.ts` reads every page's data as a client, a vendor and an observer, and a client's report, and looks for any of it.
- **Their home** is Today (section 6.3). It leads with a delivery that waits for their answer, or with what their side owes and can give now, and says "The project team waits on it" where somebody of ours does.
- **Their work that waits for ours.** While earlier work keeps a commitment of their side from starting, their page says how much of it is ours: "Waits for two deliveries from the project team." «بانتظار تسليمين من فريق المشروع.», with earlier pieces of their own side by name. Once its date has passed, or a piece of their own before it is late, it is told as waiting and nothing is asked of them: "Nothing is needed from you yet." Its due date stays on its row; it has no late words, no "When will it land?", no late count and no badge. Once the pieces before it are done, it is asked for again with its date. The sentence on Plan's home names what their side owes that has passed its date before it names the next date, never says that something of ours has passed its own, and never calls a passed date the next one. Documents is shown to them only when a document's text is shared with them.
- **What each date is.** "Due" is said only of a date the contract gives. A date that comes from our saved baseline reads "23 May, as first agreed" on their rows and links and "was first agreed for" in their sentences: "planned" is the plan's present date everywhere, and they are given none (`partyDate`; `app.my_party_deadlines`, migration 0119). While the contract gives two dates and neither is settled, their page, their file and their search give both, as the team's rows do: "Due 15 Jun or 22 Jun; the contract gives two dates" (migration 0126). A sentence with its own words around a due day, such as "How sure are you it lands by 15 Jun or 22 Jun?", takes the two days from `dueDayText`.
- **What is done.** A finished piece says the day it was done beside the day it was due: "Done 28 Oct 2026" on a row "Due 30 Sep" (`app.my_party_done_days`, migration 0127). "Kept" is said nowhere: work finished after its date did not keep it. A milestone they accepted is done before anyone marks it in the plan, and the day it was done is the day it was delivered to them, not the day they accepted it (E164).
- **What was delivered and waits for their answer (E168).** It is not late on their page, and no check-in is asked on it. Once they were asked to accept it, its row says "Delivered on 10 March 2027. Your answer is due by 24 March." «سُلِّم في 10 مارس 2027. وموعد ردّك أقصاه 24 مارس.», with the review's last day where the contract gives one; before that it says nothing of a delivery (`app.my_party_delivered`, migration 0127). The team's page says "Delivered on 10 March 2027, waiting for the client", and counts it as open and on track, neither late nor at risk.
- **How their rows wait on one another (migration 0016).** `app.my_party_links` lists the finish-to-start and start-to-start links between commitments on their page, and nothing else, and whether the earlier piece keeps the later one from starting (`holds`, migration 0118). A row of theirs says what comes after it: "Waits for this: Solution design accepted (due 7 Mar)", and "Holds up: …" once their own piece is late. What is owed to them says which of theirs comes first: "After your part: Client review of the design". A piece of their own side that our unfinished work keeps from starting reads "(it waits for the project team first)", so what we owe them never reads as their doing. Done work is left out. A row of their own side that cannot start is waiting, never late.
- **Empty groups.** Both groups (what their side owes, what is owed to it) are always shown; an empty one says so, naming their organisation: "Nothing is owed to Bayan Hosting in the plan yet."
- **Stages.** They see the stage strip only. The readiness list behind it is work for our side, and is not shown to them; the database already hides it from them (`app.sees_readiness`).
- **Team.** Each person's kind is said from their side: "Project team" for ours, "Your organisation" for their own people, and the other parties by kind. "No account yet" is not shown to them.
- **Words.** Deputy's panel tells them it does nothing on their behalf on this project and never writes to them. The organisation tile's caption reads "Project team", not their organisation role.

## 6. Today

Today is a page of tiles (`docs/design-system.md` section 15): what needs the person, then how things stand, then what can wait. What needs them is one list, `matters.list`, composed by the server as the person (`packages/domain/src/matters.ts`, `apps/server/src/matters/compose.ts`). The page's line counts it, "4 things need you", and the sidebar, the rail and the phone's tab say the same number. The dark tile holds the first of it, with the page's one orange button. What was done on a visit keeps its place and says so, with Undo where it can be undone (`apps/app/src/today/visit.ts`).

**"Not this week"** «ليس هذا الأسبوع» puts a thing off for whoever presses it: it leaves their list and their number, and comes back next week, or as soon as something new is in it (`matters.putOff`). Everyone's Today has it.

### 6.1 For the manager and co-manager

1. **What needs them.** At most four tiles, the most pressing first, and "N more things need you" for the others, one row each, which can be brought up:
   - **late work that others wait on**: "19 commitments wait on two late tasks", with whose each is and how many days late, and who waits behind them. The button names whoever the app can ask: one of ours, with an account (`canBeAsked` in `packages/domain`, the one rule for the server and for every page that asks). "Ask Yousef for a date" «سؤال Yousef عن موعد الإنجاز» puts the question on his Today, and "Asked Yousef today" stands over the other buttons, with its Undo that day. Whoever can't be asked is named then, with "I've asked in person", and where nobody can be asked that is the one action; "Open the tasks" lists what is late or at risk; "See what waits" opens the whole chain behind them (section 4);
   - **questions for the client**: the ones the contract leaves open, each answered in place as an assumption, or noted for the call;
   - **tasks still planned before today**: how many, what moving them does to go-live, and the move itself, with Undo;
   - **a decision to look back on**: how it turned out, in one press; and a decision to make, a task whose owner says it will miss, an entry of a register past its date, a delivery without an answer, a client's request, the sprint's moments (`docs/delivery-and-agile.md` section 11.2) and a value due.

   With nothing late, the dark tile holds whatever comes first. With nothing at all, the page says so. A milestone met in the last days, with who did the work behind it and the payment request it allows, is then the dark tile.
2. **How the project stands.** Three figures, each with its drawing and the way to the page behind it: **Go-live** (how late or early at the pace so far, against the contract), **Commitments** (how many are late, of how many, and at risk) and **Final cost** (against the budget).
3. **What can wait.** "Coming up", the next three dates, whoever's they are; and "When you have time", a count and a way in for each kind of undated work: facts to check, issues to settle, drafts to confirm, documents and plans to approve, gaps in the registers.
4. **At the foot, in words:** "Private to you", a panel with the prompts about people (section 8) and the private reviews; "What changed since you last looked"; and "Prepare another meeting" (section 7).

**On a project's first days** the same page says what to set up, in order: adding the contract, checking its facts, settling its issues and reading the plans. **On a project with no plan or no contract** a tile that has nothing to say isn't drawn. **What didn't load** is said in its own tile, with "Try again", and is never read as nothing.

### 6.2 For a team member

The dark tile holds their own late work and what waits behind it, "19 commitments wait on your late task", or the piece they were asked about, or their stand-up. "Say when it will be done" takes a day, how sure they are and what would help, in one send. Beside it stand who to ask when they can't go on, and their commitments in figures. "Next for you" lists what comes: a piece that waits for others says what it waits for and asks for nothing.

### 6.3 For a client, a vendor and an observer

- **A client's representative** reads the first thing that waits for them: a delivery to answer, "14 days left to answer", with the answer itself beside it; or what their side owes and can give now. Then the pieces the team is due to give them, and what their side is due to give the team. They never read that something of ours is late, a forecast, or one of our people's names beside a delay: a step of theirs that can't start "waits for two deliveries".
- **A vendor's representative** has the same page without the client's answers.
- **An observer** on our side reads the project's status, why, and what is coming; one from outside reads the contract's date for go-live, and nothing says that there is a status or a forecast. Nothing asks anything of either.
- **"What you last said"** stands under the piece it is about, in a low tile of its own with "Change your answer", and who to ask stands beside the piece.

On an **archived project** the page says so, and keeps only the values still due and the ways to what was kept.

## 7. Meeting brief

- **Asking for one.** "Prepare another meeting" at the foot of Today opens a panel. The manager or co-manager chooses who the meeting is with and the day. The day starts at the next working day, and a day that is typed is said back with its weekday and whether it already has a brief (UX-54). "Prepare it" opens the brief, and the briefs prepared before are listed under it. It is with:
  - the client;
  - the sponsor;
  - the team;
  - the vendor.
- **The brief is composed by code from current data**, so it is never stale.
  - **What they are waiting for:** open commitments owed to them, by anyone on our side other than you. For the sponsor, that is what is owed to the sponsor's own party, even one with nobody on the project, and what is owed to the client, which the sponsor answers for.
  - **What you owe them:** the same, where you are the owner, and, for the client, our side's obligations in the contract, with their clauses.
  - **Who owes an obligation is named, not described by the contract's role words** (UX-07): our side is our organisation's name ("Sarab Systems"), and the client is "Qamar Health Cluster (client)" ("العميل (Qamar Health Cluster)"). The server sends the two names with the brief (`sides`). Where no name is known, our side is "Supplier" in English and "مزوّد الخدمة" in Arabic, never "المورّد", which is a vendor's word.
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
- **Deleting a brief** is at its foot, "Delete this brief", which asks once more in its own place, so the buttons at its head are for reading and sharing it (UX-62).
- **The brief for a call with the client** (`/today/brief/call`) opens from the client's questions on Today: the questions to ask, each with room for its answer as it comes, then what each side owes the other. It is read where someone else may be looking, so nothing that stands open on it is about a colleague or counts anyone's days late; what the client may raise is behind a locked row, and isn't asked of the server until the manager opens it.
- **Printing and copying (UX-41).** "Print or save as PDF" opens the browser's print dialog with the brief laid out on A4 in the reader's language and direction, in the app's own type; "Save as PDF" is one of the printers there. The native apps have no print dialog, so they do not offer it. "Copy as text" puts the brief on the clipboard as plain text, a heading per part and each item with its details under it. Both carry what the page shows and nothing else: the brief holds no people prompts, so none can reach a printout or a paste, and when Deputy chose the difficult topic the line "This is coaching for you and is never sent to anyone" goes with the suggested opening.
- **Section headings for a team or sponsor meeting** are worded for that audience. "They" becomes "the team" or the sponsors' names, joined as the reader's language joins them, or "the sponsor" when the project names none.

## 8. People prompts

- **Private to the project manager.** They stand behind "Private to you" at the foot of Today, which says nothing of them until it is opened. Prompts belong to the project manager who holds them, and to no one else. That excludes the co-manager, the organisation's owners, admins and portfolio leads, and the person concerned. The database refuses everyone else, and tests prove it (`packages/db/test/commitments.test.ts`).
- **Three kinds**, each judged by code on facts:

| Kind | On screen | When |
|---|---|---|
| `overloaded` | May have too much on | In one of the next four weeks, their assigned working days exceed the working days in the week |
| `quiet` | Has gone quiet | They have an account and open commitments due in the next three weeks, they have checked in before, and they have not checked in for ten working days |
| `conversation` | Worth a conversation | They lowered their confidence to at risk or will miss in the last ten working days, or two or more of their commitments that can start are late |

- **What each prompt holds.** It keeps the facts that first raised it (weeks, days, dates and task ids), never a score. The app words the reason and a suggested way to open the conversation from the facts as they are now, in our own words, in English or Arabic. For example: "Open with what you noticed, not a conclusion. Ask which they would move first if they could: Build secure messaging or Integrate with the hospital information system." In Arabic the list comes before the question mark and each name is in «…» and keeps its own direction: "…واسأل أيّ المهمتين يُفضَّل تأجيلها أولًا لو أمكن: «Build secure messaging» أم «Integrate with the hospital information system»؟" (UX-49). The reason gives days as days: "9 days of work in the week of 14 Mar 2027, with 5 days available." (UX-69), and says how many of them wait for earlier work, when some do.
- **Answering a prompt.**
  - "We talked" closes it.
  - "Not now" puts it away. The same signal does not return; a new signal in a later week can.
- **Never a score.** There are no percentages, ranks, colours by person, counts of check-ins or league tables.
- **How prompts are made.** They are created in the project manager's own transaction, when the project manager opens Today. They are read only from the table, so the privacy rule is the database's, not the screen's. A prompt is shown only while its signal still holds: when the plan changes and Tariq's April weeks fit again, their prompt goes away without anyone answering it. While it holds, it shows the facts as they are now, so a week that drops from nine days of work to six reads six; the stored facts stay as the record of what first raised it.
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
