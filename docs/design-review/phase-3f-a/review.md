# Step 3f-a, new projects and work in sprints: screen review

19 December 2026. Fifty-two shots, each at three sizes: phone (390 × 844), tablet (820 × 1180) and desktop (1440 × 900), in English and Arabic, light and dark, giving 624 images in `after/`. Thirty-four are the step's screens, as the design places them (`docs/delivery-and-agile.md` section 3), step 3c's report templates among them now that they live under Organisation → Templates. Eighteen are states the demo's day does not show on its own, which the screen review asked for (its section G): the charts and the backlog empty, loading and with too little data; the stand-up card with items to answer and the summary with answers in; the board past a column's limit; the product owner's Accept and Return; and retrospective notes made a task and a lesson.

**Deputy's words on these screens are hand-written test text.** The test server answers Deputy's reading of the Wadi Ghaim contract and its suggestion of how the work will run from fixtures, through the real jobs and their checks, and the screens say so in an amber note. Every figure, date, forecast and chart is worked out by code from the project's records, never by Deputy.

The test server pins the demo's today to Wednesday 10 March 2027, during Sprint 4 of Wadi Ghaim refill app. The projects, their parties, people and figures are fictional. "Wadi Ghaim refill app", "Wadi Ghaim Pharmacies" and «صيدليات وادي غيم» were checked against public listings of companies, pharmacies and app stores on 13 December 2026 and match no organisation or product. The four "Kiosk app" projects in the state shots are made by the shots themselves, through the app's own routes, and named only for what they show.

## What was checked

- **The step's journeys** (`docs/delivery-and-agile.md` section 22.3), F1 to F13, on the real screens:
  - a project from nothing in three steps, its details filled from the contract and marked "From the contract", on a phone, a tablet and a desktop;
  - Deputy's suggested approach with its cited clauses, a quote not found in its passage dropped, and with Deputy off, the passages listed and nothing chosen;
  - who may create a project, the Organisation area for each role, a template saved by a project's managers, and the contract's milestones added and undone;
  - navigation by approach, for every role on both projects, against the table in section 3.4;
  - the backlog, the client's product owner reading only what is shared with them, the board past its limit, the stand-up, the review, the retrospective, closing Sprint 4, and the status, forecast and reports of a project in sprints;
  - the plan's work in sprints: the Schedule's lane of sprints, a phase that runs in sprints, laying out sprints, the backlog's Excel export, a client report's flagged parts and the plan set's releases.
- **Server and database tests** prove what a browser cannot see: the client's product owner, the sponsor and the team reading only what sections 10 and 13 allow them, by direct calls as well as on screen; the charts drawn the same in the app and in an exported report; and each figure of section 22.4 worked out again by the code that ships.
- **Axe** on every new screen, sheet and dialog, in both languages and appearances.
- **Tests.** Every type check and lint rule passes; all 3,325 unit, database and server tests pass on a fresh database (229 files); in the browser, all 700 journeys and accessibility checks pass (journeys, accessibility and the sponsor's 634, projects 21, reports 22, sprints 23, each Playwright project on its own fresh database); and the 21 visual baselines match, none made again.

## The independent reviews' 61 points

Two independent reviews read the step before the gate: one of the code (10 points and 10 smaller ones), which ran probes against its own database, and one of these screens (24 points, 16 Arabic wording corrections and the states the pictures did not show). Each point was checked again against the merged code and on the new pictures:

| Outcome | Code | Screens |
|---|---|---|
| Real, fixed, with a test where one could catch it | 20 | 41 |
| Settled within the design | 0 | 0 |

### The review of the code

1. **A returned item stuck in a closed sprint** (the one serious point). An item the product owner returned after its sprint closed stayed in that sprint, where nothing could plan it again. It now leaves the closed sprint for the backlog, and planning takes its sprints' locks before it checks them.
2. **Moving the demo's pinned day.** The route that moves the test server's day needed no sign-in and no origin check, and the Render demo runs with the development settings. It now needs its own setting, which the Render demo does not have, someone signed in and the app's own origin; production still refuses to start with any development setting.
3. **The burndown switched to items** if an item had ever been unestimated. It counts points or items from the states it draws, as the sprint's start and close record them.
4. **Choosing Sprints over a Schedule's tasks** converted them silently and late. Choosing it at the top of a Schedule that holds tasks is refused as a conversion, which step 3f-b offers, and an edit never makes a phase an item.
5. **The stand-up summary counted the answers of people no longer asked.** It counts those of the people asked, as Today's card does.
6. **The agile screens never refreshed live**, and stayed stale after a change was refused as made elsewhere. They follow the plan's live channel, and a refusal reads the page again.
7. **A past sprint listed items never carried at its close.** A closed sprint's page lists what it held at its close, an item returned since among it with its answer.
8. **Races.** Planning an item takes the sprint's lock, and reordering takes its locks in one order; a deadlock that still happens reads as "changed elsewhere", not as a server error.
9. **The close sheet missed items returned and then done again.** It waits on the latest answer.
10. **Saving a template let an owner or admin with no role on a project read its outline.** Decided and recorded in `prd.md`: only the project's managers save its outline as a template, from Project settings; owners and admins read and retire saved templates under Organisation → Templates, which has no save action.

The ten smaller points are fixed too: every refusal the step's database functions raise is named; the contract files the New project sheet reads keep their kind; a non-null assertion in reports is gone; a review's day is checked; Organisation → Projects works out statuses a few at a time; the projects list asks about sharing only for a client's or vendor's representative; a client report counts an item as shared only while the client takes part; adding a person or the contract's milestones twice adds them once; the domain's backlog ranks are the database's; and backlog moves follow the groups the page shows.

### The review of the screens

- **Wrong or contradictory figures (A1, A2).** Release milestones read "planned 3 Jan 2027 · Late" beside "No deadline missed". A milestone a release delivers is now planned on the release's planned date, on the Schedule (`after/schedule-sprints`: First release accepted 8 Apr, Full release accepted 3 Jun), in the plan set (`after/plan-releases`) and in the reports (`after/report-parts`). Lina Farouk's Today said both "1 thing needs you today" and "Nothing needs you today" and counted sprint items as late; her Next step now names her stand-up, her strip reads "planned 15 Jul 2027 · No late tasks · No commitment late or at risk", and a sprint's items are never late before the sprint's last day (`after/standup`).
- **Done per sprint (A3).** Its bars are labelled "Planned 16" and "Done 13" (on a phone, "Planned · Done" under the first pair), and planned is drawn as an outline, so the two differ by shape as well as shade (`after/velocity`, `after/backlog-releases`).
- **English in the Arabic screens (A4, F).** The plan set's releases table, the clause names and Deputy's suggestion read in Arabic; Deputy's suggestion comes in both languages, each checked against its quotes (`after/approach-suggestion`).
- **Mark Release 1 delivered (A5)** is a secondary button while 36 of 96 points are not done, labelled on a phone, and its sheet says how many items are not done or not accepted (`after/release`).
- **Charts (B6 to B8).** The release chart names its sprints' ends, today, its scope and what is done; the burndown names its days by date on a tablet, adds the last day on a phone, and labels today and the close; each release's due and likely dates sit under its own bar in the backlog.
- **Arabic right to left (C9 to C12).** «اختيرت في 10 مارس 2027 · Layla Haddad»; a contract quote sits on its own line between its marks; ".docx", «البند 3.2» and «الإصدار 1» keep their number and their direction; names stay whole, and who took part in a review is joined with «و».
- **Layout (D13 to D24).** Sheet footers stand on solid ground with a hairline; the Board, Epics, Releases and the retrospective answer first; sprint planning keeps "0 points chosen · average 16" in view and sets the backlog, the sprint and done per sprint side by side on a desktop; a phone's main actions are labelled buttons at the foot, and empty states hold their button; the Schedule's names keep their width; small controls take a fingertip (44 × 44); review and retrospective days are the app's date field; Add sprints says what it will add, with a calendar icon; the stand-up summary says nothing of what is stuck until an answer is in; the Organisation area no longer keeps the last project's navigation; the English copy reads as the review asked; and the client's part, the item sheet, the retrospective's Save, Organisation → Members as a table, and the Build sheet's "Row 4" are settled as item 24 asked.
- **The states the pictures did not show (G)** are shots of their own, listed below.

## Found at the gate

- **A journey read a template's line without its rows.** Journey F6 expected Organisation → Templates to start the line with "From Qamar patient portal"; the card has always led with "34 rows · ". The journey now reads the line as shown.
- **Arabic estimate chips had names that did not hold their number.** «نقطة واحدة» named the chip "1", so a voice-control user saying what they see could not press it, and axe refused it. The name now starts with the number, «1 · نقطة واحدة».
- **The chosen estimate was white on the white sheet** in light appearance, and nothing told a screen reader which was chosen. It is drawn in ink in both appearances and announced as pressed.
- **Journey F13 read the sidebar before Run had opened**, so now and then it found Plan's Backlog still listed for the client's product owner. It now waits for Run, and checks the same list.
- **Two plan journeys still read the screens as they were before the screen review's fixes:** the contract's quote on the line of "From the contract", and the releases table in English on the Arabic page. They now read the fixed screens.
- **Organisation → Members broke project names across lines** in its Arabic table, so a name ran into the next. Each project is now on a line of its own.
- **The plan set's releases table cut «إلى» in two** in its narrow Arabic column, because the whole span was kept from wrapping. It now wraps between words, each number kept with its word.
- **The retrospective's Arabic answer left «1.» alone on a line** on a phone. Each count now stays with its words.
- **An empty backlog offered "0 items not done" and Export to Excel.** It now offers only what its empty state says: what belongs there, and adding the first item.
- **Arabic questions that quote an English item name** ("What holds … up?" on the stand-up card, and "Return …") placed the quotation marks outside the name's own direction, so on a phone the marks landed at the wrong ends when the name wrapped. The marks now sit inside it, as the screen review's fix of the New project sheet does.
- **The state shots' own fixture** finished Kiosk app's items before its sprints began, so the release chart started at 5 points done. The items are now finished on their sprint's last day, and the chart starts from nothing.

## Screen by screen

Each shot was looked at in its twelve versions. What each shows first:

1. **New project, step 1** (`after/new-project-start`). Start from a template (Blank, Step by step, Sprints, Mixed) and add the contract; the footer stands on solid ground.
2. **New project, step 2** (`after/new-project-about`). Name, client, our side, start and contract date, the short code and how the work will run.
3. **Details from the contract** (`after/new-project-details`). Each detail the reading filled says "From the contract, clause 1.1:" over the contract's own words.
4. **New project, step 3** (`after/new-project-people`). The project manager, the people with their roles, and whether the client takes part in the sprints.
5. **The suggested approach** (`after/approach-suggestion`). "Choose how the work will run." with Deputy's Mixed in two sentences, each with its clause chips, in the reader's language.
6. **How the work runs** (`after/how-the-work-runs`). The approach with who chose it and when, sprint length, points or items, the client's part, the product owner, the team lead and the definition of done.
7. **Organisation → Members** (`after/organisation-members`). "8 members, 3 guests.", a table on a desktop and cards narrower.
8. **Organisation → Projects** (`after/organisation-projects`). "3 projects: 1 at risk, none off track.", each with its client, approach, stage, contract date and status.
9. **Organisation → Templates** (`after/organisation-templates`). No project templates yet, saved from a project's settings by its managers; no save action here.
10. **Report templates** (`after/organisation-report-templates`) and **a refused template** (`after/organisation-report-templates-refused`). Step 3c's templates under Organisation → Templates → Reports.
11. **Organisation → Settings** (`after/organisation-settings`). The name, who creates projects, and the logo.
12. **Plan → Backlog** (`after/backlog`). "20 of 37 items are not done yet. Release 1 is likely done by 22 April 2027." over a bar per release with its due and likely dates, then Sprint 4, Sprint 5 and "Not in a sprint".
13. **An item** (`after/backlog-item`). Its estimate, sprint, release and who does it first, then its name and criteria, with one Save at the foot.
14. **Epics** (`after/backlog-epics`). "0 of 4 epics are done." with each epic's done of total.
15. **Releases** (`after/backlog-releases`). "Release 1 is likely done by 22 Apr, before its due date; Release 2 by 3 Jun.", then done per sprint.
16. **A release** (`after/release`). "Release 1 is likely done by 22 April 2027, before its due date, 29 April 2027." over its chart, with Mark delivered secondary.
17. **Run → Sprint** (`after/sprint`). "9 points left with 2 working days to go." over the burndown, then what needs attention.
18. **The board** (`after/board`). "4 of 7 items are done." over To do, In progress, In review (limit 3) and Done; a phone and tablet switch between columns.
19. **Planning Sprint 5** (`after/sprint-planning`). "0 points chosen · average 16", the goal, the backlog, the sprint and done per sprint.
20. **Closing Sprint 4** (`after/sprint-close`). "Closing records 12 of 21 points done.", each unfinished item to Sprint 5 or back to the backlog.
21. **A past sprint** (`after/sprint-past`). "Sprint 3 closed with 17 of 20 points done." with its burndown as it closed.
22. **The client's backlog** (`after/client-backlog`). Reem Khatib's shared items in their order, with Ask for something new.
23. **The stand-up card** (`after/standup`). Lina's card on her Today, with the sprint's coming moments.
24. **The stand-up summary** (`after/standup-summary`). "No answer is in yet. 4 answers are still to come."
25. **The sprint review** (`after/sprint-review`). "Sprint 3: 17 of 20 points done; 5 items accepted." with who took part and what comes next.
26. **The retrospective** (`after/sprint-retrospective`). "1 helped, 1 held us back, 1 to try." with last time's tries.
27. **Velocity on Report → Health** (`after/velocity`) and **release progress** (`after/release-progress`).
28. **The Schedule in sprints** (`after/schedule-sprints`). The lane of sprints, Build as a block of ten sprints, and the release milestones on their releases' dates.
29. **A phase that runs in sprints** (`after/phase-in-sprints`). Build's sheet with its planned sprints and what one more adds.
30. **Add sprints** (`after/add-sprints`). "Adds 8 sprints: Sprint 1, 14 Mar – 25 Mar, to Sprint 8, 20 Jun – 1 Jul 2027."
31. **A client report's parts** (`after/report-parts`). The burndown and the likely dates left out until included on purpose.
32. **The plan set's releases** (`after/plan-releases`). Milestones, then Releases and sprints, in the reader's language.
33. **The backlog empty** (`after/backlog-empty`). "The backlog is empty." with Add an item.
34. **Done per sprint with none closed** (`after/velocity-none`). "No sprint has closed yet." and "No release yet."
35. **A sprint with no item** (`after/burndown-no-items`) and **a sprint not started** (`after/burndown-not-started`). "No item in this sprint yet." and "The burndown starts when the sprint starts."
36. **Items in no release** (`after/backlog-no-release`). "3 of 3 items are not done yet." and what a release is for.
37. **Two sprints closed** (`after/velocity-few`). "2 sprints have closed. The average needs three."
38. **Too early to forecast** (`after/release-too-early`), **delivered** (`after/release-delivered`) and **nothing done** (`after/release-nothing-done`). Progress with no likely date; "Release 2 was delivered on 8 April 2027."; "The last three sprints finished nothing, so no date is given."
39. **Loading** (`after/burndown-loading`, `after/backlog-loading`, `after/charts-loading`). Skeletons shaped like the burndown's card, the backlog's bars and done per sprint's bars.
40. **The product owner's answers** (`after/po-answers`) and **Return** (`after/po-return`). Each done item with Accept and Return; Return asks why.
41. **The stand-up card with an item** (`after/standup-card-items`). Lina's returned bug with Sure, Likely, At risk and Will miss, and Stuck switched on asking what holds it up.
42. **The summary with answers** (`after/standup-summary-answers`). "3 of 4 answers are in. 1 answer is still to come. 1 item is stuck.", Lina's stuck answer first, Tariq's and Sami's "as told to Yousef Karim".
43. **Past its limit** (`after/board-over-limit`). "In review is over its limit: 4 of 3." with the column's amber edge.
44. **Notes made a task and a lesson** (`after/retro-became`). "A task in Sprint 4" and "A draft lesson" under Sprint 3's notes.

In Arabic every screen reads right to left: the burndown, the release chart and done per sprint run from the right, names, quotes, clause and release numbers keep their own direction, and no number is left alone on a line. In dark appearance the amber edge, the chosen estimate and the charts' outlines keep their contrast.

## Honest limits

- Deputy's words behind these screens (the contract's reading and the suggested approach) are hand-written test text until the Anthropic key arrives, as for the earlier steps.
- The release forecast uses the average done per sprint of the last three sprints. It says "Too early to forecast" until three have closed, and gives no date when the last three finished nothing. It gives no odds.
- Points are as honest as the team's estimates; the burndown says whether it counts points or items.
- The stand-up, review and retrospective are recorded in the app; nothing joins a meeting yet. Steps 3d and 3e connect them to meetings and minutes (section 10.4).
- Choosing Sprints for a project whose Schedule already holds tasks is refused until converting arrives in step 3f-b.
- The stand-up's answers and comments show the real clock's time while the demo's day is pinned to 10 March 2027; in real use both are today.
- Other Arabic lines that quote an English item name inline («…» around the name), such as Today's next commitment and the close sheet's question, still place the marks outside the name's own direction. They read correctly while the name fits on one line, as it does in these pictures; they move inside it with step 3f-b.
- The loading shots hold back one route's answer so its skeleton stays on screen; in use a skeleton shows only while the answer is on its way.
