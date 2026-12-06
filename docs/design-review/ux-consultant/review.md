# Almodeer: UX review

6 December 2026

This report is for you, the owner. It looks at Almodeer through the eyes of the people who will use it every day. It says what to keep, what to fix and what only you can decide.

## What was reviewed, and how

**What was reviewed.** The current build of Almodeer, with its demo project. In the demo, Sarab Systems (a fictional supplier) is delivering the Qamar patient portal to Qamar Health Cluster, with Bayan Hosting as a vendor. There is one project, and its plan has 34 rows. The app's "today" is fixed at 10 March 2027, two months in. The design work is late, building has started, and five commitments are overdue.

- **Roles:** project manager, or PM (Layla Haddad); co-manager (Hana Aziz); team member (Yousef Karim); sponsor (Omar Saleh); client representative (Salma Rahman); vendor representative (Rami Aoun); and the organisation owner, who has no role on the project (Faris Nasser).
- **Pages:** every page. That is the Project plan; Tasks (My tasks, All tasks, Board, Workload); the Overview and meeting briefs; Documents and the review of facts; Charter and plans, and each plan; Commitments; Team; and Stages. Also the task panel, the Deputy panel, the command palette (the search box opened with Ctrl+K), the account menu and sign-in.
- **Screen sizes:** phone (390 pixels wide), tablet (820 upright, 1180 on its side, and 1024), and desktop (1440, 1920 and 2560).
- **Languages and appearance:** English and Arabic, light and dark.

**How.** The review looked at seven areas:
1. navigation and page structure;
2. the PM's weekly work;
3. the other roles;
4. phone and tablet;
5. desktop layout and visual language;
6. Arabic and wording;
7. a comparison with products PMs already use (Microsoft Project, Asana, Monday and Linear).

Then every recommendation was re-checked in the app and challenged. Two were dropped at that stage (UX-37 and UX-43), and several were corrected. The biggest correction: the plan's red "26 days late" finish date is a mislabelled date, not a slip (UX-01). The re-check also found four issues the first pass missed. One is folded into UX-01. The other three are new items, UX-77 to UX-79.

**How to read it.**
- **Impact** is high, medium or low, for the people using the product. **Effort** is small, medium or large, a rough guide to the work involved.
- **Needs your decision** marks a recommendation that touches a decision you made, a page name, the landing page, the navigation or the use of the brand.
- Screenshots are in the `evidence` folder next to this report. Each link gives the screen size, language and appearance.
- Demo people are called by name, or "they".

## In short

1. **The schedule tells different stories on different pages.** The plan shows a red finish date that looks 26 days late but is really the warranty handover, and a green "Every deadline met" while one deadline is missed (UX-01, UX-04, UX-14, UX-40).
2. **Clients and vendors see the PM's internal checklist with every item unticked.** It looks as if the supplier has not read the contract. It is cheap to fix (UX-02).
3. **Every role gets the manager's navigation, filtered.** On a phone, the Overview and Commitments sit under More for everyone. A new order for each role is proposed for your decision (Navigation, UX-03, UX-31).
4. **The Overview's Next step only knows paperwork, and project health sits two screens down.** The sponsor sees no health at all (UX-10, UX-12).
5. **The client's and vendor's home page ignores what they owe.** Their Commitments page does this better than any product we compared, but their home never uses it (UX-11).
6. **Check-ins can lose progress silently,** and a team member's daily check-in is a long wall of controls (UX-05, UX-15).
7. **Deputy's button, the most visible control, opens a fixed description** instead of Deputy's work (UX-16).
8. **Gaps a real PM meets in the first week:** search cannot find tasks, the schedule cannot be exported or imported, and there is no way to create a project (UX-17, UX-41, UX-42).

## What works well

- **The Project plan is as capable as Microsoft Project.** Four link types with lags, date rules, critical path, slack, baselines, editing in place, drag, undo and live co-editing. On a phone it becomes a readable outline, not a tiny chart. Keep both.
- **One task panel works the same everywhere.** It turns a task into a commitment: the agreed date against the plan date, who waits on it, who it is owed to, and what it holds up.
- **Commitments at risk give a plain reason and who raised it.** Only the date turns red, and every status colour has a word beside it.
- **People prompts are private, factual and kind.** They offer "A way to start" with "We talked" and "Not now", and the co-manager never sees them. This is coaching without scores. Keep it exactly as it is.
- **The meeting brief has the right shape.** The one difficult topic comes first, with a way to open it, then what each side owes. It reads well on a phone.
- **My tasks opens with "What matters now",** and the client's Commitments page ("What your side owes" / "What is owed to your side") has no equal in the products we compared. It is the model for other party views.
- **Guest privacy is tight and visible.** Read-only screens explain themselves, and refused pages offer a way back.
- **Check-ins are one tap,** and lowering confidence is thanked ("Thank you for saying so early"). Workload states facts in words and never scores anyone.
- **The plans show their sources.** The scope statement names each entry's clause, and Approve is disabled with its reason. Plan documents export to Word and PDF in either language. Nothing is ever sent for you: drafts offer Copy, Edit and Mark as sent.
- **The visual system is polished and disciplined.** Orange belongs to Deputy only, and dark appearance keeps its depth.
- **Navigation details are right.** Sub-pages have back links, links land exactly where they should, and most pages have a one-line tagline. The command palette already searches the contract clause by clause, which no compared product does.
- **Arabic is mirrored thoroughly.** The plan, board and workload all run right to left, and many lines read as if written in Arabic. Inline help is plain ("Deadline: A target. It never moves the task").

## Navigation

### How it works today

- **Desktop sidebar.** One list, in the order a manager works, chosen with you: Project plan, Tasks, Overview, Documents, Charter and plans, Commitments, Team, Stages. Every other role gets the same list with the pages they cannot open taken out. It is never reordered. Clients, vendors and the organisation owner get Overview, Documents, Commitments, Team, Stages.
- **Landing page.** The PM and co-manager land on the Project plan, as you decided. Team members land on My tasks. Everyone else lands on the Overview.
- **Phone.** Four tabs, with Deputy in the centre. The three page tabs are the first three pages of one fixed phone order. For the PM, co-manager, team member and sponsor, that is Project plan, Tasks and Documents. For clients, vendors and the organisation owner, it is Documents, Overview and Team. Everything else is under More.
- **Tablet and narrow windows.** The sidebar becomes a narrow strip of icons with no labels.
- **Badges.** Team shows the headcount, Documents the number of files, and the Overview the account's pending invitations.

### What the review found

Four separate parts of the review (navigation, the PM's week, the other roles, and phone and tablet) traced their problems to the same cause: one list that is filtered but never reordered, and one fixed phone order.

- On a phone, the Overview (decisions waiting, commitments at risk, briefs, people prompts) and Commitments are two taps away for every role (UX-03).
- The sponsor lands on the Overview, which is not a phone tab, so More is lit instead (UX-03).
- The client's and vendor's main job, their commitments, sits under More, while Documents and Team get tabs (UX-03).
- The first sidebar item is rarely the page a non-manager uses (UX-31).
- Some roles are offered pages that refuse them or open empty (UX-22).
- Badges count people and files, not what needs action (UX-06).
- Guests see the PM's internal checklist on Stages (UX-02).
- On a tablet, the icons have no labels, and two of them look alike (UX-36).
- The same tasks appear on three pages with three sets of filters (UX-44).

**Evidence:** [The sponsor lands on the Overview with More lit (phone, English, light)](evidence/c03-land-omar-390-en-light.jpg) · [The client's phone tabs (phone, English, light)](evidence/c03-land-salma-390-en-light.jpg) · [The PM's More sheet (phone, English, light)](evidence/03-phone-more-sheet-390-en-light.jpg) · [The team member's sidebar (desktop, English, light)](evidence/c03-land-yousef-1440-en-light.jpg)

### The proposal

**Needs your decision.** This changes the navigation for every role except the managers' desktop sidebar. It keeps every page name. It keeps the PM and co-manager landing on the Project plan, and it keeps the manager's sidebar order exactly as you chose it.

**Four rules.**
1. One ordered list for each role drives the sidebar, the phone tabs and the More sheet, so they never disagree.
2. Each role's landing page comes first and is always visible.
3. A page a role cannot use is not offered.
4. Badges appear only for things that need action.

**The order for each role.**

| Role | Desktop sidebar | Phone tabs (Deputy in the centre) | Under More on phone |
|---|---|---|---|
| PM and co-manager | Project plan, Tasks, Overview, Documents, Charter and plans, Commitments, Team, Stages (unchanged) | Project plan, Overview (with a badge), Deputy, Commitments, More | Tasks, Documents, Charter and plans, Team, Stages |
| Team member | Tasks, Commitments, Project plan, Charter and plans, Documents, Team, Overview, Stages | Tasks, Commitments, Deputy, Project plan, More | Charter and plans, Documents, Team, Overview, Stages |
| Sponsor | Overview, Project plan, Charter and plans, Commitments, Documents, Team, Stages. Tasks either goes, or stays and opens on All tasks | Overview, Project plan, Deputy, Commitments, More | Charter and plans, Documents, Team, Stages |
| Client and vendor | Overview, Commitments, Documents, Team, Stages (the stage strip only, see UX-02) | Overview, Commitments, Deputy, Documents, More | Team, Stages |
| Organisation owner with no project role | Overview, Team, Documents (only when text is shared with them), and Organisation once it exists (UX-42) | Overview, Team, Deputy, Documents (if shared), More | Organisation, once it exists |

- **Phase 3.** The Phase 3 design adds only one page, Decisions. It goes after Commitments on desktop and under More on phone. The longest list then has nine rows, which needs no group headings.
- **Badges.** The Overview counts the items waiting for your decision (managers only). Commitments shows a quiet count of the at-risk commitments you own. Documents shows a count only when facts wait for review, and Team only when invitations to this project are pending. Account invitations move to the account menu (UX-06).
- **Tablet.** The same order, as icons with a one-line caption and badge dots (UX-36).
- **Switching projects.** This already exists: the project name becomes a menu when someone has more than one project or organisation, and the palette lists other projects. Reuse both, and add Project settings there (UX-59). Nothing new is needed.

**Options for you, not part of the core change.**
- **Overview first for managers.** The Overview carries the decisions badge and is the brief's "Today". It could sit above the Project plan in the managers' sidebar. That changes the order you chose. The PM would still land on the Project plan.
- **Group headings** (Delivery; Contract and plans; People). Not needed at nine rows. Worth it only if more pages arrive later.
- **Stages.** Keeping it as a top-level page is recommended. The alternative is to open it only from the Overview's stage card.
- **The dark appearance switch in the sidebar.** It could move into the account menu with language (UX-59). This changes the design system.

**Why this shape.** The brief's phone tabs were Today, Path, Promises and People. Today and Promises are now the Overview and Commitments, and this proposal puts both one tap away. ("Path" became Stages, not the Project plan.) The brief also asks that the PM can "approve, decide and check health in two minutes on a phone". The managers' tabs put the landing page, the decisions and the commitments one tap away. Documents, mostly a first-week job, moves into More. Orange and the brand are untouched.

**Effort:** small. **Items:** UX-03, UX-06, UX-22, UX-31, UX-36.

## Recommendations

### One honest schedule story

Dates, deadlines, confidence and risk reasons disagree from page to page. The plan header shows a red finish date that looks 26 days late, but it is really the warranty handover: Go-live is planned nine days early. At the same time, a green "Every deadline met" shows while a deadline has passed. The Overview shows the Go-live deadline as "Finishes". One task has two "Due" dates. Overdue items keep an old "Sure", and people who are only waiting are called "behind". A PM cannot quote a number without checking it on a second page. Most of this is cheap to fix in the display. The root cause sits in scheduling: unfinished work never moves past today (UX-40).

#### UX-01 · The finish date is mislabelled, and "Every deadline met" shows while a deadline is missed

- **Where:** the Project plan header and the Overview's project card. Seen as the PM, sponsor and organisation owner; guests see the Overview card too. Desktop and phone, English and Arabic.
- **What we saw:** The plan header shows a red "Finishes 26 Sept 2027" beside "Contract finish 31 Aug 2027", as if the project will be 26 days late. It will not. 31 August is the Go-live deadline (clause 4.4). The contract itself ends twelve months after Go-live (clause 3.1). Go-live is planned for 22 August, nine days early. 26 September is the end of the handover in the warranty phase. The Overview calls the same 31 August date "Finishes" and counts "175 days left" to it, on every role's Overview. Meanwhile, a real miss is hidden. A green "Every deadline met" shows on 10 March, although "Solution design accepted" (deadline 7 March) has not started. The check only compares the planned finish, still 28 February, with the deadline. The late, behind and critical counts in the header look like filters, but they are plain text.
- **Why it matters:** The red date is a false alarm, and the green one hides a true one. The false alarm also reaches the client through the Overview. The PM cannot trust or quote the header.
- **What to do:**
  1. Name the date for what it is. For people who see the plan, the header and the Overview card read "Go-live due 31 Aug 2027 (clause 4.4) · planned 22 Aug". Show it in red only when Go-live is planned after its deadline. Show the plan's own end in neutral text: "Plan ends 26 Sept, warranty handover". Guests see the agreed date only, never an internal forecast.
  2. Count a deadline as missed when today is past it and the task is not done. Replace "Every deadline met" with "No deadline missed" / "لا موعد نهائي فائت". Today it would read "1 deadline missed", in red.
  3. Make the late, behind and critical counts switch on the matching filter.
  4. Later, let the project record which milestone carries the penalty (clause 9.1 ties it to Go-live), instead of a single "finishes on" date.
- **Impact:** high · **Effort:** small
- **Evidence:** [Plan header (desktop, English, light)](evidence/c01-plan-header-1440-en-light.jpg) · [Overview "Finishes" against the plan (desktop, English, light)](evidence/15-overview-finish-vs-plan-forecast-1440-en-light.jpg) · [Sponsor's Overview (phone, English, light)](evidence/c03-land-omar-390-en-light.jpg) · [Plan header in Arabic (desktop, Arabic, light)](evidence/11-plan-toolbar-1440-ar-light.jpg)

#### UX-04 · "Due" means two different dates, so one task shows two due dates on one screen

- **Where:** My tasks (Yousef, Layla), All tasks and Board, Commitments, and the meeting brief. Desktop and phone.
- **What we saw:** On Yousef's My tasks, the check-in says "Integrate with the hospital information system · Due 18 Apr", and the Later list on the same page says "Due 25 Apr". The same happens for "Integration complete" (30 Apr against 25 Apr) and "Release for user acceptance testing" (15 Jun against 6 Jun). On Layla's, "Solution design accepted" is "Due 7 Mar" in What matters now and "Due 28 Feb" in the Late list. Check-ins and briefs use the agreed date (the contract deadline or the baseline). Task rows use the planned finish. Both are labelled "Due".
- **Why it matters:** Nobody can tell which date counts. And the gap between them is the very thing that matters: the plan is later than the promise.
- **What to do:** Keep "Due" for the agreed date only, and label the task rows' date "Planned 25 Apr". Where the two differ, show both on one line, "Due 18 Apr · planned 25 Apr", with the planned date in red when it is later, as the task panel already does. Apply this on My tasks, the lists, the Board, Commitments and the brief, and in Arabic ("مستحق في … · مخطط له …").
- **Impact:** high · **Effort:** small
- **Evidence:** [Yousef's My tasks, full page (desktop, English, light)](evidence/03-yousef-mytasks-tall-1440-en-light.jpg) · [Board showing "Due 28 Feb" (phone, English, light)](evidence/c10-tasks-board-390-en-light.jpg) · [Layla's My tasks (desktop, English, light)](evidence/42b-tasks-mine-tall-1440-en-light.jpg)

#### UX-14 · Overdue commitments keep an old "Sure", with no date and no sign of whose estimate it is

- **Where:** the Overview (Commitments at risk), the Commitments list, guests' Commitments pages and check-ins on My tasks. Layla, Salma, Rami, Yousef. English and Arabic.
- **What we saw:** "Client review of the design · Salma Rahman · Due 28 Feb · Past its due date" shows a green "Sure". That came from a check-in on 17 February; Salma's people prompt says "No check-in since 17 Feb 2027". "Write the solution design document" (due 14 Feb) shows "Likely", from 2 March. Rami's commitment shows "Sure" with no date. The label is a bare word ("Likely" / "مرجّح"), with nothing to say it is the owner's own estimate. Once the date has passed, "how sure are you it lands on time" means nothing, and there is no way to give a new date.
- **Why it matters:** A green "Sure" on something overdue tells the PM the opposite of the truth. Once a date has passed, the useful question is when it will land.
- **What to do:** Label and date the estimate everywhere: "Owner says: Sure · 17 Feb" / "تقدير المسؤول: مؤكد · 17 فبراير". Grey it out with "Out of date" when the check-in is older than the due date. Under a person's own choices, show "You said Sure on 17 Feb". Once a commitment is overdue, clear the choice and ask "When will it land?", with a date and an optional note. Show it as "Expected 18 Mar" on the row. The plan takes that date only after the PM accepts it.
- **Impact:** high · **Effort:** medium
- **Evidence:** [PM's Overview, full page (desktop, English, light)](evidence/c02-overview-layla-full-1440-en-light.jpg) · [Rami's commitments (desktop, English, light)](evidence/02-rami-commitments-1440-en-light.jpg) · [Commitments list in Arabic (desktop, Arabic, dark)](evidence/83-commitments-list-1440-ar-dark.jpg)

#### UX-40 · Unfinished work never moves past today, so forecasts, workload and "behind" describe a past that did not happen

- **Where:** the Project plan, the task panel, Commitments and Workload. PM. Desktop.
- **What we saw:** On 10 March, the milestone "Solution design accepted" has not started, yet its planned finish is still 28 February ("The plan now finishes it 28 Feb 2027"). "Build appointment booking" waits for that milestone but is still planned from 1 March, so it reads "Behind". By design, late unfinished work stays in the weeks it was planned for until the manager changes its dates. The plan's More menu offers only "Save a baseline" and "Working days". So the plan still shows Go-live on 22 August while design is 24 days late.
- **Why it matters:** This is the root of the false "Every deadline met" (UX-01), the misleading "behind" reasons (UX-13) and the Schedule plan's rosy Go-live (UX-77). Workload also counts work in weeks that have already gone.
- **What to do:** Add "Move unfinished work to after today" to the plan's More menu, and as a weekly prompt on the Overview. Show a preview first: the tasks moved, the new forecast, and the deadlines now missed. Then apply it as one change that can be undone. The alternative is for the plan to treat today as the earliest start for unfinished work, and mark those tasks "pushed by today". Microsoft Project offers the same ("reschedule uncompleted work").
- **Impact:** high · **Effort:** large
- **Evidence:** [Task panel: "Behind · Waiting for Solution design accepted" (desktop, English, light)](evidence/c06-panel-booking-1440-en-light.jpg) · [Milestone still planned for 28 Feb (desktop, English, light)](evidence/13-task-panel-own-commitment-1440-en-light.jpg) · [Plan's More menu (desktop, English, light)](evidence/72-plan-more-menu-1440-en-light.jpg)

#### UX-77 · The Schedule plan tells a healthier story than the facts (new)

- **Where:** Charter and plans, the Schedule plan. PM. Desktop.
- **What we saw:** Because unfinished work never moves past today (UX-40), the Schedule plan states Go-live "planned 22 Aug 2027", nine days before the contract date. Meanwhile, the design phase is 24 days late, and the 7 March acceptance milestone had not started by 10 March. The next task's panel says "Behind · Waiting for Solution design accepted".
- **Why it matters:** The Schedule is a document the PM will approve and may share with the client. Once approved, the plan set would tell the client a healthier story than the facts support.
- **What to do:** Link the fix in UX-40 to the Schedule plan, so a rescheduled forecast reaches the document. Until then, when work is late, show a clear warning on the Schedule plan and its export: "Planned dates assume late work catches up."
- **Impact:** high · **Effort:** small (the warning; the full fix comes with UX-40)
- **Evidence:** [Schedule plan (desktop, English, light)](evidence/62-plans-schedule-1440-en-light.jpg) · [Task panel: "Behind" (desktop, English, light)](evidence/c06-panel-booking-1440-en-light.jpg)

#### UX-13 · Risk reasons point at the owner of a waiting task, not at what holds it up

- **Where:** Commitments, All, and the task panel. Layla. Desktop.
- **What we saw:** In the Commitments list, "Build appointment booking · Tariq Habib" and "Build secure messaging · Sami Odeh" read "Less is done than the plan expects by now", with no cause on the row. Tariq's panel opens with "Behind" and, just under it, "Waiting for Solution design accepted". That names the step just before, not the root cause. The root is Yousef's "Write the solution design document", 24 days late. It appears only lower down, in red, as "Held up by …".
- **Why it matters:** The PM chases the wrong person. Tariq and Sami cannot start, and calling them "behind" breaks the product's own rule that it never shames people.
- **What to do:** When an earlier at-risk commitment explains the delay, make "Held up by Write the solution design document (Yousef Karim, 24 days late)" the row's reason and the panel's first line, linked to that root. Drop "Behind" for the waiting task.
- **Impact:** medium · **Effort:** medium
- **Evidence:** [Commitments list (desktop, English, light)](evidence/c05-commitments-list-1440-en-light.jpg) · [Tariq's task panel (desktop, English, light)](evidence/c06-panel-booking-1440-en-light.jpg)

#### UX-79 · Stages ticks "Gaps in the contract raised" while a date conflict is still open with the client (new)

- **Where:** Stages (the "Starting up" readiness list) and the plan's "Release for user acceptance testing" milestone. PM. Desktop.
- **What we saw:** Stages shows "Gaps in the contract raised with the client · Ready · Every issue and question is settled · Checked by Almodeer". Yet the plan's milestone "Release for user acceptance testing" carries the note "Clause 4.3 says 15 June; Annex B says 22 June. Open issue with the client." The milestone row and the task panel show only the 15 June deadline.
- **Why it matters:** A green "Checked by Almodeer" beside an unresolved date conflict undermines trust in every readiness check. And the milestone shows only one of the two contract dates.
- **What to do:** Until Phase 3 shows contract conflicts in its dates view, show both dates on the milestone: "15 Jun (clause 4.3) or 22 Jun (Annex B), open with the client". Let the PM record the conflict as an open contract issue, and do not count issues as settled while one is open.
- **Impact:** medium · **Effort:** small
- **Evidence:** [Stages as the PM (desktop, English, light)](evidence/c08-stages-layla-1440-en-light.jpg)

### Each role's navigation and home

Navigation is the manager's single list with some pages removed for each role. The phone tabs come from one fixed order, so on a phone the Overview and Commitments sit under More for every role. The sponsor lands on a page that is not a tab. Badges count people and files. Guests see the PM's internal checklist, and their home ignores what they owe. Some roles are offered pages that refuse them. The Navigation section above brings these together.

#### UX-02 · Clients and vendors see the PM's internal readiness checklist with every item unticked

- **Where:** Stages, as Salma (client) and Rami (vendor). Desktop.
- **What we saw:** Under "What a strong project manager has ready", guests see five empty circles: "The contract read and understood", "The client's real objective in one sentence", "The sponsor named", "The parties and decision-makers known" and "Gaps in the contract raised with the client". A footnote says "This is the project team's own checklist." The same day, our side sees "5 of 5 ready", each marked "Checked by Almodeer". Guests get a fixed list because the real readiness is hidden from them.
- **Why it matters:** To a client, an empty circle means "not done". Two months into delivery, the supplier appears not to understand the contract or to have a sponsor. That is a real risk to your customers' reputation with their clients.
- **What to do:** For client and vendor representatives, keep only the stage strip ("Now: Starting up") and its one-line summary. Remove the checklist panel completely. Never show items such as "The client's real objective in one sentence" to the client. If you prefer, hide Stages from guests and show the four-stage strip on their Overview instead.
- **Impact:** high · **Effort:** small
- **Evidence:** [Stages as the client (desktop, English, light)](evidence/c04-salma-stages-1440-en-light.jpg) · [Client and PM side by side (desktop, English, light)](evidence/18-stages-client-vs-pm-readiness-1440-en-light.jpg) · [Stages as the vendor (desktop, English, light)](evidence/17-stages-readiness-vendor-1440x1700-en-light.jpg)

#### UX-03 · On a phone, the Overview and Commitments sit under More for every role

- **Where:** the phone tab bar and the More sheet. Every role. English and Arabic.
- **What we saw:** Every role's phone tabs are the first three pages of one fixed order. So the PM and co-manager get Project plan, Tasks and Documents, and the Overview (decisions waiting, commitments at risk, briefs, people prompts) and Commitments are two taps away. Omar, the sponsor, lands on the Overview while More is lit. Salma and Rami get Documents, Overview and Team, with their main job, Commitments, under More. More lists Team before Commitments, the reverse of the desktop order. The commitments design says the Overview is one tap away on a phone. It is not.
- **Why it matters:** The brief asks that the PM can "approve, decide and check health in two minutes on a phone". Today, the decisions and the at-risk list are hidden on every phone.
- **What to do:** Build each role's phone tabs from one ordered list shared with the sidebar, with the landing page first:
  - PM and co-manager: Project plan, Overview (with the decisions-waiting count), Deputy, Commitments, More.
  - Team member: Tasks, Commitments, Deputy, Project plan, More.
  - Sponsor: Overview, Project plan, Deputy, Commitments, More.
  - Client and vendor: Overview, Commitments, Deputy, Documents, More.

  Keep More in the desktop order, with Decisions after Commitments once Phase 3 adds it. This puts the brief's "Today" and "Promises" (now the Overview and Commitments) one tap away. It keeps your choice that managers land on the Project plan.
- **Impact:** high · **Effort:** small
- **Evidence:** [Sponsor on a phone, More lit (phone, English, light)](evidence/c03-land-omar-390-en-light.jpg) · [Client on a phone (phone, English, light)](evidence/21-salma-landing-390-en-light.jpg) · [PM's More sheet (phone, English, light)](evidence/03-phone-more-sheet-390-en-light.jpg) · [Client's More sheet (phone, English, light)](evidence/06-salma-land-more-390-en-light.jpg)
- **Needs your decision:** The current phone tabs (Project plan, Tasks, Deputy, Documents, More) were agreed with you. This replaces them with a set for each role. It is part of the navigation proposal.

#### UX-11 · The client's and vendor's Overview says nothing about what they owe or are owed

- **Where:** the Overview, as Salma and Rami. Desktop and phone.
- **What we saw:** Salma lands on an Overview with "Read the contract", "175 days left", Stage, Team, Documents and a Deputy card that describes the PM's work. Salma's own "Client review of the design" is overdue since 28 February and holds up 17 to 19 commitments. It appears only on Commitments, as does the overdue "Solution design accepted" owed to Salma's side. Rami's "Production environment ready" (due 13 May) is also only on Commitments. Their Commitments page, with "What your side owes", "What is owed to your side" and a one-tap check-in, is the best party view in the product. Their home page never uses it.
- **Why it matters:** A guest who opens the app should see at once what they owe. Today they must know to look elsewhere, and the overdue review that holds up the project stays out of sight.
- **What to do:** Keep guests landing on the Overview. Phase 3 already adds a guest section there, "Waiting for your answer", for deliveries to accept. Extend that same section to their party's commitments. The Next step becomes their most urgent item, with the check-in in place: "Client review of the design is 10 days past its date. Layla Haddad waits on it." Below it, show "Your side owes (2)" and "Owed to your side (8)", each opening Commitments. Rewrite or remove the Deputy card for guests (UX-16).
- **Impact:** high · **Effort:** medium
- **Evidence:** [Client's Overview (desktop, English, light)](evidence/c03-land-salma-1440-en-light.jpg) · [Vendor's Overview (desktop, English, light)](evidence/01-land-rami-1440-en-light.jpg) · [Client's Commitments page (desktop, English, light)](evidence/02-salma-commitments-1440-en-light.jpg) · [Client's Overview on a phone (phone, English, light)](evidence/06-salma-land-390-en-light.jpg)

#### UX-06 · Badges count people and files, not what waits for the PM

- **Where:** the desktop sidebar, the tablet icon strip, the phone tab bar and More. Every role.
- **What we saw:** Seven second-opinion points, four people to talk to and five commitments at risk are waiting. Yet the only badges are "Team 11" (a headcount) and "Documents 2" (a file count, though all 33 facts are already reviewed). The Overview badge counts the account's pending invitations. Commitments has no badge. The phone tab bar, More and the tablet strip show no badges at all. Layla lands on the Project plan, where nothing says anything is waiting.
- **Why it matters:** Badges that never change teach people to ignore badges. The one count that matters, what waits for a decision, is missing.
- **What to do:** Drop the fixed counts. Show Documents only when facts wait for review, and Team only when invitations to this project are pending. Give the Overview a badge counting the items "Waiting for your decision", for the manager and co-manager only. Repeat it on the Overview phone tab (UX-03) and as a dot on the tablet strip. Give Commitments a quiet count of the at-risk commitments the viewer owns. Move account invitations to the account menu. Do not add another line to the plan header: it already wraps when Deputy is open.
- **Impact:** medium · **Effort:** small
- **Evidence:** [PM's sidebar: "Team 11", "Documents 2" (desktop, English, light)](evidence/c01-plan-header-1440-en-light.jpg) · [PM's Overview (desktop, English, light)](evidence/02-pm-overview-1440-en-light.jpg) · [Tablet icon strip (tablet, English, light)](evidence/08-tablet-rail-overview-1024-en-light.jpg)
- **Needs your decision:** The design system lists today's counts in the sidebar. It is part of the navigation proposal.

#### UX-08 · The client's overdue review and our late design work are shown as unrelated rows

- **Where:** Salma's Commitments page. Desktop, English light and Arabic dark.
- **What we saw:** Salma sees "Client review of the design · Overdue · Due 28 Feb" under what Salma's side owes. Under what is owed to them, they see "Solution design accepted · Overdue · Due 7 Mar". Under what their people wait on, they see our two overdue design items: "Write the solution design document · Overdue · 60% done" and "UX design and clickable prototype · Overdue". Nothing links the three. The client's review waits on our late design work, and our milestone waits on their review.
- **Why it matters:** Neither side's delay is explained. A "Holds up" line on its own would blame the client, when the root is our late work.
- **What to do:** On a guest's own row, show both links, using only items already on their page: "Waits on: Write the solution design document, UX design and clickable prototype (both overdue)" and "Holds up: Solution design accepted (due 7 Mar)". On the item owed to them, add "Waits on your Client review of the design". Keep the names under "Waiting on it": their Team page already lists every supplier person, and knowing who waits helps them.
- **Impact:** medium · **Effort:** small
- **Evidence:** [Client's Commitments page (desktop, English, light)](evidence/c04-salma-commitments-1440-en-light.jpg) · [The same page in Arabic (desktop, Arabic, dark)](evidence/10-salma-commitments-1440-ar-dark.jpg) · [Client's Team page (desktop, English, light)](evidence/c04-salma-team-1440-en-light.jpg)

#### UX-22 · Some roles are offered pages that only refuse them or open empty

- **Where:** Faris (organisation owner, no project role): Commitments and Documents. Omar (sponsor): Tasks. Desktop.
- **What we saw:** Faris's sidebar and palette offer Commitments, which shows only "Commitments are for the project team. Your role on this project does not include commitments." Faris's Documents page shows two locked cards marked "Text not shared with you". Omar's Tasks opens on an empty My tasks ("Nothing assigned to you"), because anyone who cannot edit starts on My tasks.
- **Why it matters:** Every dead end tells a senior person the product is not for them.
- **What to do:** Offer each role only the pages it can use, in the sidebar and the palette. For people with no project role, hide Commitments, or show counts only, as the product requirements describe ("24 open · 5 past their date", no names). Hide Documents when no text is shared, or show one empty page that explains why. Open Tasks on All tasks for anyone with nothing assigned, and add "See all tasks" to an empty My tasks. Add an automatic check that every page in each role's navigation shows content.
- **Impact:** medium · **Effort:** small
- **Evidence:** [Owner's Commitments (desktop, English, light)](evidence/c04-faris-commitments-1440-en-light.jpg) · [Owner's Documents (desktop, English, light)](evidence/c04-faris-documents-1440-en-light.jpg) · [Sponsor's Tasks (desktop, English, light)](evidence/c04-omar-tasks-1440-en-light.jpg)
- **Needs your decision:** It changes which pages each role is offered. It is part of the navigation proposal (rule 3).

#### UX-30 · Words shown to clients and vendors are written from the supplier's side

- **Where:** Team, the sidebar header, the Overview's Deputy card and the Deputy panel. Salma and Rami. Desktop.
- **What we saw:** Salma and Rami see "Sarab Systems · Our team · 8 people" on Team, "No account yet" on five supplier staff, and the sidebar header "Sarab Systems / Organisation". The Deputy panel says it "prepares drafts for you to approve", and the Overview card says it "drafts the charter and plans… progress updates from your comments". None of this applies to them.
- **Why it matters:** "Our team" means the opposite to a guest, and internal account status is not their business. Small words like these make guests feel they are inside someone else's system.
- **What to do:** Word labels for the reader. For guests, call the supplier "Project team" and their own party "Your organisation", and hide "No account yet". Give guests a Deputy text about what it does for them, or hide the card until it does something for them (UX-16). For team members, keep only the sentence about drafting progress from their comments.
- **Impact:** medium · **Effort:** small
- **Evidence:** [Client's Team page (desktop, English, light)](evidence/c04-salma-team-1440-en-light.jpg) · [Vendor's Team page (desktop, English, light)](evidence/02-rami-team-1440-en-light.jpg) · [Client's sidebar header (desktop, English, light)](evidence/04-salma-org-switcher-1440-en-light.jpg)

#### UX-31 · Every role gets the manager's sidebar order

- **Where:** the desktop sidebar. Yousef (team member), Omar (sponsor), Salma (client). Desktop.
- **What we saw:** Yousef lands on Tasks but sees "Project plan" first. Omar lands on the Overview, which sits third, below Project plan and an empty Tasks. Salma's list is Overview, Documents, Commitments, Team, Stages, so their main page sits below Documents. The list is filtered for each role but never reordered.
- **Why it matters:** The first item should be the page the person uses most. Today it rarely is, except for the manager.
- **What to do:** Keep the manager's order exactly as you chose it. For other roles, put the landing page first, then pages in order of use:
  - Team member: Tasks, Commitments, Project plan, Charter and plans, Documents, Team, Overview, Stages.
  - Sponsor: Overview, Project plan, Charter and plans, Commitments, Documents, Team, Stages.
  - Client and vendor: Overview, Commitments, Documents, Team, Stages.

  Drive the phone tabs and More from the same list (UX-03).
- **Impact:** medium · **Effort:** small
- **Evidence:** [Team member's sidebar (desktop, English, light)](evidence/04-team-landing-1440-en-light.jpg) · [Sponsor's sidebar (desktop, English, light)](evidence/04-sponsor-landing-1440-en-light.jpg) · [Client's sidebar (desktop, English, light)](evidence/04-client-landing-1440-en-light.jpg)
- **Needs your decision:** The sidebar order was chosen with you ("in the order a manager works"). The manager's order is kept; only the other roles change.

#### UX-44 · The same tasks are listed on three pages with three sets of filters

- **Where:** the Project plan, All tasks, and Commitments (All). PM. Desktop.
- **What we saw:** Every assigned task is also a commitment. So "Write the solution design document" is a row in the plan grid (Show: all, mine, late, critical), in All tasks (All, Mine, Late, Critical, No one assigned, Waiting) and in Commitments, All (Open, At risk, Mine, Kept). "Mine" exists three times and "Late" twice. The Commitments tab called "All" opens with "Open" selected.
- **Why it matters:** A PM asking "what is late, and who owns it?" has three likely pages and no hint which one is meant. Each page does show different facts (dates and links; people and status; confidence and who waits), so all three are worth keeping.
- **What to do:** Keep all three pages and their lists. Use one set of filter words everywhere: All, Mine, Late, At risk, Critical, No one assigned, Waiting, Done. Rename the Commitments "All" tab to "List", since it opens on "Open", and open it on "At risk" when anything is at risk. Add one line under each page title saying what that view is for.
- **Impact:** low · **Effort:** medium
- **Evidence:** [One task on three pages (desktop, English, light)](evidence/16-same-tasks-three-pages-plan-tasks-commitments-1440-en-light.jpg) · [Commitments "All" opening on "Open" (desktop, English, light)](evidence/02-pm-commitments-view-list-1440-en-light.jpg)
- **Needs your decision:** It renames a tab on Commitments. The page names Tasks and Commitments, and the word "commitment", stay.

#### UX-67 · The vendor's Commitments page promises "what is owed to your side", then the section quietly disappears

- **Where:** Rami's Commitments page. Desktop.
- **What we saw:** The subtitle reads "What your side owes the project team, what is owed to your side, and what your people wait on." Only two groups show, because an empty group is hidden.
- **Why it matters:** Rami cannot tell "nothing is owed to us" from "the page failed to load".
- **What to do:** Always show the three groups. For an empty one, write a line such as "Nothing is owed to Bayan Hosting in the plan yet."
- **Impact:** low · **Effort:** small
- **Evidence:** [Vendor's Commitments page (desktop, English, light)](evidence/c04-rami-commitments-1440-en-light.jpg)

### The PM's weekly loop

The Overview is the right place to start the week, but its Next step only knows setup work. Rows under "Waiting for your decision" point near the decision, not at it. Health sits low on the page, and nothing says what changed since the last visit. Deputy's own button leads to a fixed description. Plan cards, Stages and the second opinion each leave the next action for the PM to find.

#### UX-10 · The Next step never reflects delivery: the PM is sent to paperwork, and everyone else to "Read the contract"

- **Where:** the Overview's Next step card. Layla, Hana, Yousef, Omar, Salma, Rami and Faris. All screen sizes.
- **What we saw:** On 10 March, five commitments are overdue and one late document holds up 19 others. Yet Layla's card says "6 points on the scope statement are waiting for you. Answer the second opinion". The step is built only from reading the documents and drafting the plans. Once that is done, it falls back for good to "Read the contract". Yousef, whose overdue document 19 commitments wait on, sees "Everything in the project starts from what was agreed. Read the contract". So do Omar, the sponsor, and Salma, whose review is 10 days overdue. Rami sees "See what's shared with you", and Faris "See where the project stands".
- **Why it matters:** The brief's principle is one clear next step. A next step that ignores the project's biggest problem teaches people to skip the card.
- **What to do:** Rank the next step across setup and delivery, for each role.
  - Manager and co-manager: their own overdue contract milestone first. Then the root of the largest blocked chain ("Write the solution design document is 24 days late; 19 commitments wait on it. Open its chain"). Then a brief for a meeting in the next two days, then a stage ready to move on (UX-25), then plan work.
  - Team member: their next commitment, opening the task.
  - Sponsor: Go-live against its deadline (UX-01), or the top commitment at risk.
  - Client and vendor: their most urgent item, with the check-in in place (UX-11).

  Offer "Read the contract" only until the person has opened it once. When nothing is urgent, say "Nothing needs you today". Phase 3 already plans more next steps ("Set the contract's dates", "Approve Payment request 1"). Design the delivery ranking together with that list, so the two do not compete.
- **Impact:** high · **Effort:** medium
- **Evidence:** [PM's Overview (desktop, English, light)](evidence/02-overview-1440-en-light.jpg) · [Team member's Overview (desktop, English, light)](evidence/02-yousef-overview-1440-en-light.jpg) · [Client's Overview (desktop, English, light)](evidence/c03-land-salma-1440-en-light.jpg) · [Owner's Overview (desktop, English, light)](evidence/c03-land-faris-1440-en-light.jpg)

#### UX-12 · The Overview has no health at the top: the PM scrolls about 2,000 pixels to find it, and the sponsor sees none

- **Where:** the Overview. Layla on desktop; Omar (sponsor). English, light and dark.
- **What we saw:** On a laptop screen (1440 by 900), Layla's first screen holds the greeting, "Your role", the Next step, "Waiting for your decision" and the first at-risk rows. The only project status (days left, finish, the stage ring, team, documents) starts about 2,000 pixels down a 2,500-pixel page, after the briefs and four people cards. Omar's Overview shows the Next step, the project card, Stage, Team, Documents and the Deputy card. There is no late work, no commitment at risk and no decision.
- **Why it matters:** "How is the project doing?" is the first question for the PM and the only question for the sponsor. Neither gets the answer at a glance.
- **What to do:** For our own roles, replace "Your role: …" with a one-line status strip under the title. It shows Go-live due against planned (UX-01), the stage, late tasks and commitments at risk, each linking to its page. Move the project card above "Prepared for you". For the sponsor, and for organisation owners and admins, show the strip and the five at-risk commitments, read-only, with "See all". The sponsor can already open the full Commitments page, so this reveals nothing new. Leave room for the sponsor's "For you" section, planned in Phase 3.
- **Impact:** high · **Effort:** medium
- **Evidence:** [PM's Overview, full page (desktop, English, light)](evidence/overview-tall-1440-en-light.jpg) · [Sponsor's Overview (desktop, English, light)](evidence/c03-land-omar-1440-en-light.jpg) · [PM's Overview on a wide screen (wide desktop, English, light)](evidence/overview-1920-en-light.jpg)

#### UX-16 · Deputy's button opens a fixed description instead of Deputy's work

- **Where:** the Deputy button and panel (Ctrl+J) on desktop, the centre tab on phone, the dialog on tablet, and the Deputy card on every Overview. Every role.
- **What we saw:** The panel holds three fixed paragraphs ("On this project, Deputy reads the documents when the project manager asks…", "Deputy never decides or speaks for you") and no links or actions. Yousef, Salma and Rami see the same text, written for the PM. The same text is the last card on every role's Overview. Deputy's real work is scattered: second-opinion points under Charter and plans, the topic in each meeting brief, kickoff drafts, and progress drafts on each owner's My tasks.
- **Why it matters:** It is the most visible control in the product, in the brand's orange, and it leads nowhere. People will learn not to press it.
- **What to do:** Turn the panel into "Waiting for you from Deputy", for this person and this page. Each item shows its state, a two-sentence reason and a link: second-opinion points, the topic chosen for the next brief, kickoff drafts not yet marked as sent, and progress drafts to confirm. On a task or plan page, narrow the list to that item. Phase 3 plans a "What Deputy did" log for this panel: put it below, and design the two together. Move the explanation behind "How Deputy works". When there is nothing, say "Nothing from Deputy right now". Remove the Overview's duplicate card, or reword it for each role and hide it for guests. Put a count on the Deputy button only when something waits.
- **Impact:** high · **Effort:** medium
- **Evidence:** [Deputy panel open (desktop, English, light)](evidence/c09-plan-deputy-open-1440-en-light.jpg) · [Deputy panel text (desktop, English, light)](evidence/50-deputy-panel-1440-en-light.jpg) · [Deputy panel as the client (desktop, English, light)](evidence/05-salma-deputy-panel-1440-en-light.jpg) · [Deputy on a phone (phone, English, light)](evidence/11-yousef-deputy-sheet-390-en-light.jpg)

#### UX-39 · Nothing says what changed since the PM last looked, and there are no reminders

- **Where:** the Overview and My tasks. Layla, Yousef. Desktop.
- **What we saw:** The Overview shows what waits and what is at risk, not what changed since the last visit: check-ins raised or lowered, tasks finished, dates moved, new comments, commitments newly overdue. There is no unread mark anywhere. Yousef's comment "Sent sections 1 to 4 to Layla for an early read" reaches Layla only as a small "2" beside row 7 of the plan. Phase 3 covers part of this. It adds "Coming up" reminders for contract dates on the Overview, and "What has changed since you decided" on decisions. Phone notifications are deliberately left for later. Day-to-day changes to comments, check-ins and dates are covered nowhere.
- **Why it matters:** Monday triage is the PM's core habit. Without "since you last looked", the PM must re-read every page to spot what moved.
- **What to do:** Without adding a page, put a calm "Since you last looked" block on the Overview, and at the top of My tasks for team members. List only what concerns this person: comments on tasks they own or manage, commitments they wait on whose date or confidence changed, items newly overdue, and dates moved, with who moved them. Each line opens its item and then clears. Add "Mark all as seen". Never show a count of activity per person. Place it beside Phase 3's "Coming up", so the two read as one list.
- **Impact:** high · **Effort:** large
- **Evidence:** [PM's Overview, full page (desktop, English, light)](evidence/02-overview-tall-1440-en-light.jpg) · [Task comments (desktop, English, light)](evidence/11-task-comments-no-mention-no-attach-history-empty-1440-en-light.jpg) · [Team member's landing page (desktop, English, light)](evidence/23-team-member-yousef-landing-1440-en-light.jpg)
- **Needs your decision:** No phase of the brief includes this. It also touches the "Calm" principle and the rule against counting a person's activity.

#### UX-23 · "Waiting for your decision" rows do not open the decision, and their count disagrees with the Next step

- **Where:** the Overview. Layla and Hana. Desktop and phone.
- **What we saw:** "7 second-opinion points to answer" opens the Charter and plans page, not the points. The points sit in two plans: 6 on the Scope statement and 1 on the Responsibility matrix. "4 people to talk to" has no arrow and only says "Below, under Prepared for you." On a phone, that section is about 1,400 pixels lower. The Next step above says "6 points on the scope statement", while this row says 7.
- **Why it matters:** Each extra search costs the PM time, and two different counts for one thing make both look wrong.
- **What to do:** Split the second-opinion row by plan ("Scope statement: 6 points", "Responsibility matrix: 1 point"), each opening that plan at its second opinion. Make the people row a link with the same arrow, scrolling to "People to talk to" (a sheet on phone). Keep "Only you can see these." Word the Next step so the counts match: "6 of the 7 review points are on the scope statement".
- **Impact:** medium · **Effort:** small
- **Evidence:** [PM's Overview: 6 and 7 (desktop, English, light)](evidence/c02-overview-layla-full-1440-en-light.jpg) · [Where "7 points" leads (desktop, English, light)](evidence/10-overview-7points-target-1440-en-light.jpg) · [PM's Overview on a phone (phone, English, light)](evidence/12-layla-overview-scroll2-390-en-light.jpg)

#### UX-25 · Stages hides "Move to Planning" when the current stage is ready, and "Not yet" rows lead nowhere

- **Where:** Stages and the Overview's stage card. Layla. Desktop.
- **What we saw:** On 10 March, two months in with building under way, "Starting up · Now" shows "5 of 5 ready" and no way to move on. "Move to Planning" appears only after selecting the Planning card, next to its "1 of 6 ready". So Stages and the Overview ring still say "Starting up". Planning rows such as "Waiting for the scope statement to be approved" are not links. The stage name and its summary appear three times on the page.
- **Why it matters:** The PM cannot see that the project is ready to move on, and every "Not yet" leaves them to find where to fix it.
- **What to do:** When the current stage is fully ready, show "Starting up is ready. Move to Planning" as the main button in its readiness header. Add a quiet prompt to the Overview's stage card, and include it in the Next step (UX-10). Make every "Not yet" row link to the page that clears it (here, the Scope statement). Remove the repeated name and summary from the lower card.
- **Impact:** medium · **Effort:** small
- **Evidence:** [Stages, full page (desktop, English, light)](evidence/06-stages-tall-1440-en-light.jpg) · [Planning selected (desktop, English, light)](evidence/60-stages-planning-selected-1440-en-light.jpg) · [Stages as the PM (desktop, English, light)](evidence/c08-stages-layla-1440-en-light.jpg)

#### UX-50 · Charter and plans cards do not say what to do next, and two plans quietly lack a second opinion

- **Where:** Charter and plans, the Schedule plan, and the Overview's "Waiting for your decision". PM. Desktop.
- **What we saw:** The Schedule and Risk register cards read "Draft · 4 of 4 sections written" and "1 of 1 section written", with a full green bar that looks finished. Only on opening Schedule does the PM see "This version hasn't had a second opinion". The Overview counts plans to approve only once their second opinion is done with nothing open, and the Next step stops at the first plan with open points. So two of the seven plans appear nowhere as needing the PM. The cards sit in a fixed order.
- **Why it matters:** Plans that silently skip the second opinion can be forgotten, or approved without one.
- **What to do:** Give every card one next action in words, at its foot: "Ask for a second opinion", "6 points to answer", "Ready to approve", "Approved 6 Dec". Put the cards that need the PM first. Keep the green bar for approved plans only. Add "Plans waiting for a second opinion" as a row under "Waiting for your decision".
- **Impact:** medium · **Effort:** medium
- **Evidence:** [Charter and plans (desktop, English, light)](evidence/c08-plans-layla-1440-en-light.jpg) · [Schedule plan: no second opinion (desktop, English, light)](evidence/62-plans-schedule-1440-en-light.jpg)

#### UX-51 · Risks and issues, which a PM checks every week, are buried in documents and never updated in place

- **Where:** the Risk register, Documents (the Issues tab of Review), the Overview and the command palette. PM. Desktop.
- **What we saw:** Risks exist only as the "Risk register", one of seven cards on Charter and plans. It is a versioned document with one table (Risk, Likelihood, Impact, Owner, Response, Early sign), marked "Draft · Version 1". A risk has no state (open, happened, closed), no last-reviewed date and no link to the tasks it threatens. Contract issues sit in Documents, on a page called "Review", on its Issues tab. The Overview shows "Commitments at risk", which are unrelated to the register, and no risks or issues. The palette finds nothing for "risk". The Phase 3 design deliberately leaves risk dates out.
- **Why it matters:** A weekly risk review needs the risks in front of the PM, with their state. Today the register is a document to reopen and re-version.
- **What to do:** Step 1, with no new data: a small "Risks and issues" card on the Overview, under "Commitments at risk". It lists the top three risks from the approved register (owner and early sign) and the count of open contract issues, each linking to its page. Make the register findable in the palette. Step 2, for your decision: give each risk a state its owner can set in one tap (still likely, happened, closed), a review date, and links to the tasks it threatens.
- **Impact:** medium · **Effort:** medium
- **Evidence:** [Risk register (desktop, English, light)](evidence/07-plans-risk-register-1440-en-light.jpg) · [Contract issues in Documents (desktop, English, light)](evidence/13-documents-review-issues-1440-en-light.jpg) · [Overview with no risks (desktop, English, light)](evidence/06-overview-full-1440x2600-en-light.jpg)
- **Needs your decision:** Step 2 is new scope beyond Phase 3, which left risk dates out on purpose. It also changes how the plans are versioned.

#### UX-58 · The second opinion asks for five identical answers, and "Accept" does not lead to the fix

- **Where:** the Scope statement's second opinion. PM. Desktop.
- **What we saw:** Almodeer's checks list "No acceptance criteria." five times, once per deliverable, each with the same suggested fix and its own Accept, Adjust and Dismiss. "In Deliverables and acceptance" is plain text, not a link. The "Accepted when" column is empty for all five deliverables, although the reading holds a confirmed contract fact: "Passes the acceptance tests agreed in the solution design document…". Accepting all five unlocks Approve while the criteria are still empty, because "Accept" only means "the manager will fix it".
- **Why it matters:** Five clicks for one decision, and a plan can be approved with the very gap the check found.
- **What to do:** Group identical checks ("5 deliverables have no acceptance criteria"), with "Answer all" and room for exceptions. Make "In Deliverables and acceptance" scroll to the row and highlight it. Where a check names a missing cell, replace Accept with "Fix now". It opens that cell with the confirmed contract fact offered as a starting text.
- **Impact:** medium · **Effort:** medium
- **Evidence:** [Empty "Accepted when" column (phone, English, light)](evidence/101-scope-deliverables-section-1440-en-light.jpg) · [Five identical points (desktop, English, light)](evidence/11-nextstep-target-1440-en-light.jpg) · [Scope statement (desktop, English, light)](evidence/c12-plan-scope-1440-en-light.jpg)

### Check-ins and the team's daily loop

One-tap check-ins are well designed, but the habit around them leaks. "Done so far" is lost unless a confidence choice is tapped. A team member's check-in is a long wall that repeats the task list. The task panel has two percent controls. "Waiting on you" rows lead nowhere. Clients and vendors cannot say why something is at risk.

#### UX-05 · "Done so far" is lost unless a confidence choice is tapped, though the card says "One tap saves it"

- **Where:** check-ins on My tasks, a guest's Commitments page and the task panel. Yousef, Salma, Rami, Layla. Desktop and phone.
- **What we saw:** The "Done so far − 0% +" control changes only what is on screen. The percent is saved only as part of a confidence tap. Pressing + to 40% and moving on saves nothing and gives no warning. To keep the same confidence, the person must tap the choice that is already selected. On a phone the percent control sits below the confidence choices, so the order invites the loss. It moves in steps of 10, so 60% takes six taps.
- **Why it matters:** People believe they have reported progress, and they have not. The PM then sees old figures and chases people who did update.
- **What to do:** Once the percent changes, replace the caption with "Tap how sure you are to save 40%", and mark the current choice "Tap to save". Or save the percent on its own after a short pause, with an Undo message. On phone, put "Done so far" above the four choices, with the help line "Set how much is done, then tap how sure you are." Consider quick values (25, 50, 75, 100). Warn before leaving the page with an unsaved change.
- **Impact:** high · **Effort:** small
- **Evidence:** [Check-ins on a phone (phone, English, light)](evidence/07-yousef-checkins-390-en-light.jpg) · [Percent control below the choices (phone, English, light)](evidence/05-yousef-mytasks-scroll2-390-en-light.jpg)

#### UX-15 · A team member's daily check-in is a long wall that repeats the task list

- **Where:** My tasks. Yousef. Desktop and phone, light and dark.
- **What we saw:** "How sure are you?" lists all seven of Yousef's commitments, each with four choices and usually a percent control. That includes "Hypercare support" (due 19 September) and tasks marked "Waiting" that cannot start. The Late and Later lists then repeat the same seven tasks. On a laptop screen, the task list starts about 2,040 pixels down. On a phone the page is 3,835 pixels tall. No row shows the last answer or its date.
- **Why it matters:** Phase 2 promises that a team member updates every commitment in under a minute. A wall of controls for work due in September makes the daily habit feel like a form.
- **What to do:** Open check-ins only for what needs a word now: overdue, due within about four weeks, someone waits on it, or no answer for two weeks. Fold the rest into "Later commitments (4)". Show the last answer with a one-tap "Still likely". In the task lists, show the current level as a small coloured dot instead of repeating the controls, or merge the two lists. On phone, show the four choices as one full-width row of large buttons. Consider a "Check in · 3" card at the top that shows one commitment at a time.
- **Impact:** high · **Effort:** medium
- **Evidence:** [My tasks, full page (desktop, English, light)](evidence/03-yousef-mytasks-tall-1440-en-light.jpg) · [My tasks on a phone, full page (phone, English, light)](evidence/07-yousef-mytasks-tall-390-en-light.jpg) · [Check-ins on a phone (phone, English, light)](evidence/05-yousef-mytasks-scroll1-390-en-light.jpg)

#### UX-26 · The task panel has two controls for percent done, and an update recorded for someone else is not clearly labelled

- **Where:** the task panel, opened from the Project plan, Tasks and Commitments (a side panel on desktop, a sheet on phone). Layla, Yousef.
- **What we saw:** In the panel for "Build appointment booking", there is a "Percent done" text field under Status. About 450 pixels lower, there is a "Done so far − 0% +" control in the Commitment block. When Layla records an update for Tariq, who has no account, the card shows Tariq's name and picture and asks "How sure is Tariq Habib it lands by …?". But the plain line "Record an update for Tariq Habib", which already exists, is not shown in the panel, and the caption still says "One tap saves it." Four of the eight people on our side have no account, so this is common.
- **Why it matters:** Two controls for one number invite two different values. And the PM should be in no doubt when they are speaking for someone else.
- **What to do:** Keep one percent control, the − and + one, next to Status, and show the value elsewhere as text. Show the "Record an update for Tariq Habib" line whenever the PM records for someone else. After saving, say "Saved as told to Layla, today". The product already stores who entered it.
- **Impact:** medium · **Effort:** small
- **Evidence:** [Task panel with two percent controls (desktop, English, light)](evidence/c06-panel-booking-1440-en-light.jpg) · [Recording for someone without an account (desktop, English, light)](evidence/90-commitment-panel-no-account-owner-1440-en-light.jpg) · [The same on a phone (phone, English, light)](evidence/06b-yousef-task-sheet-390-en-light.jpg)

#### UX-27 · "Waiting on you" rows give a count with no way through, and the Arabic headings differ by one word

- **Where:** My tasks, "What matters now". Yousef, Layla. English and Arabic. Desktop.
- **What we saw:** "Waiting on you" lists "Layla Haddad · Waits on 2 of yours", "Salma Rahman · Waits on 1 of yours" and so on. Clicking a row does nothing, while the "You wait on" rows beside it open the task. In Arabic, the two columns are headed "بانتظارك" and "أنت بانتظار", and a row reads "بانتظار التزامين لك".
- **Why it matters:** The person sees that someone waits, but not on what. And the two Arabic headings are easy to confuse.
- **What to do:** Name the commitment on each row: "Salma Rahman waits on Write the solution design document". For two or more, open a short list ordered by due date. Make the rows open, like "You wait on". Retitle the columns "Waiting on you" / "You're waiting on", and in Arabic "ينتظرون منك" / "تنتظر من غيرك", with the row "ينتظر منك التزامين".
- **Impact:** medium · **Effort:** small
- **Evidence:** [What matters now (desktop, English, light)](evidence/01-land-yousef-1440-en-light.jpg) · [Clicking a row does nothing (desktop, English, light)](evidence/09-yousef-click-waiting-person-1440-en-light.jpg) · [The same in Arabic (desktop, Arabic, light)](evidence/10-tasks-mine-1440-ar-light.jpg)

#### UX-57 · Clients and vendors cannot say why a commitment is at risk, and are not told who will read their check-in

- **Where:** a guest's Commitments page. Salma and Rami. Desktop.
- **What we saw:** A guest's commitment row offers only the four confidence choices and the percent control. The row cannot be opened: there is no panel, comment or note. When a guest lowers confidence, the message says "Thank you for saying so early." without saying who will see it. Team members can at least comment in the task panel. Guests have no way to explain at all.
- **Why it matters:** A client's "at risk" is the most useful signal the PM can get, and today it arrives with no reason.
- **What to do:** Now, with no decision needed: name the PM in the guest's thank-you message. "Thank you for saying so early. Layla Haddad will see it." For your decision: when a guest picks "At risk" or "Will miss", offer an optional one-line "What would help?". Save it with the check-in and show it to the PM beside it.
- **Impact:** medium · **Effort:** medium
- **Evidence:** [Client's commitment rows (desktop, English, light)](evidence/c04-salma-commitments-1440-en-light.jpg) · [Vendor's commitment rows (desktop, English, light)](evidence/c04-rami-commitments-1440-en-light.jpg)
- **Needs your decision:** Only the optional note. The Phase 3 design holds back new guest steps until there is an agreed process, and the product avoids data entry for its own sake. The thank-you fix needs no decision.

#### UX-38 · The co-manager's own commitments are off their path

- **Where:** the Project plan (their landing page), Tasks (opens on All tasks) and the Overview. Hana. Desktop.
- **What we saw:** Hana owns "Train forty client staff as trainers" (Layla waits on it) and "Keep the phone booking line running". Hana lands on the Project plan, and Tasks opens on All tasks. Hana's "What matters now" and check-ins appear only on the My tasks tab. Hana's Overview lists decisions and the team's commitments at risk, but none of Hana's own.
- **Why it matters:** Managers own commitments too, and nothing reminds them.
- **What to do:** On the manager's and co-manager's Overview, add one line, "Your commitments: 2 open, next Train forty client staff (18 Jul)", that opens My tasks. Include their own overdue items in the Next step (UX-10).
- **Impact:** low · **Effort:** small
- **Evidence:** [Co-manager's landing page (desktop, English, light)](evidence/01-land-hana-1440-en-light.jpg) · [Co-manager's Overview (desktop, English, light)](evidence/08-hana-overview-tall-1440-en-light.jpg)

### Finding and handling work at scale

The demo has one project of 34 rows. That hides gaps a real supplier PM meets in the first week. Search cannot find tasks or plans. People and parties have no page. Filters cannot be combined or kept, and the plan selects one row at a time. The schedule cannot be exported or imported. There is no way to create a project, no project settings and no organisation admin.

#### UX-17 · The command palette cannot find a task, commitment, plan, brief or risk, and offers almost no actions

- **Where:** the command palette (Ctrl+K) and the phone search button. PM. Desktop, English and Arabic.
- **What we saw:** Typing "solution design" or "booking" returns only contract passages, while the matching tasks are visible behind the palette. "risk", "risk register", "brief", "overdue", "settings" and "new task" all return "Nothing matches". "charter" returns only the page. A person result opens the top of Team. With nothing typed, the palette lists 8 pages, four language and appearance actions, "Invite someone" and 2 documents. The design system promises it will "go to any screen, project, party, person or passage… Every action in the product is reachable from it."
- **Why it matters:** With 34 rows the gap is hidden. With a real plan of hundreds of rows, search is how a PM gets around.
- **What to do:** Make the palette find tasks and milestones (by name and row number, opening the task panel), commitments, each plan and its sections ("Risk register"), meeting briefs and parties. It already finds other projects and organisations when there are some. Add actions: Add a task, Add a milestone, Prepare for a meeting, Add a document, Go to today in the plan, My tasks, Board, Workload, Commitments at risk, and Keyboard shortcuts. Send person results to the person sheet (UX-18). With an empty box, show recent items before the appearance actions. Leave decisions and project memory to Phase 3, as planned.
- **Impact:** high · **Effort:** medium
- **Evidence:** ["booking" finds only a passage (desktop, English, light)](evidence/c11-palette-booking-1440-en-light.jpg) · ["risk register" finds nothing (desktop, English, light)](evidence/07-palette-risk-register-nothing-1440-en-light.jpg) · [The empty palette (desktop, English, light)](evidence/05-palette-empty-1440-en-light.jpg)

#### UX-41 · The Project plan cannot be exported, printed or imported, and briefs and commitments cannot leave the app

- **Where:** the plan's More menu, the meeting brief and the Commitments list. PM. Desktop.
- **What we saw:** The plan's More menu holds only "Save a baseline" and "Working days": no Export, Print or Import. Plan documents export well (Word or PDF, English or Arabic headings), but the Schedule plan lists milestones only. A meeting brief's only header action is "Delete brief". The Commitments list has no export. Nothing imports an existing Microsoft Project or Excel schedule, which a supplier PM often has from the bid. Phase 3 adds Word and PDF export for outgoing documents, but not for the Project plan.
- **Why it matters:** The product sends nothing itself before Phase 5, so export is how a PM shares the schedule with the client. And a PM with a schedule from the bid will not retype it.
- **What to do:** Add Export to the plan's More menu: a PDF (choose the dates and zoom, critical path and baseline on or off, English or Arabic with the chart right to left) and an Excel file of the grid. Add "Import from Microsoft Project or Excel" to More, and to project setup once it exists (UX-42). Add "Print or save as PDF" and "Copy as text" to briefs, keeping the private-coaching label. Add a spreadsheet export to Commitments. Reuse Phase 3's export work.
- **Impact:** high · **Effort:** large
- **Evidence:** [Plan's More menu (desktop, English, light)](evidence/09-plan-more-menu-1440-en-light.jpg) · [The good plan-document export (desktop, English, light)](evidence/31-plans-export-sheet-1440-en-light.jpg) · [Meeting brief header (desktop, English, light)](evidence/30-brief-1440-en-light.jpg)

#### UX-42 · There is no way to start a new project or manage the organisation

- **Where:** the sidebar's PROJECTS list (Layla, Faris), the Overview with no project, the account menu and the palette. Desktop.
- **What we saw:** Neither the PM nor the organisation owner can find "New project" anywhere: not in the sidebar, the palette or the empty page. With no project, the Overview says "No projects yet. Projects you're invited to appear here. Every project starts from its contract." with no action under it. The server cannot create a project at all. Faris has no members or roles page, and "settings" in the palette returns "Nothing matches". The product requirements say members can create projects if admins allow it, admins manage members, roles and sign-in, and a PM can sign up alone.
- **Why it matters:** A new customer's first act is to start a project. Today that is impossible in the product.
- **What to do:** Add "New project" in three places: a "+" on the PROJECTS heading, the main button of the empty page, and a palette action. Make it a three-step sheet: (1) add the contract and annexes; (2) confirm the name, client, our party, dates and approach, filled in from the reading; (3) optionally invite a co-manager. Then land on Documents with the reading under way. Add an Organisation area, reached from the account menu and the palette, with members, roles and who may create projects. Until it exists, the owner's Overview should say what they can do there and what the PM controls.
- **Impact:** high · **Effort:** large
- **Evidence:** [Owner's landing page (desktop, English, light)](evidence/14-owner-faris-landing-1440-en-light.jpg) · [Owner's account menu (desktop, English, light)](evidence/04-faris-account-menu-1440-en-light.jpg) · ["settings" finds nothing (desktop, English, light)](evidence/04-faris-palette-settings-1440-en-light.jpg)
- **Needs your decision:** No phase of the brief includes project creation or organisation admin, though the product requirements expect both. You decide where it lands.

#### UX-18 · People and parties cannot be opened: "what is on Tariq's plate?" takes four pages

- **Where:** Team, Commitments' "Who waits on whom", Workload, and person results in the palette. PM. Desktop.
- **What we saw:** Clicking a Team card or a "Who waits on whom" card does nothing, and the palette's "Salma Rahman" or "Yousef" opens the top of Team. One person's tasks, commitments and workload are spread over All tasks (which has no person filter), Commitments and Workload. Cards show the role and "No account yet", but no email or phone. Commitments has no filter by party. The only place that lists what we owe the client and what they owe us is a meeting brief the PM must create. Meanwhile, the client representative gets exactly that view on their own page.
- **Why it matters:** "Where are we with the client?" and "What is on this person's plate?" are everyday questions with no single page to answer them.
- **What to do:** Make every name and picture open a person sheet with facts only: role, party, contact details (from the stakeholder register), account or invitation status with "Invite", open tasks, commitments owed and awaited with their check-ins (each a link), and the next eight weeks of planned days against available days, as Workload already shows. No scores and no ranking. People prompts stay private on the PM's Overview. Make each party heading on Team ("Qamar Health Cluster · Client") open a party page. It reuses the client representative's layout ("What they owe us" / "What we owe them"), plus their people and the documents shared with them. Add "By party" to Commitments.
- **Impact:** medium · **Effort:** medium
- **Evidence:** [Clicking a person on Team (desktop, English, light)](evidence/10-team-click-person-1440-en-light.jpg) · [Clicking a person on Commitments (desktop, English, light)](evidence/10-commitments-people-click-1440-en-light.jpg) · [The client's party view, the model to reuse (desktop, English, light)](evidence/09-client-commitments-1440-en-light.jpg)

#### UX-34 · Icon-only plan buttons have no labels on hover, and keyboard shortcuts are invisible

- **Where:** the Project plan toolbar and the whole app. PM. Desktop.
- **What we saw:** Seven toolbar buttons show only an icon: Add milestone, Outdent, Indent, Move up, Move down, Link and Undo. Hovering shows nothing. Their names and shortcuts exist only for screen readers. Insert, Delete, Enter and the arrow keys all work in the plan, but the screen never says so. Pressing "?" does nothing, and "shortcut" in the palette finds nothing.
- **Why it matters:** A Microsoft Project user expects to learn the keys, and here they must guess. New users must guess what the icons do.
- **What to do:** Show a small label on hover and keyboard focus for every icon-only button, with its name and shortcut ("Indent · Alt+Shift+→", mirrored in Arabic). Add a "Keyboard shortcuts" sheet, opened with "?", from the palette and from the account menu. Group it as Everywhere, Project plan and Lists.
- **Impact:** medium · **Effort:** small
- **Evidence:** [Plan toolbar on hover (desktop, English, light)](evidence/20-plan-icon-buttons-no-tooltip-1440-en-light.jpg) · [Pressing "?" (desktop, English, light)](evidence/06-question-mark-no-shortcuts-1440-en-light.jpg)

#### UX-45 · Filters are one choice at a time, forgotten on leaving, missing on Board, and cannot pick a person or party

- **Where:** All tasks, Board and the Commitments list. PM. Desktop.
- **What we saw:** All tasks has six filter buttons, and picking Critical after Late replaces it. The filter is not kept in the page address, unlike Commitments' "at risk" link, and it resets after leaving the page. There is no filter by person, phase, status or due date, and no sorting. Board has no filter at all, with 22 cards in Not started. Commitments cannot filter by party or person. Switching views replaces the browser's history, so Back from Workload skips Tasks entirely.
- **Why it matters:** "What does the client owe in the next two weeks?" is a weekly question the lists cannot answer.
- **What to do:** Give All tasks, Board and Commitments one shared filter bar: Person (several), Party, Phase, Status and Due (overdue, this week, next two weeks), with Late, Critical, Waiting and At risk as switches that combine. Keep the filter in the page address and remember the last one per view. Then offer "Save view" (for example "Client owes, next two weeks"). Let Board group by person or phase. Make Back return to the previous view.
- **Impact:** medium · **Effort:** medium
- **Evidence:** [All tasks filters (desktop, English, light)](evidence/13-tasks-list-1440-en-light.jpg) · [Filter lost after leaving (desktop, English, light)](evidence/36-tasks-list-filter-reset-after-return-1440-en-light.jpg) · [Board with no filter (desktop, English, light)](evidence/13-tasks-board-1440-en-light.jpg)

#### UX-55 · Task conversations have no mentions or attachments, and comments, check-ins and history are three separate lists

- **Where:** the task panel, from the plan, Tasks and Commitments. PM. Desktop.
- **What we saw:** Typing "@Yo" in "Write a comment" shows no list of people, and there is no attach button beside Send. Yousef's "Sent sections 1 to 4 to Layla for an early read" has no file, so the draft deliverable lives outside the product. The task's story is split across a panel of about twelve sections: Check-ins (inside Commitment), Comments, and History, which reads "No changes recorded yet."
- **Why it matters:** Work conversations happen around files and people. Without them, the team keeps the real conversation in email and chat, and Deputy's progress drafts lose their evidence.
- **What to do:** Allow mentions of people on the project, feeding "Since you last looked" (UX-39). Add Attach to comments and a Files row on the task: upload a file, or link a project document or passage. Files follow the task's visibility, so internal files never reach guests. Merge Check-ins, Comments and History into one Activity timeline, with a filter (All, Comments, Changes) and the comment box at its foot.
- **Impact:** medium · **Effort:** medium
- **Evidence:** [Comments with no mentions or attachments (desktop, English, light)](evidence/11-task-comments-no-mention-no-attach-history-empty-1440-en-light.jpg) · [Top of the task panel (desktop, English, light)](evidence/10-task-sheet-top-1440-en-light.jpg)

#### UX-59 · Settings stop at language and appearance: no project settings, no Deputy authority, no profile

- **Where:** the account menu (all roles), the sidebar footer, the plan's More menu and the palette. Desktop and phone.
- **What we saw:** The account button is named "Account and settings", but its menu holds only Language, Appearance, About Almodeer and Sign out. The project's working days and holidays sit in the plan's More menu, next to "Save a baseline". The project's name, dates, client and the "Hybrid" approach shown on the Overview cannot be seen or changed anywhere. Deputy's authority, which the brief and product requirements set per project with "suggest only" as the default, has no control. Dark appearance is set in three places: a sidebar switch, the account menu and four palette actions.
- **Why it matters:** A PM will need to correct a project date or name in the first week, and a customer will ask what Deputy is allowed to do.
- **What to do:** Add "Project settings", opened from the project name and the palette. It holds the details (name, client, dates, approach), working days (keeping the link in the plan's menu), and Deputy's authority, shown read-only as "Suggest only (the default)" until other levels exist. Add "Settings" to the account menu: profile, language and appearance, and keyboard shortcuts. Reducing the palette's four appearance actions to one is a safe tidy-up.
- **Impact:** medium · **Effort:** large
- **Evidence:** [Account menu (desktop, English, light)](evidence/c11-account-menu-1440-en-light.jpg) · [Working days in the plan's More menu (desktop, English, light)](evidence/11-plan-more-menu-1440-en-light.jpg) · [Account menu on a phone (phone, English, light)](evidence/03-phone-account-menu-390-en-light.jpg)
- **Needs your decision:** Removing the sidebar's dark appearance switch changes the design system, so it is your call (see Navigation, options).

#### UX-60 · The plan selects one row at a time: no bulk edit, no pasting rows, no redo

- **Where:** the Project plan grid; All tasks and Board. PM. Desktop.
- **What we saw:** Clicking row 13 and then Shift-clicking row 15 selects only row 15. Indent, outdent, move, link and delete act on one task at a time. Rows cannot be copied, pasted or filled down. Ctrl+Z undoes, but nothing redoes. All tasks and Board have no checkboxes or bulk actions.
- **Why it matters:** A real contract plan of 150 to 400 rows is restructured in blocks. One row at a time will put off a Microsoft Project user, and you asked for Microsoft Project-level scheduling.
- **What to do:** Let people select several rows in the grid (Shift-click, Ctrl- or Cmd-click, Shift+arrow). Make the toolbar act on the selection: indent, outdent, move, delete with one confirmation, and a new "Link in sequence". Show a selection bar with Assign, Shift dates and Set status. Let pasted lines become new tasks. Add redo (Ctrl+Shift+Z and Ctrl+Y). In All tasks, show a checkbox on hover that opens the same selection bar.
- **Impact:** medium · **Effort:** large
- **Evidence:** [Shift-click selects one row (desktop, English, light)](evidence/39-plan-shift-click-single-selection-1440-en-light.jpg)

### Phone and tablet

The phone gets real redesigns: the plan as an outline, chains read top to bottom, large confidence buttons. But the PM's phone landing opens on January's finished work. The task sheet is one very long scroll. Workload and Board scroll sideways, dates are typed as text, and many controls are smaller than a fingertip. The tablet is treated as a desktop with a mouse.

#### UX-09 · On the PM's phone, the plan opens on January's finished work, with no Today button and "Add task" far down

- **Where:** the Project plan on a phone. Layla, who lands here.
- **What we saw:** The outline opens at row 1. Start-up and its three finished tasks (10 to 17 January) fill the first screen; current work (Build and integrate) starts about 1,200 pixels down. The desktop toolbar's Today, Weeks/Months and Add milestone have no phone version. The only "Add task" sits after the last task, about 3,400 pixels down. The palette cannot add a task either: "new task" returns "Nothing matches".
- **Why it matters:** The PM's first phone screen of the day shows nothing useful.
- **What to do:** On phone, open the outline at the first unfinished row that spans today, and fold phases whose tasks are all done ("Start-up · Done · 3 tasks"). Put "Add task" in the page header, as a quick-add sheet with name, phase, person and due date. Add "Add a task" to the palette. The first change alone is cheap and removes most of the problem.
- **Impact:** medium · **Effort:** small
- **Evidence:** [PM's phone landing (phone, English, light)](evidence/c07-plan-phone-landing-390-en-light.jpg) · [The whole outline (phone, English, light)](evidence/01b-landing-layla-390-en-light-full.jpg) · ["new task" finds nothing (desktop, English, light)](evidence/05-palette-new-task-no-action-1440-en-light.jpg)

#### UX-35 · Everyday phone controls are smaller than a fingertip

- **Where:** Tasks (all views), the Overview, Commitments, the Project plan, and the review of facts. Layla and Yousef. Phone.
- **What we saw:** Measured on a phone, the view switchers (My tasks / All tasks / Board / Workload; Blocked chains / All; Facts / Issues) are 40 pixels high. Filter buttons are 32. Task tick boxes are 38 by 38. The Board's "Move … to In progress" buttons are 32 high. "We talked" and "Not now" on people prompts, "Add a task to Start-up", "See all" and "Prepare for a meeting" are all 32 high. Phase fold buttons are 36 wide. Small buttons are 32 high on every screen size.
- **Why it matters:** The design system sets 44 pixels as the minimum for a fingertip. Below it, people mis-tap, especially on the move.
- **What to do:** On touch screens, give small buttons, view switchers and filter buttons a tappable area of at least 44 pixels. They can still look smaller. Make task tick boxes 44 by 44, and phase fold buttons 44 wide. Fix this together with the tablet (UX-53).
- **Impact:** medium · **Effort:** small
- **Evidence:** [All tasks on a phone (phone, English, light)](evidence/sweep-tasks-list-layla-390-en-light.jpg) · [Board on a phone (phone, English, light)](evidence/sweep-tasks-board-layla-390-en-light.jpg) · [Overview buttons on a phone (phone, English, light)](evidence/12-layla-overview-scroll2-390-en-light.jpg)

#### UX-36 · On tablets and narrow windows, the sidebar is a strip of unlabelled icons, and two look alike

- **Where:** screens from 700 to 1,099 pixels wide (seen at 1024), every role. Also laptop windows narrower than 1,100.
- **What we saw:** The sidebar becomes a strip of eight icons with no labels and no badges. Labels appear only on mouse hover, which touch screens cannot do. Documents (files) and Charter and plans (a scroll) look alike at this size. The full sidebar opens only from a small arrow on the strip's edge.
- **Why it matters:** On a tablet, people must guess what each icon is.
- **What to do:** Use a labelled strip (each icon with a one-line caption) with badge dots, or open the full sidebar by default from 900 pixels wide. Give Documents and Charter and plans clearly different icons.
- **Impact:** medium · **Effort:** small
- **Evidence:** [Tablet icon strip (tablet, English, light)](evidence/c09-tablet-rail-1024-en-light.jpg) · [Tablet with the sidebar open (tablet, English, light)](evidence/08-tablet-sidebar-open-1024-en-light.jpg)
- **Needs your decision:** It changes the tablet navigation. It is part of the navigation proposal.

#### UX-19 · The phone task sheet is one 3,000-pixel scroll, its handle does nothing, and the comment box is at the bottom

- **Where:** the task sheet, opened from My tasks or the plan outline. Yousef and Layla. Phone, light and dark.
- **What we saw:** The sheet always opens at about 92% of the screen and scrolls 3,035 pixels for "Write the solution design document". It shows a drag handle that does nothing. Status and a "Percent done" field are at the top, with the check-in's "Done so far" control just below. Then come Its chain, Check-ins, When, People, Waits for, Then comes and Notes. Only then comes "Write a comment" with a small Send button, followed by History. A team member's three actions (status, check-in, comment) sit at the two ends of the sheet.
- **Why it matters:** Comments feed Deputy's progress drafts, so burying the comment box starves that habit. A handle that does not drag feels broken.
- **What to do:** Make the handle drag the sheet down to close it, and open the sheet at a medium height that shows status and check-in. Or remove the handle. Pin the comment box to the sheet's bottom edge. Fold the sections people mostly read (When, People, Waits for, Then comes, History) into rows with one-line summaries, such as "25 Jan – 14 Feb · no slack". Keep one percent control (UX-26).
- **Impact:** medium · **Effort:** medium
- **Evidence:** [Top of the task sheet (phone, English, light)](evidence/07-yousef-task-sheet-sdd-390-en-light.jpg) · [Bottom of the task sheet (phone, English, light)](evidence/07d-yousef-task-sheet-sdd-bottom-390-en-light.jpg) · [Task sheet in dark (phone, English, dark)](evidence/16f-yousef-tasksheet-390-en-dark.jpg)
- **Note:** The earlier review of the plan and tasks chose a full-height sheet on phone. This revisits that choice.

#### UX-52 · Workload and Board scroll sideways on a phone, and overloaded people are below the fold

- **Where:** Workload and Board. Layla and Yousef. Phone.
- **What we saw:** Workload is a 900-pixel grid inside a 356-pixel card. It shows about two and a half weeks, beside separate "Earlier weeks / Later weeks" buttons. Rows are alphabetical, so four empty rows come first, and Sami Odeh (200%) and Tariq Habib (180%) sit below the fold. Yousef's single-row workload still scrolls sideways. The Board is 956 pixels wide and does not stop at each column: "Not started 22" fills the screen and "In p…" peeks in. The brief says "No tables that scroll sideways."
- **Why it matters:** On a phone, "who is overloaded?" needs the answer first, not after scrolling in two directions.
- **What to do:** Workload on phone: a row of week buttons above a list of people for the chosen week, most overloaded first, each with a bar and "10 of 5 days". For a team member, a list of weeks. Board on phone: a switch ("Not started 22 · In progress 2 · Done 4") that shows one column at full width. At least, make the sideways scroll stop at each column, with dots.
- **Impact:** medium · **Effort:** medium
- **Evidence:** [Workload on a phone (phone, English, light)](evidence/c10-tasks-workload-390-en-light.jpg) · [Team member's workload (phone, English, light)](evidence/18d-yousef-workload-390-en-light.jpg) · [Board on a phone (phone, English, light)](evidence/c10-tasks-board-390-en-light.jpg)
- **Note:** The earlier review of the plan and tasks chose sideways board columns on phone. This revisits that choice against the brief's rule.

#### UX-53 · The tablet is treated as a desktop with a mouse: tiny targets, a cramped grid and a stretched Overview

- **Where:** the Project plan, Tasks, the Overview and the frame around them. Layla. Tablet upright (820 by 1,180) and on its side (1,180 by 820).
- **What we saw:** Upright, the plan shows the desktop grid with only Row, Task and Duration, so names are cut off, and about six weeks of timeline show. The toolbar is two rows of small unlabelled icons. Tapping a task name only selects the row; opening it needs a 26-pixel "Open" icon. Phase arrows are 18 pixels, "Expand sidebar" 28, and the view switchers 28 high. Large touch sizes are used only on phones. The top half of the Overview is one stretched phone column.
- **Why it matters:** Tablets are touch devices. Desktop-sized targets and a cramped grid give the tablet the worst of both worlds.
- **What to do:** Choose touch sizes by whether the screen is a touch screen, not by its width: 44 pixels for icon buttons, view switchers and row actions on tablet. On an upright tablet, open the plan as the outline (wider bars, dates, people) with a "Timeline" switch, and let a tap on a row open the side panel. Label the key toolbar icons, or group the rare ones under More. On the tablet Overview, put "Waiting for your decision" and "Prepared for you" side by side, and show people prompts two per row. Fix this together with UX-35.
- **Impact:** medium · **Effort:** medium
- **Evidence:** [Plan on an upright tablet (tablet, English, light)](evidence/04-plan-layla-820-en-light.jpg) · [Task panel on a tablet (tablet, English, light)](evidence/08-layla-plan-tasksheet-820-en-light.jpg) · [Overview on a tablet (tablet, English, light)](evidence/12-layla-overview-scroll1-820-en-light.jpg)

#### UX-54 · Dates and numbers are typed into plain text boxes, and the brief's confirm button looks like Cancel

- **Where:** the task panel (Start, Finish, Duration, Deadline, Percent done) and the "Prepare for a meeting" sheet. Layla. Phone and desktop.
- **What we saw:** In the task sheet, Start "1 Mar 2027", Finish, Duration "30" and Percent done "0" are plain text boxes, so a phone shows the full letter keyboard. In "Prepare for a meeting", "Day of the meeting" is a text box filled in as "2027-03-10", with the hint "For example 2027-03-15 or 15 Mar 2027". The app has no date picker. The confirm button "Prepare the brief" is the same grey as Cancel.
- **Why it matters:** Typing dates on a phone is slow and error-prone. A confirm button that looks like Cancel makes people hesitate.
- **What to do:** Use a date picker: a calendar plus Today, Tomorrow, Next Sunday and +1 week. Show a number keyboard for duration and percent, with − and + for duration. Default the meeting day to the next working day, and mark days that already have a brief. Before saving a date change on a linked task, show its effect ("Moves 3 later tasks, Go-live stays 22 Aug"), as the brief asks. Make "Prepare the brief" the main, dark button.
- **Impact:** medium · **Effort:** medium
- **Evidence:** [Prepare for a meeting on a phone (phone, English, light)](evidence/14b-layla-prepare-meeting-sheet-390-en-light.jpg) · [Task dates on a phone (phone, English, light)](evidence/08-layla-plan-tasksheet-390-en-light.jpg) · [Prepare for a meeting on desktop (desktop, English, light)](evidence/31-prepare-meeting-sheet-1440-en-light.jpg)

#### UX-72 · Phone polish: plan section headings wrap to three lines, and the Deputy tab label sits low

- **Where:** the Scope statement and the phone tab bar. Layla. Phone.
- **What we saw:** On the Scope statement, "Deliverables and acceptance" shares its row with "5 points waiting" and the edit pencil. So the title wraps to three lines, and its description squeezes into four narrow lines. In the tab bar, the "Deputy" label sits 6 pixels lower than "Project plan", "Tasks", "Documents" and "More".
- **Why it matters:** Small, but these are on screens the PM sees every day.
- **What to do:** On phone, stack section headings: title and description at full width, with the "points waiting" badge and the pencil on a row below. Line up the Deputy label with the others, keeping the raised Deputy button, in both languages.
- **Impact:** low · **Effort:** small
- **Evidence:** [Scope statement heading on a phone (phone, English, light)](evidence/13c-layla-scope-plan-scroll2-390-en-light.jpg) · [Tab bar close-up (phone, English, light)](evidence/22-tabbar-closeup-390-en-light.jpg)

### Desktop layout and visual language

The visual system is polished and keeps orange for Deputy. The issues are about meaning and density. Plan bars are too faint to show health, and amber means draft, full and at risk at once. Lists put key facts 900 pixels apart with no columns, and the Deputy panel squeezes the timeline. Page widths and headers vary from page to page.

#### UX-21 · Plan bars are too faint and never show late or behind; red diamonds mean "critical", not "in trouble"

- **Where:** the Project plan's timeline. Layla. Desktop, light and dark.
- **What we saw:** Unfinished bars are the brand blue, very pale: about 1.5 to 1 against the card in light appearance and 2 to 1 in dark. The design system asks for at least 3 to 1 for anything that carries meaning. Bars change colour only when done (green) or when Critical path is on (red). The five late and three behind tasks show only as a small dot beside the row number. A red diamond marks "Project kick-off", which finished on 17 January, because it is on the critical path. Meanwhile, the header's "16 critical tasks" has a grey dot.
- **Why it matters:** The chart is where a PM looks for trouble, and the chart does not show it.
- **What to do:** Make bars at least 3 to 1 against the card in both appearances, and keep the darker progress part. Mark late bars with a red end or a hatched part past Today, and behind bars in amber. Use red diamonds only for milestones that are late or past their deadline. Draw critical milestones in dark ink, and in red only while Critical path is on. Match the header's critical dot to the grid.
- **Impact:** medium · **Effort:** medium
- **Evidence:** [Plan timeline (desktop, English, light)](evidence/plan-1440-en-light.jpg) · [Plan timeline in dark (wide desktop, English, dark)](evidence/plan-1920-en-dark.jpg) · [Plan header and red diamond (desktop, English, light)](evidence/c01-plan-header-1440-en-light.jpg)

#### UX-46 · Status colours mean different things on different pages; amber is draft, full and at risk at once

- **Where:** Charter and plans, All tasks and Board, Workload, Commitments, the task panel and Stages. Layla. Desktop, light and dark.
- **What we saw:** Amber stands for "At risk" (commitments), "Behind" (task panel), "Draft" (every unapproved plan card), "Waiting for you" (second-opinion points) and "Full or nearly full" (workload, including exactly 100%). Green stands for Sure, Approved, Done, Confirmed and Ready. "Ready" sits on "Write the solution design document" right beside its red "Due 14 Feb". The panel for "UX design and clickable prototype" stacks Late (red), Ready to start, In progress, At risk (amber) and Past its due date (red).
- **Why it matters:** When amber can mean "draft", it stops meaning "at risk". People stop trusting the colours, which defeats their purpose.
- **What to do:** Write a one-page map of status colours and apply it everywhere. Red: late, overdue, will miss, over capacity. Amber: at risk or behind, nothing else. Green: done, approved, confirmed, sure. Grey or outline: neutral states such as Draft, Waiting for, No check-in yet and Likely. Make Draft grey. Hide "Ready", or make it neutral, when the task is late. Start the task panel with one plain sentence ("Late: due 10 Feb, 50% done, owner says at risk") instead of a pile of labels.
- **Impact:** medium · **Effort:** medium
- **Evidence:** [Amber "Draft" on plan cards (wide desktop, English, light)](evidence/plans-1920-en-light.jpg) · [Task panel with stacked labels (desktop, English, light)](evidence/commitments-item-panel-1440-en-light.jpg) · [Amber workload (wide desktop, English, light)](evidence/tasks-workload-1920-en-light.jpg)

#### UX-47 · Opening Deputy on the Project plan squeezes the timeline to a sliver

- **Where:** the Project plan with the Deputy panel open (Ctrl+J). Layla. Laptop screen (1440 by 900).
- **What we saw:** With the Deputy panel open, the grid keeps its width and the timeline shrinks to about 190 pixels, showing only "March 2027 … Today". The toolbar breaks onto two rows, and "Every deadline met" drops onto a line of its own. The panel stays open between visits. So a PM who leaves it open finds their landing page almost unusable at the most common laptop size.
- **Why it matters:** The PM's landing page should never be broken by the product's own assistant.
- **What to do:** On full-width working pages (Project plan, Workload), open the Deputy panel over the content instead of pushing it aside. Or, while it is open, narrow the grid to its minimum and fold the sidebar to icons. Keep the toolbar on one row by moving Critical path, Baseline and Show into the More menu when space is short.
- **Impact:** medium · **Effort:** medium
- **Evidence:** [Plan with Deputy open (desktop, English, light)](evidence/c09-plan-deputy-open-1440-en-light.jpg) · [Plan with Deputy closed (desktop, English, light)](evidence/plan-1440-en-light.jpg)

#### UX-48 · Commitments and All tasks have no columns, so key facts sit 800 to 1,000 pixels from the title

- **Where:** the Commitments list, All tasks and the Overview's at-risk rows. Layla. Wide desktop (1920, 2560) and tablet (820).
- **What we saw:** Each commitment is a three-line stack on the left, with the confidence word pushed to the far edge of the card, about 900 pixels away on a 1920 screen. All tasks puts the person and due date at the far edge too. Neither list has column headings or sorting. Commitments promises "Who owes what to whom", but "Owed to" appears only in the side panel. On a tablet, the Overview's at-risk rows put the check-in level about 600 pixels from the date.
- **Why it matters:** The eye must cross the screen to connect a task with its date and status, and nothing can be sorted.
- **What to do:** On wide screens, show both lists as tables, with a header that stays in view and sorts. Commitments: Commitment, Owner, Owed to, Due, Why at risk, Confidence. Tasks: Task, Person, Start, Due, Status, % done, still grouped by phase. Keep the stacked rows on phone and tablet, but move the confidence word next to the date ("Due 14 Feb · Likely").
- **Impact:** medium · **Effort:** medium
- **Evidence:** [Commitments list (wide desktop, English, light)](evidence/commitments-list-1920-en-light.jpg) · [All tasks (wide desktop, English, light)](evidence/tasks-list-1920-en-light.jpg) · [Overview on a tablet (tablet, English, light)](evidence/sweep-overview-layla-820-en-light.jpg)

#### UX-56 · "Blocked chains" shows the same five commitments twice, under an unclear name

- **Where:** Commitments (its first tab) and the task panel's "Its chain". Layla. Desktop, English and Arabic.
- **What we saw:** The view shows two cards, "Holds up 19 commitments" (starting from Write the solution design document) and "Holds up 17 commitments" (starting from UX design and clickable prototype). Steps 2 to 6 are the same in both: Client review of the design, Solution design accepted, Build appointment booking, Build test results, System testing. Each chain is a narrow list in the left 40% of the card. The tab is named "Blocked chains" / "السلاسل المتعثّرة" and the panel section "Its chain" / "سلسلته", words the page never explains.
- **Why it matters:** The PM reads the same story twice and still has to work out that two late items feed one path.
- **What to do:** Merge chains that meet into one card, with both starting points on top ("Held up by 2: Write the solution design document (Yousef) and UX design and clickable prototype (Dana)"), then the shared path once. On wide screens, draw it across the page. Rename the tab "Holding others up" / "ما يعطّل غيره", and the panel section "What waits on it" / "ما ينتظره". Add vowel marks to "مَن ينتظر مَن".
- **Impact:** medium · **Effort:** medium
- **Evidence:** [Two chains with the same steps (desktop, English, light)](evidence/c14-commitments-chains-1440-en-light.jpg) · [Chains on a wide screen (wide desktop, English, light)](evidence/commitments-chains-1920-en-light.jpg) · [Chains in Arabic (desktop, Arabic, light)](evidence/10-commitments-chains-1440-ar-light.jpg)

#### UX-33 · The plan grid opens at a fixed width, so task names are cut off on a laptop

- **Where:** the Project plan. Layla. 1440 and 1920, light and dark.
- **What we saw:** The grid opens 550 pixels wide at any screen size. It shows Row, Task, Duration, Start and Finish, and names are cut: "Confirm the sponsor an…", "Write the solution d…", "Integrate with the hospi…". Predecessors, People and % done appear only when the divider is dragged wider. At 1920, the timeline gets about 1,090 pixels while the grid stays at 550. The divider position is already remembered. The earlier review of the plan and tasks hid those columns on purpose.
- **Why it matters:** Cut-off names make the PM hover or widen the grid on every visit.
- **What to do:** Give the Task column a minimum width of about 320 pixels, so names are not cut on a laptop. On screens wider than 1,600 pixels, start the grid at about 40% of the width, which brings in People and % done. Show the full name on hover and focus.
- **Impact:** low · **Effort:** small
- **Evidence:** [Plan on a laptop (desktop, English, light)](evidence/01-landing-1440-en-light.jpg) · [Plan on a wide screen (wide desktop, English, light)](evidence/plan-1920-en-light.jpg)

#### UX-61 · Pages have four different widths and left edges on wide screens

- **Where:** all main pages. Layla. 1920 and 2560, light and dark.
- **What we saw:** On a 1920 screen, page titles start at four different places: the Project plan at 300 pixels (it uses the full width), Tasks at 438, the Scope statement at 478, and the Overview, Commitments, Charter and plans, Documents, Team, Stages and Review at 558. At 2560, the narrowest pages start at 878. The path line above the title stays in the same place on every page. On a laptop, the pages line up.
- **Why it matters:** The page seems to jump left and right as people move around, which looks unfinished on big screens.
- **What to do:** Pick one content width for every list and working page (for example 1,320 pixels), and a narrower one only for long reading (plan documents, the brief, the contract). Line up the path line with the content.
- **Impact:** low · **Effort:** small
- **Evidence:** [My tasks on a wide screen (wide desktop, English, light)](evidence/tasks-mine-1920-en-light.jpg) · [Commitments on a very wide screen (wide desktop, English, light)](evidence/commitments-list-2560-en-light.jpg)

#### UX-62 · Page headers follow no single pattern, and "Delete brief" looks like the brief's main link

- **Where:** Tasks, Commitments, Documents, Team, Charter and plans, and the meeting brief. Layla. 1440 and 1920.
- **What we saw:** Tasks and Commitments use the large title, so on Board the columns start about 229 pixels down a 900-pixel window. The Project plan uses a compact title. Documents, Charter and plans, Team and Stages have a count above the title ("2 DOCUMENTS", "3 OF 7 APPROVED"); Tasks and Commitments have none. Team has a main "Invite someone" button, Documents a secondary "Add a document", and Tasks no header action. The meeting brief's only header action is "Delete brief", styled as a blue link.
- **Why it matters:** Consistent headers tell people where the main action is. A delete that looks like the main link invites mistakes.
- **What to do:** Use two header styles: the large title for reading pages, and a compact title with a count ("34 tasks · 5 late", "22 open · 5 at risk") for the working pages (Project plan, Tasks, Commitments). Put each page's one main action in the same top corner. Move "Delete brief" into a "…" menu, in red, keeping its existing confirmation.
- **Impact:** low · **Effort:** small
- **Evidence:** [Board header (desktop, English, light)](evidence/tasks-board-1440-en-light.jpg) · [Team header (wide desktop, English, light)](evidence/team-1920-en-light.jpg) · [Meeting brief header (wide desktop, English, light)](evidence/brief-1920-en-light.jpg)

#### UX-63 · Workload always shows 8 weeks, colours almost every cell amber, and leaves blue unexplained

- **Where:** Workload. Layla. 1920, light and dark.
- **What we saw:** The grid always shows 8 weeks, so on a 1920 screen about 300 pixels of the card are empty. Exactly 100% (5 of 5 days) counts as "Full or nearly full" and is amber. So Yousef's row is amber for 7 weeks, and the red overloaded weeks (Sami 200%, Tariq 180 to 200%) do not stand out. Cells under 80% get a blue fill that the legend does not mention.
- **Why it matters:** When everything is amber, the real overload in red gets lost.
- **What to do:** Show as many weeks as fit (for example 12 on wide screens). Draw exactly-full weeks in a neutral colour with an outline and the word "Full", and keep red for over 100%. Add the blue fill to the legend as "Has room", or make it neutral. This stays a view of planned capacity, not a score.
- **Impact:** low · **Effort:** small
- **Evidence:** [Workload (wide desktop, English, light)](evidence/tasks-workload-1920-en-light.jpg) · [Workload in dark (wide desktop, English, dark)](evidence/tasks-workload-1920-en-dark.jpg)

#### UX-64 · In dark appearance, the Next step card and the palette's selected row are bright white slabs

- **Where:** the Overview's Next step card and the command palette. Layla. Dark appearance.
- **What we saw:** In dark appearance, the Next step card and the palette's selected row are drawn in the light colour. A panel about 1,100 by 130 pixels becomes the brightest thing on the screen. The design system accepts this as the intended inverted "ink spotlight" from your second redesign.
- **Why it matters:** It is a matter of taste. Some will find it striking, others glaring at night.
- **What to do:** An option, not a fix. In dark appearance, draw the Next step card on a raised dark surface with a light edge and a light button, and show the palette's selected row the way the sidebar shows its selected page. Keep the current look if you prefer it.
- **Impact:** low · **Effort:** small
- **Evidence:** [Overview in dark (desktop, English, dark)](evidence/c09-overview-1440-en-dark.jpg) · [Palette in dark (wide desktop, English, dark)](evidence/overview-palette-1920-en-dark.jpg)
- **Needs your decision:** The inverted spotlight is part of the redesign you asked for.

#### UX-65 · Space goes to decoration and repeated labels: tall board cards, placeholder document art, and a Deputy line on every matrix row

- **Where:** Board, Documents and the review of facts, and the Responsibility matrix. Layla. 1440 and 1920.
- **What we saw:** Board cards are about 145 pixels tall, and about 40% of that is a row of move buttons, so only 4 of the 22 Not started cards fit. Both document cards share the same large page picture. The review of facts keeps a large "Every fact is reviewed" card above "All facts". Every Responsibility matrix row carries an orange "Suggested by Deputy" line and a clause tag, about 110 pixels per row. That spreads the R, A, C and I letters thin and weakens the orange signal.
- **Why it matters:** Less fits on the screen, and orange repeated on every row stops meaning anything.
- **What to do:** Board: one line of details per card (picture, due date, status), with the move buttons on hover and focus or in a "…" menu, and a visible way to move a card without dragging. Documents: compact rows (type, title, pages, passages, facts confirmed, last read). Review: shrink the success card into a one-line banner. Matrix: explain the Deputy mark once in the header, and give each row a small orange dot and an inline clause tag, one line tall.
- **Impact:** low · **Effort:** small
- **Evidence:** [Board cards (desktop, English, light)](evidence/tasks-board-1440-en-light.jpg) · [Documents (wide desktop, English, light)](evidence/documents-1920-en-light.jpg) · [Review of facts (wide desktop, English, light)](evidence/documents-review-1920-en-light.jpg) · [Responsibility matrix (wide desktop, English, light)](evidence/plan-doc-raci-1920-en-light.jpg)

#### UX-66 · The orange Deputy mark appears on Almodeer's own notes on Stages

- **Where:** the Stages readiness footnote. Every role. Desktop.
- **What we saw:** Both "This is the project team's own checklist." (guests) and "Almodeer checks the first two stages against the project itself…" (our side) carry the orange Deputy mark. These are notes from the product and its own checks, not Deputy speaking. The design system says: "The brand orange marks the AI and nothing else."
- **Why it matters:** The orange rule only works if it is never broken.
- **What to do:** Use a neutral information icon for Almodeer's own notes, and keep the orange mark for Deputy's words.
- **Impact:** low · **Effort:** small
- **Evidence:** [Stages footnotes (desktop, English, light)](evidence/18-stages-client-vs-pm-readiness-1440-en-light.jpg)

### Arabic and wording

The mirroring is excellent, and some wording is careless. "Supplier" (us) and "vendor" (Bayan Hosting) are the same Arabic word. Buttons mix commands with verbal nouns, and some lines use the masculine for women. One idea carries several names, and English task names break Arabic sentences. "Meeting brief" reads as minutes. Some product words ("Answer the second opinion", "Blocked chains") are unclear in both languages.

#### UX-07 · In Arabic, "Supplier" (our side) and "vendor" (Bayan Hosting) are the same word, المورّد

- **Where:** the meeting brief ("What you owe Qamar Health Cluster") and wherever "Owed by" appears. Arabic and English. Desktop.
- **What we saw:** Obligations that Sarab Systems owes are labelled "على: المورّد" (English "Owed by: Supplier"). The vendor party, Bayan Hosting, is also "المورّد", and its representative "ممثل المورّد". So under "ما عليك تجاه Qamar Health Cluster", an Arabic-speaking PM reads that the vendor owes "Send the Client a written progress report". In English, "Supplier" and "Vendor" are near-synonyms too, while Team calls our side "Our team" / "فريقنا". These labels appear on screens only managers see.
- **Why it matters:** Who owes what to whom is the heart of the product. One word for two parties confuses exactly that.
- **What to do:** Name the party, not its role in the contract. Show "Sarab Systems" for our side, and "Qamar Health Cluster (client)" / "العميل (Qamar Health Cluster)" for the client. Where a general word is needed, use "مزوّد الخدمة" for our side and keep "المورّد" for the vendor only. Keep the contract's own word "Supplier" inside quoted clauses.
- **Impact:** medium · **Effort:** small
- **Evidence:** [Brief: "Owed by" in Arabic (desktop, Arabic, light)](evidence/43-brief-owedby-supplier-1440-ar-light.jpg) · [The same in English (desktop, English, light)](evidence/43-brief-owedby-supplier-1440-en-light.jpg) · [Team in Arabic (desktop, Arabic, light)](evidence/10-team-1440-ar-light.jpg)

#### UX-24 · "Answer the second opinion", the PM's main button, is unclear in both languages

- **Where:** the Overview's Next step and "Waiting for your decision", and the Scope statement's second opinion. Layla, Hana. English and Arabic. Desktop and phone.
- **What we saw:** The only filled button on the PM's Overview reads "Answer the second opinion" / "أجب عن الرأي الثاني". What waits is a list of review points, each with Accept, Edit or Dismiss, raised by Almodeer's own checks as well as by Deputy. Nobody "answers" an opinion, and a newcomer must work out what "second opinion" means before acting.
- **Why it matters:** The most important button on the PM's home should say plainly what will happen.
- **What to do:** Button: "Review 6 points on the scope statement" / "مراجعة 6 ملاحظات على بيان النطاق". Row: "7 review points on your plans" / "7 ملاحظات مراجعة على خططك". Keep "Second opinion" as the panel title, with one line under it: "Points raised by Almodeer's checks and by Deputy. Accept, edit or dismiss each one."
- **Impact:** medium · **Effort:** small
- **Evidence:** [PM's Overview in Arabic (desktop, Arabic, light)](evidence/10-overview-1440-ar-light.jpg) · [The same on a phone (phone, Arabic, light)](evidence/60-overview-390-ar-light.jpg) · [PM's Overview in English (desktop, English, light)](evidence/02-overview-1440-en-light.jpg)

#### UX-28 · The same thing has different Arabic names on different pages

- **Where:** Documents, Review, Stages, Charter and plans, the Overview, My tasks, the task panel and the Deputy panel. Arabic. Desktop.
- **What we saw:** A fact is "معلومة" on Documents and Review, but "حقيقة" on Stages and Charter and plans. A check-in and Deputy's progress update are both "تحديث" ("لا تحديث بعد", "آخر تحديث 2 مارس"). Due is "الاستحقاق 7 مارس" on commitments and "مستحقة في 28 فبراير" on task rows, and both appear on My tasks. Second-opinion items are "نقاط" in the Next step and "ملاحظات" in the row below it. The Charter and plans subtitle calls the plans "الوثائق", right next to the Documents page ("المستندات").
- **Why it matters:** Two names suggest two things. Arabic readers will wonder whether a "حقيقة" differs from a "معلومة".
- **What to do:** Keep a short glossary with the Arabic text, and an automatic check that flags a rejected word. Fact = معلومة. Check-in = تقدير ("لا تقدير بعد", section "التقديرات"), keeping "تحديث التقدم" for Deputy's drafts. Due: one form only. Second-opinion item = ملاحظة. Plans subtitle: "الخطط التي يُدار بها المشروع، مصوغة من معلومات العقد المؤكدة."
- **Impact:** medium · **Effort:** small
- **Evidence:** [Documents in Arabic (desktop, Arabic, light)](evidence/10-documents-1440-ar-light.jpg) · [Stages in Arabic (desktop, Arabic, light)](evidence/10-stages-1440-ar-light.jpg) · [Charter and plans in Arabic (desktop, Arabic, light)](evidence/10-plans-1440-ar-light.jpg) · [Task panel in Arabic (desktop, Arabic, light)](evidence/31-task-sheet-scrolled-1440-ar-light.jpg)

#### UX-29 · "Meeting brief" is translated as ملخص, which reads as minutes

- **Where:** the Overview's "Prepared for you", the "Prepare for a meeting" sheet, the brief itself and Deputy's text. Arabic.
- **What we saw:** The card is titled "ملخصات الاجتماعات", the brief's heading is "ملخص اجتماع · 15 مارس 2027", and the actions are "إعداد الملخص" and "حذف الملخص". In Arabic business use, "ملخص الاجتماع" is the summary written after a meeting. This feature is a page prepared before it, and Phase 3 will add minutes.
- **Why it matters:** Arabic readers will expect minutes and find a briefing, and the name will clash with Phase 3.
- **What to do:** Use "إحاطة" throughout: "إحاطات الاجتماعات", "إحاطة اجتماع · 15 مارس 2027", "إعداد الإحاطة", "حذف الإحاطة". Keep "محضر الاجتماع" free for the Phase 3 minutes. The English "Meeting brief" is fine.
- **Impact:** medium · **Effort:** small
- **Evidence:** [Meeting brief in Arabic (desktop, Arabic, light)](evidence/40-brief-1440-ar-light.jpg) · [Prepare for a meeting in Arabic (desktop, Arabic, light)](evidence/42-prepare-meeting-1440-ar-light.jpg)

#### UX-20 · Arabic buttons mix commands with verbal nouns, and some lines use the masculine for women

- **Where:** every Arabic screen, for example the Overview (Layla, Salma), Charter and plans, the Scope statement, Team and the task panel. Desktop.
- **What we saw:** Most Arabic buttons are masculine commands (about 139, against 46 verbal nouns). Layla's Overview button says "أجب عن الرأي الثاني", the plan says "أضف مهمة", and Salma is told "اقرأ العقد". The masculine command is common and acceptable in Arabic software, so this alone is not an error. The clear errors are elsewhere. One plan version card mixes "اعتماد" and "تصدير" with "أعد الصياغة" and "اطلبه مجددًا". Team says "دعوة شخص" while Documents says "أضف مستندًا". And lines about a person use the masculine for women: "لا يملك حسابًا بعد" on Dana Yassin's and Lina Farouk's cards, and "اعتمدها Layla Haddad", although Layla is a woman.
- **Why it matters:** Mixed forms on one card look careless, and the wrong gender on a colleague's card is noticed at once.
- **What to do:** Adopt one rule and record it in the Arabic style notes: buttons are verbal nouns, as in Microsoft, Apple and Google Arabic software. For example "إضافة مهمة", "إضافة مستند", "إعادة القراءة", "مراجعة", "قراءة العقد", "إرسال", "حذف المهمة", "إعادة الصياغة", "طلب رأي جديد", and "تصفية" for "اعرض". Write lines about a person in the passive, or with the name first: "اعتُمدت في 6 ديسمبر 2026 · Layla Haddad", "بلا حساب بعد".
- **Impact:** medium · **Effort:** medium
- **Evidence:** [PM's Overview in Arabic (desktop, Arabic, light)](evidence/10-overview-1440-ar-light.jpg) · [Scope statement in Arabic (desktop, Arabic, light)](evidence/50-plan-scope-1440-ar-light.jpg) · [Team cards in Arabic (desktop, Arabic, light)](evidence/10-team-1440-ar-light.jpg)

#### UX-49 · English task names inside Arabic sentences lose their order

- **Where:** the Overview's "People to talk to" (seen only by the PM), "Waiting for …" on task rows and in the task panel, and the Commitments people view. Arabic. Desktop.
- **What we saw:** Sami Odeh's prompt ends "…لو أمكن؟ Build secure messaging و Integrate with the hospital information system." On screen it breaks as "Build secure ؟…لو أمكن" on one line and "messaging و Integrate…" on the next, with the full stop at the wrong end. Task rows read "تنتظر UX design and clickable prototype و Write the solution design document", a run of English words joined by a loose "و". Person names split across lines ("Rami" / "Aoun"). Dana's prompt, which wraps the task name in «…», reads correctly. Only some lines do this.
- **Why it matters:** Text that runs in two directions is the most common thing that makes Arabic software feel foreign. The private people prompts, one of the product's best features, are hit hardest.
- **What to do:** Show every quoted name the same way: keep its direction apart from the sentence, and wrap task names in «». Join lists the Arabic way, so "و" attaches: «A» و«B». Rewrite the prompt so the list comes before the question mark: "واسأله أيّ المهمتين يفضّل تأجيلها أولًا: «Build secure messaging» أم «Integrate with the hospital information system»؟". Keep person names on one line.
- **Impact:** medium · **Effort:** medium
- **Evidence:** [People prompt in Arabic (desktop, Arabic, light)](evidence/c16-overview-people-prompt-1440-ar-light.jpg) · ["Waiting for" in the task panel (desktop, Arabic, light)](evidence/31-task-sheet-scrolled-1440-ar-light.jpg) · [Commitments people view in Arabic (desktop, Arabic, light)](evidence/10-commitments-people-1440-ar-light.jpg)

#### UX-32 · "Project plan" and "Charter and plans" overlap, and two taglines both say "documents"

- **Where:** the sidebar and the headers of the Project plan, Charter and plans, Documents and Stages. English and Arabic.
- **What we saw:** "Project plan" is the timeline chart, and its header has no tagline, unlike the other pages. "Charter and plans" holds seven plans. One of them, "Schedule", is drawn from the Project plan. Inside the Schedule plan, each milestone row already says "From the Project plan", but the card does not. The Documents tagline is "The documents the project is built on." and the Charter and plans tagline "The documents the project is run by…" (in Arabic "الوثائق", beside "المستندات"). Stages calls stage 1 "Starting up", while the plan's first phase is "Start-up", so "stage" and "phase" collide.
- **Why it matters:** New users will not know which "plan" to open, or why two pages are about "documents".
- **What to do:** Keep your page names and separate them with words. Project plan tagline: "The schedule: tasks, dates, links and the critical path." Charter and plans: "The charter and six plans you approve, drafted from the contract." Documents: "The contract and other files, and the facts read from them." On the Schedule card, add "Dates from the Project plan". On Stages and the Overview's stage card, use the small heading "Management stage".
- **Impact:** low · **Effort:** small
- **Evidence:** [Documents header (desktop, English, light)](evidence/02-pm-documents-1440-en-light.jpg) · [Charter and plans header (desktop, English, light)](evidence/02-pm-plans-1440-en-light.jpg) · [Stages header (desktop, English, light)](evidence/02-pm-stages-1440-en-light.jpg)
- **Needs your decision:** The page names were chosen with you. Only taglines and small headings change.

#### UX-68 · Two Stages lines are unclear: "Changes are handled as changes" and the "1/4" ring

- **Where:** Stages and the Overview's stage card. English and Arabic. Desktop.
- **What we saw:** "Changes are handled as changes" / "معالجة التغييرات بوصفها تغييرات" is unclear in both languages. The Overview ring shows "1/4", which in Arabic reads as the fraction "a quarter". The section title "What a strong project manager has ready" / "ما يُجهّزه مدير المشروع المتمكّن" can read as a judgement of the reader; it comes straight from the brief's Phase 1 wording. The stage name "Keeping on course" / "الحفاظ على المسار" is correct, natural Arabic and plain by design, so keep it.
- **Why it matters:** Unclear readiness lines weaken the page's purpose.
- **What to do:** Replace "Changes are handled as changes" with "Every change goes through a change request" / "كل تغيير يمرّ بطلب تغيير معتمد". On the ring, write "Stage 1 of 4" / "المرحلة 1 من 4". If you agree, soften the readiness heading to "What should be ready at this stage".
- **Impact:** low · **Effort:** small
- **Evidence:** [Stages in Arabic (desktop, Arabic, light)](evidence/10-stages-1440-ar-light.jpg) · [Overview stage ring in Arabic (desktop, Arabic, light)](evidence/71-faris-overview-full-1440-ar-light.jpg)
- **Needs your decision:** Only the readiness heading, because it departs from the brief's own words.

#### UX-69 · Several busy Arabic lines read as word-for-word translations

- **Where:** Workload, Charter and plans cards, the organisation owner's Next step and risk rows. Arabic. Desktop.
- **What we saw:** The workload cell "أيام: 10 من 5" (English "10 of 5 days") reads as ten out of five. The workload warning reads "Sami Odeh: في أسبوع 7 مارس 2027 عمل مُسند يعادل 10 من أيام العمل، والمتاح منها 5." Plan cards say "كُتب 1 من قسم واحد". The owner's Next step "مرحلته الحالية، وما ينبغي أن يكون جاهزًا الآن." has a pronoun with nothing to refer to, and its button says "اعرف أين يقف المشروع". Risk rows say "تجاوز موعد استحقاقه".
- **Why it matters:** These lines are seen every day, and translated phrasing makes the product feel imported.
- **What to do:** Cell: "10 أيام · المتاح 5" (English "10 days · 5 free"). Warning: "لدى Sami Odeh في أسبوع 7 مارس عملٌ يعادل 10 أيام، والمتاح 5 أيام فقط." Plans: "الأقسام المكتوبة: 1 من 1". Next step: "مرحلة المشروع الآن، وما ينبغي أن يكون جاهزًا فيها." with the button "عرض موقف المشروع". Risk line: "فات موعده".
- **Impact:** low · **Effort:** small
- **Evidence:** [Workload in Arabic (desktop, Arabic, light)](evidence/10-tasks-workload-1440-ar-light.jpg) · [Plan cards in Arabic (desktop, Arabic, light)](evidence/10-plans-1440-ar-light.jpg) · [Owner's Overview in Arabic (desktop, Arabic, light)](evidence/71-faris-overview-full-1440-ar-light.jpg)

#### UX-70 · Arabic slips: the search box hint, a dual error, English "Clause" tags and grid dates

- **Where:** the command palette, the Commitments people view, the Scope statement and kickoff plans, and the plan grid. Arabic. Desktop.
- **What we saw:**
  1. The Arabic palette's hint shows its "…" at the wrong end while the box is empty.
  2. Person cards say "التزامان مفتوحان · واحد منها في خطر". With a total of two, Arabic needs "منهما".
  3. Source tags in the Arabic plan editor read "Clause 2.1" and "Clause 4.1" (15 on the Scope statement), while briefs say "البند".
  4. Grid dates show "10 يناير 27", and milestones show "0 يوم".
- **Why it matters:** Each is small, but together they make the Arabic look unchecked.
- **What to do:** (1) While the box is empty, set its direction to the interface's direction. (2) Choose the pronoun from the total, and check the case of two. (3) Write the tag in Arabic ("البند 2.1"). (4) Leave out the year when it matches the timeline header, or write 2027. Show milestones as "معلَم" / "Milestone" instead of "0 يوم" / "0d".
- **Impact:** low · **Effort:** small
- **Evidence:** [Palette hint, close up (Arabic)](evidence/24-palette-placeholder-zoom-ar.jpg) · [Person cards in Arabic (desktop, Arabic, light)](evidence/10-commitments-people-1440-ar-light.jpg) · ["Clause" tags in Arabic (desktop, Arabic, light)](evidence/50-plan-scope-1440-ar-light.jpg) · [Plan grid in Arabic (desktop, Arabic, light)](evidence/01-plan-1440-ar-light.jpg)

#### UX-71 · Small wording polish: a tab and a filter share one name, Board buttons name states, and some labels repeat

- **Where:** Tasks list and Board, the plan's Show menu, the "No one assigned" filter, Team, the task panel's Notes, sign-in, the Deputy panel and the task panel's dates. English and Arabic.
- **What we saw:** The Tasks tab "مهامي" (My tasks) sits directly above a filter also called "مهامي" (English "Mine"). Board card buttons are state names ("In progress →", "← Not started"). An empty "No one assigned" filter says "No tasks match / Try another filter.", though an empty result there is good news. Team shows "Project manager · مدير المشروع" for Layla. The task panel has the heading "Notes" and then a box labelled "Notes". Sign-in reads "تسجيل الدخول إلى المدير" ("sign in to the manager"). Both "مسوّدات" and "مسودة" are used. Slack is "الفسحة", while its value says "لا هامش".
- **Why it matters:** Each is minor, but they are on everyday screens.
- **What to do:** Rename the filter "Assigned to me" / "المسندة إليّ", or drop it from All tasks. Make Board buttons verbs: "Start", "Mark done", "Move back" ("بدء التنفيذ" / "إنجاز" / "إرجاع"). Empty filter: "Every task has someone on it." / "لكل مهمة مسؤول." Hide the role when the job title repeats it. Drop the inner "Notes" label. Write "تسجيل الدخول إلى «المدير»". Use "مسودة" throughout. Call slack "الفائض الزمني", and keep "هامش" for buffer.
- **Impact:** low · **Effort:** small
- **Evidence:** [Empty "No one assigned" filter (desktop, Arabic, light)](evidence/90-tasks-unassigned-empty-1440-ar-light.jpg) · [Board in Arabic (desktop, Arabic, light)](evidence/10-tasks-board-1440-ar-light.jpg) · [Sign-in in Arabic (desktop, Arabic, light)](evidence/80-signin-1440-ar-light.jpg)

## Expected later

These are things PMs expect, which the brief places in a later phase. They are not gaps in the current build. Several items above also build on Phase 3 plans, and say so: UX-10, UX-11, UX-12, UX-16, UX-17, UX-39 and UX-41.

### Phase 3 (living plans)

#### UX-73 · Decisions, obligations, reports, minutes and payments need a place, and should feed the Overview and briefs

- **Where:** the sidebar and phone More; the Overview; the meeting brief's "What you owe" and "What they owe". PM.
- **What we saw:** No page holds decisions. The brief lists obligations by rule, with no next date or status. Clause 5.2's "within twenty working days of the Start Date" has passed by 10 March, and nothing shows it.
- **Why it matters:** These are the PM's contract duties, and today the product only quotes them.
- **What to do:** Follow the Phase 3 design as written. In its first part, add no new top-level pages: contract dates become a view of Commitments, and outgoing and sent items become views of Documents. In its second part, add one Decisions page after Commitments. Put "Coming up" and the new decision rows on the Overview, and reports and minutes under "Prepared for you" and in the brief. At the first Phase 3 checkpoint, check that brief obligations gain their worked-out date and status, and that minutes are called "محضر" (UX-29).
- **Impact:** low · **Effort:** large
- **Evidence:** [Meeting brief, full page (desktop, English, light)](evidence/30b-brief-tall-1440-en-light.jpg) · [Top of the meeting brief (desktop, English, light)](evidence/07-brief-top-1440-en-light.jpg)

#### UX-74 · A calendar of dates owed both ways

- **Where:** Tasks views, the Project plan and meeting briefs. PM. Desktop.
- **What we saw:** There is no calendar view. Tasks offers My tasks, All tasks, Board and Workload, and the plan is a timeline chart. Dated obligations ("Within ten working days of receipt", clause 7.1; "Within 24 hours of becoming aware of it", clause 11.3) appear only inside briefs. The brief places an obligation calendar with early reminders in Phase 3, and calendar links in Phase 5.
- **Why it matters:** A PM plans the week around what is due, in both directions.
- **What to do:** Keep the Phase 3 dated list as designed (Commitments, Contract dates: Coming up, Later by month, Earlier). That design rejected a month grid on purpose, because most squares would be empty. Consider adding commitment due dates (ours and the client's) and meeting briefs to the same list, so it becomes the project's one dated list. Leave calendar files and feeds to Phase 5.
- **Impact:** low · **Effort:** medium
- **Evidence:** [My tasks (desktop, English, light)](evidence/13-tasks-mine-1440-en-light.jpg) · [Dated obligations in a brief (desktop, English, light)](evidence/37-meeting-brief-1440-en-light.jpg)

#### UX-78 · The client's silence should be linked to their overdue review (new)

- **Where:** the client's overdue commitment, its task panel, and the meeting brief. PM.
- **What we saw:** The review of facts confirmed the contract fact "A deliverable is deemed accepted if the Client does not respond within the review period". The client's "Client review of the design" is 10 days overdue. Neither the commitment, its panel nor the meeting brief connects the two.
- **Why it matters:** It is the PM's strongest lever for the difficult conversation with the client.
- **What to do:** Phase 3 already adds "deliveries the client did not answer in time", with silent acceptance as a step the PM takes. When it is built, show it on the overdue client commitment and in the brief's difficult topic, not only in the dates view. The PM decides whether to act on it; the product never assumes acceptance on its own.
- **Impact:** medium · **Effort:** medium
- **Evidence:** [The client's overdue review (desktop, English, light)](evidence/c04-salma-commitments-1440-en-light.jpg)

### Phase 5 (closure and scale)

#### UX-75 · A portfolio view, and My tasks across projects

- **Where:** every page (each shows one project); the sidebar's PROJECTS list; Faris. Desktop.
- **What we saw:** Every page shows the selected project only, and My tasks shows the current project only. Faris, with no project role, lands inside one project's Overview with "Your organisation role: Owner", and has no organisation-level page. Someone on two or three contracts must visit each one to learn what is due. The brief places the portfolio view in Phase 5.
- **Why it matters:** Organisation owners and PMs with several contracts are the people who buy the product.
- **What to do:** Keep the portfolio in Phase 5. Design the owner's home now, so that a list of projects (Go-live against its deadline, at-risk counts, no scores) can later replace the single-project Overview without moving things around. Consider bringing forward a My tasks across projects for anyone on two or more projects, grouped by project, under the same "What matters now" rules. Until then, apply UX-22 so the owner sees only pages with content.
- **Impact:** medium · **Effort:** large
- **Evidence:** [Owner's landing page (desktop, English, light)](evidence/c03-land-faris-1440-en-light.jpg) · [Owner's Overview (desktop, English, light)](evidence/14-orgowner-overview-1440-en-light.jpg)
- **Needs your decision:** Bringing My tasks across projects forward changes the phase plan.

### Store release, after Phase 2

#### UX-76 · The phone-only features in the brief

- **Where:** the phone app as a whole.
- **What we saw:** The phone version in the browser has no hold-to-talk on the Deputy button, no swipe to approve, no notifications you can act on, and no widgets. It has no scanning, sharing into the app, voice, face or fingerprint lock, or offline capture. These are placed at the app store release, after Phase 2. Phase 3 now comes before that release.
- **Why it matters:** These are what make a phone app worth installing.
- **What to do:** Keep them on the store release list. Start with the two that serve the daily habits: confirming a check-in from a notification, and swiping to approve a Deputy draft, with a visible button as the alternative.
- **Impact:** medium · **Effort:** large
- **Evidence:** No screenshot: these features are not built yet.

## Every item

77 items. 15 need your decision. The navigation proposal above also needs your decision.

| ID | Title | Impact | Effort | Your decision needed |
|---|---|---|---|---|
| UX-01 | The finish date is mislabelled, and "Every deadline met" shows while a deadline is missed | high | small | No |
| UX-02 | Clients and vendors see the PM's internal readiness checklist with every item unticked | high | small | No |
| UX-03 | On a phone, the Overview and Commitments sit under More for every role | high | small | Yes |
| UX-04 | "Due" means two different dates, so one task shows two due dates on one screen | high | small | No |
| UX-05 | "Done so far" is lost unless a confidence choice is tapped, though the card says "One tap saves it" | high | small | No |
| UX-06 | Badges count people and files, not what waits for the PM | medium | small | Yes |
| UX-07 | In Arabic, "Supplier" (our side) and "vendor" (Bayan Hosting) are the same word, المورّد | medium | small | No |
| UX-08 | The client's overdue review and our late design work are shown as unrelated rows | medium | small | No |
| UX-09 | On the PM's phone, the plan opens on January's finished work, with no Today button and "Add task" far down | medium | small | No |
| UX-10 | The Next step never reflects delivery: the PM is sent to paperwork, and everyone else to "Read the contract" | high | medium | No |
| UX-11 | The client's and vendor's Overview says nothing about what they owe or are owed | high | medium | No |
| UX-12 | The Overview has no health at the top: the PM scrolls about 2,000 pixels to find it, and the sponsor sees none | high | medium | No |
| UX-13 | Risk reasons point at the owner of a waiting task, not at what holds it up | medium | medium | No |
| UX-14 | Overdue commitments keep an old "Sure", with no date and no sign of whose estimate it is | high | medium | No |
| UX-15 | A team member's daily check-in is a long wall that repeats the task list | high | medium | No |
| UX-16 | Deputy's button opens a fixed description instead of Deputy's work | high | medium | No |
| UX-17 | The command palette cannot find a task, commitment, plan, brief or risk, and offers almost no actions | high | medium | No |
| UX-18 | People and parties cannot be opened: "what is on Tariq's plate?" takes four pages | medium | medium | No |
| UX-19 | The phone task sheet is one 3,000-pixel scroll, its handle does nothing, and the comment box is at the bottom | medium | medium | No |
| UX-20 | Arabic buttons mix commands with verbal nouns, and some lines use the masculine for women | medium | medium | No |
| UX-21 | Plan bars are too faint and never show late or behind; red diamonds mean "critical", not "in trouble" | medium | medium | No |
| UX-22 | Some roles are offered pages that only refuse them or open empty | medium | small | Yes |
| UX-23 | "Waiting for your decision" rows do not open the decision, and their count disagrees with the Next step | medium | small | No |
| UX-24 | "Answer the second opinion", the PM's main button, is unclear in both languages | medium | small | No |
| UX-25 | Stages hides "Move to Planning" when the current stage is ready, and "Not yet" rows lead nowhere | medium | small | No |
| UX-26 | The task panel has two controls for percent done, and an update recorded for someone else is not clearly labelled | medium | small | No |
| UX-27 | "Waiting on you" rows give a count with no way through, and the Arabic headings differ by one word | medium | small | No |
| UX-28 | The same thing has different Arabic names on different pages | medium | small | No |
| UX-29 | "Meeting brief" is translated as ملخص, which reads as minutes | medium | small | No |
| UX-30 | Words shown to clients and vendors are written from the supplier's side | medium | small | No |
| UX-31 | Every role gets the manager's sidebar order | medium | small | Yes |
| UX-32 | "Project plan" and "Charter and plans" overlap, and two taglines both say "documents" | low | small | Yes |
| UX-33 | The plan grid opens at a fixed width, so task names are cut off on a laptop | low | small | No |
| UX-34 | Icon-only plan buttons have no labels on hover, and keyboard shortcuts are invisible | medium | small | No |
| UX-35 | Everyday phone controls are smaller than a fingertip | medium | small | No |
| UX-36 | On tablets and narrow windows, the sidebar is a strip of unlabelled icons, and two look alike | medium | small | Yes |
| UX-38 | The co-manager's own commitments are off their path | low | small | No |
| UX-39 | Nothing says what changed since the PM last looked, and there are no reminders | high | large | Yes |
| UX-40 | Unfinished work never moves past today, so forecasts, workload and "behind" describe a past that did not happen | high | large | No |
| UX-41 | The Project plan cannot be exported, printed or imported, and briefs and commitments cannot leave the app | high | large | No |
| UX-42 | There is no way to start a new project or manage the organisation | high | large | Yes |
| UX-44 | The same tasks are listed on three pages with three sets of filters | low | medium | Yes |
| UX-45 | Filters are one choice at a time, forgotten on leaving, missing on Board, and cannot pick a person or party | medium | medium | No |
| UX-46 | Status colours mean different things on different pages; amber is draft, full and at risk at once | medium | medium | No |
| UX-47 | Opening Deputy on the Project plan squeezes the timeline to a sliver | medium | medium | No |
| UX-48 | Commitments and All tasks have no columns, so key facts sit 800 to 1,000 pixels from the title | medium | medium | No |
| UX-49 | English task names inside Arabic sentences lose their order | medium | medium | No |
| UX-50 | Charter and plans cards do not say what to do next, and two plans quietly lack a second opinion | medium | medium | No |
| UX-51 | Risks and issues, which a PM checks every week, are buried in documents and never updated in place | medium | medium | Yes |
| UX-52 | Workload and Board scroll sideways on a phone, and overloaded people are below the fold | medium | medium | No |
| UX-53 | The tablet is treated as a desktop with a mouse: tiny targets, a cramped grid and a stretched Overview | medium | medium | No |
| UX-54 | Dates and numbers are typed into plain text boxes, and the brief's confirm button looks like Cancel | medium | medium | No |
| UX-55 | Task conversations have no mentions or attachments, and comments, check-ins and history are three separate lists | medium | medium | No |
| UX-56 | "Blocked chains" shows the same five commitments twice, under an unclear name | medium | medium | No |
| UX-57 | Clients and vendors cannot say why a commitment is at risk, and are not told who will read their check-in | medium | medium | Yes |
| UX-58 | The second opinion asks for five identical answers, and "Accept" does not lead to the fix | medium | medium | No |
| UX-59 | Settings stop at language and appearance: no project settings, no Deputy authority, no profile | medium | large | Yes |
| UX-60 | The plan selects one row at a time: no bulk edit, no pasting rows, no redo | medium | large | No |
| UX-61 | Pages have four different widths and left edges on wide screens | low | small | No |
| UX-62 | Page headers follow no single pattern, and "Delete brief" looks like the brief's main link | low | small | No |
| UX-63 | Workload always shows 8 weeks, colours almost every cell amber, and leaves blue unexplained | low | small | No |
| UX-64 | In dark appearance, the Next step card and the palette's selected row are bright white slabs | low | small | Yes |
| UX-65 | Space goes to decoration and repeated labels: tall board cards, placeholder document art, and a Deputy line on every matrix row | low | small | No |
| UX-66 | The orange Deputy mark appears on Almodeer's own notes on Stages | low | small | No |
| UX-67 | The vendor's Commitments page promises "what is owed to your side", then the section quietly disappears | low | small | No |
| UX-68 | Two Stages lines are unclear: "Changes are handled as changes" and the "1/4" ring | low | small | Yes |
| UX-69 | Several busy Arabic lines read as word-for-word translations | low | small | No |
| UX-70 | Arabic slips: the search box hint, a dual error, English "Clause" tags and grid dates | low | small | No |
| UX-71 | Small wording polish: a tab and a filter share one name, Board buttons name states, and some labels repeat | low | small | No |
| UX-72 | Phone polish: plan section headings wrap to three lines, and the Deputy tab label sits low | low | small | No |
| UX-73 | Decisions, obligations, reports, minutes and payments need a place, and should feed the Overview and briefs | low | large | No |
| UX-74 | A calendar of dates owed both ways | low | medium | No |
| UX-75 | A portfolio view, and My tasks across projects | medium | large | Yes |
| UX-76 | The phone-only features in the brief | medium | large | No |
| UX-77 | The Schedule plan tells a healthier story than the facts (new) | high | small | No |
| UX-78 | The client's silence should be linked to their overdue review (new) | medium | medium | No |
| UX-79 | Stages ticks "Gaps in the contract raised" while a date conflict is still open with the client (new) | medium | small | No |
