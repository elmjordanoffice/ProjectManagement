# Spaces and registers (step 3b)

On 6 December 2026 the owner sent six additions to the brief, and engineering decided where each fits under the owner's delegation (`docs/prd.md` section 2.2, decisions E1 to E40). Phase 3 became five steps (`docs/prd.md` section 7). This note designs step 3b. It asks for:

1. four spaces, Today, Plan, Run and Report, with Deputy beside them;
2. every register in section 4 of the additions, drafted for the project manager, checked for gaps and exported;
3. the scope guard and change requests;
4. the decision log, with options and consequences, the choice and its reason, and how it turned out;
5. searchable project memory;
6. on Today and every Plan and Run page, one sentence that states the answer, one visual that shows why, and the detail below.

The live risk register (UX-51 step 2, planned for Phase 4) moves into this step. The four Phase 1b plans that were free text (stakeholder register, responsibility matrix, risk register, communication plan) are drawn from the live registers.

**Where the parts are defined.**
- The tables, their fields and their statuses are in `docs/architecture.md` section 3.8, with the privacy rules in its section 4.1. This note uses their names and contradicts none of their columns. Four things this note asked for are now in that section:
  - the table `register_proposal`, which holds a proposed change to a row until a manager decides it (section 8);
  - the further gap check names of section 7.1 in `gap_check_answer`'s list of checks;
  - `app.shared_stakeholders(project)`, through which the sponsor, the one reader of stakeholder rows besides the managers, reads them (sections 6.3 and 16);
  - the column `register_entry.source_checkin_id` and the function `app.entry_checkin_source(entry)`, which keep the check-in behind an issue from anyone who may not read it (section 6.4).
- The navigation's look, and the drawing of every visual, are in `docs/design-system.md` sections 8 and 14. This note says what each page and visual holds, what its title says and what tapping opens.
- The vocabulary is `docs/prd.md` section 5. One word needs care: a manager **confirms** a draft, and an assumption is **verified** when it proves true. The interface never uses one word for both.
- The Phase 1b plan once called "Schedule" is now "Schedule baseline" «خط الأساس للجدول الزمني» (decision E22), so "Schedule" «الجدول الزمني» names only the page in Plan. This note uses the new name throughout.

**What this note takes over.** `docs/living-plans.md` designed an older 3b. Its scope guard (section 8), decisions (section 10) and memory (section 11) are reused here, and sections 9 to 11 of this note say what changed. Two of its Deputy tasks are reused (section 15). Reports and minutes from the communication plan (its section 9) move to steps 3c and 3e. Its separate Decisions page is not added. Where this note and `docs/living-plans.md` differ on these subjects, this note applies.

**Why one step.** The spaces are only worth having if Plan holds the registers and Run holds the work, and the registers are only worth having if each opens on an answer. Building them together means each page is designed once, in its final place.

## 1. Done when

Checked on the seeded Qamar patient portal. Today is pinned to Wednesday 10 March 2027, and Deputy answers from hand-written fixtures. Step 3a has passed its gate (`docs/living-plans.md` section 1.1).

### 1.1 Spaces and navigation

1. **Every role lands on its own Today.** Layla Haddad, the project manager, opens `/` and lands on Today. The Schedule is one tap away inside Plan.
2. **Each space opens on its sentence, at most three things, and "Show more", on every screen size.** On the seeded plan, before any register is confirmed:
   - Plan says "7 of 8 commitments owed to Qamar Health Cluster are still open. Go-live is due 31 August 2027."
   - Run says, for Layla, "Of the 12 commitments planned to have started by now, 5 are late and 3 at risk."
   - Run says, for Yousef Karim, of the team, "Of the 12 commitments planned to have started by now, 5 are late and 3 at risk, and 2 people are waiting on you."
   - Run says, for Omar Saleh, the sponsor, "Of the 12 commitments planned to have started by now, 5 are late and 3 at risk.", counted from dated reasons only (section 3.2).
   - Today shows Layla what needs her first, "19 commitments wait on two late tasks", then how the project stands and what can wait, on desktop as on a phone (section 4).
3. **Every page has one home** (section 3.4), apart from the pages that show the same records in two spaces (E18). Every old route redirects to its new home with its parameters (section 3.5), and a test opens each one.
4. **No role is offered a page it cannot use**, on desktop, tablet or phone. A test signs in as each role and compares the sidebar, the rail, the tab bar, the sub-page rows, each space's home and the command palette with the table in section 3.6.
5. **Phone.** The tab bar reads Today, Plan, Run, Report for the project manager, with Deputy as a round button beside it at its trailing end. Every sub-page is two taps from the tab bar: its tab, then its row on the space's home (section 3.7). Every register is then on screen, or one or two choices away on that sub-page: a view, then, for the issue, assumption and dependency logs, a filter. A test counts both for every sub-page and register (section 3.7).
6. **One number on Today.** The page's line, the sidebar, the rail and the phone's tab count the same things that need Layla (section 4).

### 1.2 Registers

1. **Every register is in Plan**, in English and Arabic, opens on a plain list under its sentence, and shows its full table one tap away (section 6). Open decisions and those to look back on also show in Run → Decisions, and Today counts them.
2. **One record, many views.** A database test proves that a risk is one row seen through the risk register and the RAID log, and that a change made through one shows in the other.
3. **Drafted for the PM.**
   - **Composed or drafted, as `docs/prd.md` section 6 splits them.** With Deputy off, starting the registers on the demo contract composes, by code, the stakeholder rows, the empty responsibility matrix rows, the communication items and the quality checks (section 8). With Deputy on, Deputy also drafts the risks, assumptions, dependencies and benefits, the matrix's letters and activity rows, the influence and interest of other parties' people and of named groups, and each message's audience, purpose, channel and owner. No budget line, cost, stakeholder assessment, change request or decision is drafted.
   - Every entry names a source and stays a draft until Layla or Hana confirms it.
   - **Dropped entries are counted and shown.** An entry that cites nothing its kind must cite, or whose words hold a number or date that is in none of its sources, is dropped, and the screen says how many were kept and dropped (section 8). The assumption "The client provides at least 12 testers for user acceptance testing." is dropped, because 12 is in none of its sources, and the assumption log shows "Kept 4, dropped 1".
   - Row-level security tests prove that no team member, sponsor or guest reads a draft or a proposed change; that Yousef Karim, a team member, reads only the entries they own or are named in, every approved version of the responsibility matrix, no stakeholder row and no version of the stakeholder register, risk register or communication plan; and that an observer reads no register entry, budget line or budget figure.
4. **Gap checks.** Each check in section 7.1 fires on a fixture that has the gap and stays silent on one that does not, and so does each date check in section 7.2. Identical checks are grouped. Dismissing one needs a reason, which is kept and shown again if the check returns.
5. **The live risk register.** Yousef Karim, owner of "The production environment is late because hosting is not approved.", records "Still likely" in one tap, and its review date moves to the next progress report.
6. **Budget.** The seeded lines and costs show "SAR 406,500.00 spent of SAR 3,600,000.00, for work worth SAR 374,400.00 by the budget." Hana imports the finance fixture: the row that matches no line is left out, and spent reads SAR 470,500.00. No cost names a person.
7. **The four Phase 1b plans** show the live registers and keep a frozen copy at each approval (section 13). The step 3b migration, run on a fixture project in each of the three states of section 13, leaves the confirmed entries, drafts and proposals (origin `plan`) that section describes.
8. **Exports.** Every register exports to Excel, Word and PDF, in English and Arabic, and the files open correctly (section 14).
9. **Visuals.** Every Today, Plan and Run page that section 12 gives a visual, and Report → Stages, passes the "cover the text" check. The pages section 12 lists as having none are records, forms or lists with nothing to judge at a glance, each with its reason. On every visual (`docs/design-system.md` section 14.5):
   - its title states its answer;
   - touching any part opens the items behind it;
   - no meaning rests on colour alone;
   - no pie chart, 3D chart, needle gauge or decoration appears;
   - a phone shows at most one main visual above the fold, drawn for the phone rather than shrunk;
   - values are labelled on the visual, not in a legend;
   - numerals follow the person's setting.

   Every visual also has a text equivalent, runs right to left in Arabic, has designed empty, loading and too-little-data states and a reduced-motion version, and is in the screenshot review.
10. **Confidence stays away from the sponsor, from this step** (section 16). Omar Saleh, the sponsor, reads no one else's check-in, no confidence trend, no people prompt and nothing of the private review. Each commitment shows Omar its dated reasons only (overdue, lands late, behind), never a mark from an owner's check-in, on Today's "Commitments late or at risk", on Run and everywhere else. An issue drafted from a check-in shows Omar neither the check-in nor its words. `sponsor.test.ts` signs in as Omar, reads every table and calls every function the sponsor role can reach, and fails if any result holds another person's check-in or a confidence level tied to a person (`docs/architecture.md` section 4.1).

### 1.3 From the old 3b

Items 1, 4 and 5 of gate 3b in `docs/living-plans.md` section 1.2 pass, adapted as sections 9 to 11 describe:
- the scope guard, from request to signed change request;
- decisions, with options and consequences, the choice and the reason, what happened since, what has changed since, and how it turned out;
- memory, which also finds register entries.

Item 6 passes without reports: readiness checks decisions logged, changes handled and requests checked automatically. Two more changes come with the registers (section 17):
- the parties known, who is responsible for what, the top risks and communication were already checked from the approved Phase 1b plans. They now read the live registers instead of the plan's text, and still need the plan approved;
- risks reviewed on their dates, which the manager marked by hand, is now checked.

Items 2 and 3 of that gate (reports and minutes) belong to steps 3c and 3e.

### 1.4 For the whole step

- Every new screen works in English and Arabic (right to left), in light and dark, on phone, tablet and desktop web. Desktop web is the reference, and phone and tablet are built in the same step (E2).
- Every new screen passes axe with no violations and is in the screenshot matrix.
- RLS tests cover every new table for every role (`docs/architecture.md` section 4.1).
- The journeys in section 18 pass.
- Every feature works with Deputy switched off, and every sentence Deputy wrote passed the code checks.
- The design review is in `docs/design-review/`, and the report is in `docs/status.md`.

A failure in any of these fails the build.

### 1.5 Changes to built work

The design asks for these changes to what is already built. They are made in this step's build, not before, and each is in the screenshots, in English and Arabic (`docs/prd.md` section 7, step 3b):
- the Delivering stage becomes «التسليم» in `packages/i18n`, because «التنفيذ» is now the Run space, and the Keeping on course band ends «والتسليم» (decision E23; `docs/design-system.md` section 14.4);
- the Phase 1b plan "Schedule" becomes "Schedule baseline" «خط الأساس للجدول الزمني» in the plan names of `packages/i18n` (decision E22);
- the heading of the risks page becomes «المخاطر والمشكلات», the sub-page's name;
- a milestone is «مَعلَم», plural «معالم», in every string of `packages/i18n`: every string that says «المراحل الرئيسية» or «المرحلة الرئيسية», and every one that writes the singular without its vowel, changes to match, and the words that agree with it are masculine (section 6.9);
- Deputy moves from the toolbar to the sidebar and the rail (`docs/design-system.md` section 8.2);
- the stage ring's done segments become ink, with an outline on the current one (`docs/design-system.md` section 9);
- the Schedule timeline's colours follow the table in `docs/design-system.md` section 14.2;
- the new sub-page row component (`docs/design-system.md` section 9);
- UX-12's list of at-risk commitments for the sponsor shows dated reasons only (section 16).

## 2. Rules this step keeps

- **Nothing invented.** Every entry, date and amount comes from one of these:
  - a confirmed fact, or a quoted passage;
  - the Schedule;
  - a check-in, a task comment, a decision, a change request or an acceptance;
  - something the project manager or co-manager entered, or a finance file they imported.

  When a source is unclear, the screen says so and asks.
- **Code computes dates, counts and amounts.** Deputy's answers have no number or date fields. Every number and date in Deputy's words must appear in what it cites, or that part is dropped.
- **One record, many views.** A risk exists once. The only copies are the frozen copies made when a plan is approved, and they are labelled as such.
- **Drafts until confirmed.** A draft never counts as an entry: not in any sentence or figure about the project, a visual, a gap check, readiness, an export or anyone else's search. The only number a draft adds to is the managers' own count of drafts to confirm, which is work for them, not a fact about the project.
- **The project manager decides.** Only the project manager decides, approves plans, and approves or sends documents. Confirming register entries is shared work with the co-manager, as confirming contract dates is (`docs/living-plans.md` section 4.2).
- **Spaces, not stages.** All four spaces are always open. The project's stage is shown in Report and never locks a space.
- **Calm.** A plain view comes first. Badges count only what needs action. The number on Today is the person's own and is not a score. Nothing ranks or scores a person.
- **Privacy.** RLS enforces every rule in section 16, and tests prove it. From this step the sponsor reads no one else's confidence (section 16). Costs are by line or role, never by person (E8). Judgements about people stay with the managers: stakeholder assessments, and the influence and interest of people on our own side. Deputy drafts no judgement of anyone on our side. Logs hold no contract text, and audit rows hold ids, states and versions only.
- **One look.** Every visual is drawn by `packages/charts`, the same code in the app and in the exports (E12). Colour is never the only signal.
- **Postgres only.** Work is prepared when the project manager or co-manager opens Today, Plan or Run, as in `docs/living-plans.md` section 5, where opening the Overview already runs one step that is safe to repeat. This step adds no service and no scheduler.

## 3. Where it lives

### 3.1 The four spaces

| Space | The question it answers | Arabic question | Its home's visual |
|---|---|---|---|
| **Today** «اليوم» | What needs me now? | ما الذي ينتظرني الآن؟ | The late work with its days, and three figures with their drawings: go-live, commitments, final cost |
| **Plan** «الخطة» | What did we commit to, and how will we deliver it? | بماذا التزمنا، وكيف سننجزه؟ | The contract's line, with the two lines that leave it: where its dates land if the rest goes to plan, and at the pace so far |
| **Run** «التنفيذ» | How is the work going, and who needs me? | كيف يسير العمل، ومن يحتاج إليّ؟ | Every commitment as a stone in its month |
| **Report** «التقارير» | What do I tell people, and what do they see? | ماذا أُبلغ الناس، وماذا يرون؟ | In this step, the lifecycle track, because Report's home is Stages. From step 3c, the visual `docs/reports-and-sponsor.md` section 4.2 sets for each role |

**Deputy** «النائب» is not a space. On a phone it is a round glass button beside the tab bar, at its trailing end (section 3.7). On desktop and tablet it sits in the sidebar and the rail, below the spaces, and opens the Deputy panel. It is reached from every space (`docs/design-system.md` section 8).

**How a space opens.** Each space's home shows, in this order (`docs/design-system.md` sections 8.1 and 14.1):
1. one sentence that answers its question (section 3.2);
2. its visual (section 12). Where the visual carries the answer, the page's title says it, so it is said once: when go-live lands, for the roles that read the Schedule;
3. at most three things, chosen by the rule below;
4. "Show more" «عرض المزيد», which lists every sub-page with its own sentence, so the home reads as a summary of the whole space.

The rule is the same on phone, tablet and desktop, as the additions ask. Today is a page of tiles, at most nine, in the order of section 4, with nothing folded away.

| Space | Who | The three things, in order of priority |
|---|---|---|
| Today | Everyone | What needs the person, the most pressing first (section 4) |
| Plan | Project manager, co-manager | Open gap checks (section 7), those about a passed date first; drafts and proposed changes waiting to be confirmed; contract dates gone by and not marked, then those coming up, whose reminder has started, or the next one (step 3a's "Coming up"). With no register started yet, the first thing is "Start the registers" «ابدأ السجلات» |
| Plan | Team member, sponsor | The next three commitments owed to another party, the soonest due first, each opening its task |
| Plan | Client or vendor representative | The next three open commitments between their party and ours, the soonest due first, each opening it in Run → Commitments |
| Plan | Observer; owner, admin or portfolio lead without a project role | None. The home goes straight to its sub-pages |
| Run | Everyone who has Run | Decisions the person may read that are past their "decide by" date; their own late or at-risk commitments that others wait on; the late and at-risk commitments that matter most, ranked as on Today (overdue first, then those more people wait on, then the soonest due). Each only where the person may read it. Who needs you also heads Tasks → Workload |
| Report | Those who see readiness | Readiness items still missing for the current stage, in the stage's order. Client and vendor representatives see the track only, so their Report home shows no three things. From step 3c, the three things of `docs/reports-and-sponsor.md` section 4.2, by role |

**Run's home as built** is a page of tiles (`docs/design-system.md` section 15). The title counts what is past its date. Then comes what needs the person: the late work, whose it is and the one action that would move it; what is late only behind it; the decisions that wait for the reader; and, for the managers, who has not been heard from. Under "How the work stands" are every commitment by its month, the tasks planned to have started (all that Tasks holds, also those nobody has yet), and the next dates. Each of Run's pages opens from the tile that says what is live on it, so the home needs neither a list of pages nor a "Show more". One press asks everybody the app can reach ("Ask Yousef for a date"); beside it a quieter one, "Write to Dana" «رسالة إلى Dana», opens the letter of Commitments to the first it can't reach, with the others under it and "I've asked in person". Where it reaches nobody, that is the one action. What was done stays there for the day, who was asked apart from who was written to, each with its own Undo. That it was by a letter is remembered on the device it was written on; elsewhere they read as asked.

**Plan's home as built** (`apps/app/src/planHome`) is a page of tiles too. Its title says when go-live lands at the pace so far, and the line under it gives the contract's date and the plan's own. The dark tile says how late that is, over the contract's line with the two lines that leave it. "Show as a list" stands beside it, "How this is worked out" as well for the managers, and the page's one orange action: trying a change, or, while the plan holds no work, what it waits for (the contract, its facts, the Schedule). Then, for the managers, come "Changes tried", the changes kept in What if…, each worked out beside the plan as it is; while none is kept, the same table shows what a first change would do. After them stand the contract's dates that have passed and are not marked, and those coming up. "What the plan rests on" holds Plan's pages in three groups, each with the one thing to know about it (`facts.ts`), and a page with nothing to say has its name alone. At its head the managers find the open gaps (section 7) and the drafts and proposed changes (section 8), each opened over the page; `/plan?focus=drafts-to-confirm` opens the drafts. With no register started, "Start the registers" «ابدأ السجلات» has a tile of its own. The team and the sponsor read the same line and pages without the changes and without what waits for the managers. A client, a vendor and an observer read the sentence of section 3.2, then their pages. The page is shown once all of it is there. A part that is slow or never comes holds it back for eight seconds at most once its main part is there; its line then says nothing until it comes.

**The lifecycle path lives on Report → Stages**, with readiness and, from step 3c, closure work (`docs/reports-and-sponsor.md` section 8). In this step Report's home is Stages, so the track is its visual. From step 3c Report's home is the one `docs/reports-and-sponsor.md` section 4 designs; its eyebrow line names the current stage ("Report · Management stage 1 of 4 · Starting up" «التقارير · مرحلة الإدارة 1 من 4 · الانطلاق») and links to Stages, where the track stays.

### 3.2 Opening sentences

Each sentence is composed by code from what the person may read. When a role may see no part of a sentence, that part is left out.

**Counts in Arabic.** Every Arabic pattern with a count follows Arabic plural rules through the six plural forms in `packages/i18n`: zero, one, two, few (3 to 10, 103 to 110, …), many (11 to 99, …) and other (100 to 102, …). A fixed plural is never put after every number. In the Arabic patterns of this note, as in `docs/reports-and-sponsor.md`, a count with its noun is written `{n noun}`, with the noun in the singular: `{n التزام}` stands for «التزام واحد», «التزامان», «3 التزامات», «12 التزامًا» or «100 التزام», as the count needs. Words that agree with the noun, and a preposition joined to the count, take the same form: «بيوم واحد», «بيومين», «بـ3 أيام», «بـ12 يومًا». Most patterns give zero a sentence of its own. Where a pattern has none, the zero form comes from `packages/i18n` too. The Today table below spells out every form, because its noun changes most.

**Today.** The count is the things that need the person (section 4), the same as beside Today in the sidebar and on the phone's tab.

| Count | English | Arabic |
|---|---|---|
| 0 | Nothing needs you today | لا شيء بحاجة إليك اليوم |
| 1 | 1 thing needs you | أمر واحد بحاجة إليك |
| 2 | 2 things need you | أمران بحاجة إليك |
| Few (3 to 10, 103 to 110, …) | {n} things need you | {n} أمور بحاجة إليك |
| Many (11 to 99, …) | {n} things need you | {n} أمرًا بحاجة إليك |

Each kind of Today has a line of its own for a day with nothing in it, such as "Nothing is due from you this week" for a team member (`packages/i18n/src/headlines.ts`).

**Plan.**

Each role reads a sentence built only from what it may read.

| Reader and case | English | Arabic |
|---|---|---|
| Managers, team member, sponsor | {open} of {total} commitments owed to {client} are still open. | {open} من أصل {total التزام} تجاه {client} لم تُنجَز بعد. |
| The same, no one owning any of it yet | {n} dates are owed to {client}; no one owns them yet. | {n مواعيد} مستحقة لصالح {client}، ولا أحد مسؤول عنها بعد. |
| The same, no one owning some of what is open | {open} of {total} commitments owed to {client} are still open. No one owns {n} of them yet. | {open} من أصل {total التزام} تجاه {client} لم تُنجَز بعد. ولا أحد مسؤول عن {n} منها بعد. |
| The same, nothing owed to the client yet | Nothing is owed to {client} yet. | لا التزام تجاه {client} حتى الآن. |
| Client or vendor representative | {open} of {total} commitments between {party} and {us} are still open. The next, {name}, is due {date}. | {open} من أصل {total التزام} بين {party} و{us} لم تُنجَز بعد. أقربها موعدًا «{name}»، في {date}. |
| Client or vendor representative, nothing open | Every commitment between {party} and {us} is done. | أُنجزت كل الالتزامات بين {party} و{us}. |
| Observer; owner, admin or portfolio lead without a project role | The project's contract date is {finish}, and {people} people from {parties} parties are on its team. | موعد العقد للمشروع {finish}، ويضم فريقه {people شخص} من {parties طرف}. |

How it is computed:
- `{client}` is the party whose role is client. `{open}` and `{total}` count commitments (assigned tasks that are not summaries, `docs/commitments.md` section 1) whose `owed_to_party_id` is that party; open means not done.
- For the roles that read the Schedule (the managers, team members and the sponsor) the sentence stands under the contract's line. When go-live is due and when it is expected is said by the page's title, the line under it and the drawing (section 3.1), so each date is said once, with what it rests on.
- A client or vendor representative counts the commitments between their party and ours, through `app.my_party_commitments`. `{name}` and `{date}` are the open one due soonest. They read no Schedule, so the page gives them no date of go-live.
- Observers and people without a project role read neither commitments nor the Schedule. Their sentence uses the project's own contract date (`finishes_on`, the "Contract date" of the status strip) and the team list they can open. With no contract date, only the second part is said: "{people} people from {parties} parties are on the team." «يضم الفريق {people شخص} من {parties طرف}.»
- What is owed is read from the plan, every task of its own that is owed to the client (`owedTo` in `apps/app/src/commitments/owed.ts`), whether or not anyone is assigned to it: a date nobody has taken on is owed all the same.
- On the demo, 8 commitments are owed to Qamar Health Cluster. Project kick-off is done, so 7 are open. Salma Rahman, the client's representative, reads the commitments between Qamar Health Cluster and Sarab Systems.

**Run.**

| Case | English | Arabic |
|---|---|---|
| Some late and some at risk, people waiting | Of the {n} commitments planned to have started by now, {late} are late and {atRisk} at risk, and {people} people are waiting on you. | من بين {n التزام} كان مخططًا أن تبدأ حتى اليوم، فات موعد {late}، و{atRisk} في خطر، وينتظرك {people شخص}. |
| Only late, or only at risk | The other part is left out: "… {late} are late." "… {atRisk} are at risk." | «… فات موعد {late}.» «… {atRisk} في خطر.» |
| None late or at risk | Of the {n} commitments planned to have started by now, {onTrack} are on track and none is late or at risk. | من بين {n التزام} كان مخططًا أن تبدأ حتى اليوم، {onTrack} في موعدها، ولا شيء منها فات موعده أو في خطر. |
| All done | All {n} commitments are done. Or, when others start later: The {n} that have started are done. | أُنجزت كل الالتزامات، وعددها {n}. أو: أُنجزت الالتزامات التي بدأت، وعددها {n}. |
| One at risk that the plan starts later | It is said after the rest: 1 more, not due to start yet, is at risk. | وواحد آخر لم يحن بدؤه في خطر. |
| Nothing started | No commitment has started yet; the first starts on {date}. | لم يبدأ العمل على أي التزام بعد، وأول التزام يبدأ في {date}. |
| Nobody waiting on you | The last clause is left out. | يُحذف الشطر الأخير. |

How it is computed:
- **Planned to have started:** done, or planned to start on or before today, or with progress above 0. The Board lists by status, so a commitment held up at 0 percent is under Not started there and still counts here; the sentence says which set it counts. Done commitments are in the count, because the work bar shows them.
- **Stuck** is not a word of this sentence or of the bar. It is kept for what a person said blocks them (`docs/architecture.md` section 3.19).
- **Late and at risk.** Each commitment is in one place (`placeOf` in `packages/domain/src/trouble.ts`). It is late, in red, when it is not done and its due date has passed. It is at risk, in amber, when it is not late and a reason holds: its owner said at risk, will miss or stuck, the plan lands it after its due date, it is held up, or it is behind. These are the two attention colours of `docs/design-system.md` section 14.2. The work bar's title counts both (section 12).
- **For the sponsor,** only the dated reasons count (`datedReasons`): overdue, lands late, held up and behind. Whether a commitment is held up is read from dates and links alone, so it never stands for an owner's mark. A mark that comes from an owner's check-in (will miss, at risk) never reaches the sponsor, from this step (section 16), so the sponsor's count at risk can be lower than the managers'.
- **On track:** among those planned to have started, not done, not late and not at risk.
- **People waiting on you:** the owners of the commitments that wait on one of your own late or at-risk commitments, each counted once, among the commitments the reader may read. A commitment of yours that is itself held up is left out: those after it wait for the work that holds it up, not for you. Today's people card counts by the same rule.
- On the demo, at 10 March 2027, there are 28 commitments. 12 were planned to have started: 4 done, none on track, 5 late and 3 at risk: the plan lands one after its due date, and two are held up by the late design work (Build appointment booking and Build secure messaging). 16 start later. Layla owns Solution design accepted, which is overdue but held up by Dana Yassin's and Yousef Karim's design work, so nobody waits on Layla, who reads «من بين 12 التزامًا كان مخططًا أن تبدأ حتى اليوم، فات موعد 5، و3 في خطر.» Salma Rahman and Tariq Habib wait on Yousef's design document, so Yousef's sentence goes on "…, and 2 people are waiting on you."
- **The sponsor's count on the demo** is computed from the seed by the same rule, with dated reasons only, and it matches the managers': 5 late and 3 at risk. The seed has one check-in that marks a commitment at risk, Dana Yassin's on UX design and clickable prototype (4 March 2027), and that commitment is already overdue. Omar Saleh sees it as overdue only, and it still counts. Omar owns no commitment, so nobody waits on them, and Omar reads "Of the 12 commitments planned to have started by now, 5 are late and 3 at risk." «من بين 12 التزامًا كان مخططًا أن تبدأ حتى اليوم، فات موعد 5، و3 في خطر.»

**Report.** Until step 3c, Report holds only Stages, and this is the sentence of the Stages page. Step 3c replaces it with the status sentence of the written rule (E9).

| Case | English | Arabic |
|---|---|---|
| Those who see readiness | Management stage: {stage}. {ready} of {total} readiness items are ready. | مرحلة الإدارة: {stage}. بنود الجاهزية المكتملة {ready} من أصل {total}. |
| Client or vendor representative | Management stage: {stage} | مرحلة الإدارة: {stage} |

A manager sets the stage; it is not a fact about the work, so no page says where the project "is" (E167; `managementStage` in `packages/i18n/src/stageWords.ts`). The counts come from `app.readiness_evidence` and `packages/domain/src/readiness.ts`, as on Stages now. `{stage}` is the stage's interface name: Starting up «الانطلاق», Planning «التخطيط», Delivering «التسليم» or Closing «الإغلاق» (`docs/design-system.md` section 14.4, `docs/pmi-alignment.md` section 2.2).

### 3.3 Sub-pages and views

**The shorter menu** (31 December 2026). Beside Today the menu has fifteen lines, and a project that works in sprints or continuous flow has two more, Backlog and Sprint or Flow. Seven pages lost their line without losing anything else. Each stands in the page it is read with, as another view of it or behind a button at its head:

| Page | Stands in | As | Address, unchanged unless said |
|---|---|---|---|
| Documents | Contract | A view | `/plan/documents` |
| Stakeholders | People | A view | `/plan/stakeholders` |
| What if… | Schedule, and on Today | A button | `/plan/what-if` |
| Rehearsal room | Risks | The link *How could it fail?* | `/plan/rehearsal` |
| Not heard yet | Commitments | A view | `/run/not-heard` |
| Decisions and lessons | Run → Decisions | The same page | `/run/decisions`, `/run/lessons`; `/plan/decisions` leads there |
| What the sponsor sees | Reports | The button *See it as the sponsor* | `/report/sponsor` |

Who may see what did not change. Whoever is offered a page and not the one that holds it has a line for it: Documents for everyone who reads no Contract, and Lessons for whoever reads a lesson and no decision. A page that has one view to show a person shows them no choice of views. Search finds each page by the name it has and by the one it had, in both languages (`m.nav.known`). What waited on a line that is gone is said on the page that took it in. Where another document of this folder still names a page by its former place, such as Plan → Team and roles or Run → Not heard yet, this table says where it stands. On a phone, the home of Plan, Run and Report has a tile for each page, with the one fact its own page says first.

The sub-pages of each space, their views and their order are those of `docs/design-system.md` section 8.1, and a change to one is made to both. A view is chosen among the underlined words under the page's title (`apps/app/src/kit/parts/Views.tsx`), which every page shares. Views are not pages and never count as a tap, but each has its own address (`?view=`, or a path of its own where the view was once a page), so links and the command palette reach it. An entry opens as a sheet from `?entry={id}`.

**Plan** «الخطة», `/plan`

| Sub-page | Arabic | Views | Route |
|---|---|---|---|
| Schedule | الجدول الزمني | The grid and timeline, as now; Chains «السلاسل». Its button *What if…* «ماذا لو…» opens the managers' What if… | `/plan/schedule`; `?view=chains`; `/plan/what-if` |
| Backlog | قائمة العمل | Only while the project works in sprints or continuous flow (`docs/delivery-and-agile.md` section 3) | `/plan/backlog` |
| Contract | العقد | Contract «العقد»; Documents «المستندات», with step 3a's Outgoing and Sent. The contract's own dates, payments and facts are one page | `/plan/contract`; `/plan/documents` |
| Scope and quality | النطاق والجودة | Deliverables «المُخرَجات», with step 3a's delivery and acceptance and the quality and acceptance checklist; Changes «التغييرات», the change log; Benefits «المنافع», the benefits tracker | `/plan/scope`; `?view=changes`, `benefits`. A request's page is `/plan/scope/changes/[id]` |
| Charter and plans | الميثاق والخطط | As now | `/plan/plans` |
| Budget | الميزانية | Lines «البنود»; Costs «التكاليف» | `/plan/budget`; `?view=costs` |
| People | الأشخاص | Team «الفريق»; Responsibilities «المسؤوليات», the responsibility matrix; Stakeholders «أصحاب المصلحة», the stakeholder register with the communication plan | `/plan/team`; `?view=responsibilities`; `/plan/stakeholders` |
| Risks | المخاطر | Risks «المخاطر», the risk register; RAID log «السجل الشامل», with the issue, assumption and dependency logs as its filters, shown as chips directly under the view's control. For the managers, the link *How could it fail?* «كيف قد يتعثّر المشروع؟» at its head opens the Rehearsal room | `/plan/risks`; `?view=raid`, with `filter=issues`, `assumptions` or `dependencies`; `/plan/rehearsal` |

**Where each register lives.** Every register of the additions is a sub-page or a view of one:

| Register | Arabic | Sub-page → view |
|---|---|---|
| Responsibility matrix (RACI) | مصفوفة المسؤوليات (RACI) | People → Responsibilities |
| Risk register | سجل المخاطر | Risks → Risks |
| RAID log | سجل المخاطر والافتراضات والمشكلات والاعتماديات (RAID) | Risks → RAID log |
| Issue log, assumption log, dependency log | سجل المشكلات، سجل الافتراضات، سجل الاعتماديات | Risks → RAID log, as its filters |
| Stakeholder register | سجل أصحاب المصلحة | People → Stakeholders |
| Communication plan | خطة التواصل | People → Stakeholders |
| Change log and change requests | سجل التغييرات وطلبات التغيير | Scope and quality → Changes |
| Quality and acceptance checklist | قائمة التحقق من الجودة والقبول | Scope and quality → Deliverables |
| Benefits tracker | متابعة المنافع | Scope and quality → Benefits |
| Decision log | سجل القرارات | Run → Decisions → Decisions |
| Lessons learned | الدروس المستفادة | Run → Decisions → Lessons |
| Schedule and milestones | الجدول الزمني والمعالم | Schedule |
| Budget and cost tracking | الميزانية والتكاليف | Budget |

A view's label is short, so it fits a segmented control on a phone. The register's full name is the page title, the export's title and what search and the command palette show: the RAID log's view is labelled «السجل الشامل», and its page and files are titled «سجل المخاطر والافتراضات والمشكلات والاعتماديات (RAID)».

A view is offered only when the person may read at least one of its entries, as Documents is offered only when the person can open something it holds (`readsDocuments` in `apps/app/src/shell/navOrder.ts` on the UX branch). A sub-page with no view left is not offered. The managers see every view, empty or not.

**Run** «التنفيذ», `/run`

| Sub-page | Arabic | Views | Route |
|---|---|---|---|
| Tasks | المهام | All tasks «كل المهام»; Board «اللوحة»; Workload «عبء العمل». "Mine" «مهامي» is a filter on All tasks and Board, and a team member's own tasks are their Today. As built by the redesign, Mine is the first view, My tasks «مهامي», the person's own tasks as cards (`docs/redesign.md` section 3), so its address is `?view=mine` | `/run/tasks`; `?view=list`, `board`, `workload` or `mine`, as now |
| Commitments | الالتزامات | Who waits for whom «من ينتظر مَن»; All commitments «كل الالتزامات» behind one link (E182); for the managers alone, Not heard yet «لم يصلنا بعد» as a second view (E102) | `/run/commitments`, and `?view=list` for the table; `/run/not-heard` |
| Decisions | القرارات | Decisions «القرارات», every decision the person may read in the order of its date, with To look back on «للمراجعة» as a filter; Lessons «الدروس»; for the managers, From other projects «من مشاريع أخرى» | `/run/decisions`; `?view=lookback`; `/run/lessons`; `?view=from-others`. A decision's page is `/run/decisions/[id]`; the full tables are `/run/decisions/table` and `/run/lessons/table` |
| Meetings | الاجتماعات | From step 3d, and not offered before then: Coming up «القادمة»; Being arranged «قيد الترتيب»; Past «السابقة»; from step 3e, Glossary «مسرد المصطلحات», for the managers (`docs/meetings-and-minutes.md` section 3). Offered to everyone who may propose a meeting, empty or not, because "Propose a meeting" is there; to an observer, who cannot propose, only once they are invited to one (section 3.6) | `/run/meetings` |

The rule for views holds here too: a team member or the sponsor is offered Decisions only while at least one decision involves them.

**One record, two views** (E18). Two subjects show the same records in two spaces:
- commitments: what was committed in Plan → Contract, and how each is going in Run → Commitments;
- the team: the list and the responsibilities in Plan → People, and workload and who needs you in Run → Tasks;

The decisions once stood in both, the whole log in Plan and the open ones in Run. They are one page in Run since the shorter menu (below).

A decision's page has one address. Its back button returns to the list, or to where it was opened from. Its title is the question itself, in every state, so whoever comes from a notification or a link reads what is asked first. Under it stand how long is left, whose answer it is or what became of it; then who has it and the one thing to do; then what each answer leads to and what it rests on. The old 3b's Decisions page, a page of its own beside the spaces, is not added (`docs/prd.md` section 7).

**Report** «التقارير», `/report`. Its sub-pages, in this order:

| Sub-page | Arabic | From | Route |
|---|---|---|---|
| Reports | تقارير المشروع | Step 3c. For the managers its button *See it as the sponsor* «عرضه كما يراه الراعي» opens the sponsor's home (`/sponsor`) as the sponsor sees it | `/report/reports`; `/report/sponsor` |
| Stages | المراحل | This step: the lifecycle track with the current stage marked, and readiness; closure work from step 3c (`docs/reports-and-sponsor.md` section 8) | `/report/stages` |
| Health | صحة المشروع | Step 3c, for the managers only (E30): the health rings «حلقات صحة المشروع», the finish forecast and budget against work done | `/report/health` |

In this step Report's home is Stages with the Report sentence above it. From step 3c the home is the one `docs/reports-and-sponsor.md` section 4 designs, and its eyebrow names the stage and links to Stages (section 3.1).

Report's sub-pages follow the rule for views above: a sub-page is offered only while it holds something the person may read, and the managers see every one. So outside the managers, Reports is offered from step 3c once there is a sent report the person may read (`docs/reports-and-sponsor.md` section 3). For a client's or a vendor's people that is all Report holds, so it opens on Reports, and without one there is no Report. The sponsor is offered it once a report has been sent to them. The seed sends none, so on the seeded demo the sponsor's Report holds Stages only.

**Today** «اليوم», `/today`, with the meeting brief at `/today/brief/[id]`. Today has no sub-pages: each item opens where it lives.

### 3.4 Where every page went

**Existing pages**

| Page today | New home | Route |
|---|---|---|
| Overview | Today | `/today` |
| Meeting brief | Today, from "Prepare another meeting" at its foot | `/today/brief/[id]` |
| Project plan | Plan → Schedule | `/plan/schedule` |
| Tasks: All tasks, Board, Workload | Run → Tasks | `/run/tasks` |
| Tasks: My tasks ("What matters now") | The team member's Today. For the managers, their own tasks are the "Mine" filter on Run → Tasks | `/today`; `/run/tasks?filter=mine` |
| Commitments: the two lists, and all of them in a table | Run → Commitments | `/run/commitments` |
| Commitments → Contract dates, with About the contract (3a) | Plan → Contract → Dates, and About the contract as a view of its own | `/plan/contract?view=dates`, `?view=about` |
| Documents, the contract reading, and step 3a's Outgoing and Sent | Plan → Contract → Documents | `/plan/documents` and below |
| Charter and plans | Plan → Charter and plans | `/plan/plans` and below |
| Team | Plan → People | `/plan/team` |
| Stages | Report → Stages | `/report/stages` |
| Delivery and acceptance (3a, on a milestone's task sheet) | Unchanged on the task sheet, and summed up in Plan → Scope and quality → Deliverables | Task sheet |
| Deputy panel, with step 3a's What Deputy did | The Deputy panel, reached from every space | No route |

**New pages, in this step and the next three**

| Page, view or register | Home | Step |
|---|---|---|
| What we committed to | Plan → Contract | 3b |
| Payments: the fee's instalments, each with its payment request from step 3a | Plan → Contract; each request opens its document page | 3b |
| Each register | The sub-pages and views of section 3.3, one home each | 3b |
| Budget and cost tracking | Plan → Budget | 3b |
| People and roles, with the responsibility matrix (RACI) | Plan → People, its Team and Responsibilities views | 3b |
| Work status (done, on track, late, at risk) | Run's home, with the work bar | 3b |
| People needing you ("Who needs you") | Run's home counts them; they head Run → Tasks → Workload | 3b |
| Every decision, and the project's lessons | Run → Decisions; the open ones and those to look back on are counted on Today | 3b |
| The path, with readiness | Report → Stages | 3b |
| Closure work: acceptance evidence, final payments, handover and lessons | Report → Stages, under the Closing stage (`docs/reports-and-sponsor.md` section 8); the closure pack is Phase 5 | 3c |
| Reports | Report → Reports | 3c |
| Health and forecast: the seven rings, the finish forecast, budget against work done | Report → Health | 3c |
| The sponsor view preview | Report → Reports → *See it as the sponsor*, for the managers; the sponsor's own home is `/sponsor` | 3c |
| Meetings | Run → Meetings | 3d |
| The next meeting on Today | Today, among its dates (section 4) | 3d |
| Minutes | Each opens from its meeting in Run → Meetings | 3e |

### 3.5 Old routes

Old routes stay as redirects for one release. Each keeps its query parameters (`passage`, `tab`, `version`, `focus`, `add`, `invite`, `view`, `filter`), and a test opens every one with each parameter it takes. The links inside the app move to the new routes in the same change, such as the second-opinion rows of "Waiting for your decision" (`/plan/plans/[kind]?focus=second-opinion`) and the "Your commitments" line.

| Old route | New home |
|---|---|
| `/` | `/today` for everyone |
| `/overview` | `/today` |
| `/overview/brief/[id]` | `/today/brief/[id]` |
| `/plan` with a parameter (the status strip's `/plan?filter=late`) | `/plan/schedule` with the same parameters |
| `/plan` with no parameter | **Changes meaning:** it is now Plan's home, not the Schedule. A bookmark to the old Project plan lands one tap from it, because the Schedule is the first row of Plan's home. A test opens both forms |
| `/tasks` | `/run/tasks` |
| `/tasks?view=mine` | `/run/tasks?view=mine` for the project manager and co-manager, Run → Tasks' My tasks view as built (section 3.3); `/today` for a team member, whose Today is "What matters now"; `/today` for anyone without Run → Tasks |
| `/tasks?view=list`, `board`, `workload` | `/run/tasks` with the same view |
| `/commitments` (any view and filter) | `/run/commitments` with the same view and filter |
| `/commitments?view=dates` (3a) | `/plan/contract?view=dates` |
| `/documents`, with any view (3a adds `outgoing` and `sent`) | `/plan/documents` with the same view |
| `/documents/review` | `/plan/documents/review` |
| `/documents/[documentId]` | `/plan/documents/[documentId]` |
| `/documents/outgoing/[id]` (3a) | `/plan/documents/outgoing/[id]` |
| `/plans`, `/plans/[kind]`, `/plans/kickoff` | `/plan/plans`, `/plan/plans/[kind]`, `/plan/plans/kickoff` |
| `/team` | `/plan/team` |
| `/stages` | `/report/stages` |

The redesign's phone homes, `/space/plan`, `/space/run` and `/space/report`, redirect to `/plan`, `/run` and `/report`. The old 3b's `/decisions` was never built, so it needs no redirect. `/plan/decisions` and everything below it lead to Run's Decisions, and `?view=lessons` and `from-others` to the lessons beside it. The table is `apps/app/src/shell/moved.ts`; `moved.test.ts` checks every row with each parameter, and a journey opens each old route in the browser.

### 3.6 By role

The four spaces are the same for every project role, each showing only the sub-pages and views that role may use (E10). A space with no sub-page the role may use is not shown.

| Role | Today | Plan | Run | Report |
|---|---|---|---|---|
| Project manager | Today (section 4) | Every sub-page and view; What if… from the Schedule, and the Rehearsal room from Risks (section 3.3) | Tasks; Commitments, with Not heard yet; Conversation; Decisions, with the lessons | Stages |
| Co-manager | Today without the rows only the project manager acts on | Every sub-page and view, as for the project manager | Tasks; Commitments, with Not heard yet; Conversation; Decisions, with the lessons | Stages |
| Team member | Their own work: what needs a word from them and who waits behind it, their commitments in figures, and what comes next (section 4) | Schedule; Contract → What we committed to; Team and roles, with Responsibilities; the other register sub-pages, each with only the views that hold an entry they own or are named in (section 16), and never Budget, Changes or Stakeholders → Register, because they read no stakeholder row (decision E37); Documents when a document is shared with them; Charter and plans: the approved versions of the charter, the scope statement, the Schedule baseline and the responsibility matrix, the risk register and communication plan only as links to their registers, where they see their own entries, and no stakeholder register (section 13) | Tasks, with Workload showing their own row; Commitments; Decisions, those involving them | Stages |
| Sponsor | Their own home, `/sponsor`, in place of Today (E10): the decisions that wait for them, how the project stands, and the contract's other dates | Schedule; Contract → What we committed to; Team and roles; the other register sub-pages with every confirmed entry, except stakeholder assessments, the influence and interest of people on our side, and Changes, and only the decisions involving them; Documents when shared; Charter and plans: the approved and replaced versions of every plan, except stakeholder register versions approved before this step (section 13). All read-only. No Budget in this step: the sponsor's budget totals come with their home in step 3c, through `app.budget_summary` (`docs/architecture.md` section 3.9) | Commitments, with dated reasons only: no other person's check-in or confidence, and no confidence trend (section 16); Decisions, those involving them | Stages; from step 3c, Reports too, once a report has been sent to them (section 3.3) |
| Client representative | A delivery that waits for their answer, with the answer beside it, or what their side owes and can give now; then what each side is due to give the other, unless that is only the one piece already shown | Team and roles → Team; Documents when shared | Commitments between their party and ours | Reports, once a report or a closure pack has been sent to their party. Until then there is no Report, and of the project's stages, where they would read one word, no line speaks |
| Vendor representative | As the client representative, without deliveries to accept | Team and roles → Team; Documents when shared | Commitments between their party and ours | Reports, once a report or a closure pack has been sent to their party. Until then there is no Report, and of the project's stages, where they would read one word, no line speaks |
| Observer | Where the project stands and what is coming | Team and roles → Team; Documents when shared | Not shown in this step. From step 3d, Meetings alone, once they are invited to a meeting (below) | Stages, with readiness |
| Owner, admin or portfolio lead without a project role | The project at a glance | Team and roles → Team; Documents when shared | Not shown | Stages, with readiness |
| Guest with no project role | No project, so no spaces: the "No projects yet" page with any invitation waiting | – | – | – |

- The sponsor is offered no Tasks, as now: they are assigned no work and cannot edit.
- Contract → Dates, Payments and About the contract are the managers' only, as step 3a's Contract dates are. Anyone else reads a payment request shared with them under Documents → Sent, as in step 3a.
- **An invited observer gets Run, from step 3d.** An observer reads only the meetings they are invited to, answers the times offered and cannot propose (decision E33; `docs/architecture.md` section 4.1), and their meetings are in Run → Meetings (`docs/meetings-and-minutes.md` section 3). So from their first invitation Run is shown to them with one sub-page, Meetings, holding the meetings and proposals they are invited to, under the rule of section 3.3 that a sub-page is offered only while it holds something the person may read. It stays while they can read any of them, past meetings included, so it is added once rather than coming and going with each invitation. Their invitations also reach them on Today (`docs/meetings-and-minutes.md` section 3), which is their route until Run is shown, such as on iOS before the tabs are next built (section 3.7). People without a project role are not on the project, so no proposal invites them and they never have Run.

**From the per-role navigation built this morning** (`apps/app/src/shell/navOrder.ts` and `docs/design-system.md` section 8, on the UX branch), these stay:
- one ordered list per role drives the sidebar, the rail, the phone tab bar, the sub-page rows, each space's home and the command palette, so they always agree;
- a page the role cannot use is not offered;
- Documents is offered outside the managers only when a document's text is shared with the person, and roles that normally read documents keep the link while the list loads;
- badges count only what needs action, with the same four rules. Today, formerly the Overview, shows the things that need the person today, in the strong style: the count of section 4, the same as in the page's line, so 33 facts to check are one. Nothing else in the navigation carries a number: what waits on another page is said in words on its space's own page, such as "33 facts to check" beside Contract on Plan's. What is undated, under "When you have time", is not counted;
- the role "none" for owners, admins and portfolio leads without a project role;
- the labelled tablet rail, 96 wide, with captions under the icons;
- an invitation waiting is the first item in the account menu;
- no line leads a client or a vendor to Stages; its address still shows them the track only.

These are replaced:
- the flat, ordered page lists become the four spaces with their sub-pages;
- `landingFor` (the role's first page) becomes Today for everyone;
- the per-role phone tabs (three pages and Deputy, then More) and `tabsBeforeDeputy` become the space tabs;
- the More sheet becomes each space's home, which lists its sub-pages;
- "Stages stays a page of its own" becomes Stages inside Report;
- one change in reach: Stages is added for owners, admins and portfolio leads without a project role, because they already see readiness (`app.sees_readiness`).

### 3.7 By device

The layouts and widths are those of `docs/design-system.md` section 5. The sidebar, rail, toolbar, tab bar, sub-page row and their icons are its section 8, which is the visual design of this section. What this step adds:

- **Desktop sidebar.** Below search, the four spaces. The space that holds the current page is open, listing its sub-pages. Selecting a space's name opens its home, and its chevron opens or closes the list without leaving the page. Deputy sits below the spaces and opens the Deputy panel.
- **Tablet rail.** The four spaces with their captions, expanding over the content to the full sidebar. The current space's sub-pages sit in the sub-page row under the page header, so any page is two taps: its space, then its sub-page.
- **Phone tab bar.** Today, Plan, Run, Report, with Deputy as a round glass button of the bar's height beside it at the trailing end, mirrored to the leading end in Arabic, rather than in its centre: decided under the owner's delegation on 7 December 2026 so the phone keeps the system's tab bar (open decision 1 in `docs/status.md`; `docs/design-system.md` section 8.3). Someone with no Run (the observer, and the roles without a project role) gets Today, Plan, Report and the Deputy button. From step 3d an observer gains Run, holding Meetings alone, from their first invitation (section 3.6), and the bar becomes Today, Plan, Run, Report. On web and Android the tab appears at once. On iOS it appears the next time the tabs are built, when they sign in or open the project, because changing the tabs while they show rebuilds them (`docs/design-system.md` section 8.3); until then the invitation opens from Today. - **Two taps, counted exactly.** A tap here is a press that opens another page: a tab, a sub-page's row, or a link that opens a page. A space's tab opens its home, which lists its sub-pages as an inset grouped list after its answer (the redesign's drill-down list, `docs/redesign.md` section 4, which takes the place of the row of pills on a phone), so every sub-page is its tab and then one tap. A space without a home of its own opens its one page from the tab: Report, whose home is Stages until step 3c, and a client's or vendor's Run, which holds their Commitments alone. A sub-page opens on top of its space's home with a back button.
  - Choosing a view in the segmented control, or a filter chip, changes what the page shows without opening another page, so it is counted apart, as a choice. Every register is at most two choices from its sub-page, and both controls show on a 390-wide phone without scrolling: the risk register is the default view of Risks and issues (no choice), the RAID log is one choice, and the issue, assumption and dependency logs are two (the RAID log, then their chip).
  - Every view and filter has its own address, so a link, a search result or the command palette opens a register in one step.
  - The test in section 1.1 counts taps and choices for every sub-page and register, on each role's phone bar.
- **The same home everywhere.** One sentence, one visual, at most three things and "Show more", on phone, tablet and desktop (section 3.1). A wide screen shows the three things side by side; it does not show more of them.
- **Landing.** Everyone lands on Today. From step 3c the sponsor lands on their own home, `/sponsor`, which takes the place of their Today (E10). Someone with no project lands on "No projects yet".

**Rejected:**
- Keeping the per-role flat lists and adding spaces as headings. That keeps eight to ten items in the sidebar and answers none of the four questions.
- A sub-page per register. Fifteen rows under Plan would bury the Schedule. Grouped by subject, Plan has seven sub-pages, and each register sits beside the records it is read with: the RAID log beside the risks, the communication plan beside the stakeholders.
- The issue, assumption and dependency logs as views of their own beside Risks and the RAID log. Five segments do not fit a phone's control in Arabic, and the three logs are the RAID log filtered, so they stay its chips.
- Folding Today's rest under "Show more". It was built so first. A folded part is a part that is forgotten, so the page now holds few enough things to show them all.
- One Registers sub-page holding them all. A manager looking for the budget or the matrix would have to know that it is called a register.
- Locking Run until Plan is approved. The additions say spaces, not stages.

## 4. Today

Today is a page of tiles (`docs/design-system.md` section 15), rebuilt on 24 December 2026. It was first three cards under a ring, with the rest under "Show more". It holds three things in one order: what needs the person, how things stand, and what can wait. What each role's page holds is in `docs/commitments.md` section 6, the sponsor's in `docs/reports-and-sponsor.md` section 11, and several projects together in `docs/one-today.md`.

**What needs the person** is one list, `matters.list` (`packages/domain/src/matters.ts`), composed by the server as the person:

| Who | What is in it |
|---|---|
| Project manager, co-manager | Late work that others wait on, one entry for each path; other late work; a task whose owner says it will miss; the questions the contract leaves open; a delivery without an answer (the project manager's); a decision asked of the sponsor whose day has passed; facts to check; a client's request to check; a decision to make (the project manager's); a risk, issue or dependency past its date (section 7.2); unfinished work to move; the sprint's moments; a value due; a decision to look back on |
| Team member | Their own work that is late or at risk and can start, with no word on it today; what a manager asked them about; the sprint's moments; a value due |
| Client or vendor representative | A delivery that waits for the client's answer; what their side owes, is late and can start, with no word on it today |
| Sponsor | Each decision addressed to them; a value due |
| Observer, roles without a project role | Nothing |

- **One thing is one entry,** whatever its number: 33 facts to check are one sitting of work. Work that something earlier holds up is shown as waiting and is never one of them.
- **It is counted once.** The page's line, the sidebar, the rail and the phone's tab say its length. Nothing on the page is counted beside it.
- **The managers' page has four tiles for it at most.** What there is no tile left for stands in one pile, in the list's order. A decision or a request to answer within the week goes before the others, in a tile of its own or in front in the pile, so that its day is in sight however much else there is.
- **What was done stays in its place** until the page is left, and says what was done, with Undo where it can be undone. The number follows at once.
- **"Not this week"** «ليس هذا الأسبوع» puts an entry off for the person who pressed it, until next week or until something new is in it: another late task, a day that has passed, a reminder.

**How things stand:** for the managers go-live, the commitments and the final cost, each a figure with its drawing and the way to the page behind it; for the others what they may read of it.

**What can wait,** for the managers: "Coming up", the next dates whoever's they are, except the contract's next date on a day it has a tile of its own, with the meetings, the days of the sprints and the releases (`docs/delivery-and-agile.md` section 11.2, which the team has too), and from step 3c the day on which the sponsor will read a worse status (E9; `docs/reports-and-sponsor.md` section 10); and "When you have time" «عندما يتاح الوقت», a count and a way in for each kind of undated work (`laterRows`): documents and plans to approve, second opinions, contract dates to set, drafts to confirm (section 8), gaps in the registers, lessons and the rehearsal, after what the conversation holds for the reader and what a colleague asked them to check in Knowledge (`docs/knowledge-and-archive.md` section 15). None of it is counted.

**What each opens.** Each entry and each kind opens what it counts, filtered to it. The rows only the project manager acts on now stay theirs; the co-manager sees the rest. The people to talk to are behind "Private to you" at the foot and are never counted: talking to someone is not a task with an end. A decision asked of the sponsor is theirs to answer, so it is no decision to make here (`decisionCounts` in `packages/domain/src/decisions.ts`). "Drafts to confirm" opens the register that holds them when they are all drafts of one register, else Plan's home at its "Drafts to confirm", which lists each register's drafts, opening that register, and the proposed changes themselves, each opening its sheet to apply or set aside. "Entries past their date" opens the risk register, the issue log or the dependency log when they are all of one kind, else the RAID log, which lists what needs attention first. Both are counted by the server for the managers only (`drafting.state`).

**Not a score.** The server keeps no history of what a person did on a day, no streak and no percentage, and the number never appears in a report, an export, readiness, health or the portfolio. Nobody is shown another person's.

**Rejected:**
- Counting every fact or issue on its own. 33 items would say the day is lost before it starts.
- A ring that fills as the day's items are handled, kept on each device. It was built, and taken out when Today was rebuilt: it said the same number a second time, and a second device counted its own.
- Showing one person's number to anyone else, such as the project manager's to the co-manager or the sponsor. It would turn an aid into a measure of the person.

## 5. One record, many views

The tables are in `docs/architecture.md` section 3.8. In short:

| Table | What it holds | The registers that read it |
|---|---|---|
| `register_entry` | Risks, assumptions, issues, dependencies, lessons and benefits: kind, number per project and kind (R4, A2, I1 and so on), title, description, owner, the people named, status, raised on, review on, closed on, and the fields each kind adds | Risk register, RAID log, issue log, assumption log, dependency log, lessons learned, benefits tracker |
| `stakeholder` and `stakeholder_assessment` | A person or a named group, their role, influence and interest, and who on our side owns the relationship; the managers' assessment, append-only | Stakeholder register |
| `raci_assignment` | A subject (a deliverable, a task or an activity) × a person × R, A, C or I | Responsibility matrix |
| `communication_item` | One message, regular or a notice (section 6.8): what, audience, purpose, frequency as written, channel, owner, kind, language | Communication plan |
| `budget_line`, `cost_import`, `cost_entry` | Lines with their planned amounts and the Schedule task whose progress counts as their work done; imports; costs by line, typed or imported | Budget and cost tracking |
| `quality_check` | One check on one deliverable or task, with its status and evidence | Quality and acceptance checklist |
| `decision` | As `docs/living-plans.md` section 10 | Decision log |
| `change_request` | A request from receipt to outcome | Change log |
| `record_link` | Links between records: threatens, became, depends on, raised in, affects, related | Every register, both ways |
| `gap_check_answer` | Dismissed gap checks with their reasons | Section 7 |
| `register_proposal` (new, section 8) | A change proposed to a confirmed entry: the entry and the version it was read at, the proposed fields or setting the entry aside, a reason, its references, its origin (Deputy, code, or `plan` for the carry-over of the four Phase 1b plans, section 13) and its state (open, applied, set aside, stale) | The "Drafts to confirm" group of every register |

What every register row shares (`docs/architecture.md` section 3.8):
- **State:** draft, confirmed or set aside. Code and Deputy write drafts. The project manager or co-manager confirms, corrects or sets one aside, recorded with who and when. An entry a manager adds by hand is confirmed when saved. A manager can also set a confirmed entry aside, with a reason, recorded with who and when: it leaves every view, sentence, figure and export, and stays for the audit.
- **Origin:** where it came from (the contract, one of the four Phase 1b plans carried over by the step 3b migration (section 13), Deputy, a check-in, a decision, from step 3e minutes, or a manager). An entry a manager changes becomes theirs and loses Deputy's reasoning, as in the plans.
- **Sharing:** internal by default, or safe to share outside, set by the project manager or co-manager on an entry or a communication item. A stakeholder row is never safe to share outside, and nothing in this step marks a letter of the matrix or a quality check so, so those rows stay internal.
- **Owner:** a person on our side. Client and vendor representatives do not see register entries in the app (section 16), so they cannot own one.
- **On the project.** Owners, letters and relationship owners count only for people on the project. A person with an account is on the project while that account is a member of it. A person without an account is on the project while their person row exists, since the product has no way to remove one today. Someone who leaves keeps their entries and letters, marked "No longer on the project" «لم يعد في المشروع», and the gap checks read them as having no owner or no A until a manager reassigns them. A deleted person row takes its letters and ownership with it, and the checks read the same way.
- **One row, every view.** The risk register, the RAID log and the issue, assumption and dependency logs are queries over `register_entry`, never copies.

**Rejected:**
- A table per register. Seven tables would hold the same owner, dates, sources and status, and the RAID log would have to join them.
- Keeping the 1b plans' tables as the registers. A versioned document cannot be updated in place each week (UX-51).

## 6. The registers

Every register follows the same pattern:
1. the sentence that answers its question;
2. its visual (section 12);
3. the plain list, each row in words, with what needs attention first;
4. "Full table" «الجدول الكامل», one tap away, with every column, sorting and filters; no column is narrower than its heading, and a table wider than its sheet scrolls sideways with its first two columns held; whoever may correct an entry changes what it is called, who has it, its date and its words in the cells themselves, while its state, its rating and who it is shared with stay on its own page, where what follows from them is said;
5. "Export" (section 14).

Tapping an entry opens its sheet: a side sheet on desktop and tablet, a sheet at the large detent on phone. The sheet holds every field, the sources (each opens its passage, task, check-in or decision), the links, any gap check on it, its history and, for a draft, "Confirm" «تأكيد» as an ink primary button.

Drafts are listed in their own group, "Drafts to confirm" «مسودات للتأكيد», with Deputy's edge when Deputy wrote them (`docs/design-system.md` section 6.3) and none when code composed them.

### 6.1 Responsibility matrix (RACI)

Plan → People → Responsibilities.

- **Purpose.** For each deliverable: who does the work (R), the one person who answers for it (A), who is consulted (C) and who is informed (I). The letters and their Arabic names are those of the 1b matrix: ن المنفّذ, م المساءَل, س المستشار, ع المُحاط علمًا. Every confirmed deliverable is a row, with letters or without. A Schedule task or an activity named in words becomes a row once it has a letter.
- **Plain view.**
  - "Every deliverable has one person accountable." «لكل مُخرَج شخص واحد يُسأل عن نتيجته.»
  - Until the matrix has its first letter, it holds no gap and says so of no one: "No one is named accountable yet for the {n} deliverables."
  - Otherwise: "{n} deliverables need one person accountable." «{n مُخرَج} تحتاج إلى شخص واحد يُسأل عن نتيجتها.»

  Counted over confirmed deliverables: those with no A held by someone on the project (section 5), and those with more than one.
- **Full table.** Row (deliverable, task or activity); Accountable; Responsible; Consulted; Informed; sources.
- **Drafted from:** confirmed deliverables (facts), the team list with parties and roles, and clauses that name who reviews or accepts (the client reviews each deliverable under 7.1, which suggests C for the client's representative). **Kept current from:** people joining or leaving the project, and new confirmed deliverables, each of which adds an empty row. A person who leaves keeps their letters, marked "No longer on the project", until a manager reassigns them (section 5).
- **Confirmed by** the project manager or co-manager, row by row. Only they edit it.
- **As built,** `?view=responsibilities` is a list of the deliverables in the contract's order, the ones to settle first: each with its date and the face of whoever answers for it, or *Choose*. Its large words say how it stands (`headlines.duties`): who has nobody, who has more than one, or that every deliverable has its person; to a reader who doesn't read the contract, only how many have somebody to answer. A row opens to who does the work, who is asked and who is told. The managers give the four parts in one panel, where a person has one part, with an undo; a deliverable that needs nobody is said so with the reason kept (`no_accountable` set aside), also with an undo. Tasks and activities that have a letter stand under the deliverables.
- **Visual.** The list draws nothing: the faces are the picture. The whole matrix, with the people as columns and a letter in each cell, is the full table at `/plan/team/table`, with the export; whoever reads who does what opens it. There a manager gives a letter by typing it (A, R, C or I) and takes it away with Delete; an A given to somebody is taken from whoever had it.

### 6.2 Risk register and RAID log

Plan → Risks, as its two views: Risks and RAID log.

- **Purpose.** Each risk, with its likelihood, impact, owner, response and status, reviewed on a date. The RAID log shows risks, assumptions, issues and dependencies in one list.
- **Scale.** Likelihood and impact are stored from 1 to 5 (`docs/architecture.md` section 3.8) and shown as words:
  - likelihood: rare, unlikely, possible, likely, almost certain «نادر، مستبعد، ممكن، مرجّح، شبه مؤكد»;
  - impact: negligible, minor, moderate, major, severe «ضئيل، طفيف، متوسط، كبير، جسيم».

  The phone's map folds each axis into low (1 and 2), medium (3) and high (4 and 5). A risk carried over from a Phase 1b plan keeps its three-level rating until someone rates it on five points. It sits in its band on the phone's map; on the 5 by 5 map it is listed beside the grid under "Rated on three levels" «مقدّرة على ثلاثة مستويات», with "Rate on five points" as its fix.
- **Plain view.**
  - "{n} risks need attention." «{n خطر} تحتاج إلى انتباه.» One: «خطر واحد يحتاج إلى انتباه.» Two: «خطران يحتاجان إلى انتباه.»
  - None: "No risk needs attention." «لا خطر يحتاج إلى انتباه.»

  A risk needs attention when it is open and any of these holds: it sits in the folded cells high and high, high and medium, or medium and high; it has no owner or no response; it is past its review date. This is the one fixed rule in the registers (section 7.3), and the map says it in words under the grid: "A risk needs attention when one of its likelihood and impact is high and the other at least medium, when it has no owner or no response, or when it is past its review date." «يحتاج الخطر إلى انتباه إذا كان احتماله أو أثره مرتفعًا والآخر متوسطًا على الأقل، أو إذا لم يكن له مسؤول أو استجابة، أو إذا فات موعد مراجعته.» For the managers it goes on "A risk with no review date is listed under the gaps." «أما الخطر الذي لم يُحدَّد موعد لمراجعته فيظهر ضمن الفجوات.», because a missing date is a gap and does not by itself call for attention.
- **Status**, set by the risk's owner in one tap through `app.set_entry_status` (UX-51 step 2):
  - **Still likely** «ما زال مرجّحًا» records a review and sets the next review date. Code proposes the next date of a report in the communication plan that has a date (section 6.8), because reports carry the risks; with none, the owner picks a date.
  - **Happened** «وقع» sets the status to happened. The next time a manager opens Today, Plan or Run (section 2), code drafts an issue linked to it (`became`).
  - **Closed** «أُغلق» sets the status to closed, with an optional note.

  The project manager and co-manager edit everything.
- **Full table.** Number; Risk; Cause; Effect; Likelihood; Impact; Owner; Response; Early sign; Review on; Last reviewed (from its history); Status; Tasks it threatens (`threatens` links); Sources; Safe to share outside.
- **Drafted from:** confirmed facts, open issues from the reading, answers to questions, and the Schedule (critical path, contract deadlines, penalties). **Kept current from:** check-in notes, task comments, decisions and their consequences.
- **Confirmed by** the project manager or co-manager.
- **Visual.** The risk map, likelihood by impact: 3 by 3 on phone, 5 by 5 on tablet and desktop (`docs/design-system.md` section 14.4). Tapping a cell lists its risks; tapping a risk opens its sheet.
- **The RAID log** lists every open entry of the four kinds: number, kind, title, owner, status, the date that matters for its kind (review on, verify by, needed by) and an attention mark. Its filters are the issue, assumption and dependency logs (section 6.4).
  - Sentence: "{n} entries need attention." «{n بند} تحتاج إلى انتباه.» An entry needs attention (`entryNeedsAttention`) when it is past its date, when it asks whether it held (section 6.4), when it has no owner on the project, or for an assumption no one on the project who can verify it, and a risk by its own rule above. An assumption's row names who can verify it, "Layla Haddad can verify it" «مَن يتحقق منه: Layla Haddad», or "No one named to verify it" «لم يُسمَّ مَن يتحقق منه».
  - Visual: one bar per kind, split into needing attention and the rest. Tapping a part lists its entries.

### 6.3 Stakeholder register

Plan → People → Stakeholders.

- **Purpose.** Who has a stake in the project, how much they can sway it, how much they care, and how to keep them where the project needs them.
- **Plain view.**
  - "{n} people to manage closely: {names}." «{n شخص} ينبغي إدارتهم عن كثب: {names}.» One: "1 person to manage closely: {name}." «شخص واحد ينبغي إدارته عن كثب: {name}.» Two: «شخصان ينبغي إدارتهما عن كثب: {names}.»
  - None: "Nobody needs managing closely." «لا أحد ينبغي إدارته عن كثب.»
  - For the managers, a second sentence when it applies: "{m} of them are less engaged than needed." «{m} منهم أقل انخراطًا مما يلزم.»
- **Quarters,** from influence and interest (high, medium or low each), with the names of `docs/design-system.md` section 14.4:
  - **Manage closely** «إدارتهم عن كثب»: high influence and high interest;
  - **Keep satisfied** «الحفاظ على رضاهم»: high influence, interest not high;
  - **Keep informed** «إبقاؤهم على اطّلاع»: influence not high, high interest;
  - **Watch** «متابعتهم»: the rest.
- **Full table.** Person or group; organisation; role in the project; influence; interest; quarter; relationship owner on our side; messages that reach them (from the communication plan); sources. For the managers only: attitude; engagement now; engagement wanted; what they need to hear; how to engage them; assessed by and on.
- **Drafted from:** the project's people with their parties and roles, one row each except the project manager, whose register it is. A manager can add a named group by hand. Deputy drafts influence and interest, each with a reason, **only for the people of other parties and for named groups.** **The assessment is never drafted.** Attitude, engagement and what someone needs to hear are the managers' own judgement about people, and nothing in a contract supports them. The step 3b migration carries a 1b plan's "what they need" and "how to engage" text into the first assessment only from an approved version; text that only an unapproved draft holds is not carried, and the managers write it again (`docs/architecture.md` section 3.8.1).
- **People on our side.** Rating a colleague's influence and interest is a judgement about them, so for people on our side only the project manager and co-manager set the two ratings, and only they read them. Until a manager rates them, our side's people are listed under the map as "Not on the map" «خارج الخريطة», for the managers only. The sponsor reads the register through `app.shared_stakeholders(project)` (`docs/architecture.md` section 3.8), which returns our side's rows with influence, interest and quarter left empty, and the frozen copy kept when the stakeholder plan is approved leaves them empty in the same way (section 13).
- **Nobody else reads it.** Team members read no stakeholder row and no version of the stakeholder plan, because the register holds attitudes and engagement notes about named people (decision E37), so they are not offered Stakeholders → Register (section 3.6). What they must do for a stakeholder reaches them through the communication items they own or are named in, which name who hears from the project and what to tell them (section 6.8). Observers, client and vendor representatives and the organisation's leaders without a project role read none either (section 16).
- **Kept current from:** people joining the project (a new row as a draft); decisions and signed change requests that name a person or a group (a proposed change to their row, section 8).
- **Confirmed by** the project manager or co-manager. A new assessment is a new row; earlier ones are kept, and stand behind a press under the one that counts, the newest first, each with who wrote it and when.
- **Privacy.** Assessments, and the ratings of people on our side, are read by the project manager and co-manager only, never by the person assessed (`docs/prd.md` section 3.2). A manager's own row therefore stands last for them, without a place on the map or a word that it has none, and says that how they stand is for the other managers to write and isn't shown to them. A stakeholder row is never safe to share outside.
- **As built,** the register and the communication plan are one page. It opens on whether every party has a planned message; under that stands each party with what it is told, the days since its last word (the last inbound message or document from it, `notHeard.lastWords`, for the managers only) and its next message. People are listed by how to deal with each: manage closely, keep satisfied, keep informed, watch, with the list as a map in one press. For the managers, people with no place yet stand beside them, one press from being given it. Every column of the full table stands on `/plan/stakeholders/table`, People and Messages. Someone who isn't a manager and may read the register is shown who has a stake in the project and what is sent to whom.
- **Visual.** The stakeholder map, influence by interest (`docs/design-system.md` section 14.4). Tapping a person opens their row; tapping a quarter lists its people.

### 6.4 Issue, assumption and dependency logs

Plan → Risks → RAID log. They are three filters of the RAID log, each with its own sentence, table and export. Their statuses and fields are those of `docs/architecture.md` section 3.8.

**Issue log** «سجل المشكلات». Problems that have happened and need handling.
- **Plain view.** "{n} open issues, {late} past their date." «{n مشكلة} مفتوحة، فات موعد {late} منها.» The sentence is chosen by how many are past their date (`logSentence`): none, and that part is left out; one of two, «فات موعد إحداهما»; both, "both past their date" «فات موعد كلتيهما»; all of more, "all past their date" «فات موعدها كلها». Then why the open ones need attention, so the sentence is never calmer than its rows: how many no one owns (no one to confirm them, for an assumption), and how many assumptions wait for an answer to "Did it hold?". A single open entry gives its reason and its date: "1 dependency still waiting. No one owns it, and it is needed by 15 March." For the managers, a log with nothing confirmed counts what waits below it (`emptyLogSentence`): the drafts and, for issues, the reading's open issues: "No issue confirmed yet: 1 drafted for you to check, and 4 found in the contract."
- **Full table.** Number; Issue; Impact; Action; Owner; Raised on; Review on; Status (open, resolved); Closed on; Linked risk or task; Sources; Safe to share outside.
- **From the contract reading.** For the managers, the reading's open issues (gaps and contradictions in the documents, «المسائل») show as a read-only group at the end, "From the contract reading", each opening its review. They are not copied, and they are settled where they are now.
- **Drafted from:** check-in notes saying at risk or will miss, task comments, a risk marked Happened, and decisions. **Kept current from:** the same sources, and from step 3e, approved minutes.
- **Confidence stays where it was given.** A check-in, with its level and any note, is read only by those its read policy allows (`docs/architecture.md` section 4.1, which leaves out the sponsor, apart from their own check-ins on a commitment they own). An issue drafted from one (origin `checkin`) keeps the check-in in `register_entry.source_checkin_id`, on which the app role has no select grant (`docs/architecture.md` section 3.8). The source is read only through `app.entry_checkin_source(entry)`, which returns it to the project manager, the co-manager and the person whose check-in it is, and to no one else (`docs/architecture.md` section 4.1). Anyone else who reads the issue sees it without that source, even while the check-in policy still lets them read check-ins. Deputy words such an issue as a fact about the work, never as what someone said or how sure they felt. Before the draft is saved, code removes any run of six or more words taken from a cited check-in note, and the name of any confidence level in either language (sure, likely, at risk, will miss; «مؤكد»، «مرجّح»، «في خطر»، «سيتأخر»), and leaves the field empty for the manager to word if nothing is left. A test opens such an issue as the sponsor and finds neither the check-in nor its words.

**Assumption log** «سجل الافتراضات». What the plan takes as true, and whether each has been verified. The interface says **verified** «تم التحقق منه», not "confirmed", so that it is never mistaken for a manager confirming a draft. The database keeps the names of `docs/architecture.md` section 3.8 (the status `confirmed`, the date `confirm_by`, the gap check `assumption_unconfirmed`).
- **Plain view.** "{n} assumptions not yet verified, {late} past their date." «{n افتراض} لم يُتحقَّق منها بعد، فات موعد {late} منها.», chosen by {late} as the issues' sentence is («فات موعد أحدهما»، «فات موعد كليهما»).
- **Full table.** Number; Assumption; What rests on it; Who can verify it «مَن يستطيع التحقق منه»; Verify by «التحقق بحلول»; Task that rests on it; Status (open «مفتوح», verified «تم التحقق منه», proved wrong «ثبت خطؤه»); Closed on, with its evidence; Sources; Safe to share outside.
- **Verify by.** When drafted with a task that rests on it, code fills it with that task's planned start. A manager can change it.
- **Once its work is done.** When every task that rests on an open assumption is done and its date has passed or was never set, the row, its panel and the gap ask "The work that rests on it is done. Did it hold?" «أُنجز العمل المبني عليه. هل صحّ؟» in place of "Late", and it leaves the late count (`asksIfHeld`). Its status stays open until a person answers.
- **Drafted from:** the charter's and scope plan's assumptions, and open questions to the client. **Kept current from:** answers to questions, check-ins and comments on the task that rests on it, and decisions.
- **Proved wrong:** the next time a manager opens Today, Plan or Run (section 2), code drafts an issue linked to it (`became`).

**Dependency log** «سجل الاعتماديات». What the project waits on, inside or outside it, and what others wait on from us.
- **Plain view.** "{n} dependencies still waiting, {late} past their date." «{n اعتمادية} ما زالت منتظرة، فات موعد {late} منها.», chosen by {late} as the issues' sentence is.
- **Full table.** Number; What is needed; On whom (a party or a person); Direction (we wait on them, or they wait on us); For which task (`depends_on`); Needed by; Status (open, met, dropped); Closed on; Sources; Safe to share outside.
- **Needed by.** When drafted with a task, code fills it with that task's planned start. A manager can change it.
- **From the contract.** For the managers, the client's and vendor's obligations on step 3a's calendar show as a read-only group at the end, "From the contract" «من العقد», in date order, with their dates and their marks in words (done, not needed, and "Late" «فات موعده» for a date passed with no mark). They are not copied; they are marked on the calendar as now. Deputy is given them, so it drafts no dependency that repeats one.
- **Drafted from:** the Schedule baseline's dependencies, task comments and check-ins. **Kept current from:** the same, and acceptances.

**Visuals.** The issue and dependency logs use the RAID log's bar, filtered to the kind; tapping a part lists its entries. The assumption log draws its verify-by dates on a date line (`docs/design-system.md` section 14.4), each dot named beside it with its number and date, and "Late" «فات موعده» where the date has passed ("A1 · 10 Jan · Late"); open assumptions with no date are listed beside the line under "No verify-by date" «بلا موعد للتحقق», so the visual holds every one the sentence counts. Tapping a dot or a listed assumption opens it.

### 6.5 Change log and change requests

Plan → Scope and quality → Changes.

- **Purpose.** Every client request, and what became of it.
- **Plain view.** "{n} client requests: {parts}." «{n طلب} من العميل، منها {parts}.» Each part is a status with a count above zero, in this order: being assessed «قيد التقييم», in scope «ضمن النطاق», waiting for the client «بانتظار ردّ العميل», change drafted «تغيير قيد الإعداد», change sent «تغيير مُرسَل», change signed «تغيير موقّع», change declined «تغيير مرفوض», change withdrawn «تغيير مسحوب». One request has one status, said once: "1 client request, being assessed." «طلب واحد من العميل، وهو قيد التقييم.» After journey R6: "3 client requests: 1 in scope, 1 waiting for the client, 1 change signed."
- **Full table.** Number (CR-1, CR-2 …); Origin (client, our side); The request as received, or our own description; From; Received on; Assess by, and the contract rule that set it; Status; Decision and its reason; Change request document; Effect on scope, dates and fee (from the document).
- **One number (E169).** A change request is named by its number in this log wherever it appears: on its paper, in the archive and its search, on the client's documents, in a closure pack and in a custom report. A request that was in scope has a number here and no paper, so the papers are never counted by themselves.
- **Status** is read from the decision and the outgoing document, never stored, so it cannot drift (`docs/architecture.md` section 3.8).
- **Recorded by** the project manager or co-manager; **decided by** the project manager (section 9).
- **Who asked.** A request recorded as the client's names a person of the client's party, or nobody. The log, the day it is answered by, its paper and the reports that count the client's requests all speak of the client, so a vendor's person, or one of ours, is not among the choices, and the server refuses one by name, `notFromClient`, by the same check as for what is said in the conversation (`docs/conversation.md` section 6.2). Someone picked while the request was ours is taken out when it is said to be the client's, and the page says so under the field. A request of our own names anyone. One recorded before this rule keeps whom it names, and its words can be changed without naming anyone else.
- **Visual.** One bar split by status, with requests still being assessed shown as dots on their assessment dates. Tapping a part lists its requests; tapping a request opens its page.

### 6.6 Decision log

Run → Decisions (E18).

- **Purpose.** Every decision, with its options, the choice, the reason and how it turned out.
- **Plain view.** "{open} decisions to make, {late} past their date; {lookBack} to look back on." «{open قرار} بانتظار البتّ، منها {late} فات موعدها، و{lookBack} للمراجعة.» Parts that are zero are said in words. On the demo, before the journeys: "No decision to make; 1 to look back on." «لا قرار بانتظار البتّ، وقرار واحد للمراجعة.»
- **Full table.** Question; Kind (general, request, slip); Raised on; Decide by; Status (open, decided); Options; Chosen; Reason; Agreed with; Decided by and on; Look back on; Outcome (as expected, better, worse, mixed) and its note; Replaces.
- **Filters:** Open; To look back on; Decided.
- **Visual.** A date line of "decide by" and look-back dates, with today marked (`docs/design-system.md` section 14.4). Tapping a dot opens the decision.
- **As built,** the decisions stand in the order of their dates, in place of the date line: those to decide first, the late ones at their head with the task each holds, then those to look back on, then what was decided with what was chosen. The large line says how long the latest one is past its date, else how many are due and by when, else how many are to look back on. The full table is a page of its own (`/run/decisions/table`), and *Add* opens a question to decide.
- **Run → Decisions** shows two of those filters, Open and To look back on, as its views, in the same order. Today counts both. Each row opens the decision's page. Section 10 has the design.

### 6.7 Lessons learned

Run → Decisions → Lessons.

- **Purpose.** What the project learned, written down while it is fresh.
- **Plain view.** "{n} lessons recorded; the latest on {date}." «سُجّلت {n درس}، آخرها في {date}.» None: "No lesson recorded yet." «لم يُسجَّل أي درس بعد.»
- **Full table.** Number; What happened; What we learned; What to do next time; Owner; Status (open, applied); Drawn from (a decision, issue or risk, through `record_link`); Raised on; Sources.
- **Drafted from:** a decision's outcome recorded as worse, better or mixed, a risk marked Happened, and an issue resolved. Code drafts the lesson with "What happened" taken from the source entry. Deputy, when on, drafts what was learned. Nothing counts until confirmed.
- **As built,** the lessons are read as sentences, newest first, in place of the strip: what to do next time under each, and what it cost or saved at its end where that was typed in. Drafts to confirm stand before them, for the managers. A lesson opens beside the list, where a manager corrects it, says who may learn from it, keeps that it was applied, or sets it aside.

### 6.8 Communication plan

Plan → People → Stakeholders, below who has a stake.

- **Purpose.** Each message the project sends, regular or a notice: who it is for, why, how often or on what event, how it goes and who prepares it.
- **Regular messages and notices.** A notice is an item that answers an obligation whose step 3a rule runs from an event, such as clause 11.3 (within 24 hours of becoming aware of a breach). While no rule for it is confirmed, a message that names an event in its own words is a notice too (`waitsForEvent`). A message with neither a date, a rhythm nor an event has no timing yet, and is counted apart; every other item is a regular message (`messageCounts`).
- **Plain view.** "{n} regular messages and {k} notices; nothing reaches {parties}." «{n رسالة منتظمة} و{k إشعار}، ولا يصل شيء منها إلى {parties}.» The second clause names each party on the project, other than our own, that no item's audience reaches, and is left out when every party is reached. A kind there is none of is left out, and messages with no timing are named: "3 regular messages, 1 notice and 1 message with no timing yet." On the demo: "3 regular messages and 1 notice; nothing reaches Bayan Hosting." «3 رسائل منتظمة وإشعار واحد، ولا يصل شيء منها إلى Bayan Hosting.»
- **Full table.** What; Audience (a party, or a group named in words); Purpose; Frequency as written; Channel; Owner; Kind (report, meeting, message); Language; The obligation it answers; Next date; Sources.
- **A rhythm is a schedule.** A message whose frequency gives a rhythm (`messageRhythm`: "Daily", "Every two weeks", "كل يوم أحد") is scheduled though no day is worked out for it: with no dated message the page opens on it, "Team stand-up, every day", and it is not listed under "No date". Only a message on an event ("Within 24 hours of becoming aware of it") or with no frequency is undated.
- **Next date.** When the item answers a confirmed obligation that has a step 3a rule, that rule's next date (6.2 and B.3 in the demo, once journey J1 of `docs/living-plans.md` has run). Step 3c adds rules of the item's own.
- **Drafted from:** confirmed reporting and notice obligations that our side owes (6.2, B.3 and 11.3 in the demo), and the team's ways of working. **Kept current from:** step 3a's confirmed rules.
- **Confirmed by** the project manager or co-manager.
- **Reports from it** are prepared from step 3c onwards (`docs/prd.md` section 7, step 3c).
- **Visual.** Each party with the days since its last word drawn up to today, one bar a day, and its next message beside them; the dated messages of the next weeks on a line of days, each named. A party that needs no message is said so in one press, with an undo. `?view=communication` still opens the page.

### 6.9 Schedule and milestones

Plan → Schedule.

- **Purpose.** The existing Schedule (was "Project plan"), unchanged: tasks, milestones, links, dates, the critical path and the baseline (`docs/plan-and-tasks.md`).
- **The word for a milestone.** In Arabic a milestone is «مَعلَم», plural «معالم», everywhere in the product, and the words that agree with it are masculine. The singular carries its vowel so that it is not read as «معلِّم», a teacher. «المراحل» names only the stages on Report → Stages, never milestones (`docs/reports-and-sponsor.md` section 11.1).
- **Plain view.** When the project is expected to finish, each date with what it rests on (`finishSentence`, `docs/architecture.md` section 3.19). On the demo: "If the rest goes to plan, Go-live is on 26 September 2027, 26 days after its contract date, 31 August 2027. At the pace so far, it is on 8 December 2027, 99 days after it." The day the untouched plan gives the key date, 22 August, is said only where a person moves unfinished work and in the plan's own fields for it, as "planned". Once the key date is done: "Finished on 3 November 2026, 34 days after its contract date, 30 September 2026." With no key date: "The next milestone is {name}: {date} if the rest goes to plan." «المَعلَم التالي «{name}»: {date} إذا سار باقي العمل وفق الخطة.»
- **Full table.** The Schedule's own grid.
- **Visual.** The timeline of milestones and phases above the grid, with the contract date as a line, a deadline tick on each milestone that has one, and the key date named at every size (`docs/design-system.md` section 14.4). The Chains view draws the chains with the longest chain to the finish.
- **Where each milestone is drawn.** On the day it was done, or, while it is open, on the day it is expected if the rest goes to plan, and for a release's milestone at the pace so far (`milestoneDates`): the same days the sponsor's home gives. A milestone with two dates in the contract carries both, "due 15 or 22 June 2027; the contract gives two dates", until its issue is settled. A muted line under the timeline says where the open ones are drawn.

### 6.10 Budget and cost tracking

Plan → Budget.

- **Purpose.** The internal cost budget: what each line may spend, what it has spent, and what the work done is worth by the budget (E8). It holds no fee and no margin.
- **Plain view.**
  - "SAR {spent} spent of SAR {budget}, for work worth SAR {earned} by the budget." «أُنفق {spent} ريال من أصل {budget} ريال، مقابل عمل قيمته {earned} ريال وفق الميزانية.»
  - When it applies: "{n} lines are over their budget." «{n بند} تجاوزت ميزانيتها.»
  - Amounts appear in full, as everywhere in the product (SAR 406,500.00).
- **Not drafted.** No source the product reads holds the internal cost budget (E8). The contract's fee is the client's price, not our cost, so it is never offered as a budget. The managers type the lines.
- **Work done, in plain words.** Each line names one Schedule task, usually a phase, whose progress counts as its work done; a line that names none counts every task no other line counts. Its work done is its budget times that task's percent complete, rolled up by duration as the Schedule rolls it up. A task inside a line's phase that another line counts is left out of the first line's roll-up, so no work is counted twice. The page says so in one line: "Work done is worth what the budget set aside for it: a line half done is worth half its budget." «قيمة العمل المنجز هي ما خصصته الميزانية له: البند المنجز نصفه قيمته نصف ميزانيته.» The forecast to completion is step 3c's.
- **Full tables.** Lines: name; category; role; budget; spent; left; work done; counts the progress of. Costs: incurred on; line; description; amount; finance's reference; source (typed by a named manager, or the import it came from).
- **Costs are entered** by the project manager or co-manager, typed or imported from finance's Excel export. What was spent was spent by today, so a cost of a day that hasn't come is refused as a payment's day is ("That day hasn't come yet. Enter a date no later than today."), and such a row of finance's file is left out and says so.
  - The import shows a preview. Each row is matched to a line by name, ignoring case and spacing, or by a choice the manager makes for each new name.
  - A row that matches no line must be given a line or left out before the import is applied. The import keeps the count of rows read and rows kept.
  - An import is undone as one change.
- **Never by person.** A line is a phase, a role or a supplier. There is no person column, and the description field says not to name people.
- **Visual.** "Budget against work done" (`docs/design-system.md` section 14.4), without the forecast, which step 3c adds. Below it, each line as a bar of spent against its budget, with its work done marked. Tapping a line lists its costs.

### 6.11 Quality and acceptance checklist

Plan → Scope and quality → Deliverables.

- **Purpose.** For each deliverable: what must be true for it to be accepted, the checks that it is, and where its acceptance stands. It sums up step 3a's delivery and acceptance, which stay on the milestone's task sheet.
- **Plain view.** "{accepted} of {n} deliverables accepted; {noCriteria} have no criteria of their own." «قُبل {accepted} من أصل {n مُخرَج}، و{noCriteria} منها بلا معايير قبول خاصة بها.» With none accepted, Arabic puts no past verb after zero. A deliverable has criteria of its own when the contract ties one to it by name or a check exists.
- **Added by hand.** The managers can always add a deliverable here, with its day, how it is accepted and its clause where they know them, and with no Deputy and nothing found that is what the page leads with. How it is accepted becomes its first check. For one with no milestone, a milestone is made in the Schedule with its day, promised to the client, and linked (`docs/living-plans.md` section 4.5).
- **What is not known is said.** Delivery and acceptance are read through the deliverable's task. That is the one a manager linked it to, or, where nobody did, the one whose end its own date is; one due some days after a task has a day of its own, so it isn't linked by that. One function says it (`app.deliverable_tasks`, migration 0207), for this page, for the checks between the registers, and for what a client's representative is asked about. One that is not linked to the plan says "Not linked to the plan yet, so its delivery isn't known here." on its row, in its sheet, on its steps and in the table and the export, never "not yet"; while none is linked, the sentence leaves acceptance out.
- **Criteria tied to no deliverable.** The contract's confirmed criteria that name no deliverable of the project (`unattachedCriteria`) are counted in the sentence with their clauses, "The contract has 2 not tied to one: clauses 7.2 and 7.3.", and listed under the deliverables for the managers; each opens "Add a check" with its words, and saving ties it to the deliverable chosen.
- **Full table.** Deliverable; acceptance criteria (confirmed facts); checks passed of total; delivered on, review ends, and accepted on, by whom or by silence under 7.3 (all from step 3a); payment request (3a).
- **Who sees step 3a's columns.** Delivery, acceptance and payment requests stay the managers', as in step 3a (`docs/architecture.md` section 4.1). Anyone else who reads the checklist sees its criteria and checks only, and the sentence and step track leave out what they may not read (section 3.2).
- **Quality checks** (`quality_check`): the check; the acceptance criterion it comes from; status (not checked, passed, failed, not applicable); evidence (a step 3a acceptance, a document or a note); checked by and on: "Passed, 8 March, by Layla Haddad" «اجتاز في 8 مارس، بحسب Layla Haddad» on its deliverable, to whoever reads the check. The managers record them, because a passed check is evidence toward an acceptance, and an acceptance releases an instalment, which is the managers' in step 3a. A team member reads the checks of the deliverables where they hold R or A in the matrix.
- **Drafted from:** acceptance criteria assigned to the deliverable by the rule of `docs/plan-set.md` section 3, one check each. **Kept current from:** step 3a's deliveries and acceptances.
- **On the demo,** the contract's criterion is given for a "Portal release", which matches neither release, so it goes to neither, and every deliverable starts with no criteria, as UX-58 observed in the scope plan. The sentence reads "5 deliverables have no criteria of their own. The contract has 2 not tied to one: clauses 7.2 and 7.3.", because none of the five is linked to the plan.
- **Visual.** A step track per deliverable: criteria set, checks done, delivered, accepted. Tapping a step opens what it rests on.

### 6.12 Benefits tracker

Plan → Scope and quality → Benefits.

- **Purpose.** What the client should gain from the deliverables, how it will be measured, and who owns it. Measuring after go-live stays in Phase 5.
- **Before go-live** (27 December 2026) the page says what can be done before then: how each is measured, whose it is and what it rests on. "Import values" and "Show as a list" come once there is something to import into or to list, and "Mark as not met" and "Stop measuring" once measuring has started; until then a benefit no longer wanted is set aside with its reason.
- **Plain view.** "{n} benefits recorded, resting on {m} deliverables; measuring starts after go-live." «سُجّلت {n منفعة} تستند إلى {m مُخرَج}، ويبدأ قياسها بعد التشغيل.»
- **Full table.** Number; Benefit; Measure; Starting value; Target and target date; Owner; Deliverables it rests on (`depends_on` links); Status (planned; realised and not realised arrive with measuring in Phase 5); Sources.
- **Drafted from:** the scope facts and the charter's objectives. A measure is words. A starting value or target is filled only when a source gives one. **Kept current from:** decisions, signed change requests and acceptances that touch a deliverable a benefit rests on, each a proposed change (section 8).
- **Visual.** Benefit links (`docs/design-system.md` section 14.4): each benefit joined to the deliverables it rests on. Tapping a benefit opens it; tapping a deliverable opens its checklist row.

## 7. Gap checks

### 7.1 The checks

The additions name four gaps: a deliverable with nobody accountable, two people accountable for one thing, a risk with no owner, an assumption never confirmed. They also ask for what a careful PM would notice, so this step adds the gaps the registers make certain. Code finds them all, because they are certain, as it finds the certain checks of the second opinion. They run on confirmed entries only and are worded by code. Each shows on the entry, in its register's plain list and among the managers' three things on Plan's home, with a fix that opens the right field.

The first four names are those `gap_check_answer` held before this step; the other eight are now in its list too (`docs/architecture.md` section 3.8).

| Check | Rule | English | Arabic |
|---|---|---|---|
| `no_accountable` | A confirmed deliverable, or a task or activity row, with no A held by someone on the project (section 5) | No one is accountable for {subject}. Grouped: {n} deliverables have no one accountable. | لا أحد يُسأل عن نتيجة {subject}. مجمّعة: {n مُخرَج} لا أحد يُسأل عن نتيجتها. |
| `two_accountable` | A row with an A held by two or more people on the project | More than one person is accountable for {subject}: {names}. Grouped: {n} deliverables have more than one person accountable. | أكثر من شخص يُسأل عن نتيجة {subject}: {names}. مجمّعة: {n مُخرَج} يُسأل عن نتيجة كلٍّ منها أكثر من شخص. |
| `risk_without_owner` | An open risk with no owner on the project | The risk “{title}” has no owner. Or: The owner of the risk “{title}”, {name}, is no longer on the project. Grouped: {n} risks have no owner. | لا مسؤول عن الخطر «{title}». أو: لم يعد {name}، المسؤول عن الخطر «{title}»، في المشروع. مجمّعة: {n خطر} بلا مسؤول. |
| `assumption_unconfirmed` | An open assumption past its verify-by date, or with none; once the work that rests on it is done, a question in a group of its own | The work that rests on this assumption is done. Did it hold? “{title}”. Or: The assumption “{title}” was to be verified by {date}, and it is still open. Or: No date is set to verify the assumption “{title}”. Grouped, by what the group holds: {n} assumptions are past their verify-by date. Or: {n} assumptions have no verify-by date. Or: {n} assumptions are past their verify-by date or have none, {late} of them past it. | كان يُفترض التحقق من الافتراض «{title}» بحلول {date}، وما زال مفتوحًا. أو: لم يُحدَّد موعد للتحقق من الافتراض «{title}». مجمّعة: {n افتراض} فات موعد التحقق منها. أو: {n افتراض} لم يُحدَّد موعد للتحقق منها. أو: {n افتراض} فات موعد التحقق منها أو لا موعد لها، منها {late} فات موعدها. |
| `risk_without_response` | An open risk with no response | The risk “{title}” has no response. Grouped: {n} risks have no response. | لا استجابة مخطّطة للخطر «{title}». مجمّعة: {n خطر} بلا استجابة مخطّطة. |
| `entry_without_owner` | An open issue or dependency with no owner on the project | The issue “{title}” has no owner. Or: The dependency “{title}” has no owner. Grouped, by kind: {n} issues have no owner. | لا مسؤول عن المشكلة «{title}». أو: لا مسؤول عن الاعتمادية «{title}». مجمّعة حسب النوع: {n مشكلة} بلا مسؤول. |
| `entry_without_date` | An open risk with no review date, or an open dependency with no needed-by date | No review date is set for the risk “{title}”. Or: No needed-by date is set for the dependency “{title}”. Grouped, by kind: {n} risks have no review date. | لم يُحدَّد موعد لمراجعة الخطر «{title}». أو: لم يُحدَّد متى تلزم الاعتمادية «{title}». مجمّعة حسب النوع: {n خطر} بلا موعد مراجعة. |
| `deliverable_without_criteria` | A confirmed deliverable with no acceptance criteria | The deliverable “{name}” has no acceptance criteria. Grouped: {n} deliverables have no acceptance criteria. | لا معايير قبول للمُخرَج «{name}». مجمّعة: {n مُخرَج} بلا معايير قبول. |
| `accepted_with_open_checks` | A deliverable accepted under step 3a while one of its quality checks is not checked or failed | “{name}” was accepted while {n} of its checks have not passed. Grouped: {n} deliverables were accepted with checks not passed. | قُبل المُخرَج «{name}» مع أن {n} من فحوصه لم تُجتَز بعد. مجمّعة: قُبل {n مُخرَج} مع أن بعض فحوصها لم تُجتَز بعد. |
| `party_not_reached` | A party on the project, other than our own, that no communication item's audience reaches | Nothing in the communication plan reaches {party}. Grouped: one line naming every such party. | لا يصل شيء من خطة التواصل إلى {party}. مجمّعة: سطر واحد يسمّي كل طرف من هذه الأطراف. |
| `benefit_incomplete` | A benefit with no owner on the project, or no measure | The benefit “{title}” has no owner. Or: The benefit “{title}” has no measure. Grouped: {n} benefits have no owner or no measure. | لا مسؤول عن المنفعة «{title}». أو: لا مقياس للمنفعة «{title}». مجمّعة: {n منفعة} بلا مسؤول أو بلا مقياس. |
| `line_over_budget` | A budget line that has spent more than its budget | The line “{name}” is over its budget: SAR {spent} spent of SAR {budget}. Grouped: {n} lines are over their budget. | تجاوز البند «{name}» ميزانيته: أُنفق {spent} ريال من أصل {budget} ريال. مجمّعة: {n بند} تجاوزت ميزانيتها. |

- **The matrix checks wait for the matrix.** `no_accountable` and `two_accountable` run once the project has its first confirmed letter, so a matrix nobody has started offers "Start the registers" rather than a gap per deliverable.
- **Wording.** It extends the 1b second opinion's (`planChecks` in `packages/i18n`) with the entry's name, so each line reads on its own. Counts in the grouped lines use the plural forms of section 3.2, written `{n noun}` as there.
- **Grouping.** When one check finds the same gap on more than one entry, the plain list and Plan's home show one grouped line, as UX-58 groups the second opinion's checks. The line opens the entries it stands for, each with its own "Fix". The heading counts what it lists: "5 kinds of gap in 12 records" «5 أنواع من الفجوات في 12 بندًا»; a record with two gaps is one record.
- **Fix.** From another page, "Fix" on a grouped line opens the register; on the register's own page it opens the group there, and each entry's "Fix" opens that entry. A record with no page of its own opens where it is fixed: a deliverable with no criteria opens "Add a check" on it, a matrix row opens its letters, and a party nothing reaches opens "Add a message" to it.

**Dismissing.**
- The project manager or co-manager can dismiss a check with a reason of 1 to 500 characters. The reason, who gave it and when are kept, with a fingerprint of what the check saw, as second-opinion answers carry over (`docs/plan-set.md` section 5).
- A grouped line offers "Dismiss all" «استبعاد الكل». It takes one reason and records one dismissal per entry, each with its own fingerprint, so an entry whose facts change comes back on its own. The sheet that asks for the reason lists the entries, and the manager can untick any to leave it open.
- A dismissal holds while the fingerprint matches. When the facts change, the check returns and shows the earlier reason.
- Dismissed checks are listed under "Dismissed" «مُستبعَدة» on each register, and either manager can reopen one.
- A dismissal does not make a readiness item ready. Readiness reads the facts (section 17), and an item that does not apply is marked as not applying, with a note, as now.

### 7.2 Past their date

These are not gap checks and cannot be dismissed: a date has passed, and the fix is on the entry itself, by a review, a new status or a new date. They count in Today's "{n} entries past their date" row and in each register's sentence. They are grouped as the gap checks are.

| Check | Rule | English | Arabic |
|---|---|---|---|
| `risk_review_due` | An open risk whose review date has passed | The risk “{title}” was due for review on {date}. | كان موعد مراجعة الخطر «{title}» في {date}. |
| `issue_review_due` | An open issue whose review date has passed | The issue “{title}” was due for review on {date}. | كان موعد مراجعة المشكلة «{title}» في {date}. |
| `dependency_overdue` | An open dependency whose needed-by date has passed | The dependency “{title}” was needed by {date}, and it is still waiting. | كانت الاعتمادية «{title}» مطلوبة بحلول {date}، وما زالت منتظرة. |

- An assumption past its verify-by date is the `assumption_unconfirmed` check, so it is not counted twice.
- A decision past its "decide by" date and a client request past its assessment date are counted in their own Today rows and registers (sections 6.5 and 6.6), not here.

### 7.3 The plans drawn from the registers

When one of the four 1b plans is composed from the registers (section 13), Almodeer's existing plan checks and Deputy's second opinion run on it as they do now (`docs/plan-set.md` section 5), including the risk without a response and the message without an owner.

**One fixed rule.** Almodeer chose one rule itself: which cells of the risk map need attention (section 6.2), and the map says it in words under the grid. Every date a check reads comes from an entry, the Schedule, a contract rule or a manager, and every amount from a budget line or a cost.

## 8. Drafted for the PM, not by the PM

**Starting the registers.** While the registers are empty, Plan's home offers "Start the registers" «بدء السجلات». An empty register says under a drawing of its parts how its first entries come (docs/ui/house-style.md section 12): Risks offers "Have Deputy draft them" once Deputy is on and facts of the contract are confirmed, for it drafts risks from nothing else, and "Write one yourself" before that and beside it. Once a person has written something in them by hand, the offer stays under another name, "Have Deputy draft them" «تكليف النائب بصياغتها», on Plan's home and under the list of Risks, until Deputy has been given the first draft or a manager says "No, thanks" «لا حاجة إلى ذلك», which has an Undo (`register_draft_refusal`).
1. **Code composes at once** what comes straight from sources, so the registers start even with Deputy off:
   - a stakeholder row for each person on the project except the project manager, with their party and role;
   - a responsibility matrix row, empty, for each confirmed deliverable;
   - a communication item for each confirmed reporting or notice obligation our side owes, with the obligation's wording as what it is, its frequency as written, and the obligation it answers;
   - a quality check for each acceptance criterion, on the deliverable it belongs to;
   - for existing projects, the entries the step 3b migration carried over from the 1b plans (section 13).
2. **Deputy drafts the judgement** when it is switched on (`draft_registers`, section 15): risks, assumptions, dependencies, benefits, the matrix's letters and activity rows, the influence and interest of other parties' people and of named groups (never of people on our side, section 6.3), and each message's audience, purpose, channel and owner. Deputy fills the empty fields of code's drafts and adds entries of its own.
3. **Nobody drafts** the stakeholder assessments (section 6.3) or the budget (section 6.10).

**What a draft must cite.** Every draft and proposal names its references, and code checks them before it is saved:

| Kind | Must cite |
|---|---|
| Risk, assumption, issue, dependency, benefit, lesson | Evidence: a confirmed fact, a contract passage, an issue or answer from the reading, a task, a check-in, a comment, a decision or a client request |
| Stakeholder row; matrix letter; communication item whose audience is on our side | The people it names may be its only reference, because the row is about them (such as the stand-up, which cites its owner and the delivery team) |
| Communication item whose audience is another party | The obligation it answers, or a fact or passage |

**Keeping them current.**
- **When.** When the project manager or co-manager opens Today, Plan or Run (section 2) and evidence has arrived since the last run, Deputy is asked once (`draft_registers` again).
- **What is new.** The job keeps, in its payload, the time of the newest evidence the last successful run included, and the next run is given only evidence newer than that. The first run is given all the evidence there is. A run that fails moves nothing, so the evidence is offered again.
- **The evidence:** new check-in notes, task comments, decided decisions, decided client requests, signed change requests, recorded acceptances and people joining the project; and, from step 3e, approved minutes.
- **Meetings reach the registers through their approved minutes** (step 3e). Approving minutes adds each decision to the decision log, each ticked open question as an open decision and each ticked risk as a confirmed entry in the risk register (`docs/meetings-and-minutes.md` section 12.5); the decisions they record are then evidence for the next run, as any decided decision is. A meeting proposed or booked in step 3d adds nothing to the registers by itself, and step 3d adds no Deputy task (`docs/meetings-and-minutes.md` section 14).
- **What comes back.** Each answer adds an entry or proposes a change to one (an assumption verified, a risk happened, a dependency met, a new person on a stakeholder row).
- **Code alone** drafts what it can work out without judgement: an issue linked to a risk marked Happened or an assumption proved wrong, a lesson from a decision's outcome, a stakeholder row for someone new on the project.

**Proposed changes.** A change to a confirmed entry is never written into it. It is a row of `register_proposal` (`docs/architecture.md` section 3.8):
- the project; the entry's kind and id; the version of the entry it was read at; the proposed fields, validated by the same schema as the entry, or setting the entry aside; a reason of at most two sentences; its references; its origin; its state (open, applied, set aside, stale); and who decided it and when;
- its origin is Deputy (`deputy`), code (`code`), or `plan`, for the edits an unapproved draft of one of the four Phase 1b plans held when the step 3b migration carried it over (section 13). A `plan` proposal names the plan, its version and the row it came from, and its reason says so: "From the unapproved draft of the {plan}, version {version}." «من مسودة {plan} غير المعتمدة، الإصدار {version}.»;
- read and decided by the project manager and co-manager only;
- applied through `app.apply_proposal`, which checks that the entry is still at the version the proposal read. If it is, the fields are applied and the audit row names the proposal. If it is not, the proposal becomes stale and shows "Out of date: the entry changed after this was proposed." «لم يعد مطابقًا: تغيّر البند بعد اقتراح هذا التعديل.», with the entry as it is now.

**Drafts and proposals.**
- Every draft and proposal shows its sources and, for Deputy's, its reason in at most two sentences.
- Nothing applies until a manager confirms it. A proposed change shows the entry and the change side by side.
- Confirming is one by one, or "Confirm all" after a sheet that lists each.
- Setting a draft or proposal aside «استبعاد» keeps it out of every list and is recorded with who and when.
- **Setting a confirmed entry aside.** A manager can set a confirmed entry aside from its sheet, with a reason of 1 to 500 characters, for an entry that should never have been confirmed, such as a duplicate. It leaves every register view, sentence, figure, visual, gap check, readiness count, export and search, and stays in the audit trail with its reason, who and when. A risk that stopped mattering is closed, not set aside, so that its history stays in the register. A proposal can also ask to set an entry aside (from a plan's draft that removed a row, section 13); applying it needs the same reason.
- A draft a manager edits becomes the manager's own, and loses Deputy's reason, as in the plan set.
- Its sources can be removed, never added by editing. A manager who wants a contract passage as a source starts from the passage: "Raise a risk from this passage" in the document viewer, and the source is labelled as chosen by that manager.

**Nothing invented.** A Deputy entry that does not cite what its kind must cite is dropped. An entry whose words hold a number or date that is not in its sources is dropped, and the screen says how many were dropped: "Kept 4, dropped 1". The 1b plan set marked such entries for the manager to check; here they are dropped, because a register entry is acted on directly.

## 9. Scope guard and change requests

`docs/living-plans.md` section 8 is reused: the flow, the three options worded by code, the change request's blocks, its lifecycle, and the demo's three requests with Deputy's fixture readings. These change:

| What | Before (living-plans section 8) | Now |
|---|---|---|
| Where | "Check a client request" on Decisions and in the palette | On Plan → Scope and quality → Changes, and in the palette. Each request has its own page, `/plan/scope/changes/[id]` |
| Records | A request decision and an outgoing document; a separate table was rejected | A `change_request` row as well (`docs/architecture.md` section 3.8): the request as received, from whom, received on, and the assessment date with the rule that set it. Its classifying decision and its outgoing document link to it. The change log is these rows |
| Deciding | On the decision page | On the request's page, which holds its decision. A request decision's own page redirects there |
| The log | None | The change log of section 6.5, with its sentence, visual and export |
| After signature | Updating the plan is the project manager's own edit | The same. When the change named deliverables, the matrix offers a draft row for each new one |

**Why the separate record now.** The change log must list every request, including those in scope and those waiting for the client, which have no outgoing document.

## 10. Decisions: support and follow-up

`docs/living-plans.md` section 10 is reused: what a decision holds, its kinds, options from code, Deputy and the manager, issues decided with options worded by code, deciding through `app.decide_decision` with a reason of 1 to 2,000 characters, what happened since, "What has changed since you decided" «ما تغيّر منذ قرارك», and looking back to "How it turned out" «ما آل إليه». Deputy never recommends an option. These change:

| What | Before | Now |
|---|---|---|
| Where | A Decisions page after Commitments, for the plan roles | Run → Decisions holds the whole log, with the lessons beside it, and Today counts those open and those to look back on. A decision's page is `/run/decisions/[id]` |
| References | Facts, issues, answers, contract dates, tasks, earlier decisions | The same, plus register entries, which options and consequences may cite. A reader who is not a manager sees only the references they may read (section 16) |
| Issues decided | Open issues from the reading | The same, plus open issues of the issue log; options for those come from the manager or Deputy |
| After deciding | What happened since | The same, plus "Raise a risk from this consequence" «تسجيل خطر من هذه النتيجة» under the chosen option, the one consequence that will happen, which drafts a linked risk. Before deciding no option offers it |
| Looking back | Outcome and note | The same. An outcome of worse, better or mixed drafts a lesson (section 6.7) |
| Slips | The Phase 2 row opens Decisions | The same row opens the slip decision's page. A slip involves the owner who said it will miss, unless that owner is the sponsor, who reads no slip and is never among its people or those who agreed (section 16); the sponsor's agreement to a new date is asked in a decision of its own |
| What it rests on | Its task and that task's progress | For whoever decides or reads it, open or decided: the working days its task takes in the plan now and took in the first plan, and the first dated milestone that waits for it, with its date and where it lands. Code reads all of it from the plan (`leadsTo`, `packages/domain/src/decisions.ts`) |
| From minutes | Decisions in approved minutes join the log | Step 3e |

The seeded decision of `docs/living-plans.md` section 15 stays: "How do we run the client’s design review?", decided by Layla on 24 February 2027, to look back on on 10 March 2027.

## 11. Project memory

`docs/living-plans.md` section 11 is reused: Postgres full-text search, Arabic folded by our own functions (hamza forms to alif, alif maqsura to ya, ta marbuta to ha, diacritics and tatweel removed, Arabic-Indic digits to Western), the light stemmer, results five to a group with a snippet, and each search running as the person searching (`app.search_memory`). Postgres's own Arabic stemmer stays unused. These change:

- **What is searched** adds register entries and stakeholders, never their assessments (`docs/architecture.md` section 3.8), and for anyone but the managers never the ratings of people on our side (section 6.3). Only the managers and the sponsor find stakeholders, because no one else reads them (section 16). Change requests were already in the list.
- **Reports and minutes** join in steps 3c and 3e.
- **Where:** the command palette, from search in the sidebar on desktop and tablet and in the top bar on phone, as before. Results come grouped by kind (passages, risks, issues, decisions and so on), each opening its sheet or page.

**The limit stays:** broken plurals such as «مواعيد» and «موعد» do not share a stem.

## 12. Showing the data

Every Plan and Run page in the table below, Today and Report → Stages follow the page pattern of `docs/design-system.md` section 14.1: one sentence that states the answer, one visual that shows why, and the detail below or one tap away. The visual language, the three drawings per screen size, the colour roles and the rules for every visual are its sections 14.2 to 14.5. Two of those rules decide most of the work here:
- **The "cover the text" check** is part of the design review of every page in the table: with the text covered, the visual alone must show whether things are fine.
- **One drawing code.** `packages/charts` draws each visual as SVG from plain data. The app renders it with react-native-svg, and the exports embed the same SVG, so a register's map looks the same in the app and in its Word and PDF export (E12).

**The visuals of this step.** Where a string's Arabic is given in section 6, the cell names the section.

| Page | Question | Visual (`docs/design-system.md` section 14.4) | Title-as-answer | Too little data | Tapping opens |
|---|---|---|---|---|---|
| Today | How much needs me, and how do things stand? | The late work with its days; go-live against the contract; the commitments, one mark each; the cost against the budget | The page's line (section 3.2) | Nothing needs the person: the line says so, and how things stand is still drawn | – |
| Plan's home | When does go-live land, and what does the plan rest on? | The contract's line, with the two lines that leave it | "At the pace so far, go-live lands on {date}" «بالوتيرة الحالية، موعد التشغيل {date}» | No go-live date: the title says so, and what the plan waits for stands in the place of the number | A date opens what it is, and all of them open as a list |
| Schedule | When does everything happen? | Timeline (section 6.9) | The Schedule's sentence (section 6.9) | No task: the page offers the ways to begin | A milestone opens its task |
| Schedule → Chains | What depends on what? | Chains, the longest chain to the finish heavier, with register dependencies linked into their tasks | "The longest chain to the finish runs through {n} tasks with no time to spare." «أطول سلسلة حتى النهاية تمرّ بـ{n مهمة} دون أي هامش.» Or "… with {d} working days to spare." «… وهامشها {d يوم عمل}.» | No links: "No task waits on another yet." «لا مهمة تنتظر أخرى بعد.» | A task opens its sheet; a dependency opens its entry |
| Contract → What we committed to | What did we commit to, and to whom? | Lanes, one per party, each commitment a dot on its due date | "The next commitment owed to {client}, {name}, is {days} days past its date." «فات موعد الالتزام التالي تجاه {client}، «{name}»، بـ{days يوم}.» Or "… is due {date}." «الالتزام التالي تجاه {client}، «{name}»، موعده {date}.» | Nothing owed: "Nothing is owed to another party yet." «لا التزام تجاه أي طرف آخر حتى الآن.» | A mark opens the commitment |
| Contract → Dates | What falls due next, and who owes it? | Lanes for the next eight weeks, one per party that owes a dated item (us, the client, a vendor), today marked; items with no date ("When it happens", "Always applies") listed beside the lanes | "Next: {what}, owed by {party}, on {date}." «التالي: {what}، والمُلزَم به {party}، في {date}.» | No confirmed rule: "No contract date is confirmed yet." «لم يُؤكَّد أي موعد تعاقدي بعد.» | A mark opens its rule |
| Contract → Payments | What have we asked to be paid, and what is still to come? | Instalment bar | "{requested} of {n} instalments requested: SAR {amount} of SAR {fee}." «طُلب صرف {requested} من أصل {n دفعة}: {amount} ريال من أصل {fee} ريال.» An instalment counts as requested once its payment request is sent, with amounts as the payment requests compute them (`docs/living-plans.md` section 6.2) | No instalment confirmed: "No instalment of the fee is confirmed yet." «لم تُؤكَّد أي دفعة من الأتعاب بعد.» | An instalment opens its payment request, or its rule on Dates while it has none |
| Scope and quality → Deliverables | Is each deliverable on its way to acceptance? | Step track per deliverable: criteria set, checks done, delivered, accepted | "{accepted} of {n} deliverables accepted; {noCriteria} have no criteria of their own." (section 6.11) | No confirmed deliverable: "No deliverable is confirmed yet." «لم يُؤكَّد أي مُخرَج بعد.» | A step opens what it rests on |
| Scope and quality → Changes | What became of the client's requests? | Bar in parts by status, with requests still being assessed as dots on their assessment dates | "{n} client requests: {parts}." (section 6.5) | No request: "No client request recorded." «لم يُسجَّل أي طلب من العميل.» | A part lists its requests; a dot opens the request |
| Scope and quality → Benefits | What will the client gain, and from what? | Benefit links: each benefit joined to the deliverables it rests on | "{n} benefits recorded, resting on {m} deliverables." «سُجّلت {n منفعة} تستند إلى {m مُخرَج}.» | No benefit: "No benefit recorded yet." «لم تُسجَّل أي منفعة بعد.» | A benefit or a deliverable opens it |
| Risks and issues → Risks | Which risks matter most? | Risk map, with the rule of section 6.2 in words under it | "{n} risks need attention." (section 6.2) | No confirmed risk: "No risk confirmed yet." «لم يُؤكَّد أي خطر بعد.» | A cell lists its risks; a risk opens its sheet |
| Risks and issues → RAID log, and its issue and dependency filters | Which entries need me? | Bar in parts per kind: needing attention and the rest | "{n} entries need attention." (section 6.2) | No entry: "No entry confirmed yet." «لم يُؤكَّد أي بند بعد.» | A part lists its entries |
| Risks and issues → RAID log, assumption filter | Which assumptions are due to be verified? | Date line of verify-by dates | "{n} assumptions not yet verified, {late} past their date." (section 6.4) | No assumption: "No assumption recorded yet." «لم يُسجَّل أي افتراض بعد.» | A dot opens the assumption |
| Team and roles → Responsibilities | Who answers for each deliverable? | Each deliverable with the face of whoever answers for it; the matrix is its full table | "5 deliverables have no one to answer", "2 deliverables have more than one person", "Every deliverable has its person" (`headlines.duties`, section 6.1) | No confirmed deliverable: "No deliverables to answer for yet", with where they come from and the contract | *Choose*, or a row, opens who does what |
| Stakeholders | Is each party told what it needs, and how do we deal with each person? | Each party with the days since its last word and its next message; the people by how to deal with them, as a list or as the stakeholder map | "No message planned for one party", "Every party has a planned message", and for a reader who isn't a manager "10 people have a stake in this" (`headlines.stakeholders`) | No one yet: "No stakeholders yet", with who stands here in one sentence and *Add a person or group* for the managers | A person, or a message, opens its panel; a party's *Plan a message* opens a message for that party |
| Budget | Is spending in line with the work done? | Budget against work done, without the forecast; below it, the budget lines | "SAR {spent} spent of SAR {budget}, for work worth SAR {earned} by the budget." (section 6.10) | No line: "Add budget lines to track spending." «أضف بنود الميزانية لتتابع الإنفاق.» | A line lists its costs |
| Run → Decisions | What have we decided, and what is due? | The decisions in the order of their dates | "{open} decisions to make, {late} past their date; {lookBack} to look back on." (section 6.6) | No decision: "No decision recorded yet." «لم يُسجَّل أي قرار بعد.» | A row opens the decision |
| Run → Decisions → Lessons | What have we learned, and when? | The lessons as sentences, newest first | "{n} lessons recorded; the latest on {date}." (section 6.7) | No lesson: "No lesson recorded yet." «لم يُسجَّل أي درس بعد.» | A row opens the lesson |
| Charter and plans | Which plans are approved? | Plan tiles; a plan drawn from a register says on its tile how many confirmed entries its draft is composed from, "Composed from {n} confirmed entries" «مؤلَّفة من {n بند مؤكَّد}», in place of the sections written | "{approved} of {n} plans approved; {changed} changed since approval." «اعتُمدت {approved} من أصل {n خطة}، وتغيّرت {changed} منها منذ الاعتماد.» The second part is left out when it is zero. With none approved, Arabic puts no past verb after zero: «لم تُعتمد أي خطة من {n} بعد.» | – | A tile opens its plan |
| Documents, for the managers | Has everything read from the contract been checked? | Bar in parts: facts to review, confirmed or corrected, rejected | "{n} facts to review." «{n معلومة} بانتظار المراجعة.» Or "Every fact is reviewed." «رُوجعت كل المعلومات.» | No document read: "Add the contract to read it." «أضف العقد لتُقرأ معلوماته.» | A part lists its facts |
| Run's home | How is the work going? | Work bar, with "{later} start later" «{later} تبدأ لاحقًا» beside it | Run's sentence (section 3.2). Late and at risk are as that section defines them, and for the sponsor count dated reasons only | Nothing started: no bar, and Run's sentence says "No commitment has started yet; the first starts on {date}." | A part lists its commitments |
| Tasks | How is the work going? | Work bar, as on Run's home | Run's sentence without the people waiting (section 3.2) | Nothing started: "No commitment has started yet; the first starts on {date}." «لم يبدأ العمل على أي التزام بعد، وأول التزام يبدأ في {date}.» | A part lists its commitments |
| Tasks → Workload | Who has too much? | Workload bars for the chosen week, with the person-by-week grid one tap away | "{n} people have more work than working days in a week ahead: {names}." «لدى {n شخص} عمل يفوق أيام العمل في أسبوع قادم: {names}.» Or "Nobody has more work than working days in the next eight weeks." «لا أحد لديه عمل يفوق أيام العمل في الأسابيع الثمانية القادمة.» A team member, who sees only their own row: "You have more work than working days in the week of {date}." «لديك عمل يفوق أيام العمل في أسبوع {date}.» Or "Your work fits your working days in the next eight weeks." «يتّسع عملك لأيام عملك في الأسابيع الثمانية القادمة.» | No assigned work in the window: "No work is assigned in the next eight weeks." «لا عمل مُسنَدًا في الأسابيع الثمانية القادمة.» | A bar opens the person's tasks that week |
| Run → Commitments → Blocked chains | Who is waiting on whom? | Chains, from the first commitment held up | "{root} holds up {n} commitments." «يعطّل «{root}» {n التزام}.» Or "Nothing is held up." «لا شيء معطَّل.» | – | A step opens that commitment and its own chain |
| Run → Commitments, each row | Is confidence rising or falling? | Confidence trend per commitment, not shown to the sponsor (section 16) | "{level} since {date}." «{level} منذ {date}.» | None: "No check-in yet" «لا تحديث بعد». One: "One check-in so far" «تحديث واحد حتى الآن» | A step opens that check-in |
| Run → Decisions | What must I decide, and what should I look back on? | Date line of "decide by" and look-back dates | "{open} decisions to make, {late} past their date; {lookBack} to look back on." (section 6.6) | No decision: "No decision recorded yet." «لم يُسجَّل أي قرار بعد.» | A row opens the decision |
| Report → Stages, which is Report's home in this step | Where are we on the path? | Lifecycle track, the current stage marked, with each stage's readiness count beside it for those who see readiness; the track alone for client and vendor representatives | The card's title, under the Report sentence (section 3.2): "Stage {i} of 4, with {next} next." «المرحلة {i} من 4، وتليها مرحلة {next}.» In Closing: "Stage 4 of 4, the last." «المرحلة 4 من 4، وهي الأخيرة.» From step 3c, the Closing title counts closure work instead (`docs/reports-and-sponsor.md` section 8) | None: every project is in a stage | A stage lists its readiness items, for those who see readiness; from step 3c, Closing also opens closure work |

**The project's confidence trend** comes in step 3c, for the managers only (E39), on Run → Commitments (`docs/reports-and-sponsor.md` section 5.5). This step draws the trend per commitment only, for those who may read the check-ins behind it, and from this step never for the sponsor (section 16).

**Pages without a visual of their own, and why.** Each of these is a list, a form or a reader, and a picture would repeat it:
- Contract → About the contract: a short form the project manager confirms once.
- Team and roles → Team: the people by the side they are on. For the managers, the weeks ahead of our own people stand beside it: a bar for each week against the days there are, over only where more is planned than fits.
- Documents for anyone but the managers: the list of what is shared with them.
- Budget → Costs: a ledger. Its picture is the budget lines above it.
- Tasks → Board: the board is itself the picture of the work.
- Run → Commitments: two short lists of people, each row with how many commitments wait for it drawn as dots.
- An entry's sheet, a decision's page, a client request's page and the document reader: each holds one record.

**On the demo,** computed with the seed and the Schedule's own engine at 10 March 2027:
- **Timeline:** as the title on the Schedule: "If the rest goes to plan, Go-live is on 26 September 2027, 26 days after its contract date, 31 August 2027. At the pace so far, it is on 8 December 2027, 99 days after it."
- **Work bar:** on Run's home and on Tasks, "Of the 12 commitments planned to have started by now, 5 are late and 3 at risk." «من بين 12 التزامًا كان مخططًا أن تبدأ حتى اليوم، فات موعد 5، و3 في خطر.», with "5 late, 3 at risk", 4 done, none on track and "16 start later".
- **Workload:** "2 people have more work than working days in a week ahead: Sami Odeh and Tariq Habib."
  - Sami: 10 of 5 days in the weeks of 7 and 14 March 2027, and 6 of 5 in the week of 21 March.
  - Tariq: 9 of 5 days in the week of 14 March, 10 of 5 in each of the three weeks from 21 March, and 6 of 5 in the week of 11 April 2027.
- **Commitment chains:** "Write the solution design document holds up 19 commitments." When two or more commitments start the chain, each is quoted, so a name with its own "and" is not read as two: "“Write the solution design document” and “UX design and clickable prototype” hold up 19 commitments."
- **Confidence trends:** the seed has five check-ins (17 February, and 1, 2, 3 and 4 March 2027), each on a different commitment. Those five rows say "One check-in so far", the others "No check-in yet", and no line is drawn.
- **Chains:** the longest chain is drawn from its first unfinished task, Write the solution design document, which is late, to Hand over and close the project.

## 13. The four plan documents drawn from the registers

`docs/architecture.md` section 3.8.1 has the mechanics. The user's side:
- **Editing happens in the registers.** These four plans no longer have their own editor, "Start a new version" or "Draft again". Each says so, with a link to its register.
- **Composed from the confirmed entries.** Opening the plan composes a draft version from the confirmed entries, in the plan's existing content schema (`packages/domain/src/plans.ts`), each row keeping its entry's id.
- **Second opinion and approval** work as now (`docs/plan-set.md` sections 4 and 5; `app.approve_plan`, project manager only).
- **The approved version is the frozen copy.** It stays as it was approved while the registers move on, labelled "Approved on {date}: a copy of the register as it was then" «اعتُمدت في {date}: نسخة من السجل كما كان حينها».
- **After approval,** when the register changes, the plan shows "Changed since approval" «تغيّر منذ الاعتماد» with what changed. Approving again freezes a new copy.
- **The stakeholder register's copy leaves out the assessments, and the ratings of people on our side** (section 6.3), so the sponsor can read it. The sponsor stops reading stakeholder versions approved before this step, which hold the "what they need" and "how to engage" text, and reads the first composed version once it is approved.
- **Who reads the versions.** A frozen copy holds every confirmed row, so who reads it follows who reads every row (section 16):
  - the managers read every version, as now;
  - the sponsor reads the approved and replaced versions of all four plans, except the stakeholder register's versions approved before this step;
  - team members read every approved version of the responsibility matrix, which they read whole. They read no version, old or composed, of the stakeholder register, the risk register or the communication plan (decision E37): of the risk register and the communication plan they read only the rows they own or are named in, and of the stakeholder register no row at all (section 6.3). Charter and plans shows them the risk register and the communication plan as links to their registers, where they see their own entries, and does not offer them the stakeholder register, whose register they cannot open.
- **Existing projects.** The step 3b migration carries each of the four plans over by the state it is in, keeping each row's sources and recording the version and row it came from (origin `plan`):
  - **approved, with no open draft:** each row of the approved version becomes a confirmed entry;
  - **a draft, never approved:** each row of the draft becomes a draft entry;
  - **approved, with an open draft:** the approved rows become confirmed entries. Each draft row is matched to an approved row by its row id. A matched row that differs becomes a proposed change to that entry (section 8, origin `plan`); one that does not differ adds nothing. A draft row with no match becomes a draft entry, and an approved row the draft removed becomes a proposal to set that entry aside. So the confirmed register is exactly the approved plan, and every edit nobody approved waits for the managers as a draft or a proposal, never as a second copy of a row.

  In every state, risk ratings stay three-level until rated again; the matrix's people map by person id; an activity becomes a deliverable or a Schedule task only when its title matches exactly; and a stakeholder row's "what they need" and "how to engage" become its first assessment only when the row comes from an approved version (section 6.3). An open draft of one of the four plans is left as it is, and is replaced by a composed draft the next time the plan is opened.
- **Readiness** reads the live registers for these plans and still asks for the plan to be approved (section 17).

**Rejected:** keeping the four plans as free text beside the registers. That is two copies of each risk, which the additions forbid.

## 14. Exports

Every register exports to Excel, Word and PDF, in English or Arabic.

- **One standard layout:**
  - a header with the organisation, the project, the register's name, the date, what it is ("Live register on 10 March 2027", or "Approved version 2") and "Internal" or "Safe to share outside";
  - the full table's columns, in the register's order;
  - a key to the scales and letters;
  - sources as clause numbers and task names, never quotes, so an export carries no contract text;
  - a footer with the page number and who exported it.
- **Excel** uses the writer in `packages/documents` added with the Schedule's export on the UX branch. It has one sheet for the register with a frozen header row, dates as dates and money as numbers in the project's currency format, and a second sheet for sources. It holds no chart.
- **Word and PDF** use the plan set's machinery (`docs/plan-set.md` section 8): `docx` for Word, and Chromium printing for PDF, with IBM Plex Sans Arabic embedded and each paragraph's direction taken from its own text. They include the register's visual, drawn by `packages/charts` at the width the page gives it (`docs/design-system.md` section 14.3), so an A4 portrait page holds the 5 by 5 risk map.
- **Language** sets the headings, the column names and the words of the scales. Entries keep the language they were written in.
- **What is exported.**
  - Each person exports the confirmed entries they may read, with the columns they may read. Drafts and proposed changes are never exported.
  - The stakeholder register's file follows the reader. The managers' file holds the assessments and every rating, and is labelled "Internal: managers only" «داخلي: لمديري المشروع فقط». The sponsor's, the only other one, holds the shared columns, with the ratings of people on our side left empty (section 6.3). No one else reads the register, so no one else can export it.
  - The budget is exported by the managers only. The sponsor has no budget in this step (section 16).
  - The project manager can choose "Only entries safe to share outside", which leaves every internal entry out and labels the file so. The stakeholder register, the responsibility matrix, the quality checklist and the budget have no such choice: a stakeholder row and the budget are never safe to share outside, and nothing marks a letter of the matrix or a quality check so in this step (section 5), so each of their rows is internal. The server refuses the choice for them too.
  - Sending a register to a client goes through an approved document, from step 3c's reports.
- **File names** follow the project's code, the register, the date and the language, for example `QPP Risk register 2027-03-10 EN.xlsx`.
- **Downloads** are signed links valid for five minutes, issued after a permission check and checked again when used, as for the plans.

## 15. What Deputy does

This step adds one Deputy task, keeps two from the old 3b, and adds none for gap checks, which are code only. The job queue gains `draft_registers`, `check_request` and `decision_options` (`docs/architecture.md` section 3.8).

| Task | Input | Output | Checked by code | Without Deputy |
|---|---|---|---|---|
| `draft_registers`, first draft | Confirmed facts F…, open issues G…, answers A…, people T… with parties and roles, Schedule tasks K… with dates computed by code, the parties P…, the obligations already on step 3a's calendar, and the entries already drafted or confirmed, so nothing is drafted twice | Risks (title, cause, effect, likelihood and impact as scale words, owner T, response, early sign); assumptions (title, what rests on it, who can verify it T, task K); dependencies (what, on whom P or T, direction, task K); benefits (title, measure, owner T, deliverables F); influence and interest for people T of other parties and for named groups; matrix rows (deliverable F, task K or an activity in words, a letter per person T); communication items (what, audience P or a named group, purpose, frequency in words, channel, owner T, kind). Each with a reason and references | References exist. Owners are people on our side who are on the project. Every number and date in any text appears in what it cites. Reasons are at most two sentences. No judging words, no first person. Scale words must be from the lists. Each entry cites what its kind must cite (section 8), or it is dropped. A rating of a person on our side is dropped | Code composes what comes straight from sources (section 8) |
| `draft_registers`, since last time | Only the evidence newer than the last successful run (section 8): check-in notes N…, task comments M…, decided decisions D…, decided requests and signed change requests R…, acceptances Q…, people who joined T…; and the open entries E… | New entries (as above), and proposed changes to existing ones (a status, an owner, a field without a date), each with a reason and references. Changes are saved as `register_proposal` rows | As above. A change must name an existing entry. A change of status must cite at least one item of evidence | Code drafts what it can work out alone (section 8); the managers update entries by hand |
| `check_request` | As `docs/living-plans.md` section 12 | As there | As there | As there |
| `decision_options` | As there, plus register entries E… | As there; options may cite entries | As there | As there |

The answers' schemas are those of `docs/architecture.md` section 5.5: `RegistersDraftOutput` for the first draft, `RegistersUpdateOutput` for the run since last time, `RequestCheckOutput` and `DecisionOptionsOutput`.

**Common to all three:**
- Answers have no number or date fields; dates come from code.
- Each task runs as a background job, as the person who asked, and records usage and outcome only, never the text sent or received.
- Every job writes its row to What Deputy did (`docs/living-plans.md` section 12.1), with the checked answer as it was shown and citations as ids and offsets.
- A part that fails a check is dropped, and the screen says how many were dropped.
- `draft_registers` since last time runs once for each set of evidence: its idempotency key is a fingerprint of that evidence.
- In end-to-end tests the answers come from hand-written fixtures, labelled as such wherever they appear.

**Deputy in the centre.** The Deputy panel lists the drafts and proposals waiting for the person. For the project manager and co-manager that is every draft of an entry (a risk, an assumption, an issue, a dependency, a lesson or a benefit) in its own words, the newest first, read by `registers.drafts` once the panel is open; then one item for each other register with drafts ("Stakeholders: 3 drafts wait for you to confirm, correct or set aside."), opening it; one for the proposed changes, opening Plan's home where they are listed; and, while Deputy drafts, one saying so. The count on Deputy's button is what the panel lists, from `drafting.state`, and it lists nothing of this for anyone else.

One draft opens in the panel itself (`docs/ui/pages/sheets-states.md` section 8): its words, whose words it was drafted from with those words beside it, its owner and the task it is about. Its words and its owner are changed there, and everything else on its own page. The person then records it in their own name ("Record as an issue"), a lesson with who may learn from it, or sets it aside, and goes on to the next.
- **Undo.** A draft set aside goes back among the drafts through `registers.putBack` (`app.put_back_draft`): by whoever set it aside, within a day, and never an entry that was once confirmed. The audit says `put_back`. A change of its words or its owner is put back too, while nobody has changed the same thing since. Recording it has no undo: from then on it is an entry, with its number, and it is corrected or set aside with a reason like any other.

Deputy never confirms an entry, never applies a proposed change, never dismisses a gap check, never writes an assessment of a person and never rates a person on our side. Deputy's authority setting is still not shown; nothing in this step acts on its own.

## 16. Who sees what

This follows `docs/prd.md` section 3.2 and the rules of `docs/architecture.md` section 4.1, where each is enforced and tested.

| | Project manager | Co-manager | Team member | Sponsor | Client or vendor representative | Observer | Owner, admin, portfolio lead without a project role |
|---|---|---|---|---|---|---|---|
| Register drafts and proposals | All; confirms | All; confirms | Never | Never | Never | Never | Never |
| Confirmed risks, assumptions, issues, dependencies, lessons, benefits | All | All | Those they own or are named in; they set the status of those they own | All, read-only | Never in the app | Never | Never; the portfolio's counts and health come in Phase 5 |
| Responsibility matrix | All; edits | All; edits | All, read-only | All, read-only | Never | Never | Never |
| Stakeholder rows | All | All | Never (decision E37) | All, read-only, through `app.shared_stakeholders` | Never | Never | Never |
| Stakeholder assessments, but for one's own | All | All | Never | Never | Never | Never | Never |
| Influence and interest of people on our side | All; sets them | All; sets them | Never | Never | Never | Never | Never |
| Communication items | All; edits | All; edits | Those they own or are named in | All, read-only | Never | Never | Never |
| Quality checks | All; records | All; records | Those of the deliverables where they hold R or A | All, read-only | Never | Never | Never |
| Budget lines and costs | All; edits | All; edits | Never | Never in this step; totals from step 3c, with their home (`app.budget_summary`) | Never | Never | Never |
| Workload | Everyone's | Everyone's | Their own row | Never | Never | Never | Never |
| Check-ins and confidence (`commitment_checkin`) | As Phase 2 set | As Phase 2 set | As Phase 2 set | **Never another person's, from this step** (decision E32); their own, on a commitment they own; at-risk commitments show their dated reasons only (overdue, lands late, behind) | As Phase 2 set | Never | Never |
| Confidence trend per commitment | All | All | Those of the check-ins they may read | Never | Those of the check-ins they may read | Never | Never |
| Client requests and the change log | All; decides | All; records | Never | Never | Change requests sent to their party | Never | Never |
| Decisions | All; decides | All; prepares and records outcomes | Those involving them, never a decision on a client request; an option's sources only those they may read (facts, tasks, and the entries and decisions they read) | The same, and never a slip decision | Only inside documents sent or shared to them | Only inside documents shared with them | Never |
| Gap checks and their answers | All | All | Never | Never | Never | Never | Never |
| Versions of the four plans drawn from the registers (section 13) | All | All | Every approved version of the responsibility matrix; no version of the stakeholder register, risk register or communication plan | Approved and replaced versions, except stakeholder register versions approved before this step | Never | Never | Never |
| Contract obligations and reading issues inside the registers | All | All | Never | Never | Never | Never | Never |
| Exports | What they may read; "Only entries safe to share outside" | What they may read | What they may read | What they may read | – | – | – |
| Memory results | What they may read | Same | Same | Same | Same | Same | Same |
| People prompts | **Their own only** | Never | Never | Never | Never | Never | Never |

- **Team members and the stakeholder register.** Team members read no stakeholder row and no version of the stakeholder plan, because the register holds attitudes and engagement notes about named people (decision E37). They learn what to tell a stakeholder from the communication items they own or are named in. `app.shared_stakeholders` returns rows to the sponsor only, without the ratings of people on our side and with no assessment. Of the other registers a team member reads the entries they own or are named in, the whole responsibility matrix and the quality checks of the deliverables where they hold R or A, and no version of the risk register or communication plan.
- **Observers** read no register entry, budget line or budget figure, because no step designs a way to share them with observers. Of the project's live data they read the project's details, with the contract date as its planned finish, and the team list on Plan → Team and roles → Team, as everyone who can see the project does; the lifecycle track with its readiness checklist on Report → Stages, which holds counts and never content (section 17); and, from step 3c, the status in the sponsor's words. An observer who is an organisation guest sees only our side and their own party of the team list, and neither the readiness checklist nor the status (`docs/prd.md` sections 3.1 and 3.2; `docs/architecture.md` sections 3.6 and 4.1).
- **Clients and vendors** never read register entries in the app. Entries marked safe to share outside reach them only inside a document the project manager approves and sends to their party, from step 3c (`docs/architecture.md` section 4.1).
- **Confidence and the sponsor, from this step.** The sponsor first sees the four spaces in this step, so the rule starts here: the check-in read policy leaves out the sponsor, apart from their own check-ins on a commitment they own, and row-level security enforces it (decision E32; `docs/architecture.md` section 4.1). The sponsor reads no one else's check-in mark or confidence level, no confidence trend, no people prompt and nothing of the private review. What the sponsor sees of a commitment is its dated reasons only: overdue, lands late (from the Schedule) and behind (from dated progress), never a mark from an owner's check-in (will miss, at risk; `docs/commitments.md` section 4). This holds on Today's "Commitments late or at risk", on Run, in UX-12's list of at-risk commitments, which changes to match at this step's merge, and everywhere else. An issue drafted from a check-in shows the sponsor neither the check-in nor its words (section 6.4). A slip decision exists only because an owner said "will miss", so the sponsor reads none, and the sponsor is never among a slip's people: adding them is refused in plain words, and a slip from the sponsor's own check-in involves no one. If the project manager needs the sponsor's agreement to a new date, that is a decision of its own (section 10). A task's history gives the sponsor, as everyone but the managers, only the plan's own events and their own check-ins, never an event of a draft letter, a quality check or a decision. `sponsor.test.ts` signs in as Omar Saleh, reads every table and calls every function the sponsor role can reach, and fails if any result holds another person's check-in or a confidence level tied to a person. Step 3c tests it again for the sponsor's home.
- **Costs carry no person**, so no role can learn what a person costs.
- **A quote from the contract** appears only to the project manager and co-manager. Everyone else sees the clause number, as in step 3a.
- **A decision's sources follow the reader.** An option cites by label what it rests on. A team member or the sponsor involved in a decision reads, on its page, in the decision log and in its export, only the sources they may read: confirmed facts and tasks, and a register entry, an earlier decision or a clause only when they read it. The reading's issues and answers and the contract's dates stay the managers'. A version of the risk register composed from the registers keeps only its rows' confirmed facts as sources, since the sponsor reads it too.

## 17. Readiness

Readiness keeps one database function that returns counts only (`app.readiness_evidence`). A mark of "not applying" still wins over a check, and a ready mark saved on a key stops counting once the key is checked.

| Key | Stage | Ready when | Otherwise |
|---|---|---|---|
| The parties and decision-makers known (`partiesKnown`) | Initiating | The stakeholder register's plan is approved, and every party on the project has at least one confirmed stakeholder row | The parties with no one, or the plan not approved |
| Who is responsible for what (`responsibilities`) | Planning | The responsibility matrix's plan is approved, and every confirmed deliverable has a row with exactly one A | How many deliverables lack exactly one A, or the plan not approved |
| The top risks, each with an owner (`topRisks`) | Planning | The risk register's plan is approved, and every open risk that needs attention has an owner and a response | How many lack one, or the plan not approved |
| How and when each party hears from the project (`communication`) | Planning | The communication plan's plan is approved, and every other party on the project is reached by at least one message with an owner | The parties no message reaches, or the plan not approved |
| Decisions recorded with their reasons (`decisionsLogged`) | Executing | As `docs/living-plans.md` section 14 | As there |
| Changes handled as changes (`changesHandled`) | Executing | As there | As there |
| Requests checked against the contract (`scopeChecked`) | Monitoring and controlling | As there | As there |
| Risks reviewed on their dates (`risksReviewed`) | Monitoring and controlling | At least one risk is confirmed, every open risk has a review date, and none is past it | How many are past their date or have none |

- **Reports going out on schedule** (`reportsOnTime`) is checked from step 3c, when reports are prepared.
- **Still marked by the manager:** commitments tracked, early warning, handover and lessons.
- **Tests that change:** `docs/living-plans.md` section 14 moved a test that marks a key by hand to "Risks reviewed on their dates". That key is now checked, so the test moves again, to "Early warning on slipping commitments", which stays manual.

Readiness adds no rule of its own. The one rule Almodeer chose, which cells of the risk map need attention (section 6.2), decides which risks `topRisks` reads. Every date comes from an entry, a contract rule, the Schedule or a manager.

## 18. Demo data and journeys

### 18.1 The seed

`packages/db/seed` gains budget lines and costs, typed as if by Hana Aziz. Nothing else is added. Register entries are drafted in the journeys, as the plans are, because the seed confirms no contract content. The decided decision of `docs/living-plans.md` section 15 is seeded as that note says.

**Budget lines** (SAR; total SAR 3,600,000.00)

| Line | Budget | Counts the progress of |
|---|---|---|
| Start-up | 120,000.00 | Phase Start-up |
| Design | 480,000.00 | Phase Design |
| Build and integrate | 1,350,000.00 | Phase Build and integrate |
| Hosting (Bayan Hosting) | 420,000.00 | Task Production environment ready |
| Testing | 540,000.00 | Phase Testing |
| Training and go-live | 330,000.00 | Phase Training and go-live |
| Warranty and handover | 360,000.00 | Phase Warranty and handover |

**Costs**

| Incurred on | Line | Description | Amount |
|---|---|---|---|
| 31 January 2027 | Start-up | Start-up costs for January | 118,500.00 |
| 31 January 2027 | Design | Design costs for January | 96,000.00 |
| 28 February 2027 | Design | Design costs for February | 192,000.00 |

**What code computes from them on 10 March 2027:**
- spent: SAR 406,500.00;
- work done: Start-up is 100% done, giving SAR 120,000.00. Design is 53% done by the Schedule's duration-weighted roll-up (10 days at 100%, 15 at 60%, 15 at 50% and 10 at 0%), giving SAR 254,400.00. Every later phase and the hosting task are at 0%. Build and integrate leaves out Production environment ready, which the hosting line counts (section 6.10). Work done is SAR 374,400.00;
- no line is over its budget.

**The finance import fixture** (`apps/e2e/fixtures/finance-costs.xlsx`), with the columns Date, Cost line, Description, Amount (SAR):

| Date | Cost line | Description | Amount (SAR) |
|---|---|---|---|
| 7 March 2027 | Build and integrate | Developer tools and licences | 64,000.00 |
| 7 March 2027 | Travel | Site visit to Qamar | 3,200.00 |

"Travel" matches no line. In journey R5 Hana leaves that row out: the import reads 2 rows and keeps 1, spent becomes SAR 470,500.00, and work done stays SAR 374,400.00.

### 18.2 The Deputy fixtures

Hand-written, labelled as such wherever they appear, in `apps/e2e/fixtures/demo-registers.ts`. They reuse the rows of `apps/e2e/fixtures/demo-plans.ts` where the 1b plans already had them.

**`draft_registers`, first draft**

*Risks:* the five risks of the 1b fixture, with their responses and early signs, rated on five points.

| Risk | Likelihood | Impact | Owner |
|---|---|---|---|
| The testing release is planned for the wrong one of its two dates. | likely | major | Layla Haddad |
| Scope disputes because Annex A is missing. | possible | major | Layla Haddad |
| The production environment is late because hosting is not approved. | possible | major | Yousef Karim |
| Integration slips while test environments are unavailable. | possible | moderate | Sami Odeh |
| A late go-live triggers the delay penalty. | unlikely | major | Omar Saleh |

The first three fold to high and high or medium and high, so the risk register reads "3 risks need attention."

*Assumptions:* the charter's three and the scope plan's two. Verify-by dates are filled by code from each task's planned start.

| Assumption | Task that rests on it | Verify by |
|---|---|---|
| The client names its sponsor and single point of contact on time. | Confirm the sponsor and single point of contact | 10 January 2027 |
| Test environments of the hospital information system are available when integration starts. | Integrate with the hospital information system | 1 March 2027 |
| The client provides at least 12 testers for user acceptance testing. | Dropped by the check, because 12 is in none of its sources | – |
| Annex A, once found, matches the scope in the agreement. | None | None |
| The client supplies anonymised test data before testing starts. | User acceptance testing | 7 June 2027 |

*Dependencies:* the Schedule baseline names three. Two are already obligations on step 3a's calendar (test environments under 5.2, test data under 5.3), so they show in the "From the contract" group, and the fixture drafts only the third: "The client's written approval of the hosting company.", on Qamar Health Cluster, for Production environment ready, needed by 15 March 2027.

*Benefits:* two, both citing clause 2.1 and owned by Omar Saleh, the sponsor.

| Benefit | Measure | Rests on |
|---|---|---|
| Patients book appointments without calling the clinic. | Bookings made through the portal, compared with bookings by phone. | Production release |
| Patients see their test results and request prescription renewals in the portal. | Results viewed and renewal requests received through the portal. | Production release |

*Stakeholders:* code composes ten rows, everyone on the project except Layla. Deputy rates influence (from the 1b fixture) and interest for the three people of other parties only:

| Person | Party | Influence | Interest | Quarter |
|---|---|---|---|---|
| Salma Rahman | Qamar Health Cluster | high | high | Manage closely |
| Khalid Mansour | Qamar Health Cluster | medium | low | Watch |
| Rami Aoun | Bayan Hosting | medium | high | Keep informed |

The map reads "1 person to manage closely: Salma Rahman." The seven people on our side (Hana Aziz, Yousef Karim, Omar Saleh, Dana Yassin, Tariq Habib, Sami Odeh and Lina Farouk) are listed under the map as "Not on the map" for Layla and, but for Hana herself (section 6.3), for Hana, until a manager rates them. No assessment is drafted.

*Responsibility matrix:* code composes the five deliverable rows; Deputy fills the letters from the 1b fixture and adds its activity row.

| Row | A | R | C | I |
|---|---|---|---|---|
| Solution design document | Layla Haddad | Yousef Karim, Dana Yassin | Salma Rahman | Omar Saleh |
| Release for user acceptance testing | Layla Haddad | Tariq Habib, Sami Odeh | Lina Farouk | Salma Rahman |
| Production release | Layla Haddad | Yousef Karim | Rami Aoun | Omar Saleh |
| Training materials | Hana Aziz | Dana Yassin | Salma Rahman | – |
| Operations handbook | Yousef Karim | Sami Odeh | Rami Aoun | Layla Haddad |
| Progress report every two weeks (activity) | Layla Haddad | Hana Aziz | – | Salma Rahman |

The matrix reads "Every deliverable has one person accountable."

*Communication items:* code composes three from the obligations 6.2, B.3 and 11.3, with their wording and frequency; Deputy fills the rest from the 1b fixture and adds the stand-up.

| What | Audience | Frequency | Owner | Obligation |
|---|---|---|---|---|
| Send the Client a written progress report | Qamar Health Cluster | Every two weeks | Hana Aziz | 6.2 |
| Report progress to the steering committee | Sponsors on both sides (a named group) | Monthly | Layla Haddad | B.3 |
| Team stand-up | Delivery team (a named group) | Daily | Yousef Karim | –, citing its owner and the delivery team: Yousef Karim, Dana Yassin, Tariq Habib, Sami Odeh and Lina Farouk |
| Notify the Client of any personal data breach | Qamar Health Cluster | Within 24 hours of becoming aware of it | Layla Haddad | 11.3 |

The breach notice is a notice (section 6.8), so the plan reads "3 regular messages and 1 notice; nothing reaches Bayan Hosting."

**`draft_registers`, since last time**, from the seed's evidence:
- an issue, "The booking flow needs a further design round with the clinicians.", owner Dana Yassin, on UX design and clickable prototype, citing Dana's check-in of 4 March 2027. It shares no run of six words with the check-in's note and names no confidence level (section 6.4);
- a dependency, "The interface specification of the hospital information system.", on Qamar Health Cluster, for Write the solution design document, citing Yousef's comment "Section 5, the integration design, is half written. It needs the interface specification of the hospital information system." Code fills its needed-by date with that task's planned start, 25 January 2027.

### 18.3 Journeys

The spaces' journeys are in `apps/e2e/tests/journeys.spec.ts`; R1 is in `apps/e2e/tests/startup.spec.ts`, where the registers start before the plan set is drafted from them; R2, R3, R8 and R9 are in `apps/e2e/tests/registers-drafting.spec.ts`; R4, R10 and R11, with every register page and deciding an issue of the issue log, are in `apps/e2e/tests/screens-registers.spec.ts`; R5, R6 and R7 are in `apps/e2e/tests/money.spec.ts`. Each register journey starts after the reading fixture has run, its facts are confirmed and journey J1 of `docs/living-plans.md` has set the contract dates, as the 1b journeys do.

| Journey | What it proves |
|---|---|
| S1, spaces | Layla opens `/` and lands on `/today`. Plan reads "7 of 8 commitments owed to Qamar Health Cluster are still open. Go-live is due 31 August 2027." Run reads "Of the 12 commitments planned to have started by now, 5 are late and 3 at risk." Today shows what needs her, how things stand and what can wait, in one order on every screen size. Report opens on Stages. Every old route in section 3.5 lands on its new home with its parameters. On phone the bar reads Today, Plan, Deputy, Run, Report; the Schedule is Plan, then one pill, and every register is at most two choices further. Desktop, tablet and phone, in English and Arabic |
| S2, roles | Hana's Run sentence has no second clause. Yousef lands on Today, with his own work; they see no Budget, no Dates or Payments under Contract and no Changes, Workload shows their own row only, each register sub-page shows only the views with an entry they own or are named in, and Stakeholders → Register is not offered. Omar sees no Budget and no Tasks, no other person's check-in and no confidence trend on Run → Commitments, and nothing on his own home rests on a check-in: Solution design accepted reads as past its date, and no row shows "at risk" or "will miss" from an owner's check-in. Salma sees Today, Plan (Team, and Documents when shared), Run (Commitments) and the Stages track, and a direct call for any register returns nothing. Faris Nasser, the owner with no project role, has Today, Plan and Report, and a phone bar of Today, Plan, Deputy, Report. A test account joins as an observer through Layla's invitation to `observer@example.test` and gets the same spaces as Faris, with readiness on Stages. A test account that signs in as `guest@example.test`, with no project, lands on "No projects yet". The two test addresses follow `session.spec.ts`, which already signs in with `example.test` addresses; they are not demo characters |
| S3, the number | Layla settles one thing on Today: it stays in its place and says what was done, and the page's line, the sidebar and the phone's tab all say one less. Reloading the page keeps the count, and a second browser signed in as Layla says the same |
| R1, drafting | Layla starts the registers. Code composes the stakeholder rows, the empty matrix rows and the three communication items at once, and no quality check, because no deliverable has criteria; Deputy's fixture fills the rest. The assumptions show "Kept 4, dropped 1". Nothing counts until confirmed. Layla confirms the risks, and the register reads "3 risks need attention"; on phone the 3 by 3 map shows the testing-release risk in the high and high cell, and tapping it opens the risk |
| R2, gap checks | Before any letter is confirmed, the matrix raises no check. Confirming the assumptions raises `assumption_unconfirmed` for the sponsor assumption (10 January 2027) and the test-environments assumption (1 March 2027), and "No date is set to verify the assumption “Annex A, once found, matches the scope in the agreement.”"; Plan's home shows them as one grouped line, "3 assumptions are not yet verified, 2 past their date." Layla verifies the sponsor assumption, citing clause 5.1 marked done in J1, and its check clears. They dismiss the Annex A check with the reason "Annex A is being chased through the open question to Qamar." and the reason shows under Dismissed; when a test gives the assumption a verify-by date and moves the pinned day past it, the check returns showing that reason. The checklist's grouped line "5 deliverables have no acceptance criteria." is dismissed with "Dismiss all" and one reason, and each deliverable keeps its own dismissal. Making Yousef also accountable for Production release raises `two_accountable`; changing them back to responsible clears it. Removing Hana as accountable for Training materials raises `no_accountable`. Removing Sami as owner of the integration risk raises `risk_without_owner`. Each check of section 7.1, and each date check of section 7.2, also runs on a fixture without the gap and stays silent |
| R3, kept current | Opening Run asks Deputy once for the seed's evidence; opening it again asks nothing, and a new comment is the only evidence given to the next run. Layla confirms the booking-flow issue, owned by Dana; Omar opens it and sees neither the check-in nor its words. Layla confirms the interface-specification dependency; it shows as past its date, needed by 25 January 2027, and counts in Today's "entries past their date", whose row opens the dependency log. A proposed change read at an earlier version of an entry is not applied by `app.apply_proposal`: it turns stale and shows "Out of date" (and a database test proves it). Layla sets a confirmed duplicate of the hosting approval aside with a reason: it leaves the dependency log, the RAID log, their sentences and visuals, and their exports. The row stays with its reason, who and when, and the audit trail records it, as the database tests of `packages/db/test/registers.test.ts` prove |
| R4, the live risk | Layla has confirmed the communication plan. Yousef opens their risk and records "Still likely" in one tap; its review date becomes 11 March 2027, the next date of the written progress report under J1's 6.2 rule. A database test proves the change shows in the risk register and the RAID log, from one row |
| R5, budget | With the solution design document written, as journey J2 of `docs/living-plans.md` marks it, Plan → Budget reads "SAR 406,500.00 spent of SAR 3,600,000.00, for work worth SAR 432,000.00 by the budget." (SAR 374,400.00 on the seed, section 18.1). Hana imports the finance fixture; the preview shows the Travel row matching no line, and Hana leaves it out. Spent becomes SAR 470,500.00. Undoing the import returns spent to SAR 406,500.00. Omar is offered no Budget, and direct calls by Omar, Yousef and Salma for lines or costs are refused |
| R6, request to signed change | J4 of `docs/living-plans.md`, on Plan → Scope and quality → Changes. The log then reads "3 client requests: 1 in scope, 1 waiting for the client, 1 change signed." with CR-1, CR-2 and CR-3 |
| R7, decisions | J7 of `docs/living-plans.md`, with open decisions in Run → Decisions and counted on Today, each opening the decision's page. Layla records the seeded decision's outcome as worse than expected; a lesson is drafted, which they confirm, and Lessons reads "1 lesson recorded; the latest on 10 March 2027." An open issue of the issue log offers the managers "Decide this issue" on its sheet, which opens the decision on it, or the one already open, with its options from the managers or Deputy |
| R8, memory | J8 of `docs/living-plans.md`, plus: "Annex" also finds the risk "Scope disputes because Annex A is missing." for Layla. Yousef does not find it, because they neither own it nor are named in it |
| R9, plans from registers | Charter and plans → Risk register shows a version composed from the confirmed risks. Layla runs the second opinion, answers it and approves. They edit a risk; the approved version still shows the old text, and the plan shows "Changed since approval". Layla approves the composed stakeholder register; Omar reads it with no assessment and no rating of anyone on our side in it, and reads none of its versions approved before this step. Yousef reads every approved version of the responsibility matrix, and no version of the risk register, stakeholder register or communication plan: Charter and plans shows them the risk register and communication plan as links to their registers, and does not list the stakeholder register. A database test runs the step 3b migration on a fixture project in each of the three states of section 13 and checks the confirmed entries, drafts and proposals (origin `plan`) it leaves |
| R10, exports | Layla exports the risk register to Excel, Word and PDF in English and Arabic; the Word and PDF files hold the 5 by 5 map. They mark "Scope disputes because Annex A is missing." safe to share outside, and the export "Only entries safe to share outside" holds that risk only. The stakeholder register, the responsibility matrix and the quality checklist offer no such choice (section 14); a server test refuses it for them and checks the choice on every other register |
| R11, privacy | Hana confirms drafts and dismisses checks but sees no Approve or Decide, and direct calls are refused. Yousef reads no draft and no stakeholder row: `app.shared_stakeholders` and a search for "Salma" return them no stakeholder. Omar reads no draft, no proposed change, no gap check, no assessment, no rating of anyone on our side, no cost line and no other person's check-in, and `sponsor.test.ts` passes (section 16). Salma, Rami and Faris read no register entry, and their calls return nothing; the observer reads no register entry, budget line or budget figure |

The demo still shows 33 facts to review until the journeys confirm them.

## 19. What is left out, and why

| Left out | Why |
|---|---|
| Reports, the sponsor's home, health rings, the finish forecast and the forecast to completion | Step 3c |
| The project's confidence trend | Step 3c, for the managers only (E39), on Run → Commitments (`docs/reports-and-sponsor.md` section 5.5; section 12) |
| The sponsor's budget totals | Step 3c, with their home and `app.budget_summary` |
| Report schedules of the communication plan's own | Step 3c adds the rule that schedules an item (`docs/architecture.md` section 3.8) |
| Meetings | Step 3d |
| Minutes, and register entries drafted from them | Step 3e |
| Measuring benefits after go-live | Phase 5, as the additions and `docs/prd.md` section 2.3 say |
| The portfolio's counts and health | Phase 5, with the portfolio view |
| Sharing entries with observers | It needs a sharing choice the tables do not define yet |
| Clients and vendors reading entries live | `docs/prd.md` section 3.2 says never in the app; entries marked safe to share outside reach them in documents the project manager approves |
| Timesheets and per-person costs | Decision E8 |
| Numeric risk scores and quantified risk analysis | The scale words are enough for the map and the checks, and a product of two ratings would look more precise than the judgement behind it. Deeper forecasting is Phase 4 |
| Earned-value abbreviations in the interface | Work done is explained in words (E8); the PMI terms stay under the surface (`docs/pmi-alignment.md` section 2) |
| Importing registers from other tools' spreadsheets | It needs a column-matching step like the Schedule's import. Costs are imported, because finance's export is part of E8 |
| Custom columns in a register | A PMO wants the standard layout first |
| Deputy writing assessments of people, or rating people on our side | They are judgements about people with no source in a contract |
| Deputy dismissing a gap check, confirming an entry or applying a proposed change | The project manager or co-manager does |
| Deputy's authority setting | Nothing in this step acts on its own |
| Editing registers offline | Confirming needs the server. The offline copy shows what was last read |

**Honest limits, for `docs/status.md`:**
- The phone's 3 by 3 map folds the 5 by 5 scale, so a risk at "likely and major" and one at "almost certain and severe" share a cell.
- Work done is as honest as the progress the team records. A task left at 0% while it is worked on makes spending look ahead of the work.
- A budget line counts one Schedule task's progress. A line whose work is spread over tasks in several phases has to be split into lines, or it counts the wrong work.
- Gap checks see only what is recorded. A risk nobody wrote down raises no check.
- Stakeholder quarters rest on the managers' and Deputy's judgement of influence and interest, which nothing in the contract can confirm.
- A team member who owns the relationship with a stakeholder does not see that stakeholder's row (decision E37). They see the communication items they own, and the managers tell them the rest.
- Verify-by and needed-by dates filled from a task's planned start do not move when the task moves; the manager changes them.
- Nothing is drafted while nobody opens the project; step 3c's job queue covers reports, not register proposals.
- The light stemmer still misses broken plurals in memory.
