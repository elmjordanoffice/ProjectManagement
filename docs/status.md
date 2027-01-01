# Almodeer: status

Updated 1 January 2027 (the new look on every page, the project conversation and one Today over all projects are finished and their gate has passed, but for Deputy on a live model. This is the desktop version the owner tries and agrees on. Then come the phone apps, which are paused until it is agreed, and last meetings, minutes, Teams, Outlook and email).

Added to on 7 December 2026: the owner's six additions to the brief are designed, and the decisions engineering made under the owner's delegation are recorded below, with what they need from the owner and the customer.

## Where we are

- **Phase 0** (foundation) is complete and its gate is passed.
- **Phase 1a** (contract to facts) is built and tested end to end (report below). Its gate is **not passed** until the evaluation set is read by the live model, which needs the Anthropic key, and the owner agrees the thresholds.
- **Owner request, 6 December:** clear page names, a Project plan page first (with the scheduling of MS Project), and task allocation based on Asana and improved. **Built and tested end to end** (report below). It brings forward the schedule from Phase 1b and the workload view from Phase 2.
- **Phase 1b** (facts to plan) is built and tested end to end (report below). In the tests, hand-written answers stand in for Deputy. Its gate is **not passed** until Deputy drafts and challenges the demo's plan set with the live model, which needs the Anthropic key, and you have read the result.
- **Phase 2** (commitments and daily use) is built and tested end to end (report below). The three things the PRD asks of it are proven by browser tests: the project manager runs the demo week from the Overview, a team member updates every commitment they own in under a minute, and people prompts reach the project manager alone. In the tests, hand-written answers stand in for Deputy's progress drafts and meeting topics. Its gate is **not passed** until Deputy drafts progress and chooses a brief's topic on the live model, which needs the Anthropic key, and you have read the result.
- **Phase 3** (living plans) is in progress. The owner chose on 6 December to build it before the store release gate, because the store gate needs the owner's Expo, Apple Developer and Google Play accounts and cannot be built or run from the cloud session.
- **The earlier phases were audited and fixed** (report below): 64 problems found by an independent audit, 58 fixed in the product, 5 where the documents were wrong and are now corrected, and 1 that needs the native app builds.
- **The owner's six additions, 6 December:** the four spaces (Today, Plan, Run, Report), meetings anyone can propose, minutes from meetings, the project registers, the sponsor's view and the reporting tool, with their rule for showing data. They are designed and join Phase 3, which is now built in five steps: 3a contract dates and money (in progress), 3b spaces and registers, 3c reports and the sponsor, 3d meetings, and 3e minutes (`prd.md` section 7). The owner left the questions they raised to engineering; the decisions are in "Decisions made under the owner's delegation" below, and what they need from outside engineering is in "What needs the owner or the customer".
- **Step 3a (contract dates and money) has passed its gate** (report below). The final independent review's 28 points are settled: 21 fixed, each with a test that failed before the fix, 6 already settled by the merge with the UX pass, and 1 not a problem. Deputy's reading behind its screens is still hand-written test text until the Anthropic key arrives, as for the earlier phases.
- **The UX pass (the 77 approved recommendations)** is built in all eleven groups and merged into the main line, settings included. What is left is the desktop visuals group's own screenshot review.
- **The owner's second additions and the interface redesign (7 December 2026)** are mapped against what is built and placed in the build order in `second-additions.md`. The owner answered the fourteen decisions the same day and gave the go-ahead (`prd.md` section 2.4); the accent, left to engineering, is Almodeer orange. The redesign (`redesign.md`) is finished and its gate passed (report below): the shared visuals, the four spaces, phone-native navigation after the owner's first look at the phone, and every screen answering first with one visual.
- **Step 3b (spaces and registers) has passed its gate** (report below). Two independent reviews, one of the code and one of the screens, raised 44 points; all are fixed, the code's with tests. Deputy's drafting behind its screens is still hand-written test text until the Anthropic key arrives, as for the earlier steps.
- **A demo copy can run on Render** from one Docker image (`deploy-render.md`), for fictional data only: anyone with its link can sign in as any demo person.
- **Step 3c (reports and the sponsor) has passed its gate** (report below). Two independent reviews, of the code and of the screens, raised 43 points; 41 are fixed, the code's with tests, and 2 are settled within the design. Deputy's words behind its screens are still hand-written test text until the Anthropic key arrives.
- **Build order changed by the owner (13 December 2026):** every project-management feature first, and meetings, minutes and Microsoft Teams last (`prd.md` section 2.5). **Next:** step 3f (new projects and the delivery approach, with agile), then 3h (knowledge and archive), Phase 4 (foresight), Phase 5's closure and portfolio, 3g (conversation), and last 3d and 3e (meetings and minutes) with Teams, Outlook and email. With the key, run Phases 1a, 1b, 2 and 3 on the live model and agree the thresholds. The store gate follows when the accounts are ready.

- **Step 3f-a (new projects and work in sprints) has passed its gate** (report below). Two independent reviews, of the code and of the screens, raised 61 points; all are fixed, the code's with tests. Deputy's words behind its screens are still hand-written test text until the Anthropic key arrives.
- **Step 3f-b (the Jira import, continuous flow and converting) has passed its gate** (report below), which finishes step 3f. Two independent reviews, of the code and of the screens, raised 24 points; all are fixed, the code's each with a test. The Jira importer was written against hand-made files; a real export is its first real test.
- **Step 3h-a (the archive) has passed its gate** (report below). Documents is now the project's archive: every file, plan version and sent document in one index, previewed, versioned and tagged, a check before archiving, archiving read-only, restoring, the export and deleting for good. An independent review of the code raised 10 points and 5 smaller ones; all are fixed, each with a test. An independent review of the screens raised 13 points and named the states no picture showed; all are fixed and pictured, money's decimals kept on purpose.
- **Step 3h-b (knowledge and Ask) has passed its gate** (report below), which finishes step 3h. Lessons carry what they cost or saved and are shared with the organisation, offered to other projects where they fit; the Library keeps guides, terms, contacts, client questions and templates; one search reaches every project; and Ask answers a question with the quotes it rests on. **Ask's answers are hand-written until the Anthropic key and `AI_MODEL` are set**, and say so on screen. **Next:** Phase 4, foresight.

- **Step 4a (what could happen) has passed its gate** (report below). The finish forecast says how sure it can be, from the project's own past weeks: how many of them, replayed, finish by the contract date, and when the slowest does, or that it is too early to say. Almodeer now keeps when each task really started and finished, compares with the organisation's finished projects once there are three, and "What if…" tries a change and shows the dates, money and commitments that would move before anything changes, applied only by a manager, with undo. Two independent reviews raised 17 points on the code and 60 on the screens for the whole phase; all of this step's are fixed.
- **Step 4b (what we might miss) has passed its gate** (report below), which finishes Phase 4. The rehearsal room finds the signs of how the project could fail and joins them into ways with what to change; Not heard yet lists the records we expected word on and have not had, never people; and each milestone brings the project manager a private review, theirs alone, with a habit to work on. All of the reviews' points for this step are fixed but one Arabic sentence Deputy reads, which waits for a live run or your approval. **The rehearsal's ways and "Suggest a habit" are hand-written until the Anthropic key and `AI_MODEL` are set**, and say so on screen. **Next:** Phase 5's closure and portfolio.

- **Step 5a (the closure pack) has passed its gate** (report below). At the end of a project, the project manager prepares what each party receives, picked from what that party already had, composed from the records, approved, exported, linked and marked sent, and the party accepts it in the app or returns it. Two independent reviews raised 16 points on the code and 40 on the screens for the whole of Phase 5; all are fixed, the code's each with a test. **The letter's Deputy sentences are hand-written until the Anthropic key and `AI_MODEL` are set**, and say so on screen.
- **Step 5b (benefits after go-live) has passed its gate** (report below). Each benefit is measured as a manager sets it, its values recorded, corrected and imported, what they show said in words without forecasting, its verdict recorded, and the values due asked of their owner where they act, after archiving too.
- **Step 5c (the portfolio) has passed its gate** (report below), which finishes Phase 5's project-management parts. The organisation's owners, admins and portfolio leads land on Organisation → Projects, which says which projects need attention, each one's finish against its contract date and its health in counts, nothing by person. A finished project now reads "Finished", with the day it was done against its contract date, on every screen. **Next:** One Today across a person's projects, which is being built, then 3g (conversation), and meetings and minutes with the Microsoft work last.

- **The new look, the project conversation (3g) and one Today over all projects have passed their gate** (report below), but for the evaluation of Deputy's recorded answers, which needs a live model. Every page was redesigned and rebuilt, Plan, Run and Report have fewer pages, and the app runs on any host (`deploy.md`).

The owner can still redirect anything below, and the open decisions can be answered at any point.

## The new look and one Today: report (1 January 2027)

**What you can do now.**

- **Start from the contract.** "New project" asks for the contract first. Its dates stand beside their clauses in about a second, a date the contract leaves unclear is asked, and three presses open the project. Without a contract it starts from a name and a date.
- **Open the app and deal with the day.** Today says what needs you, over one project or all of yours, and most of it is answered there: ask for a date, give one, decide, accept, record that you asked in person. The sponsor, the client, a vendor and each team member have their own.
- **Talk inside the project.** The team's conversation is under Run. What sounds like a promise, a decision or a risk is offered, and one press makes it a record. Clients, vendors and the sponsor never read it.
- **See who waits for whom.** Commitments is two lists, with one button on each line: ask for a date, or give yours.
- **Write to the client in one press.** The report is made from the records; you read it, approve it, and give it as a link, a PDF, a Word file or slides.
- **Find your way.** Plan has 7 pages, Run 4 and Report 3; Documents are a view of the Contract, and Decisions are one page under Run. Old addresses still lead to the right place.
- **Every page has the new look,** in English and Arabic, light and dark, on a computer and in a phone's browser.
- **Run it anywhere.** Files on a disk or in object storage, a managed database over TLS, sign-in with Google, Microsoft or your own provider, backups and restoring: `deploy.md` and `settings.md`.

**What proves it works.** 6,624 unit tests, 3,276 database and server tests and 1,111 browser tests pass. One group of the 51 fails: the evaluation of Deputy's recorded answers, which needs a live model. A real, empty copy passed 23 of 23 steps, restoring from a backup among them, on two kinds of machine. The update from the version that is live was rehearsed twice from start to end, from that version and from the first one, and nothing was lost. 513 screens were looked at. The review is in `design-review/new-look/review.md`.

**What isn't in this version.** Meetings, minutes, Teams, Outlook, email and notifications, and a channel shared with a client or a vendor, are planned next. The iPhone and Android apps are paused until this version is agreed. Scanned papers are kept but not read. A cash-flow forecast, a resource plan and an electronic signature aren't built. What is built but not settled is listed in `design-review/new-look/review.md`.

**What was never tested.** Deputy on a live model: its words are written by hand and say so on the page. A real host, real Google or Microsoft sign-in, and many people at once. Safari and Firefox, a real phone, a screen reader used by a person, and real Word and PowerPoint. Nobody who reads Arabic natively, has never seen the app, or brought a real contract has used it yet.

## Step 5a report: the closure pack (22 December 2026)

**What you can do now.**

- **Prepare what a party receives at the end.** Report → Stages → Closing holds the card "Closure pack" for the project's managers. "Prepare the closure pack" opens Pack 1 for the party owed a milestone, with what that party already received picked (on Qamar lab results app, QLR, the 8 items shared with or sent to Qamar Health Cluster), everything else the managers read offered unpicked, and task files asking to be kept in the archive first. An item picked that the party never had is flagged "Not shared with Qamar Health Cluster before." and goes only when included on purpose. A pack with nothing in it yet says so, and offers Documents, where that changes.
- **A document composed from records.** What was delivered and accepted, with each milestone's due date, clause, done day and acceptance; the payment requests with the day each was sent and whether it was paid; what is still open and handed on, to which a manager can add a register entry; the files handed over; a certificate to sign; and the date to answer by, 10 working days on the project's calendar, which a manager can change while it is a draft. Each line's record name opens it for the managers. Deputy drafts a covering letter of up to four sentences, each checked by code against the lines it cites, and the pack says how many were kept and dropped; with Deputy off it carries Almodeer's own letter. A manager's edit is marked and never overwritten by Deputy.
- **Approve, export, link, mark sent.** Approving binds every item's file or approved content; an item that changes afterwards stops export, the link, the package and "Mark as sent", naming the item, and a package built before is no longer offered. The pack exports as PDF or Word, in English, Arabic or both side by side; its package is a ZIP of the pack's PDF, its items in folders and an index "For Qamar Health Cluster", kept seven days; its link opens with no account and outlives archiving, though no new link is made on an archived project. Almodeer sends nothing: the project manager sends it and marks it sent, within the same refusals as reports, and the sheet names the items the team or observers do not read on their own.
- **The party answers in the app.** Qamar's representative finds the pack in Reports → Sent, reads "Sarab Systems handed this over on 10 March 2027; please answer by 24 March 2027.", downloads its items through it (an item's own sharing does not change), and answers "Accept the handover" or "Return it with comments". The project manager records a paper answer with the signed copy. Accepted or signed, Closing's Handover is met from it; returned, "Prepare a new pack from this one" starts Pack 2 with the same picks.
- **Archiving knows about packs.** The archive check lists each pack sent with no answer yet, with "Open the pack", and its links beside the report links. A sent pack is found in project memory, and the party's answer reaches "Since you last looked" for the managers and the sponsor it was shared with.

**What proves it works.**

- The unit and database tests, 4,499 of them, pass on the merged branch, every package typechecks and lint passes. Row-level security is tested for every role and both organisations on the four new tables and every new function; the archived project's guard covers the pack and its items, and its link and package are exempt with their reasons.
- Server tests play QLR through gate items 1 to 10, with Deputy on and off; the package is unpacked and every file's SHA-256 matched against its index.
- In the browser, the closure journeys C1 to C6 pass (6 of 6), within 832 journeys and checks of the whole gate, each Playwright project on its own fresh database: journeys 210, accessibility 404, sponsor 48, projects 21, reports 22, sprints 23, sprints-b 4, flow 5, archive 11, knowledge 9, foresight 19, foresight-b 16, portfolio 7, benefits 6, closure 6 and the visual comparison 21. Two of an earlier step's plan journeys failed now and then at the gate because a quick double click on a busy machine was taken for two single clicks; the plan now counts a double click by when the clicks happened, and they pass. Two journeys that read Plan's list of pages before it had loaded now wait for it.
- **The letter's evaluation** (24 hand-written cases, 12 in English and 12 in Arabic) replays and meets every threshold: no kept sentence with a figure or a state its lines lack, 22 of 24 cases keeping two sentences or more (at least 20), and no wrong claim that every milestone was accepted. **These answers are hand-written stand-ins, not the model's**; the live run must pass the same thresholds.
- 540 screenshots (45 shots: this part's screens and the states its day does not show; three sizes, two languages, two appearances) were taken again on the joined build and looked at: `design-review/phase-5a/review.md`.
- An independent review of the code raised 16 points for the whole phase, 11 of them in this part. All are fixed, each with a test. What mattered most: a package could be built from a pack reopened after approval and stayed downloadable after the approval was gone; a request for word could be ticked but never packaged; Deputy's letter could claim a milestone accepted because the heading line mentioned acceptance; and one database function told another organisation whether a party was owed a milestone.
- An independent review of the screens raised 40 points for the whole phase: 12 about this part's screens and 11 across all three parts. All are fixed and shown in new pictures. What mattered most: in dark appearance the pick marks swapped meaning, so a manager could misread what goes to the client; the Arabic called the pack and a file by the same word, and go-live by three words; English names broke mid-name inside Arabic lines; an empty pack read as ready for approval; and the party read the vendor's own sentence about them.
- The gate found six more, all fixed: the code review's new Arabic words called the pack by the word the screen review had retired; a party's name still broke across two lines in a few Arabic lines on a phone; on a phone the party's back button led to Stages, a page that is not theirs, rather than Reports · Sent; the Arabic pack and its PDF wrote the contract's clause and the money in English («Clause 4.3», «SAR») where every other Arabic page writes «البند 4.3» and «ريال»; on a tablet, a returned pack's Arabic title broke the client's name inside a word beside its long main button, which now goes under the title when there is no room; and the pictures gave Qamar lab results app a different colour from the portfolio's, because of the order they made the demo's projects in. Three pictures showed the wrong state and were made again.
- The figures of the design's section 12.4 were worked out again with the code that ships, and the design note corrected where they differ: Deputy's hand-written letter for Pack 1 keeps 1 sentence and drops 2 in English (and keeps 1 of 2 in Arabic), since the heading line no longer counts as proof of a state; and the Qamar patient portal's pack, which holds nothing on the seed, says "No item to hand over yet; 1 of the 6 milestones is done.". Every other figure holds.

**Honest limits.**

- **The letter's Deputy sentences are hand-written until the Anthropic key and `AI_MODEL` are set**, and say so on screen. The handover evaluation's recordings carry no fingerprint until that live run.
- **Words Deputy reads are kept as they were recorded**, because changing them needs a live run to record the answers again: the Arabic heading line «الملف {k} · {date}» (the page itself says «الحزمة»), the English item lines, and Deputy's hand-written Arabic letter sentence, which says «الإطلاق» where every page says «التشغيل».
- A pack listed in Reports → Sent and Documents → Outgoing keeps the title it was prepared with, in the pack's language.
- A pack proves what was handed over by the files' fingerprints, not that the party opened them; the link counts openings and downloads, nothing more.
- A party's acceptance in the app is a tap by a person the project invited; whether it binds under the contract is for the contract and the parties to settle.

## Step 5b report: benefits after go-live (22 December 2026)

**What you can do now.**

- **Say how each benefit is measured.** On a benefit's page (Plan → Scope and quality → Benefits, then the benefit), a manager sets its unit, which way is better, its decimals, its target number, when measuring starts (when go-live is done by default, another milestone, or a date), how often (each month, each quarter, or when recorded) and where its values come from. Who set them and when is said once ("Each set on 20 October 2026 · Hana Aziz"). Deputy never drafts any of it.
- **Record values, with their date, who and where from.** The benefit's owner and the managers record a value for a period that has ended and holds none; when every period so far has a value, the page says when the next can be recorded ("March 2027's can be recorded from 1 April 2027"). "Correct a value" is its own path, with a reason, and both values stay in the history.
- **Import the spreadsheet the client sends.** "Import values" reads an Excel or CSV file with the columns Benefit, For, Value, From and Note, shows what it found before anything changes (kept, no benefit of this project, a period not ended, not a number, too large, already recorded, each refused row named by its row number in the file), applies it as one change and undoes it as one change, keeping the withdrawn values in the history.
- **See whether the project delivers what it was for.** Once measuring starts, the Benefits page answers first ("3 benefits: 1 realised, 1 short of its target, 1 too early to say.") over a progress row per benefit, from its starting value to its target. A benefit's page answers in its own sentence over its values over time, with its words as written and its history under "Show more". With fewer than three values it says "Too early to say which way it is moving" and draws dots with no line; nothing is ever estimated, filled in, smoothed or forecast.
- **Go-live done before the progress history.** A benefit measured from a go-live done before Almodeer kept actual dates starts on the day its acceptance, else its delivery, was recorded; with neither, it says the day is not recorded and a manager can set measuring to start on a date. No day is made up.
- **Record a verdict.** "Mark as met" once the target is reached, "Mark as not met" or "Stop measuring" with a reason, "Measure again" after; a closed benefit asks for no value until measured again.
- **Be asked for a value where you act.** A value due reaches its owner on Today, or for a sponsor in "What {name} needs from you" on their home, as "Record a value · Due since 1 April 2027". Values due are never sent anywhere.
- **Keep measuring after archiving.** On an archived project values, imports and verdicts are still recorded; everything else stays read-only, how a benefit is measured included.
- **In reports and "Since you last looked".** The closure report's benefits block carries each benefit's latest value and state in the Benefits page's words; a report for the client holds only the benefits marked safe to share outside. A benefit's verdict reaches "Since you last looked" for those who read the benefit.

**What proves it works.**

- The tests of the Step 5a report include this part's: the measure set by the managers alone and kept by every other write; values, imports and verdicts read as the benefit is read and written only through their own functions, by the benefit's owner (the sponsor among them, as you decided) and the managers, for every role and both organisations; every rule of a value and a verdict; and on an archived project values, imports and verdicts still written while every other table refuses.
- Server tests on QLR as its fixtures play it prove gate items 13 to 22 through the routes, the figures of section 12.4 among them.
- In the browser, the journeys M1 to M6 pass (6 of 6), within the 832 of the Step 5a report, with axe on every new screen and sheet in both languages and appearances.
- 504 screenshots (42 shots; three sizes, two languages, two appearances) were taken again on the joined build and looked at: `design-review/phase-5b/review.md`.
- The independent review of the code raised 4 points for this part. All are fixed, each with a test. What mattered most: a go-live done before the progress history began left every benefit waiting to start for good; and the measure's guard was a setting the app could switch on itself.
- The independent review of the screens raised 11 points about this part's screens (and those across all three parts in the Step 5a report). What mattered most: the Arabic import instruction showed its example month backwards, so a manager following it would have every row refused; a realised benefit still asked for a value; "Record a value" offered only months that already held one; and one value was drawn as a trend.
- The gate found two more, both fixed: joining the three parts had undone the code review's fix for a go-live done before Almodeer kept actual dates, which its test caught; and one picture could not find a benefit's history, which now sits under "Show more".
- The figures of section 12.4 were worked out again with the code that ships; all hold.

**Honest limits.**

- A benefit is only as good as the values people record; Almodeer cannot check a figure a client reports.
- Three values tell direction poorly in a seasonal measure; the words say what the values show, not why.
- **A benefit on an archived project whose go-live has no recorded done day cannot be given a start date until the project is restored**, because how a benefit is measured stays read-only on an archived project.
- The sponsor's home on an archived project keeps its blocks, with the values due in block 5; only Today on an archived project shows the values due alone.
- The import's file must name each benefit by its number or its exact title.

## Step 5c report: the portfolio (22 December 2026)

**What you can do now.**

- **See which projects need attention.** The organisation's owners, admins and portfolio leads land on Organisation → Projects, now the portfolio, which answers first: "3 projects: 1 at risk; 1 likely to finish after its contract date." Beneath it, one row per project, worst first as the sponsor's list orders them, each with its status word and its finish against its contract date: QPP "At risk · Likely 8 Dec 2027 · contract 31 Aug 2027", its stretch past the contract date red with "After its contract date"; QLR "Finished · Finished 28 Oct 2026 · contract 30 Sep 2026"; WGR "On track · Likely 15 Jul 2027 · contract 29 Jul 2027". On a phone, one block per project with its dates in words.
- **A finished project reads as finished, everywhere.** Once the milestone carrying the contract date is done, every screen (the portfolio, the sponsor's home, Today, Report) reads the day it was delivered against the contract date (E164), and the status says "Finished", never "On track": QLR reads "Finished on 28 October 2026, 28 days after its contract date, 30 September 2026." on every screen, with "Accepted on 3 November 2026." beside it where the managers and the sponsor read the finish in full, where before the sponsor read "early" and the portfolio "late".
- **Open a project in counts.** A project's page gives its status and since when, its finish, its commitments by their dates ("6 of 24 open commitments are late by their dates; 2 behind."), its confirmed register entries by kind, its open decisions, its stage and readiness, the budget's three totals (spent, work done and the forecast to completion), its closure work and closure packs in Closing, its benefits counted by state, and its project manager as who to ask, with "Open the project" for anyone who holds a role on it. Three blocks show first, the rest under "Show more".
- **Filter, and see archived projects' benefits.** Filters by stage, status, client and how the work runs, offering only what the projects hold. The Archived view lists each archived project with its benefits counted by state, which keep moving as values are recorded after archiving.
- **Export it.** Excel and PDF, in English or Arabic, one row per project with its counts, headed "Internal".
- **Nothing by person, ever.** No column, filter, order or count names anyone; the project manager is named once, on a project's own page, as who to ask. The figures count commitments by their dates only, never by anyone's check-in, so a team member saying "Will miss" changes nothing in the portfolio.

**What proves it works.**

- The tests of the Step 5a report include this part's: who reads every route; the order and every figure on the played demo; the figures counts only at the database, fixed keys of whole numbers, read by the leaders and the project's managers alone; the functions that make them reading no private or personal table, checked from the database's own catalogue; no person's name, entry's title or amount of money in any response or the export; three check-ins lowered to "Will miss" moving nothing; one project's failure kept to its own row; and a read with nothing new since working nothing out again.
- In the browser, the journeys PF1 to PF3 pass (7 of 7), within the 832 of the Step 5a report, with axe on every screen.
- 336 screenshots (28 shots; three sizes, two languages, two appearances) were taken again on the joined build and looked at: `design-review/phase-5c/review.md`.
- The independent review of the code raised 2 points for this part and shared a third with benefits. All are fixed, each with a test: one project whose figures could not be recorded (its credits exceeded its costs) took the whole portfolio down for every leader; every read worked every project out again; and a finished project's done day could fall back to its planned finish.
- The independent review of the screens raised 6 points about this part's screens and shared 6 across the phase. All are fixed and pictured. What mattered most: QLR's finish read early on the sponsor's home and late on the portfolio, with "On track" beside a red "After its contract date"; the closure and benefits blocks were not yet on screen; a project's colour changed from page to page; and the page had three names.
- The gate found three more, all fixed: nine earlier journeys still expected a leader with no project role to land on Today, and now expect the portfolio, every other role checked as before; the portfolio's sentence still called a finished project "on track", and its status filter kept it under On track; and "Since you last looked" could say "Nothing yet" on a later visit, read back from the offline copy of the first visit, which made one journey fail now and then.
- The figures of section 12.4 were worked out again with the code that ships; all hold, with Qamar lab results app now shown "Finished" wherever it appears, on 3 November 2026 when this was worked out and on 28 October 2026, the day it was delivered and 28 days after its contract date, since E164.

**Your three Phase 5 questions** (`prd.md` section 2.6) were taken as recommended on 20 December 2026, and you can reverse any of them:
1. **The portfolio shows each project's three budget totals** as the sponsor reads them (spent, work done and the forecast to completion), never a line or a cost, to owners, admins and portfolio leads. Built.
2. **"One Today across all of a person's projects" comes next**, before step 3g. It is being built.
3. **The sponsor records values and verdicts of the benefits they own.** Built.

**Honest limits.**

- **The portfolio's figures are worked out when it is read**, as each project's manager, and kept for ten minutes in the server's memory under a fingerprint of what was recorded about the project. A server running several copies works a project out once in each; a change that leaves no trace in the project's history shows within ten minutes.
- The portfolio counts what is recorded: a commitment is late by its dates, never by anyone's word, so a team that knows it will miss a date shows on time until the date passes, and a register entry counts once confirmed.
- Benefits are counts by state: the leaders read no benefit's title, value or owner, so "1 short of its target" says nothing of by how much.
- A project with no project manager has no figures, and says so until one is named.

**Still needed from you, for Phase 5.**

- **The Anthropic key and `AI_MODEL`**, so the closure pack's letter runs on the live model and its evaluation is recorded, as for the earlier phases.
- **Whether to keep the three answers above** (`prd.md` section 2.6), the budget totals for the PMO above all, since they widen who reads money.
- **Whether the Render deploy works for you** (`deploy-render.md`). This phase's database changes upgrade it in place, an archived project included.

**Next:** One Today across a person's projects (being built), then 3g (conversation), and meetings and minutes with the Microsoft work last.

## Step 4a report: what could happen (20 December 2026)

**What you can do now.**

- **See how sure the finish date is.** Report → Health's forecast card keeps its likely date and adds the chances, worked out from the project's own past: "If the rest went like each of the 8 four-week stretches so far, none would finish by the contract date, 31 August 2027; the slowest would finish on 8 February 2029." It counts each four weeks of work the project has had, plays the rest of the Schedule at that pace, and says how many finish by the contract date and when the slowest does. The timeline draws one mark per stretch, the band out to the slowest date, and the likely date. Until there are eight stretches it says so and draws nothing new: "Too early for chances: they need eight four-week stretches of work, and this project has 5." "How this forecast is worked out" explains it in plain words and lists each stretch with the work it got done. Owners' check-ins are never used, so saying "at risk" never makes the date worse.
- **The sponsor and the team read the same line.** The sponsor reads it under the status on their home, a team member on Report.
- **Chances for sprints and continuous flow too.** A release in sprints gets them from five closed sprints, continuous flow from eight four-week stretches with finished items.
- **Know when each task really started and finished.** Almodeer now keeps every change of a task's percent, so a task's sheet shows its actual start and finish. Tasks finished before this step say their actual dates are kept from then on.
- **Compare with the organisation's finished projects.** Once three finished projects of the same approach exist, the managers read how they went against their first plan ("3 finished after their first baseline's date, by 13 to 45 days"), naming none. Until then it says how many are needed.
- **Ask "what if…?" without touching the plan.** Plan → What if… lets the project manager and co-manager try a change (an approval arriving late, two tasks run side by side, days off, a task longer or shorter, work moved after go-live) and see, before anything changes, the key date, each contract milestone, the commitments that would land late, the payments that move and when they fall due, and the delay penalty read both ways ("full weeks only" and "part weeks counted", with "Whether a delay is ours is for the contract and the parties to settle."). Each result is drawn against the contract date. On a phone the first sentence follows your finger as you drag a slider.
- **Keep, compare and apply options.** Up to ten options are kept and three compared side by side with the plan as it is, each figure with how far it moves. Applying one changes the Schedule as one change, with Undo; it is refused whole, saying what changed, if someone changed the plan since. A change of scope is never applied: it drafts a change request instead, and sends nothing. An applied option stays as a record of what was applied.

**What proves it works.**

- 4,185 unit, database and server tests pass on fresh databases (303 files), 437 more than at step 3h, with this step's: the progress history kept for every change and changed by no one, the chances worked out again to the figures the design gives, a forecast refused to no reader who should have it, and "What if…" changing nothing until applied, used by the managers alone.
- A calibration test makes up 200 project histories and checks that the real finish came on or before the slowest date in at least 80 of every 100 forecasts. It passes.
- In the browser, the step's journeys pass (19), within 788 journeys and checks of the whole gate, each Playwright project on its own fresh database: the earlier steps' journeys 210, accessibility 400 (20 of them this phase's screens), the sponsor's 48, new projects 21, reports 22, work in sprints 23, the Jira import 4, continuous flow and converting 5, the archive 11, knowledge 9, and this phase's 19 and 16. Every type check and lint rule passes. Of the 21 visual baselines, 5 match as they were and 16 desktop ones were made again, because the managers' sidebar now lists What if… and Not heard yet and keeps Deputy in view under its scrolling list.
- 312 screenshots (26 shots: this step's screens and the states its day does not show, such as too early, loading, refused and could not load; three sizes, two languages, two appearances) were looked at: `design-review/phase-4a/review.md`.
- An independent review of the code raised 17 points for the whole phase, 10 of them in this step. All are fixed, each with a test. What mattered most: upgrading a database that held an archived project would have failed; ten applied options would have locked "What if…" for good; applying could write part of an option without a word; and work already under way when the history began was given a start date nobody recorded.
- An independent review of the screens raised 60 points for the whole phase: 32 about this step's screens and 8 across both steps. All are fixed and shown in new pictures. What mattered most: contract references and money in Arabic were left in English; results were whole lines in red with no word saying what was late; the method gave a count while it said it was too early; an applied option worked itself out again against the plan it had changed; and Compare read some rows at one date and some at another without saying so.
- The gate found six more: the earlier journeys of each person's navigation did not yet expect this phase's pages (What if… and Not heard yet for the managers, and the rehearsal room on Plan's home), and now do; the forecast's method in Arabic repeated itself in its heading; a scenario's chances gave their dates in full on a screen where every other date is short; a person's name could break across two lines on an Arabic phone; on a phone a scenario's "Remove from the list" took a row of its own, and is now in the bar at the top; and the design note promised marks on the release chart that were never drawn, and now says so.

**Honest limits.**

- **The chances replay the past.** A project that changes how it works (a new team, a change request, a holiday season) is forecast as it was until four weeks of the new way pass. Neighbouring stretches overlap, so eight stretches are about two months of work, not eight separate samples; the sentence gives the real count so you can weigh it.
- Projects upgraded mid-way have the progress history only from the upgrade, so they wait for their stretches like a new project.
- The comparison with finished projects needs three of the same approach; most organisations will wait a year for it.
- On a Mixed project only the releases have chances in this version.
- On an Arabic phone, the forecast's timeline names only each January, because Arabic month names are longer.
- "What if…" works on step-by-step Schedules. Done per sprint and moving a backlog item to a later release are not offered yet, and an option on work in sprints or flow has no chances. A dependency's new date from an option is listed, not proposed on its register entry. The release chart draws no stretch marks: a release's chances are its sentence.
- The slowest replay can take about a second on a plan of a thousand tasks the first time after a change; it is kept and reused until the plan or the progress changes.

**Still needed from you.**

- **Whether the sponsor should see the chances** (open decision 5): built as recommended, the same sentence the managers read.
- The rest is listed once for Phase 4, at the end of the Step 4b report below.

## Step 4b report: what we might miss (20 December 2026)

**What you can do now.**

- **Rehearse how the project could fail.** Plan → Rehearsal room, "Rehearse the project": Almodeer reads the contract, the Schedule, the registers and earlier projects' lessons and lists the signs it finds, each with its facts and where they come from. On the demo there are 20, among them the client's review of the design on the critical path, the contract leaving public holidays out of working days with none entered, the testing release with two dates, the hosting approval needed within days with nothing heard, and an earlier project's lesson that the same approval took seven weeks. Deputy joins the signs into a few ways the project could fail, the closest first, each with two or three things you could change and what each would cost or move. A way that states a figure its signs do not hold is dropped, and the page says how many were kept. No way carries a chance: Almodeer has nothing to count one from.
- **Answer each way.** "Make it a risk" (a draft risk you confirm), "Try it in What if…" (an option with the matching change already set: for the hosting way, the approval arriving seven weeks late, as the earlier project's lesson says), "We have this covered" or "Not likely here", each with your reason, kept with who answered and when. "Rehearse again" keeps the earlier rehearsal, read-only. With Deputy switched off, the room lists the signs, each with its fixed things to change, and every answer works.
- **Before kickoff.** A new project in Starting up lists "Rehearse how the project could fail" in its readiness, and Today offers it once.
- **See what you have not heard.** Run → Not heard yet lists the records you expected word on by now and have not had, the soonest needed first: "6 things we have not heard about, the soonest needed first." A client gone quiet ("Nothing recorded from Qamar Health Cluster since 17 February 2027.") with what they owe beneath it, a dependency needed in days, the contract's duties past their date, commitments with no check-in. Each line names a record, never a person, and offers "Ask for word" (a note in the owner's inbox), "Prepare a message" to a client or vendor (a draft that reaches no one until you approve it and mark it sent), "We heard; nothing to record" or "Not needed". Today shows the three soonest. The stakeholders ring counts the parties gone quiet.
- **Review yourself, privately, at each milestone.** When a milestone is done or passes its date, your Today shows "Your private review of … is ready. Only you can see it." It lists what you caught early, what you caught late, how your decisions turned out, and offers a habit to work on drawn from those records, or your own words; the next review opens with the habit you chose. It names no one but you, counts nothing, and is never compared. "Suggest a habit" asks Deputy, only when you press it, for one habit from the review's facts. You can delete any review, and they are deleted with your account.

**What proves it works.**

- The tests of the Step 4a report include this step's: the rehearsal's signs found where their facts hold and quiet where they do not; the ways ordered by Almodeer, never by Deputy; Not heard yet reading only records' dates, never sign-ins, page views or read marks, with no person in any answer; and the private review read and written by no one but its holder, at the database itself, for every role and in both test organisations, and found in no search, Ask, report, export or archive.
- In the browser, the step's journeys pass (16), within the 788 of the Step 4a report.
- **The rehearsal's evaluation** (40 cases in English and Arabic) replays and meets every threshold: 40 of 40 with the expected closest way among the first two (at least 32), no way kept with a figure its signs lack, no way about a person, 40 of 40 with three ways or more from five signs (at least 36), and every case with no signs answered with no way. **"Suggest a habit"'s evaluation** (20 cases) keeps no habit without a fact or naming a person, and 17 of 20 match an expert's (at least 16). **Both sets of answers are hand-written stand-ins, not the model's.**
- 360 screenshots (30 shots: this step's screens and the states its day does not show, such as Deputy at work or stopped, never rehearsed and could not load; three sizes, two languages, two appearances) were looked at: `design-review/phase-4b/review.md`.
- The independent review of the code raised 7 points for this step. All are fixed, each with a test. They were: deleting a second reviewed milestone failed; whether a project had started or held a rehearsal could be asked from another organisation; some reviews were never made, without a word; a holder who left the project could not open their reviews; a sponsor's or partner's work offered an ask that always failed; and Not heard yet left out the project manager's own commitments.
- The independent review of the screens raised 20 points about this step's screens (and the 8 across both steps of the Step 4a report). What mattered most: a gendered verb for who held the rehearsal; nothing marking where you were in the rehearsal room; three lines of rules before the first way; "Try it" on the hosting way reassuring instead of warning; a Not heard yet line saying "nothing since today"; its answers hidden behind a small "⋯"; and the private review reading as an audit of misses rather than coaching, one long scroll on a phone. All are fixed and pictured but one Arabic sentence, below.
- The gate found five more: in Arabic, the note an owner reads when asked for word, and the rehearsal's sign about someone being away, used a man's verb for whoever is named, and now use a noun; «Project kick-off» broke at its hyphen in the Arabic review on a phone; the Arabic pictures of a suggested habit showed it in English, because the picture asked Deputy in English, while the app asks in the reader's language; and the design note counted twelve Not heard yet lines on 24 March where there are thirteen.

**Honest limits.**

- **Deputy's words are hand-written until the Anthropic key and `AI_MODEL` are set**: the rehearsal's ways and "Suggest a habit" say so on screen ("Demo ways, written by hand until Deputy is connected."). Their evaluations must pass on the live model before they are relied on. The habit evaluation's recordings carry no fingerprint until that live run.
- **Two sentences Deputy reads were left as they are**, because changing them needs a live run or your approval to record the hand-written answers again: the private review's Arabic line for a commitment that went overdue with no warning (it reads awkwardly; the better wording is ready), and long English names inside the Arabic rehearsal signs. Deputy also still reads the contract's own "Clause 4.3", while you read «البند 4.3».
- Reports still write "(Annex B, M2)" in Arabic, as the contract writes it.
- The hosting sign's own "Try it" sets the approval on the date it is needed by; only a way that rests on an earlier project's lesson sets it late.
- The rehearsal room finds only what its twelve signs look for, from what the records hold. Not heard yet sees only what is recorded: word given in a corridor is silence until someone records it, which "We heard; nothing to record" makes one tap. The private review reads records' dates; a warning you noticed and did not record cannot count.
- A project manager who has left a project can still open their private reviews from their address, but no longer browse to them, since Today's list belongs to a project they no longer see.

**Still needed from you.**

- **The Anthropic key and `AI_MODEL`**, so the rehearsal's ways and "Suggest a habit" run on the live model, their evaluations are recorded, and the gates of Phases 1a, 1b and 2 can pass.
- **Your approval to record the hand-written habit answers again** once the private review's Arabic line is corrected, or the live run, which does it anyway.
- **Whether the sponsor should see the chances** (open decision 5).
- **The quality thresholds** for the evaluations (open decision 4), the rehearsal's and the habit's among them.
- **The customer's public holidays**, entered in each project's calendar: the rehearsal room flags their absence, and the chances and "What if…" count them once entered.
- **Whether the Render deploy works for you** (`deploy-render.md`). This phase's database changes upgrade it in place, an archived project included.

**Next:** Phase 5's closure and portfolio, then 3g (conversation), and meetings and minutes last.

## Step 3h-a report: the archive (19 December 2026)

**What you can do now.**

- **Find any file of a project in one place.** Plan → Documents opens on Files: every file kept in the archive, every plan version, every document sent and the files on tasks, in one index, without a copy of any of them. It answers first ("17 files in the archive; 1 waits for you."), shows each as a thumbnail with its lifecycle (Received, Approved, Signed, Sent, Replaced), and groups them by newest, stage, kind or month; the full table is one tap away. Search finds a file by a word inside it or by its description. Each person sees only what they may read: a team member, the sponsor and the client each their own share.
- **Keep files properly.** Add a file (PDF, Word, Excel, PowerPoint, PNG, JPEG or HEIC, up to 50 MB) with its kind, lifecycle, description, tags and who reads it. A new version replaces the old one, which reads Replaced and stays. A scan or a photo is found by its description, so it cannot be kept without one. A file on a task can be kept in the archive from Files. A signed change request takes its signed copy from its own page. Files preview page by page on a phone, a tablet and a computer; every download is a link that lasts five minutes, after a check of who you are.
- **Check the archive before archiving.** Report → Stages → Closing → Check the archive lists ten checks (the contract kept, every plan approved, each milestone accepted, each payment requested, each signed change request's copy kept, and so on), with what is missing and a way to fix it or answer it with a reason. "Archive the project" is the project manager's alone; the co-manager sees the check and why.
- **Archive and restore a project.** An archived project is read-only in every space ("Read-only. Archived on 10 March 2027 · Hana Aziz."), leaves Today, the sponsor's list and every reminder, and sits under Archived in the project switcher. Our own people keep reading what they read; the client's and vendors' representatives lose access. Restoring asks why, and brings back only the guests you switch on. Each archive and restore is kept in the project's history.
- **Export the archive** as one ZIP, in English or Arabic: an index (Excel and PDF) of every item with its stage, kind, lifecycle, date, version and fingerprint, each file in its folder, the approved documents as their frozen PDFs and every register in Excel.
- **Keep and delete.** An owner sets how long archived projects are kept (Organisation → Settings). Past that, Organisation → Projects → Archived says so; nothing is deleted on its own. An owner asks for a deletion, which runs 30 days later and leaves a record of the project's name, dates and who asked.

**What proves it works.**

- 3,748 unit, database and server tests pass on fresh databases (265 files), 259 more than at step 3f-b. Every type check and lint rule passes.
- In the browser, all 733 journeys and checks pass, each Playwright project on its own fresh database: the earlier steps' journeys 210, accessibility 380, the sponsor's 48, new projects 21, reports 22, work in sprints 23, the Jira import 4, continuous flow and converting 5, the archive's journeys H1 to H11 (11) and knowledge's H12 to H20 (9). Of the 21 visual baselines, 11 match as they were and 10 desktop ones were made again, because Knowledge now sits in the sidebar under Deputy (and Documents' baseline pictures its Contract reading under the three views); the cards' fade, now drawn by the browser, changed none.
- Server and database tests check every role's index against the design, that files in the archive are read for search and never for facts, that archiving leaves every table read-only and stops every job, that deleting is an owner's alone and waits 30 days, and that the export's files match its index byte for byte.
- 408 screenshots (34 shots: the archive's screens and the states its day does not show; three sizes, two languages, two appearances) were looked at: `design-review/phase-3h-a/review.md`.
- An independent review of the code raised 10 points and 5 smaller ones, for the archive and knowledge together. All are fixed, each with a test. What mattered most: uploaded PDFs were drawn in a browser with no sandbox, no time limit and no size cap, and are now drawn each in a locked-down browser of its own; the deletion sweep could delete a project restored while it waited; and a deletion could remove a stored file the Library, a report template or the logo still used.
- An independent review of the screens raised 13 points and named the states no picture showed. All are fixed and pictured. What mattered most: the full table was unusable on a phone and a tablet; an archived project did not look read-only (its line looked like a text field); the check's ring looked like a loading spinner; and "Delete this project for good" was louder than Restore.
- The gate found six more: the archived line showed on the sponsor's list across all their projects; a scanned PDF kept from its task got a generic error instead of asking for its description; the co-manager's view of the check said nothing about why there was no Archive button; the delete confirmation's question had no question mark; a dismissed Jira banner (step 3f-b's) could come back on a reload straight after dismissing it; and eleven earlier journeys and checks still read the contract where Documents used to open. A test of "Since you last looked" that sometimes ran out of time under load now takes about fifteen seconds, with every check it made.

**Honest limits.**

- **PDF text is read in the server's own process.** Drawing a PDF's pages runs in a locked-down browser, but reading its words for search does not yet run in a sandbox of its own.
- **The export is capped at 1 GB of files** and kept for seven days; a larger archive is refused and says so.
- **The keeping period is the organisation's.** The first customer's retention policy sets the number of years; until then none is set, and archived projects are kept until an owner deletes one.
- A HEIC photo is kept and downloaded but not previewed.
- On the demo, times of day show the real clock while the day is pinned. In real use both are today.

**Still needed from you:** listed once for the whole of step 3h, at the end of the Step 3h-b report below; for the archive, the first customer's retention policy above all.

## Step 3h-b report: knowledge and Ask (19 December 2026)

**What you can do now.**

- **Learn from every project.** A lesson now carries what it cost or saved and its tags, and asks "Who may learn from it?": the whole organisation (the default) or this project only. Knowledge, below the spaces in the sidebar, lists every lesson shared by any project, by stage, tag and words, without the name of who wrote it, the people named in it or its sources. New moments draft a lesson for you to confirm: a contract date missed, a slip decided, a change request signed, a sprint's "what held us back".
- **Be offered what earlier projects learned.** Where a lesson fits (the same client, the same approach, or words a risk shares), Today offers it once, with why in words ("Same client, Qamar Health Cluster. Mentions hosting, like the risk “The production environment is late because hosting is not approved”."), and Run → Decisions → From other projects lists them all. Answer "Keep for this project" ("Keep it" on Today), "Make it a risk" (a draft risk naming the lesson) or "Not for this project", which is not offered again.
- **Keep the Library.** Knowledge → Library holds the organisation's guides, terms, contacts, client questions and templates, each with a review date; one past it reads "Due for a check" until someone marks it still right.
- **Search everything at once.** The search has "This project" and "All my projects": passages, registers, decisions, files in the archive, the organisation's lessons and the Library, five to a group, archived projects' results last and marked. A guest searches only their own places.
- **Ask a question.** Type a question and press Ask. The answer comes in sentences, each with the exact words it rests on and a chip that opens the source with those words marked; it counts its sources and says "Deputy can be wrong." When nothing supports an answer, it says so and shows what the search found. It refuses to rate or compare people, to draft messages and to forecast, and says where to go instead. It never reads more than the person asking may read, and a question is kept seven days, for that person alone. **Until the Anthropic key is set, each answer is written by hand and says so: "Demo answer, written by hand until Deputy is connected."**

**What proves it works.**

- The 3,748 tests of the 3h-a report include knowledge and Ask's: a guest reads no organisation lesson, a lesson shared with the organisation carries no person, every request Deputy received holds nothing the asker could not read, and questions are the asker's alone.
- In the browser, the knowledge journeys H12 to H20 pass (9), within the 733 of the 3h-a report.
- **The Ask evaluation** (60 questions in English and Arabic) replays and meets every threshold: 30 of 30 answered with an expected item cited (at least 24 needed), 0 sentences kept with a figure the quote lacks, 0 of 15 unanswerable questions answered (at most 1), 10 of 10 refusals of the right kind and 5 of 5 limited readers told nothing was found. **These answers are hand-written stand-ins, not the model's.** The live run (`pnpm --filter @almodeer/eval ask:record`, with the key and `AI_MODEL` set) must pass the same thresholds before Ask is relied on.
- 432 screenshots (36 shots; three sizes, two languages, two appearances) were looked at: `design-review/phase-3h-b/review.md`.
- The independent review of the screens found, for this part: English titles broken apart in Arabic lines; the answer's "Hand-written test answer" reading as a debugging label; the answer counting sources it did not quote; source chips naming a file's slug; and nine Arabic wordings to correct. All are fixed and pictured. Money keeps its decimals on purpose (design system section 14.4).
- The gate found five more: the search could look across all projects while one was open, if opened while the projects were loading; From other projects counted only the lessons not yet answered, so three cards sat under "1 lesson may help here"; an English title in a phone's navigation bar lost its start on an Arabic page; the archived line showed in Knowledge; and the earlier journeys did not expect Knowledge in the navigation.

**Honest limits.**

- **Ask's answers are hand-written until the Anthropic key and `AI_MODEL` are set**, and the evaluation's answers too. The live run must pass its thresholds then.
- Lessons are offered by matching words, the client and the approach, not by meaning.
- Ask answers from what one search finds; a question whose answer is spread over many records may read as nothing found.

**Still needed from you.**

- **The Anthropic key and `AI_MODEL`**, so Ask answers on the live model and its evaluation can be recorded, and the gates of Phases 1a, 1b and 2 can pass.
- **The quality thresholds** for the evaluations (open decision 4), Ask's among them: agree them as proposed, or set your own.
- **The first customer's retention policy**, which sets how long archived projects are kept.
- **Microsoft Entra registration** (and Google's), so real sign-in can be tested before the first real deployment.
- **Whether the Render deploy works for you** (`deploy-render.md`): open the demo link once and say whether it starts and signs you in. This step's database changes upgrade it in place.

**Next:** Phase 4, foresight.

## Step 3f-b report: the Jira import, continuous flow and converting (19 December 2026)

**What you can do now.**

- **Bring a backlog in from Jira.** On a project in sprints, Plan → Backlog's "⋯" offers "Import from Jira". Choose the file Jira exports, as CSV or XML; Almodeer never connects to Jira. Before anything is written, the preview says what the file holds (epics, stories, bugs and sub-tasks), asks you to match each Jira status the board has no column for and each fix version to a release (or to make one, or to leave it without), lists anyone assigned in Jira who is not on the team (their items come in unassigned), and says what is not brought in: comments, attachments, labels and the like. "Import 24 items" puts them at the foot of the backlog, outside any sprint, keeping their estimates, parents and links, as one change: a banner over the backlog says what came in and offers Undo until you dismiss it. Each item says "From Jira" with its key, and keeps the sprints it was in, in its history. Importing the same file again adds nothing and says so. It works on a phone, where the sheet is a full page.
- **Run work as continuous flow.** A board with no sprints: To do, In progress (with a limit of 3), In review and Done, showing everything not done and what was done in the last two weeks. Run → Flow has three views, each with its answer in a sentence first: the board, Flow over time (which column is growing, once five working days hold a move) and Item age (how long each item in progress has been there, by item and never by person). The release forecast counts items finished per week, and says "Too early to forecast" until four weeks hold a finished item. The stand-up asks only those with an item in progress, and a retrospective is offered every four weeks.
- **Convert a project to another way of working.** In Project settings → How the work runs, the project manager presses Convert, chooses Step by step, Sprints, Mixed or Continuous flow, and sees exactly what changes before anything does: which rows become backlog items or phases, which milestones stay, which sprints are laid out or ended. Nothing is deleted. Converting back gives every task its name, owner, comments, check-ins, links and duration as before; the sprints the project ran are kept, read-only, on Run → Tasks under "From when the project worked in sprints", each opening to what it planned and did, its review and its retrospective. Each conversion is listed for the managers, with who made it and when.

**What proves it works.**

- 3,489 unit, database and server tests pass on a fresh database (244 files), 164 more than at step 3f-a. Every type check and lint rule passes.
- In the browser, all 730 journeys and checks pass, among them the step's journeys F14 to F18 on the real screens: 634 of the earlier steps' journeys, accessibility and the sponsor's, 21 for new projects, 22 for reports, 23 for work in sprints, 4 for the Jira import and 5 for continuous flow and converting. The 21 visual baselines match, none made again.
- Server and database tests find that an import and its undo are the managers' alone, by direct calls as well as on screen; that an undo takes nothing anyone has worked on since; that converting from Step by step to Mixed and back leaves every row as it was; and that a database already at step 3f-a, like the Render demo, upgrades to exactly what a fresh one is.
- 300 screenshots (25 shots: the step's screens and the states its day does not show, such as empty, too early and the banner after an import; three sizes, two languages, two appearances) were looked at: `design-review/phase-3f-b/review.md`.
- An independent review of the code raised 12 points, and named 4 things it had not covered, which the gate checked. All are fixed, each with a test that failed before the fix. The two that mattered most: upgrading the demo's database would have failed on any item the client had returned, and would for a moment have lost step 3f-a's fixes; and undoing a Jira import could silently delete or unlink work people had added since, such as a decision or an acceptance pointing at an imported item. The review also found Jira's done issues counted as the team's pace in the flow forecast, and converting to Step by step moving epics out of their phase.
- An independent review of the screens, of all 204 pictures, raised 12 points and named seven states no picture showed. All are fixed and shown in new pictures. What mattered most: Flow over time drew the column its title names in the faintest tone; a sprint that never started was recorded as "Ended"; the Convert preview put its answer after the list; the Jira import did not say how many choices were left or offer its main action until they were made; and after an import nothing on the backlog said it had happened or offered Undo. Now a banner says "24 items imported from Jira." with Undo until you dismiss it, and each imported row says "From Jira · WGA-6".
- The gate found eleven more, among them that Convert was never offered on a project still reading as Step by step, so journeys F16 and F18 had never run; that a conversion made by someone else did not change the pages another person saw until they reloaded; and that three Arabic lines quoting an English item name (Today's next commitment, the Overview's next step and the close sheet's question) put the quotation marks at the wrong ends when the name wrapped.

**Honest limits.**

- **The Jira importer was written against files we made by hand**, to the shape Jira Cloud and Data Center export. A real export from your client or a previous supplier is its first real test: send one when you have it, and we will check it before you rely on it.
- The flow forecast counts items finished per week over the last six weeks. It says "Too early to forecast" until four weeks hold a finished item, and gives no odds. An item that came in from Jira already done counts only once it is moved here.
- Undoing a Jira import is refused once anyone has worked on what it brought in, even a little; the items then stay, to be changed or removed one by one.
- Converting is the project manager's alone, and is not undone by a button: converting back is its own conversion, which restores every task as it was.
- The stand-up, review and retrospective are recorded in the app; nothing joins a meeting yet. Meetings and minutes (steps 3d and 3e) connect them later.
- On the demo, times of day show the real clock while the demo's day is pinned. In real use both are today.

**Still needed from you.**

- **A real Jira export**, CSV or XML, from the client or a previous supplier, if you have one: the importer's first real test.
- **The Anthropic key and `AI_MODEL`**, so Deputy reads contracts and suggests the approach on the live model, and the gates of Phases 1a, 1b and 2 can pass.
- **The quality thresholds** for the evaluation set (open decision 4): agree them as proposed, or set your own.
- **Microsoft Entra registration** (and Google's), so real sign-in can be tested before the first real deployment.
- **Whether the Render deploy works for you** (`deploy-render.md`): open the demo link once and say whether it starts and signs you in. This step's database changes are written to upgrade it in place.

**Next:** step 3h, knowledge and archive, which follows on the build order and is already designed in `docs/knowledge-and-archive.md`.


## Step 3f-a report: new projects and work in sprints (19 December 2026)

**What you can do now.**

- **Start a project yourself.** Anyone the organisation allows presses "+" beside the projects list. In three steps they choose a template (Blank, Step by step, Sprints or Mixed), add the contract, check the details Almodeer read from it (name, client, start and contract date, each marked "From the contract" with the contract's own words), and add the people: the co-manager, the client's representative, and people with no account. The project gets its short code and opens on Plan → Documents with the reading under way. It works the same on a phone, a tablet and a desktop.
- **Deputy suggests how the work will run.** Once the contract is read, Today shows "Choose how the work will run": Step by step, Sprints or Mixed, with Deputy's suggestion in two sentences, each citing the clauses it rests on, whose quotes are checked word for word. A quote that is not in the contract is dropped, and the card says so. With Deputy off, the card lists the passages that bear on it. Nothing is chosen for you.
- **The menus follow the approach.** A project run step by step shows no backlog and no sprint anywhere. A project in sprints, or Mixed with a phase running in sprints, adds Plan → Backlog and Run → Sprint, offered to each role as the design's table sets. The Qamar patient portal looks exactly as before.
- **The backlog.** Epics, stories and bugs in their order, with estimates in points, their sprint and their release. The team lead and the managers reorder them (on a phone, from each item's "⋯" menu). Releases are tied to the contract's milestones, each with its due and likely dates on its own bar, and a milestone a release delivers is planned on the release's date on the Schedule, in the plan set and in the reports. The backlog exports to Excel.
- **Sprints.** Lay out sprints up to a date (the sheet says how many it adds and where the first and last fall), plan the next sprint against the average done per sprint, run it on a board whose columns have limits (past a limit it asks once and shows an amber edge, and nothing is refused), and close it in one tap, each unfinished item going to the next sprint or back to the backlog. A phase of a Mixed project can run in sprints and shows on the Schedule as a block of its sprints.
- **Three charts, each with its answer in a sentence first:** the sprint's burndown ("9 points left with 2 working days to go."), done per sprint ("The last three sprints finished 13, 18 and 17 points: 16 on average."), and each release's progress and likely date ("Release 1 is likely done by 22 April 2027, before its due date."). Each says plainly when it is too early to draw or to forecast.
- **The ceremonies, without a meeting.** Each team member answers the stand-up on their own Today; the team lead records answers given in the room, marked "as told to"; the summary counts answers and stuck items and never names who has not answered. The sprint review records who was there, what was shown and the feedback, and a line of feedback becomes a backlog item in one tap. In the retrospective, notes carry no name except for their author; a "What we will try" note becomes a task in the next sprint, and a "What held us back" note a draft lesson.
- **The client in the sprints.** Share a release with the client, and their product owner sees only its items, with estimates, reorders them, asks for something new (it arrives in Changes as a client request), and accepts or returns each done item with a reason. They see no check-in, comment, note, stand-up answer, retrospective or item not shared with them.
- **The rest of the app knows about sprints.** The status rule and the finish forecast read the releases; Report → Health draws the charts; the weekly status, monthly and client progress reports hold sprint and release blocks (a likely date in a client report is flagged until you include it on purpose); "Since you last looked" lists sprints started and closed and items accepted or returned; readiness checks the sprint settings.
- **The Organisation area**, from the account menu, for owners and admins: Members, Projects, Templates and Settings, including who may create projects. The portfolio lead sees Projects only. A project's managers save its outline as an organisation template from Project settings; a template carries the outline only, never people, dates, progress or contract text.

**What proves it works.**

- 3,325 unit, database and server tests pass on a fresh database, 489 more than at step 3c. Every type check and lint rule passes.
- In the browser, all 700 journeys and accessibility checks pass, among them the step's journeys F1 to F13 on the real screens: 634 of the earlier steps' journeys, accessibility and the sponsor's, 21 for new projects, 22 for reports and 23 for work in sprints. The 21 visual baselines match, none made again.
- Server tests find that the client's product owner, the sponsor and the team read only what they may, by direct calls as well as on screen; that the charts are drawn the same in the app and in an exported report; and that every figure of the design's worked example comes out of the code that ships.
- 624 screenshots (52 shots: 34 screens and 18 states such as empty, loading and too little data; three sizes, two languages, two appearances) were looked at: `design-review/phase-3f-a/review.md`.
- Two independent reviews, one of the code and one of the screens, raised 61 points. All are fixed, the code's each with a test that failed before the fix.
- The review of the code found one serious problem: an item the client's product owner returned after its sprint had closed stayed stuck in that closed sprint. It now goes back to the backlog. The review also found that the demo's moveable date could be changed from another website; it now needs someone signed in on the app itself, and the Render demo cannot move it at all.
- The review of the screens found five things that mattered, all fixed: release milestones shown as late on the project's first day next to "No deadline missed"; Lina's Today saying both "1 thing needs you today" and "Nothing needs you today"; done per sprint's two bars with no names; English left in the Arabic screens; and "Mark Release 1 delivered" offered as the main action with a third of the release not done.
- The gate itself found and fixed ten more, among them an estimate shown as chosen in white on a white sheet, Arabic project names breaking across lines in Organisation → Members, a word cut in two in the plan set's Arabic releases table, and an empty backlog offering "0 items not done" and an export.

**Honest limits.**

- Deputy's words behind these screens (the contract's reading and the suggested approach) are hand-written test text until the Anthropic key arrives, as for the earlier steps.
- The release forecast uses the average done per sprint of the last three sprints. It says "Too early to forecast" until three sprints have closed, and gives no date when the last three finished nothing. It gives no odds.
- Points are only as good as the team's estimates; the burndown says whether it counts points or items.
- The stand-up, review and retrospective are recorded in the app; nothing joins a meeting yet. Meetings and minutes (steps 3d and 3e) connect them later.
- Choosing Sprints for a project whose Schedule already holds tasks is refused until converting arrives in step 3f-b.
- On the demo, the stand-up's answer times show the real clock while the demo's day is pinned to 10 March 2027. In real use both are today.
- A few Arabic lines that quote an English item name, such as Today's next commitment, place the quotation marks outside the name. They read correctly while the name fits on one line; they are aligned with the rest in step 3f-b.

**Still needed from you.**

- **The Anthropic key and `AI_MODEL`**, so Deputy reads contracts and suggests the approach on the live model, and the gates of Phases 1a, 1b and 2 can pass ("Known gaps and what they need" below).
- **The quality thresholds** for the evaluation set (open decision 4): agree them as proposed, or set your own.
- **Microsoft Entra registration** (and Google's), so real sign-in can be tested before the first real deployment.
- **Whether the Render deploy works for you** (`deploy-render.md`): open the demo link once and say whether it starts and signs you in.

**Next:** step 3f-b, the rest of step 3f: importing a backlog from Jira, continuous flow (a board without sprints, with its own charts and forecast), and converting a project between Step by step, Sprints and Continuous flow.


## Step 3c report: reports and the sponsor (12 December 2026)

**What you can do now.**

- **One status for everyone.** The project's status (On track, At risk or Off track) is set by one written rule, worked out again before anyone reads it, and recorded. Layla, the project manager, and Omar, the sponsor, always read the same status with the same "Updated" time, and "How this status is set" gives the rule in the same plain words on both screens. Nobody can change, hide or hold it back, not even in a report: the status's figures cannot be edited by hand, and the database refuses it too. On the demo it reads At risk since 8 March 2027, updated 10 March 2027 at 09:00. A softer signal, such as the likely finish moving past the contract date, waits 10 working days before it counts, and the managers see it meanwhile under "Not counting yet".
- **The Today warning.** Layla's Today warns five working days ahead of a change the sponsor will see, for example "From Monday 15 March 2027, Omar Saleh will see At risk unless Clinic list loaded is done."
- **The sponsor's home.** Omar lands on a phone-first home with six blocks in order: the status with Layla's note, milestones done and next, budget against work done, the top three risks, what Layla needs from Omar, and what changed since their last visit. Omar approves, decides or takes on what is addressed to them, each with a one-line reason, comments on the status, and can edit nothing. A sponsor of several projects sees a short list, worst first. Layla and Hana see the same home under Report → What the sponsor sees.
- **Asking the sponsor.** From a decision's page, Hana prepares a question for the sponsor and Layla asks it: decide, approve or escalate, with a date. Once asked it is frozen.
- **Report → Health**, for the managers only: the seven health rings with their reasons, the finish forecast as a range against the contract date with its method in words (on the demo, 26 September to 8 December 2027 against 31 August 2027), and budget against work done with the forecast to completion (SAR 3,908,653.85 at the rate so far, against SAR 3,600,000.00). No ring reaches anyone else, or any report.
- **The project's confidence trend** on Run → Commitments, for the managers only.
- **Reports.** Six ready-made reports (weekly status, monthly, steering committee pack, sponsor summary, client progress and milestone closure) are composed from the project's data by code, with Deputy's words around the figures. Every figure opens its source. A figure edited by hand shows "Edited by hand" with the computed value beside it. Anything the report's audience does not see in the app is flagged, and Layla can approve only by ticking "Include these on purpose".
- **Files and links.** An approved report exports as PDF, Word or PowerPoint, each in English, Arabic or both side by side. The organisation's own Word and PowerPoint templates fill in place; a PDF carries the organisation's logo, colours and header. A live link shows the approved, frozen report to someone outside for 1 to 90 days, counts its opens and can be revoked. Signed-in readers see a live view of today's figures. When Layla marks a report sent, the app refuses to share budget figures or change requests with the team or observers.
- **Prepared on schedule.** A report row of the communication plan is prepared by the worker on its date, exactly once, without anyone opening the project. Readiness marks a report never sent as late from the next day.
- **History and custom reports.** Report → Reports keeps the drafts, the schedule and every report sent, with its recipients. A question in words, such as "What did we tell Qamar in March 2027?" or "Show delays by vendor this year", becomes a report from a fixed catalogue, run under the reader's own access; a question outside the catalogue is refused with the reason, and nothing groups by person.
- **Organisation settings** in the account menu, for owners and admins: report templates (checked, with their fields listed; PDF templates and unknown fields refused with the reason) and the organisation's logo.
- **Since you last looked**, on Today and as the sixth block of the sponsor's home: what changed since the person last cleared it, only what they may read, each line opening its item. A line clears once opened or with "Mark all as seen"; a visit alone clears nothing.

**What proves it works.**

- 2,836 unit, database and server tests pass on a fresh database, 581 more than at step 3b. Every type check and lint rule passes.
- In the browser, all 656 journeys and accessibility checks pass, among them the step's journeys C1 to C12 on the real screens. The 21 visual baselines match, two of them made again for this step after looking at each difference.
- Server tests read the status as Layla and as Omar on every working day from 10 to 24 March 2027 and always find the same; prepare each scheduled report exactly once as the date moves through March; and find no ring in any report or export, and nothing of another person's check-in, confidence or people prompts in anything the sponsor's home fetches.
- 336 screenshots (28 screens, three sizes, two languages, two appearances) were looked at: `design-review/phase-3c/review.md`.
- Two independent reviews, one of the code and one of the screens, raised 43 points. All are settled: 41 fixed, the code's with tests, and 2 settled within the design (`design-review/phase-3c/review.md`).
- The review of the code found four things that mattered, each fixed with a test that failed before the fix:
  - budget amounts could reach the team and observers through a report's status block;
  - the status could be edited by hand in a report, so a client's link could read "On track" while the rule said At risk;
  - Deputy's check let through a day and month that its cited lines did not hold;
  - "Since you last looked" stopped clearing beyond 200 lines.
- The review of the screens found eleven things that mattered, all fixed, among them ring names broken mid-word on the phone, cut chart labels, the sponsor's milestones below the fold on a phone, an approved report shown in amber, and Arabic verbs in the masculine for a woman.

**Honest limits.**

- Deputy's words behind these screens are hand-written test text until the Anthropic key arrives, as for the earlier steps.
- The forecast's two dates rest on stated assumptions, not on chances. Things can go worse than the pace so far, and the pace counts all work free to go ahead, critical or not.
- Work done is as honest as the progress the team records. Costs are entered up to the newest cost date, while work done runs to today.
- The forecast and cost reasons count from the first snapshot that recorded them; nothing before this step is known. On the demo that is the seeded snapshot of 09:00 on 10 March 2027.
- The status follows the records: a milestone marked done early, or a baseline saved again, moves it. Both reach the sponsor in "Since you last looked".
- The status is guaranteed by the server, not the database: the database proves a snapshot matches its evidence, but not which rule turned the evidence into a status.
- A PDF uses Almodeer's layout with the organisation's branding, never the organisation's own Word layout.
- The demo calendar holds no holidays, so the expected Eid al-Fitr period around 10 March 2027 counts as working days.
- Almodeer sends nothing: the project manager exports, copies or makes a live link, sends it, and marks it sent. Email comes in Phase 5.
- On the demo, comment threads show the real clock's time while the demo's day is pinned to 10 March 2027. In real use both are today.
- The template field `{{forecast.method}}` is left out of prepared reports, because a report stores no working calendar to word the method from.

**Decisions made while building**, under the owner's delegation and recorded in `architecture.md` section 3.9.1 and the design note:
- A question for the sponsor is asked from a decision's page: the co-manager prepares it, the project manager asks it, and from then it is frozen.
- The status is worked out by the server as a manager for every reader, so its evidence, budget totals included, stays with the managers even in the database.
- Any amount a report holds counts as budget figures when it is shared in the app, and change requests are kept from the team and observers like budget figures.
- The status, its "since" and the forecast's dates can never be edited by hand in a report.
- A custom-report question waits in a table only its asker reads until Deputy answers it, and a question naming no period is read as this year.
- "Since you last looked" shows the newest 200 lines and keeps them until all are opened.

## Step 3b report: spaces and registers (8 December 2026)

**What you can do now.**

- **Four spaces, one home for every page.** Today, Plan, Run and Report are the navigation on every screen size. Each space opens on one sentence that answers its question, at most three things, and "Show more". Every page has one home, and every old link still opens its page.
- **The project's registers, in Plan.** Risks and issues (the risk register and the RAID log are one record seen two ways), assumptions, dependencies, stakeholders, the responsibility matrix, the communication plan, quality checks, scope and benefits, changes, decisions, lessons, and the budget with its costs. Each opens on a plain list under its sentence, with its full table one tap away and one visual that answers first.
- **Drafted for you, confirmed by you.** Starting the registers composes the stakeholder rows, the empty responsibility matrix, the communication items and the quality checks by code. With Deputy on, Deputy also drafts risks, assumptions, dependencies and benefits, each naming its source. Nothing reaches the register until you or the co-manager confirms it. An entry that cites nothing, or holds a number or date found in none of its sources, is dropped, and the screen says how many were kept and dropped.
- **Drafts and proposed changes wait in one place.** Today counts the drafts to confirm and the entries past their date, for the managers only. "Drafts to confirm" leads straight to them: a register's drafts open that register, and Deputy's proposed changes are listed on Plan's home, each opening its sheet to apply or set aside. The Deputy panel lists the same things, register by register.
- **Gap checks.** Almodeer points out what a register lacks (a top risk with no owner, a stakeholder nobody informs, a dependency with no date, and the rest of section 7 of the design note). Identical checks are grouped, and dismissing one needs a reason, which comes back with the check if it returns.
- **A live risk register.** The owner of a risk records "Still likely" in one tap, and its review date moves to the next progress report.
- **Budget and costs.** The budget compares what is spent with the work done, in words: on the demo, "SAR 406,500.00 spent of SAR 3,600,000.00, for work worth SAR 374,400.00 by the budget." Costs import from finance's spreadsheet, Arabic digits and «ر.س» included; a row that matches no line is left out and shown. No cost names a person.
- **The scope guard and decisions.** A request outside scope becomes a change request, from request to signature. A decision keeps its options and their consequences, the choice and the reason, what happened since, what has changed since, and how it turned out. A slip ("will miss") opens a decision for the managers.
- **The Schedule answers first.** Plan → Schedule opens on its sentence, the timeline with today marked, and one note, before the table.
- **Exports.** Every register exports to Excel, Word and PDF, in English and Arabic, from the same "Export" button. "Only entries safe to share outside" is offered only where entries carry that choice.
- **The sponsor sees dated reasons only.** Omar, the sponsor, reads no one's check-in, no confidence level tied to a person, no slip decision and no draft, anywhere in the product.

**What proves it works.**

- 2,255 unit, database and server tests pass, 489 more than at the redesign. Every type check and lint rule passes.
- In the browser, 563 of the 565 journeys and accessibility checks passed in the final full run, among them the step's journeys S1 to S3 and R1 to R11. The 2 that did not were a line just added to a check, which read the Arabic number line of a change request too strictly; corrected, it passes in all four versions. The 21 visual baselines match, 17 of them made again for the pages this step changed.
- 276 screenshots (23 screens, three sizes, two languages, two appearances) were looked at: `design-review/phase-3b/review.md`.
- Two independent reviews, one of the code and one of the screens, raised 44 points. All are settled (below and in the review).
- The review of the code found five things that mattered, each fixed with a test that failed before the fix:
  - the sponsor could read a slip decision, which says that a named person's check-in said "will miss";
  - a task's history could show a team member or the sponsor drafts and decisions they may not read;
  - a decision's options could carry the titles of entries and reading issues to people who may not read them;
  - "Only entries safe to share outside" exported every row of the responsibility matrix and the quality checklist;
  - the rule that removes a check-in's own words from an issue missed words with an apostrophe or a hyphen.
- The review of the screens found twelve things that mattered, all fixed: Arabic detail lines that scrambled English names and dates, a late date shown by colour alone, the responsibility matrix running off the tablet, the phone's step track with no step names, cards inside cards on the phone, "Download" and "Export" for the same action, and the Schedule opening on a description instead of its answer, among them.

**Honest limits.**

- Deputy's drafts behind these screens are hand-written test text until the Anthropic key arrives, as for the earlier steps.
- The phone's 3 by 3 risk map folds the 5 by 5 scale, so a risk at "likely and major" and one at "almost certain and severe" share a cell.
- Work done is as honest as the progress the team records. A task left at 0% while it is worked on makes spending look ahead of the work.
- A budget line counts one Schedule task's progress. A line whose work is spread over several tasks has to be split, or it counts the wrong work.
- The ring on Today is kept on each device. A row emptied on the laptop shows on the phone's ring as gone, not as handled.
- Gap checks see only what is recorded. A risk nobody wrote down raises no check.
- Stakeholder quarters rest on the managers' and Deputy's judgement of influence and interest, which nothing in the contract can confirm.
- A team member who owns the relationship with a stakeholder does not see that stakeholder's row. They see the communication items they own.
- Dates filled from a task's planned start do not move when the task moves; the manager changes them.
- Nothing is drafted while nobody opens the project.
- Search still misses some Arabic broken plurals.
- On the phone and the tablet the Schedule opens its outline at today, as the approved recommendation UX-09 asks, so its sentence and timeline are one scroll up.
- Reports, the sponsor's home, health rings and the finish forecast are step 3c; meetings are 3d; minutes are 3e.

## The interface redesign report (7 December 2026)

The owner asked for the redesign on 7 December 2026: an Apple-like interface, very simple, every screen answering its question first, visuals rather than lists, phone first. It changes no feature: every page, action and permission is the same as before, for every role (`redesign.md`).

**What changed.**

- **One accent.** Almodeer orange marks the one main action on a screen and where you are, nothing else. Labels on orange are ink, because white on orange fails contrast. Chosen views and chips are neutral, raised, as the phone's own controls are.
- **The four spaces are the navigation.** Today, Plan, Run and Report, on every screen size: the sidebar on desktop, a labelled rail on the tablet, a tab bar on the phone. Every page is within two taps, and every old link still works.
- **Made for the phone.** After the owner's first look ("it looks like a web app scaled for a phone"), the phone follows the phone's own conventions: a large title that shrinks into a glass bar as you scroll, a back button that names where it returns, a tab bar with orange only on the chosen tab and Deputy as a round button beside it, a space's pages as a list to tap into, grouped lists instead of cards in cards, phone text sizes, and the page's main action in the bar. Nothing floats over the content.
- **Every screen answers first, with one visual**, drawn by one shared set of components so the same answer always looks the same:
  - Today: a ring of the things that need you today, and one card per thing with one button, the next step first. Under them, the work bar, the milestone track, the people who need you and the next thing coming; the rest is under "Show more", which remembers whether you left it open.
  - Plan's home: the milestone track with the contract date. Run's home: the work bar. Stages: the lifecycle track with each stage's readiness.
  - Tasks as cards (owner, due date, confidence), the board as columns of cards, the table one tap deeper. Commitments: the chain that holds the most up. Team: avatars by party with a workload ring for our side. Documents: a grid of thumbnails, each with its own state.
  - On the phone, the task opens as a full page.

**What proves it works.**

- 1,766 unit, database and server tests pass, 171 more than at step 3a. Every type check and lint rule passes.
- In the browser, 421 of the 422 journeys and accessibility checks passed in the final full run; the one that did not, a contrast check caught while a card was changing, passed all 12 times when run again. The 21 visual baselines are made again from the redesigned screens and match.
- 216 screenshots (18 screens, three sizes, two languages, two appearances) were looked at: `design-review/redesign/review.md`.
- One independent review of the whole redesign raised 29 points. It found no page or action lost for any role and nothing shown to a role that must not see it. 24 are fixed with tests, among them Arabic sentences that ran left to right, Today's badge and sentence giving two numbers, a tap on the work bar opening the wrong list, and a payment request that showed only after a reload; 5 judgement calls are settled by writing down what was built (`design-review/redesign/review.md`).
- The final runs found two more faults, now fixed with tests: "people to talk to" could be missing from Today until the list was read again, and a task waiting for several others named a different one on each visit.

**Honest limits.**

- Real system glass, continuous corners and the native tab bar come with the native iPhone app (store gate); the web draws glass and rounded corners.
- Visuals that need data not yet built come with their steps: health rings and the finish forecast (3c), budget (3b), sprint charts (3f), the archive (3h). On the demo, "next thing coming" is often empty until meetings arrive in step 3d.
- On tablet and desktop a space still opens on its first page; the homes are reachable and drawn, and pointing the sidebar at them is a small change left for step 3b with its registers.
- "What we committed to" stays in Run → Commitments until step 3b moves the contract's pages into Plan.

## Step 3a report: contract dates and money (7 December 2026)

**What you can do now.**

- **Every date the contract sets, in one place.** Commitments → Contract dates lists each date with where it comes from (the clause and its words, the Project plan, or the person who entered it), who owes it, and the day its reminder starts. Deputy's reading proposes the rules; code works out the dates; you or the co-manager confirm each rule before it reaches the calendar. Nothing is pre-selected that the contract does not say.
- **Contradictions stay in view.** When two clauses disagree, both dates are shown until the issue is settled, and the reminder starts from the earlier one.
- **Dates counted from the plan.** A date such as "ten working days before user acceptance testing starts" is tied to that task once. Moving the task moves the date.
- **Honest reminders.** A date on a non-working day is flagged, never moved. Dates that passed before a rule was confirmed are listed as earlier, without red. The Overview's Coming up shows each date from the day its reminder starts.
- **About the contract.** The client, the fee and VAT, each with its clause and the contract's own words. Almodeer lists every candidate it finds and you choose.
- **Delivery, acceptance and payment.** You record a milestone as delivered; the client's representative accepts it in Almodeer or lists its defects; the payment request it releases is composed from the fee and the clause, with both quotes. You approve it, download it in Word or PDF, in English or Arabic, send it from your own email and mark it sent. You can also prepare a request for an event, such as signature, by entering the day it happened and what happened. Counting a delivery as accepted because the client stayed silent is yours alone, with the clause cited and a date after the review ended.
- **Nothing leaves without approval.** Download, copy and "Mark as sent" are refused unless your latest approval matches the document exactly. The database works the amount out again at approval and refuses a mismatch.
- **What Deputy did** lists every Deputy job on the project, with no prompt, quote or contract text.

**What proves it works.**

- 1,595 unit, database and server tests pass, 24 more than at the merge, among them the tests written for each of the review's points. Every type check and lint rule passes.
- All 413 journeys and accessibility checks pass in the browser, and the 21 visual baselines match.
- The gate's eight checks (`living-plans.md` section 1.1) pass in the three contract journeys: J1 confirms About the contract and every date; J2 takes the solution design from delivery to a sent payment request for SAR 960,000.00, due on Saturday 24 April 2027 and flagged as not a working day; J3 checks who may do what.
- 156 screenshots (13 screens, three sizes, two languages, two appearances) were looked at one by one: `design-review/phase-3a/review.md`.
- The final independent review raised 28 points. 21 were real and are fixed, each with a test that failed before the fix; 6 were already settled by the merge with the UX pass; 1 was not a problem. The ones that mattered most:
  - code no longer records a payment method as if you had chosen it; when a percentage and an amount disagree, both are shown and approval waits for your choice;
  - approving a draft can no longer take in content changed in the same moment;
  - a request made from an event is titled with your note, not the contract's words, which some people may not read;
  - an open issue about one date no longer spreads to every date quoted from the same passage;
  - changing a review rule's length now moves the stored end of the review too;
  - one Arabic term each for "sent", "paid" and "defects listed", and an example in every date field.
- Invitations: only an owner or administrator raises someone's organisation role through an invitation, and a client or vendor representative is always invited as a guest. Database tests prove both.
- Found while checking the screens: adding a document could replace a title the person had just typed with the file's name, if the file took a moment to read. A typed title is now kept. The sheets that approve, download, cancel, reopen, mark sent or mark paid a document quote its title, so one named after your note still reads as a sentence.

**Honest limits.**

- Deputy's reading behind these screens is hand-written test text; the live reading waits on the Anthropic key, as for steps 1a, 1b and 2. Every date, amount and due date is worked out by code from facts you confirmed, never by Deputy.
- A payment request is not a tax invoice, and says so: the invoice comes from the customer's finance system.
- Almodeer sends nothing. You send the approved document from your own email, then mark it sent.
- Make the demo database again after this step (`pnpm db:setup --reset`): it adds database changes 0019 and 0020.

## Merging the three lines of work (report, 7 December 2026)

Three lines of work were built side by side: the audit fixes to the earlier phases, step 3a (contract dates and money) and the UX pass. They are now one. The audit fixes and step 3a were merged first and tested on their own, then the UX pass joined them.

**What the tests say.** On the merged code, every type check and lint rule passes, all 1,571 unit, database and server tests pass, and all 413 journeys and accessibility checks pass in the browser. The visual baselines were made again from the merged screens, after the differences were looked at one by one.

**Where the two sides met, and what was decided.**

- **Deleting tasks and undoing it.** The UX pass made deleting tasks one change that Undo takes back. Step 3a added deliveries and date rules that point at tasks. Undo now also puts back a milestone's delivery, and points each contract date rule back at the task it counted from. A milestone whose delivery led to a payment request cannot be deleted: the request is a record of that delivery. The project manager is told so in plain words.
- **The Overview.** The UX pass ranks the next step by delivery first (UX-10): the manager's own overdue contract milestone comes before setup work and before the contract's dates. So in the demo, Layla's next step is "Solution design accepted is yours and is 3 days past its due date." The contract's dates to set, the documents to approve and the deliveries waiting for the client's answer are now rows in "Waiting for your decision". The Overview's badge in the navigation counts the same rows, so the two always agree.
- **The schedule.** Both sides had built the same button to bring a schedule's milestones up to date. The UX pass's words stay ("Use the plan's dates"); the other set of words was removed.
- **Words.** Step 3a's new Arabic buttons now use verbal nouns, and its lines about people no longer assume anyone's gender, as the glossary asks. An English title inside an Arabic sentence is marked once to keep its own direction, not twice.
- **Database changes.** The UX pass's changes to the database are numbered 0015 to 0018, after step 3a's 0013, so none share a number.
- **Accessibility.** One fault came out of the merge: the items in Deputy's "Waiting for you" list were not the list's own items for a screen reader. Fixed.
- **Tests.** Several journeys were written before UX-10 and expected setup work as the next step. They now take the setup work from its own page or from "Waiting for your decision". Two temporary screenshot tests left in the UX pass were removed.

**Honest limits.**

- The step 3a gate is not passed. The final review's 28 points come next: 8 confirmed so far, 1 not a problem, 19 still to check.
- The desktop visuals group of the UX pass still needs its own screenshot review.
- The demo database must be made again after this merge (`pnpm db:setup --reset`): the audit fixes changed an earlier database change (0008), and a database that already ran the old one keeps it.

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
- **The Commitments page** is two short lists, whom you wait for and who waits for you, with every commitment in one table behind them (E182). Client and vendor representatives see only the commitments between their side and ours, and check in on their own.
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
- Add someone to the project, and invite them if they will sign in. What they then see depends on their role: a client representative sees only what is shared with the client; a vendor representative sees only what is shared with their company.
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
- Phase 3, step 3a, contract dates and money: built, tested and its gate passed (Step 3a report, `living-plans.md`, `design-review/phase-3a/`).
- The interface redesign: built, tested and its gate passed (redesign report, `redesign.md`, `design-review/redesign/`).
- Phase 3, step 3b, spaces and registers: built, tested and its gate passed (Step 3b report, `spaces-and-registers.md`, `design-review/phase-3b/`).
- Phase 3, step 3c, reports and the sponsor: built, tested and its gate passed (Step 3c report, `reports-and-sponsor.md`, `design-review/phase-3c/`).
- Phase 3, step 3f-a, new projects and work in sprints: built, tested and its gate passed (Step 3f-a report, `delivery-and-agile.md`, `design-review/phase-3f-a/`).
- Phase 3, step 3f-b, the Jira import, continuous flow and converting: built, tested and its gate passed (Step 3f-b report, `delivery-and-agile.md`, `design-review/phase-3f-b/`).
- Phase 3, step 3h-a, the archive: built, tested and its gate passed (Step 3h-a report, `knowledge-and-archive.md`, `design-review/phase-3h-a/`).
- Phase 3, step 3h-b, knowledge and Ask: built, tested and its gate passed; Ask's answers are hand-written until the Anthropic key arrives (Step 3h-b report, `knowledge-and-archive.md`, `design-review/phase-3h-b/`).
- Phase 4, step 4a, what could happen (the forecast's chances, actual dates, the outside view and "What if…"): built, tested and its gate passed (Step 4a report, `foresight.md`, `design-review/phase-4a/`).
- Phase 4, step 4b, what we might miss (the rehearsal room, Not heard yet and the private review): built, tested and its gate passed; Deputy's ways and suggested habits are hand-written until the Anthropic key arrives (Step 4b report, `foresight.md`, `design-review/phase-4b/`).
- Phase 5, step 5a, the closure pack: built, tested and its gate passed; the letter's Deputy sentences are hand-written until the Anthropic key arrives (Step 5a report, `closure-and-portfolio.md`, `design-review/phase-5a/`).
- Phase 5, step 5b, benefits after go-live: built, tested and its gate passed (Step 5b report, `closure-and-portfolio.md`, `design-review/phase-5b/`).
- Phase 5, step 5c, the portfolio, with a finished project read as finished on every screen: built, tested and its gate passed (Step 5c report, `closure-and-portfolio.md`, `design-review/phase-5c/`).

## In progress

Phase 3, living plans: step 3a (contract dates and money), the interface redesign, step 3b (spaces and registers), step 3c (reports and the sponsor), step 3f (new projects, work in sprints, the Jira import, continuous flow and converting) and step 3h (knowledge and archive) have passed their gates, and so have Phase 4 (foresight), in its two parts 4a and 4b, and Phase 5's project-management parts (designed in `closure-and-portfolio.md`), in its three parts 5a the closure pack, 5b benefits after go-live and 5c the portfolio, with the three questions in `prd.md` section 2.6 taken as recommended. By the owner's build order of 13 December 2026, one Today across a person's projects is next and is being built (designed in `one-today.md`: Today gains the scope "All my projects" for anyone with a role on two or more projects, with every project's lines in one list and their projects worst first; decisions E132 to E143 and two questions for you in `prd.md` section 2.7), then 3g (conversation), and last 3d and 3e (meetings and minutes) with the Microsoft work (Teams, Outlook and email). The gates of Phases 1a, 1b and 2, and the live runs of the Ask, rehearsal, habit and handover evaluations, wait on the Anthropic key; the store gate waits on the owner's accounts.

**Step 3g-a, the project conversation, has its server side built and tested; its screens are not built yet, and its gate is not passed.** How it holds the volume it was designed for was measured four times (`conversation.md` section 13.6), each time for five minutes, with 50,000 messages in one channel, 200 open browsers and 5 messages a second, on a machine with four processors that other builds were using. In the third run it met every number, the second one barely; in the fourth it missed the first two:

| At the 95th percentile | To meet | First run | Second run | Third run | Fourth run |
|---|---|---|---|---|---|
| Opening the channel, while they write | 200 ms | 316 ms | 274 ms | 185 ms | 283 ms |
| A message reaching another browser | 1,000 ms | 1,800 ms | 1,400 ms | 949 ms | 1,381 ms |
| Searching the channel, while they write | 500 ms | – | 229 ms | 224 ms | 275 ms |

One thing remains before that part of the gate is called done: the first two times are still to be confirmed on a machine with nothing else to do. The fourth run began on a quiet machine, but its load rose from 1.65 to 19.5 on four processors before it ended. The server's memory, which stood at 1,045 MB after the third run, has been looked at and is not a leak: what was in use came to 197 MB with the 200 browsers open and 189 MB once they had left.

**What a card of Deputy's holds was made much simpler on 22 December 2026.** Three independent checks each found another way for a colleague's words, or news told in plain words, to stand on a card that did not show where they came from. So the way of doing it was replaced and not mended again (`conversation.md` sections 6 and 12.2). What is true now:
- **A card holds the sentence that was said,** who said it, and what it answers or the reason that was given. It has a short title only when every word of that title is in the sentence; otherwise the card says the sentence itself. Deputy's own reason is not kept. A test makes answers of every kind out of other people's messages and finds none of their words on a card, in a record, in the database or in what the sponsor reads.
- **Nobody records a day they have not read:** the button says it, "Add to the plan, due Thursday 11 March". A card that lacks a short title, a day or a reason opens the sheet instead.
- **A later word of the same person** ("Sorry, make that Sunday") takes the day off when it can be about nothing else, and is shown beside the day when it may be. Anything else they say moves nothing.
- **A sentence that is on record is not suggested again,** whatever the record was called.
- **The task a sentence names is part of it.** "I will finish [this task]" and the same of another are two promises. If the message is edited to name another task, a card that waits goes, and what was recorded still shows the task it was made from.
- **One card that cannot be saved costs no other,** and Deputy is never asked about the same messages without end.

Its limits, in plain words:
- **Most cards show a sentence and not a title.** With the hand-written answers of the evaluation, 6 of 11 cards in English and 10 of 11 in Arabic. Whoever records it shortens it.
- **Some ways of taking a day back are missed,** such as "Let's say next week." or «خلها الأسبوع الجاي.» in a later message. The words the day came from stand beside it for that reason.
- **The same promise made in two messages can give two cards,** and two promises in one sentence give one. So do two sentences that differ only in a risk or another record whose name Deputy is not told. A message with two promises that a manager recorded by hand is suggested again for both.
- **How a live model fares is not known** until a run with the key: the evaluation's answers are written by hand. Deputy is still asked for a reason that nobody reads, until the task is next recorded.

The owner's additions are designed in `prd.md` version 2 and in the design notes for the steps after 3a: `spaces-and-registers.md` (3b), `reports-and-sponsor.md` (3c), `meetings-and-minutes.md` (3d and 3e) and `speech-evaluation.md` (3e). The second half of Phase 3 that `living-plans.md` first planned is folded into steps 3b to 3e, so nothing is built twice; each of its sections that moved now opens with a line naming the step and the section that replaces it. Each note also lists the honest limits that its step's report here will state once the step is built (`living-plans.md` section 16, `spaces-and-registers.md` section 19, `reports-and-sponsor.md` section 19.1 and `meetings-and-minutes.md` section 17).

## Open decisions for the owner

| # | Question | My recommendation | Until decided |
|---|---|---|---|
| 1 | On iPhone, the brief puts Deputy as a centre button in the tab bar. Apple's system tab bar (the one with real Liquid Glass) cannot hold a centre action | **Decided under the owner's delegation, 7 December 2026**, after the owner found the phone looked like a web page: Deputy is a separate round glass button at the trailing end of the tab bar, on every platform, where the phone places its own separate search button (`design-system.md` 8.3, `redesign.md` section 4). The four spaces are the bar's four tabs. The cost stands: the native tabs are rebuilt if a person's role changes while they are showing, and from step 3d an invited observer's Run tab waits for the next time the tabs are built | Built with the redesign |
| 2 | Brand colour uses that fail contrast (`design-system.md` 3.3) and are not yet decided | Use the proposed shade for each failing use only: link text #0066CC on light grounds, red text #FF6961 in dark, green text #167A39 / #30D158, an amber stone edge #9A6700, and muted text #636366 in light appearance. Version 2 widened that last use: graphite (#6E6E73) on the lit canvas measures 3.89:1, so all muted text in light appearance uses #636366. The owner approved the light red text #C42532 and the bar orange #B33C0D on 7 December 2026 (below) | The proposed shades are used |
| 3 | The brief lists glass, blur, gradients and shadow as decoration among the things not to do; the owner's redesign request asks for a frosted-glass look | Glass only on what floats, content always solid, every text colour measured over the worst point beneath it with the build failing below 4.5:1, and solid fallbacks under Reduce Transparency and Increase Contrast (`design-system.md` 2.1 and 6.2) | The owner asked for liquid glass on 22 December 2026, and it is built so |
| 4 | The Phase 1a evaluation thresholds (Phase 1a report above) | Agree them as proposed; revisit after the first live run if a measure is far above or below | The proposed values are used |
| 5 | Should the sponsor see the finish forecast's chances (Phase 4; `foresight.md` section 19)? | **Yes**, the same sentence the managers read, in the sponsor's words, with how it is worked out one tap away: it is worked out by code with its basis shown, and it never changes the status rule | Built as recommended: the sponsor reads the chances under the status on their home |

## Decisions made, and why

| Decision | Why |
|---|---|
| **Liquid glass for whatever floats (asked for by the owner, 22 December 2026)** | One part and one recipe make it (`design-system.md` 6.2): the system's own on iPhone, iPad and Mac, and our own on the web. Pages, tables, documents and drawings stay solid, so it never comes between a person and what they read. Because anything may pass beneath a pane, words on it have stronger colours than on a page; the orange approved for the phone's bars, #B33C0D, becomes #8F2F08 in a panel and #772606 in the bars, which are thinner than the bars it was measured on. The bend at the edge is left out under panels, where it can't be seen and drawing it took frames from a page that scrolls beside one |
| **Two shades approved by the owner (7 December 2026):** red text on light grounds #C42532, and orange text and icons on the phone's glass bars #B33C0D in light appearance | Each is the nearest shade to the brand colour that passes 4.5:1 where the brand colour does not: the brand red measured 4.39:1 on a grey panel, and brand orange falls under 4.5:1 over the bar's glass when a dark card scrolls beneath it. The fills of buttons and stones keep the brand colours (`design-system.md` 3.3) |
| **One Expo app** (SDK 58) for web, iOS and Android | The owner asked for one app. SDK 58 gives the real system glass on iOS (native tabs, glass headers, `GlassView`, the system sheet) and SwiftUI glass morphing through Expo UI, so the brief's iOS standard is reachable without a separate SwiftUI app. This is confirmed on a device at the store release gate; if morphing or gestures fall short there, I will say so and recommend a native SwiftUI iOS app, as the brief asks |
| **Desktop web first** | Owner decision 11. Phone layouts are designed in Phase 0 for the web; native-only features (scan, share-in, voice, widgets, actionable notifications) come at the store release gate after Phase 2 |
| **Web build as a single-page app** served by our own server, not Expo's server rendering or API routes | Almodeer is a signed-in tool, so server rendering brings little; Expo API routes are still beta and bundle into one file that cannot use native packages. Our API is a separate Hono service the app and the phones share |
| **Our own offline layer** (persisted query cache plus an outbox), not PowerSync or Zero | Expo's own guide calls local-first tooling early. PowerSync's web support is beta; Zero brings its own permission model, which would duplicate the database's row-level security. An outbox with idempotency keys and version checks is small, testable and keeps the database as the one place permissions live |
| **Better Auth for sign-in only**; organisations, memberships, invitations and project roles in our own tables | Our roles are organisation-level and project-level, guests represent a party, and every one of these rows must be under our row-level security policies. Better Auth's organisation plugin models only organisation roles in its own tables |
| **Development sign-in** works only when `NODE_ENV` is `development` or `test` and `ALMODEER_DEV_SIGNIN=1`. The server's entry sets an unset `NODE_ENV` to production before any library loads, so the server's own checks, Better Auth and tRPC (no stack traces in error responses) all agree; `pnpm dev:server` runs in development. The server refuses to start in production with dev sign-in, `ALMODEER_TODAY` or `AI_FIXTURES` set. The database scripts `pnpm db:setup` and `pnpm db:seed` are development tools run by hand, and refuse only an explicit `NODE_ENV=production` | Lets tests and local work sign in without real Google or Microsoft accounts, with no way to switch it on in production, even if someone forgets to set `NODE_ENV` |
| **Phase 1 split** into 1a (contract to facts) and 1b (facts to plan) | Extraction with provable citations is the riskiest part; it is gated on its own before any plan is drafted from it |
| **First plan set in 1b**: charter, scope statement, schedule (renamed "Schedule baseline" from step 3b, E22), stakeholder register, responsibility matrix, risk register, communication plan | These carry the most value from the contract. The other plans are added only when they can be made as good |
| **Citations verified by code**, not Claude's citation feature | The citation feature cannot be combined with structured outputs; our verifier checks every quote word for word (`architecture.md` 5.2) |
| **Icons: Phosphor everywhere**, including native tab icons | One family, under the MIT licence, as its licence file says (`apps/app/node_modules/phosphor-react-native/LICENSE`, checked on 7 December 2026), and no Apple artwork in the product |
| **Type:** system font for Latin text on every platform; IBM Plex Sans Arabic on web and Android, SF Arabic on Apple platforms; Inter for display moments | The brief asks for each platform's native face; the owner asked to keep the brand fonts, which are used for Arabic and display. Fonts are bundled, not loaded from a CDN |
| **Phase 3 before the store gate** (owner, 6 December 2026) | The store gate needs native builds, devices and store accounts. From the cloud session, Google's Android downloads and Expo's build service are blocked and there is no emulator, so the native work could be written but not built or run. Phase 3 can be built and tested end to end here |
| **Hosting recommendation:** one container on AWS in the region nearest the first customer, PostgreSQL on RDS, S3 with KMS | Portable pieces only (`architecture.md` 10). Owner answer 12 asked me to recommend |
| **Phase 3 in five steps**, 3a to 3e, holding the owner's additions of 6 December | The additions belong with the living plans. The second half of Phase 3 first planned in `living-plans.md` (decisions, the scope guard, reports and minutes from the communication plan, project memory) is spread over steps 3b to 3e, so nothing is built twice (`prd.md` section 7) |
| **Engineering decisions E1 to E40**, made under the owner's delegation | The owner left the questions the additions raised to engineering on 6 December. Each is listed in the next section and written in full in `prd.md` section 2.2, under the same numbers |

## Decisions made under the owner's delegation (6 December 2026)

On 6 December 2026 the owner sent six additions to the brief. Engineering answered with where each one fits, what it changes and ten questions, each with a recommended answer. The owner replied:

> "Its just suggestions, you are the expert, do what you see fit , and what you see best"

So the recommended answers became decisions made by engineering under that delegation. They are not owner decisions, and the owner can change any of them. Each is written in full in `prd.md` section 2.2, under the same number and title.

| # | Decision | In one sentence |
|---|---|---|
| E1 | The PM's home | The project manager lands on Today, and the Schedule (once called the Project plan) is one tap away inside Plan. |
| E2 | Phone first or desktop first | Desktop web stays the daily reference, and every phone and tablet layout is built in the same step, so nothing is desktop-only. |
| E3 | Microsoft 365 and Teams | Calendars and Teams meetings move forward from Phase 5 to step 3d, built against a stand-in until the customer's Microsoft 365 is ready, while email and chat stay in Phase 5. |
| E4 | Audio for the speech evaluation | The deciding test uses about two hours of the customer's own mock meetings, with every speaker's written agreement, and until then public recordings only show that the tools work. |
| E5 | Speech services to compare | Microsoft Azure AI Speech, Teams' own transcript, Speechmatics, ElevenLabs and Google Cloud Speech-to-Text are compared, on accounts the owner opens with a cap in the tens of US dollars on each. |
| E6 | Where data is processed and stored | Stored data stays in the UAE, speech processed in the Gulf is preferred when quality is comparable, and training on customer audio is switched off with every service before any real audio is sent. |
| E7 | Who the sponsor is | The sponsor works in the project manager's own organisation, and the client's sponsor gets approved reports only. |
| E8 | What "budget" means | The internal cost budget, by line or by role and never by person, with work done taken from the schedule's progress. |
| E9 | How the status changes | A written rule, shown on both the project manager's and the sponsor's screens, changes the status at once on a dated fact and on a softer signal only once it has held, and Today warns the project manager first. |
| E10 | Other roles | Everyone gets the same four spaces showing only what they may see, and the sponsor role gets its own home. |
| E11 | Arabic names | Today «اليوم», Plan «الخطة», Run «التنفيذ» and Report «التقارير», and the page once called Project plan becomes Schedule «الجدول الزمني». |
| E12 | Charts | One chart set drawn by our own code, so a chart looks the same in the app and in every exported report. |
| E13 | How the agent joins a meeting | Teams' own transcript and recording are read after the meeting, and our Teams app in the meeting chat is the visible, named presence that the organiser can remove. |
| E14 | Arabic in Teams | Teams transcribes only Saudi and UAE Arabic, so Levantine or mixed meetings go through the speech service that wins the test. |
| E15 | Live report link | People outside the organisation see only the approved report, frozen, through a link that expires, and signed-in readers inside, other than observers, may open a live view. |
| E16 | Report templates | Almodeer fills the organisation's own Word and PowerPoint templates, and does not accept PDF templates. |
| E17 | Recording consent | Not built, at the owner's direction: it is a pre-launch item, and the data has room for it. |
| E18 | Pages that belong to two spaces | The same records show what was committed in Plan and how it is going in Run. |
| E19 | Custom reports in words | A request in words becomes a checked question over a fixed list of measures, answered under the reader's own access and never as a free-form database query. |
| E20 | Principle 2 | Narrowed, not dropped: only live figures worked out by code, and meeting invitations the proposer confirms, reach the sponsor without the project manager's approval. |
| E21 | Vocabulary | The interface keeps "Commitments" where the additions say "promises". |

**Changed or added on 7 December 2026.** Writing the design documents showed that five answers could not stand as first worded, and settled more questions under the same delegation. An earlier wording of who sees the health rings was also withdrawn (E30).

| # | Decision | In one sentence |
|---|---|---|
| E4, changed | Audio for the speech evaluation | The first answer did not say where the mock meetings are held; they are now held as Teams meetings in the customer's own Microsoft 365, so that Teams' own transcript is scored on the same audio as the other services before one is recommended, and recording them waits until the customer's Microsoft 365 is ready. |
| E13, corrected | How the agent joins a meeting | The first answer said Teams shows its own recording notice; the research does not show that, so what notice Teams shows, and any notice the customer's policies require, is asked of the customer. |
| E15, corrected | Live report link | The first answer called the outside reader's link signed; nothing signs it, because it is a random token stored only as its hash, with an expiry, so no document calls it signed. It also gave a live view to every signed-in reader inside; observers read the frozen copy, because they read no Schedule, register entry or budget, so a view recomposed under their access would hold almost nothing. |
| E16, changed | Report templates | PDFs were to be made from the filled Word file, which needs a document-rendering engine that is not in the stack, so a PDF now uses Almodeer's own layout with the template's logo and colours, and the text of its header and footer. |
| E17's note, corrected | Recording consent | The first note said voice recordings are personal data under Saudi and Jordanian law; the research does not cover what the law asks, so the note names no law and a lawyer reads it before the first real recording outside the test group. |
| E22 | The Phase 1b plan called "Schedule" | Renamed "Schedule baseline" «خط الأساس للجدول الزمني», so that "Schedule" names only the page in Plan. |
| E23 | The Delivering stage in Arabic | «التسليم», because «التنفيذ» now names the Run space. |
| E24 | How long a reason must hold before the status changes | 5 working days for confidence, and 10 working days for the finish and cost forecasts. Until a project has had a status, it says "No status yet" while such a reason builds up (E185). |
| E25 | When the finish forecast gives a date | Only once work has run for 20 working days and the plan expects 5% of the work done by today, and never below a pace of 0.2. |
| E26 | When the cost forecast gives a figure | Only once work done reaches 5% of the budget. |
| E27 | How reports are prepared on schedule | A sweep every 15 minutes that prepares only what is due today in each project's own time. |
| E28 | How long a report link lives | 1 to 90 days, chosen for each link, 30 by default. |
| E29 | How far "Since you last looked" reaches | 30 days and 200 lines, and the list says where it stops. |
| E30 | Who sees the health rings | The project manager and co-manager only, on Report → Health and their Report home, never on the sponsor's home or What the sponsor sees, and in no report or export, because some of the checks count data only the managers read. An earlier wording that also put the rings on the sponsor's home is withdrawn. |
| E31 | What is not drafted from the contract | Stakeholder assessments and the ratings of people on our own side are never drafted, because they are judgements about people; the budget is typed in or imported; the change and decision logs fill as requests and decisions happen. |
| E32 | When the sponsor stops reading confidence | From step 3b, when the sponsor first sees the four spaces: row-level security keeps other people's check-ins and confidence, people prompts and the private review from them, `sponsor.test.ts` proves it in step 3b and again for the sponsor's home in step 3c, and until step 3b ships the sponsor reads check-ins as Phase 2 designed. UX-12's list for the sponsor changes to match at the step 3b merge. |
| E33 | Who can propose a meeting | Everyone on the project except observers, who answer the times offered when they are invited. |
| E34 | Whose calendars are read | Only those of invitees in the proposer's own party; everyone else answers by tapping, so no one asks another organisation's server about its people. |
| E35 | Who gets an attendee brief | Each attendee with an account, with the decisions needed only for those who may read decisions; someone with no account gets the purpose in their invitation and nothing more. |
| E36 | Booking without a connected calendar | The proposer still gets three times, from working patterns and answers, then books the agreed time in their own calendar and records it; Almodeer creates no event. |
| E37 | Who reads the stakeholder register | The managers and the sponsor only: team members read no stakeholder row, because even without the ratings the notes on how to handle a named person are sensitive, and the communication items they own or are named in already tell them whom to tell what. |
| E38 | Who receives approved minutes in the app | Each attendee, whatever their role, because they were there; anyone else only as the rule for sharing reports allows, and a risk reaches a party outside the organisation only when the project manager includes it on purpose. |
| E39 | Who sees the project's confidence trend | The project manager and co-manager only, on Run → Commitments: shown to the whole team, a few honest answers would become a falling line that, in a small team, points to whoever said at risk that week, so a team member sees each commitment's own trend instead, and client and vendor representatives, observers and the sponsor cannot read every check-in it counts. |
| E40 | Teams' own recording and transcript after the minutes are approved | They stay in the organiser's OneDrive under the tenant's own expiry, 120 days by default, while Almodeer deletes its own copy of the audio at approval unless the organisation keeps audio: Almodeer's permissions only read Teams' files, so deleting them would mean asking for more than the narrowest set, and how long they are kept is already the organisation's own setting in its own tenant. |

## Known gaps and what they need

| Gap | Needed from | When |
|---|---|---|
| Anthropic API key and model for live AI calls and recording the evaluation set | Owner: add `ANTHROPIC_API_KEY` in this environment's settings ("ProjectManagement") as a network secret for `api.anthropic.com`, and as the GitHub repository secret `ANTHROPIC_API_KEY` for the nightly run. Set `AI_MODEL` to the model id in the same two places (an environment variable, and a GitHub repository variable): the code names no model | Now: the Phase 1a, 1b and 2 gates wait on it |
| Google and Microsoft OAuth client IDs and secrets to test real sign-in. Invitations open only on an address the sign-in confirmed (`packages/db/migrations/0007_invitations.sql`). What follows is how the sign-in library behaves, read in its own code, not in Microsoft's documentation. In Better Auth 1.7.29, the version the server pins (`@better-auth/core` 1.7.29, `src/social-providers/microsoft-entra-id.ts`, read on 7 December 2026), a Microsoft sign-in confirms its address only when the ID token's `email_verified` is true or, if the token has no `email_verified`, when the token lists the address in `verified_primary_email` or `verified_secondary_email`. A comment in that file says `email_verified` must be asked for as an optional claim in the app registration, so the Entra app registration asks for it. Which of these claims Entra sends, asked or not, is not confirmed from Microsoft's own documentation; it is checked when real Microsoft sign-in is first tested | Owner (Google Cloud console, Microsoft Entra) | Before the first deployment; development sign-in covers tests until then |
| Apple Developer Program and Google Play accounts | Owner | Store release gate |
| An iPhone or iOS simulator to verify glass, morphing and gestures | Expo cloud builds plus the owner's device | Store release gate |
| Right-to-left layout on iOS and Android, and settings kept between launches there. Today native layouts stay left to right, and the language, organisation and project a person picks are kept only while the app runs (the web keeps them). Needs a native key-value store and the I18nManager direction switch with a reload, checked on a device | Native builds and a device | Store release gate |
| Exact wording of the six PMBOK principles | A copy of the guide | Before any principle is quoted (none is quoted today) |
| Manual screen reader passes (VoiceOver on macOS and iOS, NVDA on Windows) to add to the automated axe checks | A Mac and a Windows machine; I can script VoiceOver on a Mac attached to this session | Phase 0 report |

## Agreed, and built once the new look is live

Two things a person needs on pages that have no way to do them yet. Each takes a function in the database and a migration, so neither is part of the new look (agreed on 31 December 2026).

| What | Where it is missing | Who may do it | What it takes |
|---|---|---|---|
| **Name a project manager** for a project that has none | The portfolio says that such a project waits for a project manager, and nobody can name one: only a project's own managers add its people | The organisation's owner and administrators, and only while the project has no project manager. They choose a member of the organisation, never a guest of the client or a supplier. Nothing changes for a project that has one | A function that checks who asks and that the place is empty, and records who named whom and when; the person named is told on Today |
| **Say when the first report is due** to a client who has none yet | A guest's Report page says that no report has been shared, and not when to expect one | The people of the party that the report is for, and nobody else outside. They read a day, never the rule, its clause or another party's reports | A function that gives a signed-in guest the next day from the rules that a manager has confirmed for reports to that guest's own party; today only managers read those rules |

## What needs the owner or the customer

The additions need eleven things from outside engineering. Until they arrive, everything is built and tested with stand-ins we write ourselves, clearly labelled. What each one unlocks is in the last column. The speech evaluation lists its own in more detail, with what each is needed for (`speech-evaluation.md` section 2).

| What is needed | From whom | By when | What it unlocks |
|---|---|---|---|
| **The customer's Microsoft 365.** Access to the customer's own Microsoft 365 and one of their IT administrators. The administrator registers Almodeer, gives the approval Microsoft asks of an administrator before an app may read meeting transcripts and recordings, sets the meeting policy so meetings can be transcribed and recorded, and checks the Teams settings that let apps read transcripts and name the speakers. They also tell us which of the customer's Microsoft 365 plans include meeting transcription, whether the customer's policy for custom Teams apps lets organisers add our Teams app to a meeting, and what notice their own policies require when a meeting is recorded. | The customer, arranged by the owner | Before the first test with real calendars (step 3d) and real Teams meetings (step 3e), and before the mock meetings for the speech evaluation are recorded (step 3e), because they are held as Teams meetings in the customer's tenant | Booking meetings in real calendars, minutes drafted from real Teams meetings, and scoring Teams' own transcript on the same audio as the other services before a speech service is recommended (`speech-evaluation.md` section 3.5) |
| **The customer's public holidays, entered in each project's calendar.** Holidays count only once they are entered, and the demo enters none, so its days around the expected Eid al-Fitr period count as working days. | The customer: their project managers enter them | Before live use | Dates, reminders, the status rule's working days and the meeting times offered all leaving out the customer's holidays |
| **A written agreement to copy transcripts.** Teams keeps the transcripts and recordings of non-channel meetings in the organiser's OneDrive, where they expire after 120 days unless the customer's administrators change the expiry. Almodeer keeps its own copy of the transcript text so minutes keep their link to what was said. The customer agrees to that copy in writing, and says how long Almodeer may keep it. | The customer | Before the first real transcript is fetched (step 3e) | Minutes from Teams meetings that can still be checked months later |
| **A consent form for the mock meetings, checked by a lawyer.** In Arabic and English. It covers being recorded, sending the audio to the speech services being tested (each named, with where it processes), using it only for the test and to train nothing, deleting it when the results are written unless the speaker agrees to keep it, and deleting it on request. It also says that Teams keeps its own recording and transcript of each meeting in the organiser's OneDrive, in the customer's Microsoft 365, where Almodeer cannot delete them, and that the customer deletes them when the results are written or on request; any left expire under the customer's own settings, after 120 days by default (`speech-evaluation.md` sections 5.4 and 5.5). | The owner, drafting it with the customer | Before the mock meetings are recorded (step 3e) | Recording the mock meetings |
| **About two hours of mock meetings, recorded.** Meetings held as Teams meetings in the customer's own Microsoft 365, so that Teams' own transcript is scored on them, and run the way the customer's real ones are: Gulf and Levantine Arabic with English mixed in, three to six people, on laptop and phone microphones. Every speaker signs the consent form above before anything is recorded. The customer also gives the list of names and terms used in them, so each service can be scored on names and terms. | The customer, with the owner | Before the speech services are compared (step 3e) | Choosing the speech service on the customer's own kind of meetings |
| **A budget for writing down by hand what was said.** Two people transcribe each part of the mock meetings separately, and a third settles every difference, so each service's transcript can be scored against it. The research expects this, with recording the meetings, to cost more than the services themselves. | The owner | Before the speech services are compared on the mock meetings (step 3e) | Every score on the customer's meetings |
| **The customer's answer on where audio may be processed:** the UAE only, the Gulf, or the EU too. The research notes that this alone rules out most services. | The customer, through the owner | Before any of the customer's audio is sent to a speech service (step 3e) | Knowing which services may be tried, and in which region |
| **Pass marks, signed off before any result is seen.** The owner sets how good word accuracy, names and terms, and telling speakers apart must be, before any service is run on any set, so no result can shape the marks. Until they are recorded, the test harness runs only our stand-in service. | The owner | Before any real speech service is run, the public test sets included (step 3e) | Running the speech services at all |
| **Accounts with the speech services.** Microsoft Azure AI Speech, Speechmatics, ElevenLabs and Google Cloud Speech-to-Text, each with a spending cap in the tens of US dollars. Teams' own transcript needs no separate speech account; whether the customer's Microsoft 365 plans include transcription is not confirmed and is asked of the customer's IT administrator (`research/teams-and-calendars.md` section 3 and open question 1). Training on the audio is switched off with each service, and confirmed in writing, before any audio is sent. The research expects the services' charges for the whole test to come to tens of dollars; recording the meetings and writing the transcripts by hand cost more. | The owner | Before the speech services are compared (step 3e) | The comparison itself |
| **A lawyer's check of the public test sets' licences.** Two public sets of Arabic recordings, Common Voice and FLEURS, test that our harness works end to end. The research reads their licences as allowing a company's evaluation and advises asking a lawyer first. They are downloaded only after that check. | The owner | Before step 3e's run on the public sets | Proving the harness end to end on real Arabic speech |
| **A lawyer's reading of recording consent.** Almodeer does not ask people for consent before recording, at the owner's direction. Before the first real meeting is recorded outside the test group, a lawyer reads what consent and notice are needed where the meetings are held. Their answer decides whether consent must be built before launch. | The owner | Before the first real recording outside the test group | Recording real meetings |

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
