# Step 3b, spaces and registers: screen review

8 December 2026. Twenty-three screens, each at three sizes: phone (390 × 844), tablet (820 × 1180) and desktop (1440 × 900), in English and Arabic, light and dark, giving 276 images in `after/`. Every screen is new in this step except the Schedule, which now opens on its answer; the redesign's screens as they were before are in `../redesign/after/`.

**Deputy's text on these screens is hand-written test text.** The test server answers Deputy's drafting of the registers, its options for a decision and its reading of a request from `apps/e2e/fixtures/`, through the real jobs and their checks. Sums, dates, counts and the gap checks are worked out by code, never by Deputy.

The test server pins the demo's today to 10 March 2027. The project, its parties, its people and its figures are fictional.

## What was checked

- **The step's journeys** (`docs/spaces-and-registers.md` section 18.3): S1 to S3 for the spaces, and R1 to R11 for the registers, from starting the registers to privacy by role. Among them: the assumptions read "Kept 4, dropped 1"; Yousef records "Still likely" on his risk in one tap and its review date moves to the next progress report; the budget reads "SAR 406,500.00 spent of SAR 3,600,000.00, for work worth SAR 374,400.00 by the budget.", and SAR 470,500.00 spent once Hana imports the finance file; a client request becomes a signed change request; every register exports to Excel, Word and PDF in both languages.
- **Privacy, in the database and in the browser.** `sponsor.test.ts` signs in as Omar, the sponsor, reads every table and calls every function the sponsor can reach, and fails if any answer holds another person's check-in, a confidence level tied to a person, a slip decision or a draft. Row-level security tests cover every new table for every role.
- **Numbers.** Each visual's sentence and drawing come from the same figures, and touching a part opens the items it counts.
- **Axe** on every register page, sheet and decision page, in both languages and appearances.
- **Tests.** Every type check and lint rule passes; all 2,255 unit, database and server tests pass; in the browser, 563 of the 565 journeys and accessibility checks passed in the final full run, and the 2 that did not were a line I had just added to a check, which read the Arabic number line of a change request too strictly; corrected, that check passes in all four versions; the 276 screenshots are taken; and the 21 visual baselines match, 17 of them made again for the pages this step changed.

## The independent reviews' 44 points

Two independent reviews read the step before the gate: one of the code, against the spec and the product rules, and one of the screens, against the screenshots and the design system. Each point was checked again against the merged code:

| Outcome | Code | Screens |
|---|---|---|
| Real, fixed, with a test where one could catch it | 12 | 32 |
| Not a problem | 0 | 0 |

The ones that mattered most:

- **The sponsor and slip decisions.** A slip decision says that a named person's check-in said "will miss", and the sponsor could read it. The sponsor now reads no slip decision, in the database's own rules, and `sponsor.test.ts` holds one to prove it.
- **A task's history.** The function that reads a task's history ran with more rights than its reader, so a team member or the sponsor could see register drafts and decisions on the task they may not read. It now returns only what its reader may read.
- **A decision's options.** The sources an option cited carried the titles of register entries, reading issues and contract rules to everyone involved in the decision. People who are not managers now see only the sources they may read.
- **"Safe to share outside".** That export choice was offered for the responsibility matrix and the quality checklist, whose entries carry no such choice, so it exported every row. Those two registers no longer offer it, and the server refuses it for them.
- **A check-in's own words.** The rule that removes a run of six or more of a check-in's words from an issue drafted from it missed words with an apostrophe or a hyphen. Both sides are now compared with the same word splitter.
- **Smaller code points:** applying a proposed status change now sets the date the entry closed; values Deputy fills into an entry code composed now carry Deputy's mark; a composed risk register version keeps only the facts it cites; the other manager sees a decision Deputy is still working on, and cannot start a second one; the finance import reads Arabic-Indic digits, Arabic separators and «ر.س»; journey R3 now checks all four of its steps.
- **Two things the step's spec asks for that were missing**, found by the code review: Today's rows "{n} drafts to confirm" and "{n} entries past their date", for the managers, with "Drafts to confirm" leading straight to the proposed changes on Plan's home; and the Deputy panel listing the drafts and proposed changes waiting for the person, register by register. Both are built, with journey steps.
- **Arabic lines.** A row's details joined an English name, a date and a name with dots, and in Arabic the parts swapped places. Each part is now kept whole in its own direction, and a browser check reads the Arabic cost row.
- **Colour alone.** The assumptions' date line showed a late date only by colour, and its title and its gap check gave different counts. Each dot now names itself ("A1 · 10 Jan · Late"), undated assumptions are listed beside the line, and the gap check says what it counts.
- **Fitting the screen.** The responsibility matrix ran off the tablet's card; it now fits the width it is given, and falls back to the phone's rows when one party still does not fit. The phone's step track had no step names; they now head the columns at every size. Cards sat inside cards on the phone; the matrix and the benefits are now rows.
- **One name for one action.** "Download" and "Export" did the same thing in two styles; every register now has the same grey "Full table" and "Export" pills under its visual.
- **Navigation.** The desktop sidebar cut "PROJECTS" off on Plan's pages; the spaces and projects now scroll as one, with a fade where more is below. Report and Stages were both orange; only the current page is.
- **Words.** «صاغه «المدير»» read as "the manager worded it"; it is now «صاغه التطبيق تلقائيًا». "Raise a risk from this consequence" showed under options nobody chose; it shows only under the chosen one. A change request is titled with its request, not its number.
- **The Schedule** opened on a description; it now opens on its sentence ("Go-live is planned for 22 August 2027, 9 days before its contract date."), its timeline with today marked and the contract date, and its note.
- **The slip title on the phone.** In Arabic, the task's name split around the verb when it did not fit on one line of the phone's large title. The Arabic question now opens on the name, so a long name breaks in reading order.

The other screen points were Arabic wording (one form for "by" dates, the RAID log's words, the issue sheet, decision wording that sounded translated), empty states that contradicted their page, the communication plan's title and unnamed dots, names beside the stakeholder map's dots, labels that kept the card's colour behind them, tags that lost their edge in dark mode, the tablet's sub-page row fading where it hides pages, and an empty RAID bar that looked full.

## Found at the gate

- **Undated entries ran past the card.** Looking at the final screenshots found that the lists of assumptions with no verify-by date and messages with no date ran past the card on the phone and the tablet. They now wrap.
- **The plans count on the phone.** Merging the two sets of fixes made Charter and plans state its count as the page's sentence, shown only once plans exist, so the phone lost it above "No confirmed facts yet". It shows in every state again, and the journeys that read the old words now read the new ones.

## Screen by screen

Each screen was looked at in its twelve versions. What each shows first:

1. **Budget** (`after/budget`). "SAR 406,500.00 spent of SAR 3,600,000.00, for work worth SAR 374,400.00 by the budget.", with a bar for what is spent and one for the work done, each labelled, and the line that explains work done. Then "No line is over its budget." and each line's spending against its own budget mark. "Import costs" is the main action; costs are by line, never by person.
2. **Costs** (`after/budget-costs`). Each cost with its line, its date, who entered it and its amount, with "Add a cost" and "Export".
3. **A change request** (`after/change-request`). Titled with the client's request, "CR1 · Being assessed" above it; who sent it ("Not recorded"), when it arrived, and the date it must be assessed by, set by clause 10.1. Under it, what the contract says about scope, each part tagged Included or Excluded with its clause quoted.
4. **The communication plan** (`after/communication`). "Next: a report to Qamar Health Cluster on 11 March 2027.", a lane for each audience with every message named on it, the messages with no date listed beside, and then the plan's messages, a notice tagged as one.
5. **A decision looked back on** (`after/decision`). "How do we run the client's design review?": the task and the people involved, the options, the choice and its reason, what happened since, what has changed since, and how it turned out.
6. **Deciding an issue** (`after/decision-issue`). "Two dates for the testing release", from the contract reading: the clauses that disagree, options that cite them, worded by Almodeer, and "Raise a risk from this consequence" under the chosen option only.
7. **The decision log** (`after/decision-log`). "1 decision to make; 1 to look back on.", on a date line with today marked, and the decisions under it.
8. **A slip** (`after/decision-slip`). In Run → Decisions, for the managers: "Integration complete will miss its date. What now?", what Yousef said and when, whether anything waits on it, whether it is on the critical path, and its deadline from Annex B. The options are to move the date, change the plan or accept the slip.
9. **An issue** (`after/issue-sheet`). The sheet names the issue's kind, state and "Needs attention", with its status, a note, its details, sources and history, and "Decide this issue", "Correct" and "Set aside".
10. **Lessons** (`after/lessons`). The empty state says how a lesson arrives: a manager adds or confirms one.
11. **The RAID log** (`after/raid`). "8 entries need attention.", a bar for each kind with its late and needs-attention parts named, and every entry under it with its tag.
12. **Assumptions** (`after/raid-assumptions`). "4 assumptions not yet verified, 2 past their date.", each dot named with its date and "Late" where it is late, the one with no verify-by date listed beside, and the gap check.
13. **Dependencies** (`after/raid-dependencies`). "1 dependency still waiting, not past its date.", the gap check that it has no owner, with Fix and Dismiss, and the dependencies the contract sets, by date, "Late" where they are.
14. **Issues** (`after/raid-issues`). "No issue in the log yet. The contract reading has 4 open issues, below.", and the four, each opening its review.
15. **Responsibilities** (`after/responsibilities`). "Every deliverable has one person accountable.", with the matrix of R, A, C and I, the accountable cell outlined. The tablet chooses a party at a time; the phone lists each deliverable as a row.
16. **A risk** (`after/risk-sheet`). "Still likely", "Happened" and "Closed", with the next review date ("the next progress report"), its likelihood, impact, response, early sign and owner, its sources and its history.
17. **Risks** (`after/risks`). "3 risks need attention.", on the 5 by 5 map with the count in each cell and the three numbered and named beside it. The phone draws a 3 by 3 map.
18. **Run → Decisions** (`after/run-decisions`). The same decisions as the log, for the work of the week: open, and to look back on.
19. **The Schedule** (`after/schedule`). "Go-live is planned for 22 August 2027, 9 days before its contract date.", the milestones on a timeline with today and the contract date, and the note: with unfinished work moved after today, go-live lands on 26 September 2027. The grid follows. On the phone and the tablet the outline still opens at today, as the approved recommendation UX-09 asks, so the timeline is one scroll up.
20. **Deliverables** (`after/scope`). "0 of 5 deliverables accepted; 5 have no acceptance criteria.", each deliverable on the track from criteria set to accepted, with the step names over the columns.
21. **Benefits** (`after/scope-benefits`). "2 benefits recorded, resting on 1 deliverable; measuring starts after go-live.", each benefit linked to the deliverable it rests on.
22. **Changes** (`after/scope-changes`). "1 client request, being assessed.", with the date it must be assessed by.
23. **Stakeholders** (`after/stakeholders`). "1 person to manage closely: Salma Rahman.", internal and for the managers only, with each person's first name beside their dot in their quarter, and the list in order of need. The phone shows the four quarters as counts.

In Arabic every screen reads right to left: the maps, lines, tracks and bars are mirrored, and names, amounts, dates and clause numbers keep their own direction inside the Arabic text. In dark mode the red, amber and ink parts keep their contrast with the card, and tags keep their edge on a sheet.

## Honest limits

- Deputy's drafts behind these screens are hand-written test text; the live model's drafting waits on the Anthropic key, as for the earlier steps.
- In Arabic, a task name too long for one line of the phone's large title still breaks over two lines, as any long name does; it now breaks in reading order.
- On the phone and the tablet the Schedule opens its outline at today, so its sentence and timeline are one scroll up.
- On desktop, Plan's eleven pages fill the sidebar; the projects are reached by scrolling it, under the fade.
- The phone's 3 by 3 risk map folds the 5 by 5 scale, so a risk at "likely and major" and one at "almost certain and severe" share a cell.
