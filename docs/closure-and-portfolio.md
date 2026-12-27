# Closure, benefits and the portfolio (Phase 5's project-management parts)

`docs/prd.md` section 7 sets Phase 5 and its "Done when". This note designs the parts of it that serve a project manager, which the owner's build order of 13 December 2026 puts next (`docs/prd.md` section 2.5, item 4): **the closure pack** (handover and acceptance), **measuring benefits after go-live**, and **the full portfolio view** for the PMO. Phase 5's integrations (email, chat, Google Workspace calendar), the Microsoft block (steps 3d and 3e, Teams, Outlook), Deputy's authority setting and the store release are not in it (section 13). Section 18 lists what this note decided where the brief, the additions and earlier notes left it open, as E108 to E131; `docs/prd.md` section 2.2 records each of them.

Steps 3a to 3c, 3f, 3h and Phase 4 are built. In a project manager's words, and a PMO's, this step answers four questions:
- **"What does the client get when we close, and have they accepted it?"** One pack, picked from the project's archive, that says what was delivered and accepted, hands over the files, lists what is still open, and asks the client to sign. Nothing in it reaches the client until the project manager approves it, and the client's answer is kept.
- **"Did the project deliver what it was for?"** After go-live, each benefit is measured from values people record or import, each with its date and who recorded it, against its starting value and its target, and "too early to say" is said in words while the values are few. It goes on after the project is archived.
- **"Which of our projects need attention, and will they finish on time?"** For the PMO, every project worst first, with its status, its likely finish against its contract date, and the counts and health of its commitments, register entries and open decisions, never anything private and never a ranking of people.
- **"Across the organisation, which benefits are landing?"** For the PMO, the benefits of every project, the archived ones included, as counts.

The tables, functions and privacy rules are in `docs/architecture.md` section 3.17, and this note follows them. The visuals are drawn as `docs/design-system.md` section 14 sets.

It reuses, without building again:
- step 3a's outgoing documents: approval with a fingerprint, export, "Mark as sent", the recorded outcome, `app.shared_outgoing` for readers outside the managers (`docs/living-plans.md` sections 6 and 7);
- step 3b's benefits tracker, register rules, readiness and the closing stage's keys (`docs/spaces-and-registers.md` sections 6.12, 16 and 17);
- step 3c's audience rules and "Include these on purpose", the share refusals of "Mark as sent", the live link's token design, the Word and PDF exports, the status pipeline that runs as a manager for every reader, and the sponsor's worst-first list (`docs/reports-and-sponsor.md` sections 9.5, 11.4, 12.5, 12.7 and 12.8; `docs/architecture.md` section 3.9.2);
- step 3f's Organisation area (UX-42) and its Projects page (`docs/delivery-and-agile.md` section 4.7);
- step 3h's archive index (`app.archive_items`), lifecycle words, signed copies, the archive check, the read-only guard with its exemptions, and the export's ZIP and index (`docs/knowledge-and-archive.md` sections 4, 6, 9, 10 and 12);
- Phase 4's progress history, whose actual finish says when go-live was done (`docs/foresight.md` section 4).

**Meetings, minutes and the conversation come after this step.** Nothing here leans on them. Section 15 says what they will add (approved minutes as items in a pack; a meeting with the client as word on a pack's answer).

### Three parts: 5a, 5b and 5c

| Part | What it holds | Why apart |
|---|---|---|
| **5a. The closure pack** | A new outgoing kind, `closure_pack`: picking items from the archive's index, the content code composes, the covering letter Deputy drafts, approval that binds each file, the pack's PDF and Word and its package, the pack link, sending, the party's answer in the app or on paper, and the closing stage's handover evidence | It holds this step's one Deputy task, judged by an evaluation as well as tests, and the step's one new way for project content to reach a client |
| **5b. Benefits after go-live** | How each benefit is measured, values recorded and imported, the benefit's verdict, too-early states, values due, and measuring on an archived project | It adds the only writes allowed on an archived project's data, which are proved table by table on their own |
| **5c. The portfolio** | Organisation → Projects as the PMO's portfolio: status, likely finish against the contract date, counts and health per project, benefits across projects, the export | It is the organisation's view, outside any project; its privacy rules are the strictest of the step: counts only, nothing by person |

The three parts share no table, so they can be built side by side and joined (section 17). Decision E108. Where this note says "this step", it means all three; each section heading names its part where it holds only one.

## 1. Done when

Checked on the seeded demo, with today pinned to Wednesday 10 March 2027 and Deputy answering from hand-written fixtures. Where an item says so, a server test moves the pinned date. The Qamar patient portal (QPP), Wadi Ghaim refill app (WGR) and Qamar lab results app (QLR) keep their figures from steps 3a to 3h and Phase 4. QLR, delivered in 2026 and in Closing, not archived, is where the closure pack and the benefits are shown, because it is the demo's one project past go-live. This step adds no new fictional organisation, person or project (section 12.5).

### 1.1 Gate 5a: the closure pack

1. **Offered where closing happens.** On QLR, Hana Aziz, its project manager, opens Report → Stages → Closing and finds the card "Closure pack" «حزمة الإغلاق»: "No closure pack yet. It is what Qamar Health Cluster receives at the end: what was delivered and accepted, the files handed over, and a certificate to sign." with "Prepare the closure pack" «إعداد حزمة الإغلاق». QPP shows the same card under Closing, because no space is locked by stage, and its Today offers nothing. Yousef Karim, Omar Saleh, Salma Rahman and Noura Al-Faisal are offered no card, and a direct call to `closurePack.prepare` as each of them is refused (section 4.1).
2. **Code proposes, the project manager picks.** Preparing for Qamar Health Cluster opens Pack 1 with the 8 items already shared with or sent to Qamar picked: CR-1's signed copy, the acceptance certificate and the user guide; Payment requests 1 and 2, CR-1, CR-2 and the milestone and closure report. The contract, the charter, the scope statement, the Schedule baseline's two versions, the hosting approval letter and the go-live photo are offered unpicked; the two task files read "Keep it in the archive first" until a manager keeps them there; the archive export, register exports, drafts and cancelled documents are not offered at all. Hana picks the go-live photo, which is flagged "Not shared with Qamar Health Cluster before." «لم يُشارَك مع Qamar Health Cluster من قبل.», and the page reads "9 items and 1 milestone for Qamar Health Cluster; 1 flag to settle before approval." (section 4.2).
3. **What was delivered, from records.** The pack's document lists Go-live, due 30 September 2026 (Clause 4.3), done on 28 October 2026, accepted in Almodeer by Salma Rahman on 3 November 2026 (QLR's Go-live was delivered on 28 October 2026 and marked done on 3 November 2026, the day Salma accepted it; the done day is the day it was delivered, E164); the two payment requests, SAR 360,000.00 and SAR 840,000.00, each with the day it was sent and its state; "Nothing is still open between Qamar Health Cluster and us."; and "Please answer by 24 March 2027.", 10 working days on QLR's calendar, which Hana can change while it is a draft. Each line opens its record for Hana. A database test finds no quote from the contract in the pack's content (clause numbers only) and no register entry not marked safe to share outside (section 4.3).
4. **The letter.** Deputy's fixture letter for Pack 1 keeps its sentence on Go-live and drops two: one that says the pack "hands over" the app citing the heading line alone, which licenses no state (the review of Phase 5, finding 3), and one that says the app "serves 14 clinics", a figure in none of its lines: "Kept 1, dropped 2". With Deputy off, the pack carries code's own letter in English or Arabic, and nothing else changes. Hana edits a sentence, which then reads "Edited by Hana Aziz" (section 11.1).
5. **Approval binds the files.** Approving is refused until Hana ticks "Include these on purpose" «إدراجها عن قصد» for the go-live photo; then Pack 1 is approved. A server test then removes a picked file from the archive and finds export, the link and "Mark as sent" refused, naming the file: "An item changed since the pack was approved: The results screen at the first clinic on go-live day. Reopen the pack and read it again.", and a package built before no longer downloaded or offered (section 4.4).
6. **Export and package.** Hana exports Pack 1 as PDF in English, Arabic and both side by side, and as Word. "Download the package" builds a ZIP: a server test unpacks it and finds the pack's PDF, the 9 items each in the folder its index names with the same SHA-256, and `Index.xlsx` and `Index.pdf` headed "For Qamar Health Cluster", 12 entries in all, with no "Internal" page, no register export and no file outside the pack (section 4.5).
7. **The pack link.** Hana makes a link for 30 days, which expires on 9 April 2027. Opened with no account, it shows "Approved by Hana Aziz on 10 March 2027. This is the approved version, and it does not change." with the pack's PDF and its 9 items to download, each through a link signed for five minutes; each opening is counted in the pack's history. Once revoked, the page reads "This link has expired or is no longer available. Ask Sarab Systems for a new one."; a token asking for an item of another pack is refused (section 4.6).
8. **Sending and reading.** Hana marks Pack 1 sent on 10 March 2027 to Salma Rahman (worked out again at build: she is the one person of Qamar Health Cluster on QLR, so the recipients offered are hers alone), and ticks the sponsor, which is allowed; ticking the team is refused with "Holds payments, which the team does not see." and, naming them, the items the team does not read on its own, such as Qamar's signed acceptance certificate. Salma opens Pack 1 from Reports → Sent, reads it and downloads the go-live photo through it; Documents still does not list the photo for Salma, and a direct call for the photo's own file as Salma is refused. Omar reads Pack 1; Yousef sees nothing of it (section 4.7).
9. **The answer.** A server test moves the date to 15 March 2027. Salma answers "Accept the handover" «قبول التسليم» in the app; Pack 1 reads "Accepted in Almodeer on 15 March 2027 · Salma Rahman", and Report → Stages → Closing reads Handover as met, "Closure pack accepted on 15 March 2027 · Qamar Health Cluster". On a second run, Hana records "Signed" from paper with `qlr-handover-signed-scan.pdf` attached as its signed copy, with the same effect. On a third, Salma answers "Return it with comments" with "The user guide has no Arabic edition."; Handover stays unmet, and "Prepare a new pack from this one" «إعداد ملف جديد على أساس هذا» makes Pack 2, a draft holding the same picks and nothing approved (section 4.8).
10. **Archiving with a pack.** With Pack 1 sent and unanswered, Report → Stages → Closing → Check the archive lists, beneath the checks, "Closure pack 1 to Qamar Health Cluster was sent on 10 March 2027 and has no answer yet. Once the project is archived, recording one needs it restored." The ten checks and their count are unchanged. Hana archives QLR: Salma's access ends, the pack link still opens and serves its items, and recording an answer on the archived project is refused as every write is (section 4.9).
11. **The letter's evaluation passes.** `packages/eval/handover` holds 24 hand-written cases in English and Arabic; in CI the recorded answers replay and meet the thresholds of section 11.2.
12. **Figures worked out again.** Every figure section 12.4 lists for 5a is computed again with the code that ships, and this note, its journeys and fixtures are corrected wherever one differs.

### 1.2 Gate 5b: benefits after go-live

13. **How it is measured, typed by a manager.** On QLR, B1 "Fewer calls to clinics asking for results." reads under "How it is measured" «طريقة القياس»: the unit "calls a month", lower is better, the target 1,500 by 30 April 2027, measuring from when Go-live is done, a value each month, values from "Qamar's monthly call centre report", each "Set on 20 October 2026 · Hana Aziz", as the fixture set them through `benefits.setMeasure`. In journey M1 Hana changes where the values come from, and the field then reads the day and Hana's name; Yousef and Omar are offered no "Set how it is measured", and a direct call as either is refused. Deputy's register drafts have no field for any of these, and a fixture benefit draft whose words hold "1,500", which none of its sources holds, is dropped as every draft is (section 5.2).
14. **Values with their date, who and where from.** On 10 March 2027, B1's page reads "Calls to Qamar's clinics asking for lab results, a month: 4,200 before go-live, 2,350 for February 2027; the target is 1,500 by 30 April 2027." over its line of four values since go-live. Each value reads "Recorded on 3 December 2026 · Omar Saleh" (or the day it was recorded) or "Imported on 4 March 2027 · Hana Aziz", with where it came from. A value for March 2027, a month not yet ended, is refused: "A value can only be recorded for a period that has ended." A second value for November 2026 is offered only as "Correct the value" «تصحيح القيمة», with a reason, and both stay in the history (section 5.3).
15. **Too early, in words.** B3 "Clinic staff print fewer results." reads "Too early to say which way it is moving: 1 value since measuring started on 1 February 2027; 3 are needed." and draws its one value as a dot, with no line. On QPP, whose go-live is due on 31 August 2027 (Clause 4.4), each confirmed benefit reads "Measuring starts after go-live." and draws no values (section 5.4).
16. **Its target reached, and marked as met.** B2 "Patients see their results sooner." reads "Reached its target on 31 December 2026: 2.0 days against 2.0." with Hana's verdict "Met on 8 February 2027 · Hana Aziz" and its reason. "Not met" and "Stop measuring" without a reason are refused (section 5.5).
17. **The Benefits page answers first.** QLR's Plan → Scope and quality → Benefits reads "3 benefits: 1 met, 1 short of its target, 1 too early to say." over one progress row per benefit. QPP's page keeps step 3b's sentence, which ends "measuring starts after go-live" (section 5.6).
18. **Import.** Hana imports `qlr-benefit-values.xlsx`: the preview reads 4 rows and 2 to keep, lists "B4" as no benefit of this project, and refuses April 2027's row as a period that has not ended. Applying is one change; "Undo this import" withdraws both values, which stay in the history marked withdrawn; importing again adds them once (section 5.3).
19. **Due, where the owner acts.** A server test moves the date to 2 April 2027. Omar's home shows, in "What Hana Aziz needs from you", "Record a value · Due since 1 April 2027" for B1's March value; Hana's Today shows B3's. Recording clears each line. B2, realised, asks for nothing (section 5.7).
20. **After archiving.** A server test archives QLR as section 10 of `docs/knowledge-and-archive.md` does, then Omar records B1's March value and Hana records a verdict. A database test finds both written, every other table holding QLR's data still refusing every write as every role, and `benefit_value`, `benefit_import` and `benefit_verdict` the only exemptions this step adds to the read-only guard. On the archived QLR, Hana's Today reads "This project was archived on 2 April 2027. 1 benefit value is due." with the value's line, and nothing else (section 5.8).
21. **Who records and reads.** Omar, the sponsor and B1's owner, records B1's values and is refused on B3, which Hana owns; Yousef, who owns none and is named in none, reads no benefit of QLR; Salma, Noura and an observer read no value. Row-level security tests cover every new table for every role (section 5.9).
22. **In reports.** The closure report's benefits block now carries each benefit's latest value and state, as the Benefits page words them; a report addressed to a client holds only benefits marked safe to share outside, and adding another is flagged (section 5.10).
23. **Figures worked out again.** Every figure section 12.4 lists for 5b is computed again with the code that ships, and the notes, journeys and fixtures corrected wherever one differs.

### 1.3 Gate 5c: the portfolio

24. **The PMO lands on it.** Noura Al-Faisal, the portfolio lead, signs in and lands on Organisation → Projects, which answers "Which of our projects need attention?" first in one sentence, of the form "3 projects: 1 at risk; 1 likely to finish after its contract date; 1 finished after it." Faris Nasser, the owner, and Maha Qasim, the admin, read the same page. Layla Haddad, Yousef, Omar and Salma are offered no portfolio, and a direct call to `portfolio.list` as each of them is refused (section 6.1).
25. **Finish against the contract date.** Its visual draws one row per project, worst first by the sponsor list's rule: QPP "At risk · Likely 8 Dec 2027 at the pace so far · contract 31 Aug 2027", its stretch past the contract date red with "After its contract date"; QLR "Finished · Finished 28 Oct 2026 · contract 30 Sep 2026", after its contract date (E144: a finished project reads "Finished", never "On track"); WGR "On track · Likely 15 Jul 2027 · contract 29 Jul 2027". The visual's title gives the sentence's own numbers: "1 likely to finish after its contract date; 1 finished after it." (section 6.2). *Worked out again with the code that ships:* QLR, on track with the nearest contract date, comes before WGR by the sponsor list's rule, and its Go-live was done on 28 October 2026, the day it was delivered (E164, 23 December 2026; before it, the day the progress history saw it reach 100% once Qamar accepted it, 3 November 2026).
26. **Counts and health of one project.** Noura opens QPP's card: the status, since when and when it last changed; the likely finish against the contract date; the stage and its readiness count, "Starting up: 1 of 5 readiness items are ready."; the commitments by their dates, "5 of 24 open commitments are late by their dates; 3 at risk."; the confirmed register entries as counts by kind, with how many need attention or are past their date, which on the seed alone reads "No register entry confirmed yet."; "2 open decisions, none past its decide-by date."; the budget's three totals, spent SAR 406,500.00, work done SAR 374,400.00 and the forecast to completion SAR 3,908,653.85; and, for benefits, "Measuring starts after go-live." (at the join). Nothing on it names an entry, a commitment, a decision or a person, apart from the project manager as "Who to ask" (section 6.3). *Worked out again at the join:* on the seed alone the Qamar patient portal has no confirmed benefit, as it has no confirmed register entry, so its Benefits block reads "No benefit confirmed yet."; once its registers are confirmed it reads "{n} benefits; measuring has not started yet.", since the leaders do not read how a benefit is measured and so are not told it starts after go-live (section 6.6). In Starting up with no pack sent it shows no Closure block.
27. **Never from anyone's own word.** A server test lowers three of QPP's check-ins to "Will miss" and finds every portfolio figure unchanged, because the figures count commitments by their dates only, as the sponsor reads them (section 6.4).
28. **Counts only, at the database.** `app.record_portfolio_figures` refuses a figures object with a key outside the fixed set, a string, a negative or fractional number, or a nested object. As each role, a database test finds that the organisation's owners, admins and portfolio leads and the project's own managers read `portfolio_figures`, and no one else does. A catalogue test finds that `app.record_portfolio_figures` and `app.portfolio_benefits` read no private review, people prompt, check-in, stakeholder assessment, reading mark, Ask question, stand-up answer or retrospective note (section 9).
29. **Nothing by person.** The page offers filters by stage, status, client and how the work runs, and none by person; a server test finds no response of `portfolio.*` with a count, an order or a group keyed by a person; the export holds no person's name (section 6.5).
30. **Benefits across projects.** A server test archives QLR: the "Archived" view lists it with "3 benefits: 1 met, 1 short of its target, 1 too early to say.", counted by `app.portfolio_benefits`, and the count moves once Omar records a value on the archived project (section 6.6). *Worked out again at the join:* archived on 2 April 2027, QLR reads as written; Omar records 1,450 for B1's March 2027, below its target of 1,500, and it reads "3 benefits: 1 realised, 1 met its target, 1 too early to say." (`apps/server/test/portfolio.test.ts`; journey PF3 reads the first in English and Arabic).
31. **The export.** Noura exports the portfolio as Excel and PDF, in English and in Arabic: one row per project with its counts, headed "Internal"; a test reads both files and finds no person's name, no entry's title and no amount of money (section 6.7).
32. **Figures worked out again.** Every figure section 12.4 lists for 5c is computed again with the code that ships, and the notes, journeys and fixtures corrected wherever one differs.

### 1.4 For every gate

- Every new screen works in English and Arabic (right to left), in light and dark, on phone, tablet and desktop web. Desktop web is the daily reference (E2), and the phone layouts are built in the same part.
- Every new screen answers its question first in one sentence (section 3.2) and has designed empty, loading, too-little-data and error states (section 3.5).
- Every new screen passes axe with no violations and is in the screenshot matrix.
- Every new visual meets `docs/design-system.md` section 14.5: its title states its answer; touching any mark opens what is behind it; no meaning rests on colour alone; no pie chart, 3D chart, needle gauge or decoration; at most one main visual above the fold on a phone, drawn for the phone; values labelled on the visual; numerals follow the person's setting; a text equivalent; right to left in Arabic; designed empty, loading and too-little-data states; a reduced-motion version.
- Row-level security tests cover every new table and function for every role (`docs/architecture.md` sections 4.1 and 3.17), and `isolation.test.ts` covers both organisations.
- Every feature works with Deputy switched off. The one Deputy task, the pack's letter, then gives way to code's own letter.
- The journeys of section 12.3 pass. The design review is in `docs/design-review/phase-5a/`, `phase-5b/` and `phase-5c/`, and each part's report is in `docs/status.md`.

## 2. Rules this step keeps

- **Nothing invented.** Every line of a pack is a record and its date; every benefit value is one a person recorded or imported, with the date it is for, who recorded it and where it came from; no value is estimated, filled in between two others, smoothed or forecast. A target is typed by a manager. Every portfolio figure is a count code made from records. "Too early to say" is said in words, and nothing misleading is drawn while the data is thin (sections 5.4 and 6.3).
- **Nothing reaches a client without approval.** The pack is an outgoing document: the project manager approves it, every file it holds is bound to that approval, and they send it themselves and mark it sent; Almodeer sends nothing. Anything not already shared with or sent to the party is flagged and goes only when included on purpose (principle 2; E109 to E112).
- **The PM decides.** Deputy drafts only the pack's covering letter, checked by code; the project manager picks, approves and sends; a benefit's verdict is a person's, with the facts beside it.
- **No data entry for its own sake.** Code proposes the pack's items and composes its content; a benefit's values can be imported from the spreadsheet a client already sends; the portfolio is counted from the records projects already keep.
- **Honesty is safe; no scores.** The portfolio shows projects, never people: no person's column, filter, sort, group or count, the project manager included, and no figure drawn from anyone's confidence. No benefit is tied to a person's performance (E129).
- **Private stays private.** The project manager's private review and people prompts, check-ins, stakeholder assessments, stand-up answers and retrospective notes reach neither the portfolio, nor the organisation's owners, admins or portfolio leads, nor a pack (section 9).
- **Archived is read-only.** An archived project stays read-only at the database for every role. The one exception this step adds is benefits' values, imports and verdicts, because benefits are measured after a project closes; the benefit itself, its measure and everything else stay frozen (E122).
- **Calm.** Colour only where a date has passed with something still open: a likely finish after its contract date, a benefit that missed its target date. A benefit short of its target before its date is neutral, in words.
- **Arabic.** Every string is in English and Arabic. Counts take the plural forms of `packages/i18n` (zero, one, two, few, many, other); lines about a person put the name after a passive verb or a colon, so no verb takes a gender from a name. The phrases this note adds:

  | Phrase | One | Two | Few | Many | Other |
  |---|---|---|---|---|---|
  | `{n عنصر}`, items | عنصر واحد | عنصران | 3 عناصر | 12 عنصرًا | 100 عنصر |
  | `{n تنبيه}`, flags | تنبيه واحد | تنبيهان | 3 تنبيهات | 12 تنبيهًا | 100 تنبيه |
  | `{n منفعة}`, benefits | منفعة واحدة | منفعتان | 3 منافع | 12 منفعةً | 100 منفعة |
  | `{n قيمة}`, values | قيمة واحدة | قيمتان | 3 قيم | 12 قيمةً | 100 قيمة |
  | `{n مشروع}`, projects | مشروع واحد | مشروعان | 3 مشاريع | 12 مشروعًا | 100 مشروع |
  | `{n التزام}`, commitments | التزام واحد | التزامان | 3 التزامات | 12 التزامًا | 100 التزام |
  | `{n قرار}`, decisions | قرار واحد | قراران | 3 قرارات | 12 قرارًا | 100 قرار |
  | `{n مَعلَم}`, milestones | مَعلَم واحد | مَعلَمان | 3 معالم | 12 مَعلَمًا | 100 مَعلَم |

  A count that can be nought has a sentence of its own, given with the others.
- **No new service.** Postgres, the existing job queue and worker, the existing exports (`docx`, headless Chromium, `fflate`), the Excel reader of `packages/documents`, and the token design of step 3c's live link.
- **PMI text is copyrighted.** Every word here and in the product is our own.

## 3. Where it lives

### 3.1 New and changed pages

The app's routes carry no project id: a project page is on the project the app is open on (`docs/architecture.md` section 3.16).

| Where | Route | Part | For |
|---|---|---|---|
| **Report → Stages → Closing**: the card "Closure pack" | `/report/stages` | 5a | Managers |
| **The closure packs** of the project, one per party a pack can go to | `/report/stages/closure` | 5a | Managers |
| **A closure pack**: "What goes in" «ما يتضمنه» and "The document" «المستند» as two views | `/report/stages/closure/[id]`, `?view=items` (a draft's default), `document` (default once approved) | 5a | Managers; readers of a sent pack see "The document" only |
| **The pack link**, with no account | `/p/[token]` | 5a | Whoever holds the link |
| **Reports → Sent** and **Documents → Outgoing** list packs with the other documents | `/report/reports?view=sent`, `/plan/documents?view=outgoing` | 5a | As each outgoing document is read |
| **Check the archive**: packs awaiting an answer, and pack links still open beside the report links | `/report/stages/archive` | 5a | Managers |
| **Plan → Scope and quality → Benefits**: answers and progress once measuring starts | `/plan/scope?view=benefits` | 5b | As benefits are read |
| **A benefit**: how it is measured, its values over time, its verdict, its history | `/plan/scope/benefits/[id]` | 5b | As the benefit is read |
| **Import values**, as a sheet | `/plan/scope/benefits/import` | 5b | Managers |
| **Today** and the **sponsor's home**: values due, for their owner | `/today`, `/sponsor` | 5b | The benefit's owner |
| **Organisation → Projects**, now the portfolio | `/organisation/projects`; `?view=archived` | 5c | Owners, admins, portfolio leads |
| **A project in the portfolio** | `/organisation/projects/[id]` | 5c | Owners, admins, portfolio leads |
| **Export the portfolio**, as a sheet | `/organisation/projects?export=1` | 5c | Owners, admins, portfolio leads |

The closure packs are a card under Closing on Report → Stages, beside the archive check; the card opens the pack itself, or the list when the project has packs for more than one party, so a pack is two taps from the tab bar on a phone (Report's Stages row, then the card). The pack is not a report, because what it holds is files and acceptance, not figures and words for an audience, so it is not on Report → Reports' "New report"; once sent, it is listed in Reports → Sent with the other documents, so "what did we send Qamar?" has one answer. A benefit's page is a row of the Benefits view. The portfolio stays the Organisation area's Projects page rather than a page of its own beside it, because two lists of the same projects would each hold part of what a PMO needs (decision E125).

**Rejected:**
- **The archive export as the pack.** It is internal and holds what only the managers read (E73).
- **A "Portfolio" page beside Organisation → Projects.** Two pages listing the same projects; the leaders would not know which one to trust.
- **Benefits in the portfolio by title.** The portfolio holds counts and health (`docs/prd.md` section 3.2). A benefit's words are a register entry's, read under the project's rules.

### 3.2 The question each screen answers

| Screen | Question | Answer first, English | Arabic |
|---|---|---|---|
| The closure card, none | Is the handover ready? | No closure pack yet. It is what {party} receives at the end: what was delivered and accepted, the files handed over, and a certificate to sign. | لا حزمة إغلاق بعد. وهي ما يتسلّمه {party} في الختام: ما سُلِّم وقُبل، والملفات المسلَّمة، وشهادة للتوقيع. |
| A pack, draft | What does {party} receive, and is it ready to approve? | {n} items and {m} milestones for {party}; {f} flags to settle before approval. With none: {n} items and {m} milestones for {party}; ready for approval. | {n عنصر} و{m مَعلَم} إلى {party}؛ ويلزم البتّ في {f تنبيه} قبل الاعتماد. وبلا تنبيه: {n عنصر} و{m مَعلَم} إلى {party}، وهو جاهز للاعتماد. |
| A pack, approved | Has it gone? | Approved on {date}; export it or make a link, send it, then mark it sent. | اعتُمد في {date}؛ يُصدَّر أو يُنشأ له رابط، ثم يُرسَل ويُسجَّل مرسَلًا. |
| A pack, sent | Have they answered? | Given on {date}; an answer is asked by {due}. | سُلِّمت في {date}، والرد مطلوب بحلول {due}. |
| A pack, answered | Did they accept? | Accepted in Almodeer on {date} · {name}. Or: Signed on {date}; the signed copy is in the archive. Or: Returned on {date} · {party}: {reason} | قُبل في التطبيق في {date} · {name}. أو: وُقِّع في {date}، والنسخة الموقَّعة في الأرشيف. أو: أُعيد في {date} · {party}: {reason} |
| The pack link | What was handed over to us? | Handover and acceptance from {org} to {party}. Approved by {name} on {date}. This is the approved version, and it does not change. | التسليم والقبول من {org} إلى {party}. الاعتماد: {name}، في {date}. هذه هي النسخة المعتمدة، ولا تتغير. |
| Benefits, measuring | Is the project delivering what it was for? | {n} benefits: {states}. (The states, in a fixed order, each with its count: met, reached its target, short of its target, missed its target date, too early to say, not met, no longer measured; section 5.6) | {n منفعة}: {states}. |
| A benefit | Is it landing? | {measure}: {baseline} before go-live, {latest} for {period}; the target is {target} by {targetDate}. | {measure}: القيمة الابتدائية {baseline}، وآخر قيمة {latest} عن {period}؛ والمستهدف {target} بحلول {targetDate}. |
| Organisation → Projects | Which of our projects need attention? | {n} projects: {off} off track and {risk} at risk; {likely} likely to finish after its contract date; {finished} finished after it; {none} has no status yet. (Likely after and finished after are two numbers, never one sum. A part with none is left out; with nothing flagged, and a status on each: "{n} projects, all on track.", or, every project shown finished, "{n} projects, all finished." (E144); otherwise "{n} projects: none off track or at risk.") | {n مشروع}: {off} خارج المسار و{risk} معرّض للخطر؛ ويُتوقَّع الانتهاء بعد موعد العقد في {likely}؛ وانتهى {finished} بعده؛ ولا حالة بعد لـ{none}. |
| A project in the portfolio | How is this project doing, in counts? | {status} since {date}. Likely to finish on {likely} at the pace so far, {before or after} its contract date, {contract}. | {status} منذ {date}. يُتوقَّع الانتهاء في {likely} بالوتيرة الحالية، {قبل/بعد} موعد العقد {contract}. |

The sentences of a pack name no person but the one who answered or approved, after a passive verb or a colon. The portfolio's sentence counts projects only.

### 3.3 By role

| Role | What this step gives them |
|---|---|
| Project manager | Prepares, picks, approves, exports, links, sends and records the answer of a closure pack; sets how each benefit is measured, records and imports values, records verdicts; their own Today's values due |
| Co-manager | Prepares and edits a pack, never approves, sends or records its answer (as for reports); everything on benefits as the project manager |
| Team member | A sent pack, only when shared with the team and not refused (section 4.7); the benefits they own or are named in, and their values; records values and verdicts of the benefits they own; their values due on their Today |
| Sponsor | A sent pack shared with them; every confirmed benefit and its values, read-only, except those they own, whose values and verdicts they record (E123); values due in "What {name} needs from you" on their home |
| Client or vendor representative | A pack addressed to their party, once sent: reads it, downloads its items through it, and answers it, until the project is archived (E113, E114). No benefit in the app |
| Observer | A sent pack shared with observers, under the same refusals as reports |
| Owner, admin, portfolio lead | The portfolio: every project of the organisation with its status, likely finish against its contract date and counts; benefits across projects as counts; the export. They land on it when they hold no project role (E125) |
| Holder of a pack link, no account | The approved pack and its items, until the link expires or is revoked |

### 3.4 By device

- **Desktop** is the reference. A draft pack shows "What goes in" as the archive's thumbnail grid with a tick on each item and its flag beside it, and the pack's document in a panel beside it (to the left in Arabic); the portfolio's rows share one time axis across the page; a benefit's page shows its values over time across the card, with the history beside it.
- **Tablet** upright stacks the pack's grid above its document; on its side, as desktop. The portfolio keeps the shared axis.
- **Phone.** "What goes in" is a list grouped by kind, each row a 44-high toggle with the item's name, kind and flag; the document is the second view of the segmented control. Approving, exporting and marking sent are buttons in the bar, as on every phone page (`docs/redesign.md` section 4). The portfolio is one card per project, each with its own short track from the contract date to the likely date in words and a bar, no shared axis. A benefit is one card per benefit on the Benefits view, its progress row inside; its page draws the values over time full width. "Record a value" is a sheet that rises from the foot.

### 3.5 States

| Screen | Empty | Loading | Too little data | Error |
|---|---|---|---|---|
| The closure card | "No closure pack yet…" with "Prepare the closure pack"; with no party the project owes a milestone to: "No party is owed a milestone on this project, so there is no one to hand over to." | A skeleton of the card | – | "The closure pack couldn't load." with "Try again" |
| A pack, "What goes in" | With nothing in the archive the party may receive: "Nothing in the archive is ready to hand over yet. Files appear here once they are in Documents." with "Open Documents" | The grid's skeleton | – | "This pack couldn't load." with "Try again" |
| The pack link | – | A skeleton of the list | – | Expired, revoked or unknown: step 3c's words, naming the organisation |
| Benefits | Step 3b's "No benefit recorded yet." | The rows' skeleton | Before measuring starts: "Measuring starts after go-live." and no values drawn; fewer than three values: the values as dots and "Too early to say…" (section 5.4) | "Benefits couldn't load." with "Try again" |
| A benefit | No measure set: "How it is measured is not set yet." with "Set how it is measured" for the managers, and the words of step 3b's fields | The chart's skeleton | As Benefits | As Benefits |
| Organisation → Projects | "No project yet. Projects show here once someone creates one." with "New project" for those who may create | One skeleton row per project | A project with no likely finish: "Too early to forecast." in its row, with the contract date's tick only (`docs/reports-and-sponsor.md` section 6.3); a project with no project manager: "Figures wait for a project manager." | "The portfolio couldn't load." with "Try again" |
| A project in the portfolio | – | Skeleton | As the row; a project with no commitment yet: "No commitment yet." and no bar | As the page |

*After Phase 5's screen review (join):* a project's page loads as a skeleton of its sentence, the commitments' card and three blocks; with no project, "New project" sits under the empty state's sentence, not in the header; while the page could not load, "Try again" is its one main action; and anyone it is not for reads "Only the organisation's owners, admins and portfolio leads open this page." A project no longer in progress reads "Not in progress: this project is not among the projects in progress. It may have been archived.", the page's error "The projects couldn't load.", since the page is named Projects; filters keeping no project leave out the page's sentence and say so once, with "Clear the filters"; and a project with no commitment yet titles its card so, with nothing drawn (`docs/architecture.md` section 3.17.4).

*As built (5c):* while the portfolio loads, the visual's card holds three skeleton rows, since how many projects there are is known only once the list comes back. With no project, the empty state's title is "No project yet" and its line "Projects show here once someone creates one.", so the title is not said twice; one project all on track reads "1 project, on track." «مشروع واحد، في المسار الصحيح.». A project's page has a state of its own for a project no longer in the portfolio (archived, or of another organisation): "This project is not in the portfolio. It may have been archived."; and "This project couldn't load." with "Try again" when it could not load. A filter that keeps no project reads "No project matches these filters." with "Clear the filters".

## 4. The closure pack (5a)

### 4.1 What it is, and who prepares it

A closure pack «حزمة الإغلاق» is what a party receives when the project hands over: what was delivered and accepted, the files handed over, payments, what is still open and handed on, and a certificate to sign (decision E109). It is an `outgoing` document of the new kind `closure_pack`, addressed to one party, with its own `closure_pack` row and one `closure_pack_item` per file it holds. So it follows step 3a's lifecycle exactly: draft, approved, sent, cancelled, an outcome; approved only by the project manager; nothing exported, copied, linked or marked sent unless the latest approval's fingerprint matches.

- **For whom.** A pack goes to a party of the project that is owed at least one milestone (`acceptance` and the milestones owed to a party, step 3a): on the demo, Qamar Health Cluster. A party with no milestone owed is offered no pack, because there is nothing to hand over to it. One live pack per party: preparing another while one is a draft, approved, or sent without an answer is refused, naming the one there.
- **Who.** The project manager and co-manager prepare and edit it, as reports; only the project manager approves, reopens, cancels, exports, makes a link, marks it sent and records its answer.
- **When.** At any time: closure work sits under Closing on Report → Stages, and spaces are never locked by stage. A pack can hand over a phase's results to a party before the end, but the card speaks of the end.
- **Closure report and pack.** Step 3c's milestone and closure report stays the sponsor's report on the whole project. The pack is what the client receives. A sent closure report addressed to the party can be one of the pack's items (decision E117).

### 4.2 What goes in

"What goes in" «ما يتضمنه» lists the archive's index (`app.archive_items`, read as the manager preparing), grouped by kind, with what code proposes already ticked (decision E110):

| Items of the index | In the pack |
|---|---|
| Sources and archive files, current version, already shared with the party | Proposed, ticked |
| Outgoing documents sent to the party (payment requests, change requests, reports, requests for word) | Proposed, ticked |
| Plan versions shared with the party | Proposed, ticked |
| Every other source, archive file, plan version (approved or replaced) and sent outgoing document the managers read | Offered, unticked; flagged when ticked: "Not shared with {party} before." |
| Task files kept in the archive (`docs/knowledge-and-archive.md` section 5.3) | Offered, unticked, flagged when ticked |
| Task files not kept in the archive | Not offered: "Keep it in the archive first" is one tap on the task file |
| Versions of the stakeholder register | Never: they hold the managers' notes on named people (E37) |
| Register exports, the archive export, other closure packs | Never: internal (E73), or a pack in a pack |
| Drafts and cancelled documents | Never |

- **A flag is a warning, not a refusal.** It is settled at approval by "Include these on purpose" «إدراجها عن قصد», exactly as a report's flagged items are (`docs/reports-and-sponsor.md` section 12.5), and the choice is part of what the approval fingerprints.
- **Versions.** An item is one version of its document. When a newer version is added after picking, the item reads "A newer version exists: version {k} of {n}." «توجد نسخة أحدث: النسخة {k} من {n}.» with "Use the newer version" while the pack is a draft; once approved, the pack keeps the version it was approved with.
- **A scan or an image** goes as it is, described by its archive description.

### 4.3 The document

Code composes the pack's document from records, in six sections, each line numbered H1… for Deputy, each opening its record for the managers:

1. **Summary.** The covering letter (section 11), under the heading "Handover and acceptance" «التسليم والقبول», with the organisation, the party, the agreement's title, the pack's number and date, and who prepared it.
2. **Delivered and accepted** «ما سُلِّم وقُبل». Every milestone owed to the party: its due date and clause, the day it was done (its actual finish, Phase 4), and its acceptance evidence as step 3a records it: "Accepted in Almodeer on {date} · {name}", "Counted as accepted under {clause} on {date}", or "Delivered on {date}; no acceptance recorded." «سُلِّم في {date}، ولم يُسجَّل قبول.» A milestone not done reads "Not done yet." and stays in the list, because the certificate's exceptions are where the party says so.
3. **Handed over** «ما يُسلَّم». Each item: its title, kind, version, lifecycle, date and the name of its file in the package. A draft names a paper of ours by the number it carries now, read again each time the pack is composed (E169); an approved pack keeps the words it was approved with.
4. **Payments** «المدفوعات». Each payment request sent to the party: its instalment, amount, the day sent, and "Paid on {date}" when recorded. Their own invoices, as a client progress report holds them (`docs/reports-and-sponsor.md` section 12.3).
5. **Still open and handed on** «ما بقي مفتوحًا ويُسلَّم للمتابعة». Commitments still open between the party and us, change requests sent to the party with no outcome, and contract duties of either side with a date still to come, such as a warranty period. With none: "Nothing is still open between {party} and us." «لا شيء مفتوح بيننا وبين {party}.» Register entries are not proposed; a manager can add one marked safe to share outside, and any other is flagged as a report's is. *As built:* "Add an entry from the registers" «إضافة بند من السجلات» under this section opens a sheet of the project's confirmed risks, issues and dependencies that are still open (since the design review of the new look; a lesson, a decision or an assumption is nothing the party takes on, and is neither offered nor taken), each one not marked safe to share outside flagged "Not marked safe to share outside."; an entry added is taken out again with "Remove from the pack" on its line, and a removed entry is no longer held, so approval does not ask for it to be included on purpose (the review of Phase 5, finding 8).
6. **The certificate** «شهادة التسليم والقبول». Fixed words of our own: "{party} confirms receipt of the items listed in section 3 and accepts the milestones listed in section 2, apart from any noted below." «يُقَرّ باسم {party} باستلام العناصر الواردة في القسم 3 وبقبول المعالم الواردة في القسم 2، باستثناء ما يُذكر أدناه.», with lines for exceptions, name, role, signature and date for the party, and "Handed over for {org}" «سُلِّم عن {org}» with the project manager's name. Above it: "Please answer by {due}." «يُرجى الرد بحلول {due}.», 10 working days after the day the pack was prepared on the project's calendar by default, changed by a manager while it is a draft (decision E109).

- **The managers remove a line** of sections 4 and 5 with "Remove from the pack"; the history copy keeps it marked "Removed by {name}", as reports do. Sections 2 and 6 cannot be cut. When they take out every line of a section, the party's copy has no such section, and the ones after it are numbered on, so nothing says that something was taken out; the managers read "Every line here was taken out, so this section is not in the pack." «أُزيلت بنود هذا القسم كلها، ولذلك لا يرد في الحزمة.» "Nothing is still open" and "No payment request was sent" are said only when the records hold none. Code's own letter asks for the certificate "at the end", which holds whatever its number is.
- **No quote** from the contract sits in the pack's content; clause numbers do, as in step 3a. Quotes are the managers'.
- **Languages:** English, Arabic or both side by side, as reports (`outgoing.language`, `both` widened to this kind). Each paragraph and cell takes its direction from its own text.
- **"Compose again"** «إعادة التجميع», while a draft, brings every line up to date and keeps the picks and every hand edit, as reports. Reopening an approved pack does the same, so a draft always says what the records say now. A letter of Deputy's is kept with each change request under the number its line carries now; the sentences a manager wrote stay as they wrote them, and a letter written from other lines is marked "The pack changed after this was written".

### 4.4 Approval

`app.approve_outgoing` gains the pack's rules: every flagged item and line must be in the content's list of what was included on purpose; every item's identity must match what was picked. **An item's identity** is the SHA-256 of its stored file for sources, archive files and task files, and the fingerprint of its approved content for plan versions and outgoing documents. The content holds every item's identity, so the approval's fingerprint covers the files themselves (decision E111). After approval, an item whose file is gone, or whose identity no longer matches, makes export, a new link, a new package and "Mark as sent" refuse with the item named, and the pack must be reopened and approved again. *As built (the review of Phase 5, finding 1):* a package keeps the fingerprint of the approval it was asked for (`closure_pack_export.approval_hash`). The worker builds it, in the transaction that reads the content, only while the pack is approved or sent, its latest approval is both the package's and the content's, and every item holds; otherwise it fails the package as `approvalStale` (or `itemChanged`). The download route and the pack's list of packages check the same (`app.pack_export_problem`), and a reopen, a cancel or a new approval marks the pack's queued or ready packages stale (`stale_at`), so a package built before is never served or offered for an approval that no longer stands, or once one of its items changed. A reopen or a cancel also stops the pack's links, so approving the same content again revives none of them.

### 4.5 Export and package

- **PDF** in Almodeer's own layout with the organisation's logo, printed by headless Chromium as reports are; **Word** in Almodeer's own layout through the `docx` library (`apps/server/src/plans/export.ts`). Organisation templates are not filled for a pack in this step (section 13).
- **The package**, "Download the package" «تنزيل الحزمة»: a job, `export_closure_pack`, builds a ZIP as `export_archive` does: `Handover and acceptance.pdf` «التسليم والقبول.pdf», a folder per kind of item holding the files as approved (sources and files as they are, plan versions and outgoing documents as the PDF of their frozen copy), and `Index.xlsx` and `Index.pdf` listing every item with its kind, version, lifecycle, date, its identity and the SHA-256 of the file in the package. The index is headed "For {party}" «إلى {party}». It holds no register export and nothing the pack does not list. Kept seven days, downloaded through a link signed for five minutes. *As built:* a sent request for word (`docs/foresight.md` section 8) has a frozen copy of its own, in English or Arabic, as the other outgoing documents have (`apps/server/src/foresight/wordRequestExport.ts`, through `/api/outgoing/:id/export`), so a pack proposing one can hand it over. A package that cannot be built says why: no longer the approved pack, an item changed, an item's copy could not be printed (`itemUnprintable`, never counted as a change to the item), or larger than 1 GB.

### 4.6 The pack link

Almodeer sends nothing; a package can be too large for an email. So the project manager can make a link for an approved or sent pack (decision E112), exactly as step 3c's report link is made: a random token of 32 bytes shown once and stored only as its SHA-256 (`closure_pack_link`), bound to the approval's fingerprint, expiring after 1 to 90 days, 30 by default (E28), revocable at any time.

- `app.pack_by_link(token)` serves the frozen pack while the link is live and the fingerprint still matches; `app.pack_item_by_link(token, item)` returns the stored file of one of that pack's items, which the server signs for five minutes. A token never opens anything else in the project.
- The page reads "Approved by {name} on {date}. This is the approved version, and it does not change." with the pack's PDF and each item to download, and no account.
- Making, revoking and every opening and download are recorded; the pack's history reads "Link made by {name} on {date}, expires {date}; opened {n} times, last on {date}." as a report's does.
- **Archiving does not stop a pack link**, because the party may still be fetching what was handed over. `closure_pack_link` joins `report_link` among the archive guard's exemptions, and the archive check lists open pack links with the report links under "Stop all links". *As built:* no new link is made on an archived project (`make_pack_link` refuses `projectArchived`, and the pack's page offers none), so "Stop all links" is not undone (E112, E122); a reopen or a cancel stops the pack's links.
- *As built:* the page's days, "Approved by {name} on {date}" and "expires", are on the project's calendar, as its managers' pages give them (`app.pack_by_link` returns the project's time zone).

### 4.7 Sending, and who reads it

"Mark as sent" records the day, the recipients picked from the party's people, and who in the app may read it (decision E113):
- **The party it is addressed to.** Its representatives read it in Reports → Sent and Documents → Outgoing, through `app.shared_outgoing`, and download its items through it with `app.pack_item_access(pack, item)`, which checks they may read the pack. Reading an item through a pack never changes the item's own sharing: Documents lists for them what it listed before.
- **The team, the sponsor and observers**, when ticked, under step 3c's refusals (`app.share_refusals`, widened to this kind): the team is refused while the pack holds payments, change requests, decisions or register entries not marked safe to share outside, with the reason; observers while it holds payments or change requests; the sponsor reads everything a pack can hold. *As built (the review of Phase 5, finding 9):* lines a manager removed are not held, so they refuse nothing; decisions are not refused, since no line of a pack can be one; and the team and observers are refused while the pack holds an item the role does not read on its own (a file not shared with it, a plan version it does not read, a sent document not shared with it), each named on the sheet: "Holds {items}, which the team does not read on its own." (`app.pack_items_unread`).
- **A memory and history entry.** A sent pack joins project memory as sent documents do, and Reports → Sent, so "What did we hand Qamar?" has an answer. *As built (join):* memory finds a pack only once it is sent, as a report, and a pack found opens on its own page from the command palette, "All my projects" and Ask's sources; each reader finds it as they read it (`docs/architecture.md` section 3.17.4).

### 4.8 The answer

(Decision E114.)
- **In the app, by the party.** While the pack is sent and the project is not archived, a representative of the addressed party sees, at the foot of the pack, "Accept the handover" «قبول التسليم» and "Return it with comments" «إعادته مع ملاحظات», the second with a reason of 1 to 1,000 characters. Their answer is recorded as the pack's outcome, `signed` or `declined`, with them as who recorded it, and reads "Accepted in Almodeer on {date} · {name}", as a client's acceptance of a delivery is in step 3a. A manager never records it as the party's own tap.
- **On paper.** The project manager records "Signed" with the date, and attaches the signed copy through step 3h's "Add the signed copy", or "Returned" with the party's reason.
- **After a return,** "Prepare a new pack from this one" makes the next pack a draft with the same picks and lines, nothing approved.
- **Handover readiness.** Closing's `handover` key, a manual mark until now, is met from evidence once every party owed a milestone has accepted or signed a pack, with "Closure pack accepted on {date} · {party}" (or "signed"); on a project with no party owed a milestone it stays the project manager's mark (decision E115). The closure work's title counts it as before. *As built (the review of Phase 5, finding 10):* the project manager's own "ready" mark still counts for a party owed a milestone that no pack was ever prepared for, such as one handed over on paper before packs existed, and the item takes the mark while such a party remains; for a party a pack was prepared for, only its answer counts.
- *As built:* a reader of the sent pack is told, beside each item, when it changed since approval or is gone, in place of its download, and a download that fails says whether the item changed, is gone or could not be printed (`app.pack_items` gives each item's state; the item's route answers 409, 410 or 422).
- **The archive check's signed-copy check** (`signed_copy_missing`) does not fire for a pack the party accepted in the app, since the app's record is its evidence; it fires for one recorded signed on paper with no copy, as for any document.
- **"Since you last looked"** gains the party's answer, for the managers and, when the pack was shared with them, the sponsor. *As built (join):* the line reads "Handover accepted in Almodeer: {title}" «قُبل التسليم في التطبيق: {title}», "Handover signed on paper: {title}" or "Returned with comments: {title}", with who answered beneath, and opens the pack. A paper answer the project manager records is listed too, for the co-manager and the sponsor, and, as every line, never to the one who recorded it.

### 4.9 Packs and archiving

- Recording an answer is a write on the project, so on an archived project it needs the project restored, as every write does. So the archive check lists, beneath its ten checks, each sent pack with no answer: "Closure pack {k} to {party} was sent on {date} and has no answer yet. Once the project is archived, recording one needs it restored." «أُرسلت حزمة الإغلاق {k} إلى {party} في {date}، ولم يصل رد بعد. وبعد أرشفة المشروع لا يُسجَّل الرد إلا باستعادته.» This is a line, not an eleventh check, so step 3h's count of ten is unchanged.
- When the project is archived, the party's representatives lose access, as every guest does (E70); the pack link keeps working until it expires or is revoked.

### 4.10 After the screen review (20 December 2026)

Phase 5's screen review changed what the pack's screens say and do; the rules above stand.

- **Arabic words.** The pack is «حزمة الإغلاق» (or «الحزمة»), feminine, and a file is «ملف»; the package is «الملف المضغوط». Line H1 of the lines Deputy reads keeps «الملف {k} · {date}» (`closure.document.numbered`), as its recorded evaluation read it, until a live run records again; the document's own heading line shows «حزمة الإغلاق {k} · {date}», "Closure pack {k} · {date}" (`packNumbered`). In the same way the lines a page and the PDF show write a milestone's clause and a payment's amount in the reader's language, «البند 4.3» and «360,000.00 ريال», as every Arabic page does (added at the gate), while the lines Deputy reads keep «Clause 4.3» and «360,000.00 SAR» as recorded. Names, agreements and measure words in another direction are set apart in an Arabic line (`setApart`): kept whole on one line, or, longer than 32 letters, in «…» inside their own direction with their own full stop. A phone bar's title holds such a name whole, so it is cut at the end of its reading order.
- **What goes in.** A tile's mark is a checkbox's square on a white backing, filled ink with a white tick in the pack and an empty box out of it, the same in both appearances, with "In the pack" or "Not in the pack" under the item's title. Code's picks are said to be Almodeer's: "Almodeer picked what {party} already had."
- **An empty pack.** With no item and no milestone done the pack says "Nothing to hand over yet: no item, and none of the {n} milestones is done." «لا شيء يُسلَّم بعد: لا عنصر، ولم يُنجز أيٌّ من معالمها الـ{n}.»; with no item and some done, "No item to hand over yet; {k} of the {n} milestones is done." (QPP's, whose kick-off is done: "1 of the 6"). Either way its main action is "Open Documents", approving stays beside its history, and the empty state states "Nothing in the archive to hand over yet" over "Files appear here once they are in Documents."
- **The party's page.** The party's representative reads "{org} handed this over on {date}; please answer by {due}." «سُلِّمت هذه الحزمة من {org} في {date}؛ ويُرجى الرد بحلول {due}.», the state "Awaiting your answer" «بانتظار الرد», and goes back to Reports → Sent, where they found it. The sponsor and others who read a sent pack go back there too.
- **A returned pack** has "Prepare a new pack from this one" as its main action and offers no export, package or link. Its history keeps its approval's own day.
- **The document.** A line links its record's name only, the rest read as text. An item is named on a page by its own title and kind ("Milestone and closure report: Go-live", Report; Payment request), while Deputy's lines keep their recorded words.
- **The link page.** One "Download the pack (PDF)" with its language beside it; a stopped link keeps the live page's header over an icon tile and its sentence, the organisation's name whole.
- **The list and the archive check.** The packs' list answers "1 closure pack: sent to Qamar Health Cluster, no answer yet." with a chevron on each row; the archive check's pack line has "Open the pack".
- **The sheets.** Approving names one item or several in the right number and says "Switch it on"; the letter's Save is live once something changed; preparing the package is that sheet's main action.
- **Loading** draws the grid of tiles beside the document's panel (on a phone, rows 44 high).

### 4.11 After the design review of the new look (27 December 2026)

- **What a pack was returned for** stands in the next one until it is answered. Where the words name a file that is still the same one, they stand beside that file; otherwise they stand at the head. The page also says which files are other ones since ("New since pack 1: User guide"), or that they are the same ones (`closure/paper/beside.ts`). It rewords nothing and judges nothing: only a file's own name is looked for in the words.
- **While Deputy writes** new opening words, one line says it: "Deputy is writing new opening words. Approving now keeps these." Nothing else asks about those words meanwhile. What no record bears out was left out "of it", with no count: the two languages can differ in it, and the number helps nobody.
- **An empty pack** says at its head that there is no file to hand over yet, and the two ways on: adding files to Documents, or approving the certificate alone from the page's menu.
- **Who gets it, and when.** A role that can't read the pack has one line that says what is in the way ("Holds payments, change requests and 3 files the team doesn't see"), and its box is grey and can't be ticked. The server's rules are as they were.
- **A download that didn't come** says so, and never that something "wasn't saved". Where a file changed since the approval, it is called what the pack calls it, and "Reopen the pack" stands there. The server names a file by its description where it has one (`app.pack_changed_item`), so the page looks its own name up.
- **The party's page** says beside the question how many files can't be opened. On a phone "Respond" stands at the foot only once the question has gone out of sight, so the question is never there twice. Someone who can't open the pack reads one sentence, and the way out is a page of their own menu.
- **The link page** shows an empty sheet at once. Whose it is comes with the answer: the address alone doesn't say, and nothing is told to somebody whose link doesn't open.

## 5. Benefits after go-live (5b)

### 5.1 What step 3b left

A benefit is a `register_entry` of kind `benefit`: a title, its owner on our side, the deliverables it rests on, and its words for a measure, a starting value, a target and a target date; its status is `planned` only, held by the check `register_entry_status_3b`, because "realised" and "not realised" were left to measuring in this phase (`docs/spaces-and-registers.md` section 6.12). This part measures it.

### 5.2 How it is measured

"Set how it is measured" «تحديد طريقة القياس», for the managers (decision E118). The benefit's fields gain, each optional until set:

| Field | What it holds |
|---|---|
| Unit «الوحدة» | Words of 1 to 40 characters, as the value is read: "calls a month", "days", "%" |
| Which way is better «الأفضل» | "Higher is better" «الأعلى أفضل» or "Lower is better" «الأدنى أفضل» |
| Decimals | 0, 1 or 2 |
| Target value «القيمة المستهدفة» | A number, beside step 3b's target words and target date |
| Measuring starts «يبدأ القياس» | When a milestone is done, by default the key date's milestone (go-live), or on a date |
| How often «كل» | Each month, each quarter, or when recorded |
| Values come from «مصدر القيم» | Words of 1 to 300 characters: "Qamar's monthly call centre report" |

These are typed by a manager and never drafted: `draft_registers`' output has no field for any of them, as it has none for a lesson's cost or saving (E74). Step 3b's words stay as written; the form shows them beside the numbers, so a manager can see "60% of bookings online" while typing 60. Once the project is archived the measure is frozen, as the entry is.

### 5.3 Values

Each value is a `benefit_value` row (decision E119):
- **What it is for:** a period that has ended, given as the period's last day (30 November 2026 for November), or a date when the benefit is measured "when recorded". A value for a period that has not ended by the project's today is refused: "A value can only be recorded for a period that has ended." «لا تُسجَّل قيمة إلا عن فترة انتهت.»
- **The value:** a number, held to the benefit's decimals.
- **Starting value or value.** The starting value «القيمة الابتدائية» is the one value before measuring starts; every other is a value. A value dated before measuring starts is refused with "Values count from when measuring starts. Record it as the starting value instead."
- **Where it came from:** words, or a file of the project's archive, or both. A note of up to 500 characters.
- **Who and when:** recorded by, at, and the project's day. Each line of the history reads "Recorded on {date} · {name}" «سُجّلت في {date} · {name}» or "Imported on {date} · {name}" «استُوردت في {date} · {name}».
- **Who records:** the benefit's owner (the person linked to their account), and the project manager and co-manager.
- **Corrections.** A second value for the same period is "Correct the value" «تصحيح القيمة», which needs a reason; the new row names the one it replaces, and both stay in the history, the earlier one struck through. No value is ever changed or deleted.
- **Import,** for the managers, "Import values" «استيراد القيم», from an Excel or CSV file with the columns Benefit (its number, such as B1, or its title), For (a month as 2027-02, or a date), Value, From and Note, read with `packages/documents`' Excel reader as the finance import is. The preview lists each row kept, each row whose benefit is not on this project, each period not yet ended, each value not a number, and each period that already holds a value, which needs "Correct the values" and one reason for all. Applying is one change (`benefit_import`); "Undo this import" «التراجع عن هذا الاستيراد» withdraws its values, which stay in the history marked "Withdrawn on {date} · {name}"; the same file again adds each value once.
- **Never:** a value drafted by Deputy, estimated, filled in between two others, carried forward from a missing period, or smoothed.

### 5.4 Too early, and what code says

Code (`packages/domain/src/benefits.ts`) reads each benefit's values and says what they show, in this order (decision E120):

| State | When | English | Arabic |
|---|---|---|---|
| Not measured yet | Measuring has not started | Measuring starts after go-live. (Or: after {milestone}; on {date}.) | يبدأ القياس بعد التشغيل. |
| No value yet | Measuring started, no value | No value recorded since measuring started on {date}. The first is due for {period}. | لم تُسجَّل أي قيمة منذ بدء القياس في {date}. وأول قيمة مستحقة عن {period}. |
| Met its target | The latest value meets the target, by which way is better | Met its target on {date}: {value} against {target}. ({date} is the period of the first value that met it, among the values since) | بلغت المستهدف في {date}: {value} مقابل {target}. |
| Too early to say | Not met, and fewer than three values since measuring started | Too early to say which way it is moving: {k قيمة} since measuring started on {date}; 3 are needed. | من السابق لأوانه الحكم على اتجاهها: {k قيمة} منذ بدء القياس في {date}، ويلزم 3. |
| Short of its target | Not met, three values or more, the target date not passed | {Down/Up} from {baseline} to {latest} since go-live; the target is {target} by {targetDate}. | {انخفضت/ارتفعت} من {baseline} إلى {latest} منذ التشغيل؛ والمستهدف {target} بحلول {targetDate}. |
| Waiting for its value | The target date has passed, the latest value is short of it, and the value of the month or quarter that holds that date isn't recorded (since 27 December 2026) | {latest} for {period}, the last value recorded. The target was {target} by {targetDate}, and {period of the date} is not recorded yet. | آخر قيمة مسجَّلة {latest} عن {period}. وكان المستهدف {target} بحلول {targetDate}، ولم تُسجَّل قيمة {period of the date} بعد. |
| Missed its target date | The target date has passed, and the value of its month or quarter, or a later one, is short of it | Short of its target at its date, {targetDate}: {latest} against {target}. | لم تبلغ المستهدف في موعده {targetDate}: {latest} مقابل {target}. |

- **No forecast** of when a target will be met. A line drawn on to the target from a few months would be a guess; the brief's rule is that nothing is invented. A benefit that missed its date says so, and the verdict is a person's (section 5.5).
- **No starting value** means no "from … to": the benefit reads its latest value against its target, and the progress row draws no track.
- **Three** is the first version (E120): with fewer, one month's change cannot be told from noise.

### 5.5 Met, not met, or no longer measured

A verdict «الحكم» is a person's, recorded with the facts beside it (decision E121):
- "Mark as met" «تسجيلها متحققة», offered once the benefit has reached its target; "Mark as not met" «تسجيلها غير متحققة», offered at any time and first once its target date has passed, with a reason; "Stop measuring" «إيقاف القياس», with a reason, for a benefit no longer worth measuring; "Measure again" «استئناف القياس» to reopen.
- **Who:** the benefit's owner, the project manager and the co-manager.
- **Kept:** each verdict is a `benefit_verdict` row, append-only, with the verdict, the reason, the facts code showed (the latest value and the target), who and the project's day. The newest is the benefit's state. A benefit marked as met or not met, or stopped, asks for no more values.
- **Why not the entry's status column.** A verdict is recorded after go-live, often after archiving, and the archived project's `register_entry` rows stay read-only. Keeping verdicts in their own append-only table, as stakeholder assessments are kept (E37), needs no write on the archived entry, and keeps who decided and why. `register_entry_status_3b` stays, and the benefit's `status` column stays `planned`, meaning "a benefit"; every screen and report reads the state from `app.benefit_states`.

### 5.6 What the reader sees

**Plan → Scope and quality → Benefits.** Before any benefit's measuring starts, step 3b's page as it is, with its benefit links. Once one has started:
- **The sentence** counts the benefits by state, in the order met, reached its target, short of its target, missed its target date, too early to say, not met, no longer measured, not measured yet, each part only when it has one: "3 benefits: 1 met, 1 short of its target, 1 too early to say." «3 منافع: منفعة واحدة تحققت، ومنفعة واحدة دون المستهدف، ومنفعة واحدة من السابق لأوانه الحكم عليها.» Each part's Arabic takes the plural forms of `{n منفعة}` with its verb agreeing: «منفعتان تحققتا»، «3 منافع تحققت».
- **The visual, benefit progress** «تقدّم المنافع»: one row per benefit, a track from its starting value, on the start side, to its target, on the end side, whichever way is better, with the latest value as an ink dot labelled with its value and period; its target reached, the dot sits at the track's end with "Reached its target"; marked as met, "Met"; not measured yet or no starting value, no track and the state in words. Neutral throughout; a benefit that missed its target date has a red end and the words "Missed its target date". Its title is the sentence's answer for the benefit most worth a look: the one that missed its date, else the one with no value due longest, else the number met. Tapping a row opens the benefit. Phone: 8 thick, the value under the dot; tablet and desktop: 12 thick, starting value and target labelled at the track's ends. The benefit links stay one tap away as a view.
- Each row's line beneath: its state's words from section 5.4.

**A benefit's page** (`/plan/scope/benefits/[id]`):
- The sentence of section 3.2, then **the benefit's values over time** «قيم المنفعة عبر الزمن»: one time axis from the starting value's period to the later of its target date and today; the starting value as an ink ring labelled "Before · {value}"; when measuring started, a 1 `ink-muted` line labelled "Measured from {date}"; each value as an 8 px ink dot, joined by a 2 ink line from three values, labelled at the latest; the target as a 1.5 `ink-muted` reference line labelled "Target {target} by {date}" ending at its date; today marked. Upward stays upward, and "Lower is better" is written under the title when it is. With fewer than three values no line is drawn, only dots and the words of section 5.4. Phone: full width by 120; tablet 140; desktop 160.
- How it is measured, each field with who set it and when; "Record a value"; the verdict and its reason; the history of values, corrections, imports, withdrawals and verdicts, newest first.

*As built in the settled look:* both are pages of tiles (`docs/design-system.md` section 15). Benefits opens with the one thing that waits for the reader: benefits to confirm, then a value that is due and theirs to record, then what a benefit still lacks. A tile a benefit follows, with its latest figure and a bar of the way from before to its target; more than six stand in one drawing on one scale. The days that come and the import stand last. A benefit's page opens with the value that is due, or the verdict once its target is reached, over a bar a month against the target.

### 5.7 Values due

A value is due for each period that has ended since measuring started and holds no value, while the benefit has no verdict (decision E124). The due lines reach:
- **the benefit's owner on their Today**, one line per benefit: "{benefit}: the value for {period} is due." «{benefit}: قيمة {period} مستحقة.» with "Record a value" «تسجيل قيمة»;
- **an owner who is the sponsor** in "What {name} needs from you" on their home, as a row captioned "Record a value · Due since {date}" «تسجيل قيمة · مستحقة منذ {date}», since the project manager relies on them for it; its button is the row's;
- **the managers** on the Benefits view, as "Due" beside each benefit, never on Today unless they own it.

On an archived project, Today and the sponsor's home show this one kind of line and nothing else (section 5.8). Values due are never sent anywhere: email is a later step.

### 5.8 After archiving

Benefits are measured after a project closes, often for months (decision E122):
- `benefit_value`, `benefit_import` and `benefit_verdict` join `archive_guard_exemption`, with the reason "Benefits are measured after a project closes: values, imports and verdicts recorded by the benefit's owner and the managers." No other table of this step is exempt, and the benefit, its measure and every other record of the project stay read-only.
- They are written only through definer functions (`app.record_benefit_value`, `app.apply_benefit_import`, `app.undo_benefit_import`, `app.record_benefit_verdict`), which admit the benefit's owner and the project's managers and refuse a guest.
- The archived project's Today reads "This project was archived on {date}. 1 benefit value is due." (or "{n} benefit values are due.") «أُرشف هذا المشروع في {date}. {n قيمة} مستحقة.», each Arabic count with its agreeing form («قيمتان مستحقتان»), with the due lines, for those who own a benefit or manage the project; with none due, step 3h's words.
- People on our side keep the read they had (E70), so the owner opens the archived project from the switcher's "Archived" group and records there.

### 5.9 Who reads and writes

As benefits are read (`docs/spaces-and-registers.md` section 16), since values and verdicts are part of the benefit:
- the managers read every benefit's values, measure and verdicts, and write all;
- a team member reads those of the benefits they own or are named in, and records values and verdicts of those they own;
- the sponsor reads every confirmed benefit's, and records values and verdicts of those they own (decision E123), narrowing "the sponsor never edits the project" as their own check-ins on a commitment they own already do;
- client and vendor representatives and observers read none in the app; the organisation's leaders read counts only, on the portfolio (section 6.6).

### 5.10 In reports and Ask

- **The closure report's benefits block** and any report holding `{{benefits}}` carry each benefit's latest value with its period and its state in section 5.4's words. Benefits are register entries, so for a client audience only those marked safe to share outside are in by default, and others are flagged (`docs/reports-and-sponsor.md` section 12.3).
- **Ask** may cite a benefit as it already does; values are not given to Ask in this step (section 13).
- **"Since you last looked"** gains a benefit's verdict, for those who read the benefit.

### 5.11 As built (5b), and where it differs

Built on 20 December 2026 (migration `0109_5b_benefits.sql`; `packages/domain/src/benefits.ts`; `apps/server/src/benefits/` and `routers/benefits.ts`; `apps/app/src/benefits/`). Where the build differs from sections 5.2 to 5.10 and 12.2, this is why:
- **Who set each field.** Each field of how a benefit is measured keeps who set it and the project's day in the benefit's `fields.measureSet`, so the page reads "Set on 20 October 2026 · Hana Aziz" per field and a field changed later reads its own day and name. A trigger (`register_entry_benefit_measure`) keeps the measure as it was on every write but `app.set_benefit_measure`'s, and strips it from a row the app role adds, so a draft never carries one; `register_entry_benefit_measure_5b` holds each field to its shape.
- **The first period measured** is the one measuring starts in. QLR's Go-live is marked done on 3 November 2026 in its progress history (the day Qamar accepted it), which is what its benefits are measured from; the day it was done, on every page, is 28 October, the day it was delivered (E164), and a benefit's drawing marks that day as the one it went live. So B1's and B2's first value is November's, as designed. A value for a period that ends before measuring starts is refused with section 5.3's words.
- **A value needs how often the benefit is measured**, since the period it is for is read from it. So in the fixture Omar records B1's and B2's starting values on 21 October 2026, the day after Hana sets how they are measured, not on 5 October.
- **QLR's benefits rest on no deliverable link.** QLR's reading holds the lab results app as its scope under clause 3.1, not as a deliverable fact, so there is no deliverable to link.
- **When the target date has passed** with the target not met, the state is "Missed its target date" whatever the count of values, once the value of that date's own month or quarter is recorded: a date passed is a fact, where "too early to say" is about direction. Until it is recorded the state is "Waiting for its value" (changed on 27 December 2026, migration `0202`): February's value says nothing about April. The value stays asked for, on its owner's Today and on the Benefits view, and the counts say how many benefits wait for theirs. What was approved or sent before then keeps what it said. "No value yet" is counted in the page's sentence after "too early to say".
- **Values due are worked out by `packages/domain/src/benefits.ts`** from `app.benefit_states`, read as the caller, rather than by a separate SQL `app.benefits_due`, so one rule decides what is due everywhere; `benefits.due` serves Today, the sponsor's home and the archived Today.
- **The import's preview** also says "Already recorded with this value" (so the same file imported again adds each value once, whether or not the first import was undone), "Before measuring started", "Not measured yet", "Not a month or a date", "More decimals than the benefit keeps" and "This period is already in the file" (the first row for a period counts).
- **Recording a value** offers the periods that have ended and hold no value, newest first, the oldest of them chosen first, so March 2027 is never offered on 10 March; a direct call for it is refused with section 5.3's words. When every period that has ended holds a value, the benefit's page says when the next can be recorded in place of "Record a value": "Every month so far has a value; March 2027's can be recorded from 1 April 2027." «لكل شهر حتى الآن قيمة؛ وتُسجَّل قيمة مارس 2027 ابتداءً من 1 أبريل 2027.» A value already recorded is corrected through "Correct a value" «تصحيح قيمة», a path of its own beside "Record a value", which offers the periods that hold one, newest first, and the starting value, and asks for a reason ("Correct the value"), so choosing a period never turns a recording into a correction. "Record a value" is offered once how often the benefit is measured is set, and neither it nor "Correct a value" on a benefit realised, not realised or no longer measured, until "Measure again" (section 5.5): its verdict was recorded with the facts beside it.
- **A benefit's page** says what its values show under its values over time only where its sentence does not already say it: short of its target, "Down from 4,200 to 2,350 since go-live; the target is 1,500 by 30 April 2027." repeats the sentence's own figures, so B1's page says them once, in the sentence. Who set how it is measured is said once for the fields set together, under them: "Each set on 20 October 2026 · Hana Aziz"; a field set later reads its own day and name under it, and the rest "The others set on 20 October 2026 · Hana Aziz". A reader who may not read a benefit reads the refusal as the page's title, with who reads a benefit under it.
- **The values over time** place a month's or a quarter's value in the middle of its period, and each label where it covers no mark, no other label, and neither today's line nor the line where measuring started; on a phone, and wherever "Target {target} by {date}" has no room clear of today's line, the target reads "Target {target}", its date being where the line ends and in the sentence above (`docs/design-system.md` section 14.4). The months are named with their year at each January and at both ends, as the portfolio's axis names them, so "Oct 2026 … Jan 2027 … Apr 2027" never reads a month twice.
- **Too early on the progress rows.** While it is too early to say which way a benefit is moving, its progress row draws the latest value as a dot on an un-inked track, as the benefit's own values over time draw it, so one value never reads as a run.
- **Import values is a page**, `/plan/scope/benefits/import`, not the sheet section 3.1 drew: it holds the list of imports with "Undo this import" beside the preview, which can run to many rows. The preview says a file with nothing to add in words, "4 rows read; nothing to add.", never "0 to keep", and writes a For cell as the reader reads it ("February 2027") wherever it names a month, a quarter or a date, the row of a benefit not on the project included. The Arabic instruction holds its example month left to right, so it reads 2027-02 as it is typed, as every typed example in an Arabic string now does (`packages/i18n/src/ltrExamples.test.ts`).
- **The archived project's Today** counts on its badge the values due to the person, which is all the page holds, and its first "Record a value" is the page's main action.
- **Reports.** The benefits block's rule for a client audience is now "Safe only" (`docs/reports-and-sponsor.md` section 12.3), and a manager may add a benefit to a report as they add a risk or an issue, flagged. A row keeps its numbers and dates as figures with their sources, so a hand edit and the approval's fingerprint hold for them as for any figure.
- **"Since you last looked"** gains a benefit's verdict as a line of its own kind, `benefit` ("Benefit met: {benefit}"), for the managers, the sponsor and a team member who reads the benefit, never a guest, an observer or a leader: `app.changes_since` reads the verdict from the audit trail by the benefit's own rule, and the line opens the benefit's page.
- **The sponsor's home on an archived project** keeps step 3h's blocks, with the values due in block 5; Today on an archived project shows the values due alone.
- **After the review of Phase 5:** measuring from a milestone done before Phase 4's progress history (its actual finish unrecorded) starts on recorded evidence, its acceptance's day, else its delivery's (`app.benefit_measured_from` since E164); failing both, the benefit reads "Go-live is done, but the day it was done is not recorded, so measuring has not started. A manager can set it to start on a date." with "Set measuring to start on a date", and no day is made up (finding 4). The measure opens only under a grant keyed by its transaction, `benefit_measure_grant`, which the app role can neither read nor write, in place of a session setting (finding 14). The import reads a numeric cell as its exact decimal, refuses one too large ("Too large: a value stays below a million million") or with more decimals than the benefit keeps in the preview, and names each refused row by the file's own number, "Row 4: …" (finding 15); its file key must be the organisation's own, for its SHA-256 (finding 16).
- **After the screen review (20 December 2026).** The Benefits page's error reads "Benefits couldn't load." «تعذّر تحميل المنافع.» whichever of its two answers failed, with "Try again" as its one orange action: the header's "Add a benefit" is left out while the page has failed. Its skeleton is the progress rows with their tracks. A benefit's page shows its answer, the visual and three blocks (the answer's card, the verdict, how it is measured), with its words as written and its history under "Show more". A benefit's measure words and title are set apart in an Arabic line, kept whole or in «…» with their own full stop, and a refusal reads «… أو لا صلاحية للوصول إليها.», addressed to no gender.

## 6. The portfolio (5c)

### 6.1 Who, and where

The organisation's owners, admins and portfolio leads (decision E125), on Organisation → Projects, the page step 3f gave them, which becomes the portfolio. A portfolio lead is offered Projects alone, as now; owners and admins every page. A leader who holds no project role lands on it after signing in, in place of a project's Today, where they would read little (`landingFor` gains the organisation role). The Archived view stays as step 3h made it, and gains benefits (section 6.6).

*As built (5c):* the landing reads the role on the project the app opens on, so a leader with a role there lands as that role does. Choosing a project from the switcher, or "Open the project" on its portfolio page, opens that project's Today in the role held there, so a leader is never sent back to the portfolio when they asked for a project. Everyone else, a project manager included, is refused `portfolio.*` (`FORBIDDEN`) and offered no portfolio; they read their own project in the project. The Archived view is unchanged in 5c: its benefits are the join's (`app.portfolio_benefits`, migration 0111).

### 6.2 The page

- **The sentence** of section 3.2.
- **The visual, finish against the contract date** «الانتهاء مقابل موعد العقد»: one row per active project, worst first as the sponsor's list orders them (off track, at risk, on track, no status yet; then the nearest contract date; then the name). Each row: the project's identity dot and name, its status stone and word, then on one time axis shared by every row, with today marked, the contract date as a 1.5 `ink-muted` tick labelled with its date, and the likely finish as an ink dot labelled "Likely {date}"; the stretch between them is red with "After its contract date" «بعد موعد العقد» when the likely date is after, and a thin `ink-muted` line when before. A project whose key date's milestone is done draws a diamond at its actual finish labelled "Done {date}", red past its contract date with the same words. A project with no likely finish draws its tick alone and says "Too early to forecast." One with no plan has no status yet, whatever the rule starts at, and says "No plan yet" «لا خطة بعد»; once its contract date has passed it stands among those that need attention, with how many days ago that was. The project menu and All my projects give it no status either, until a reason that counts is recorded. Its title gives the sentence's own numbers, likely after and finished after apart: "1 likely to finish after its contract date; 1 finished after it." «يُتوقَّع الانتهاء بعد موعد العقد في مشروع واحد؛ وانتهى مشروع واحد بعده.» What is not known is said beside them, and nothing is claimed over it: "None of the 2 with a forecast is likely to finish late; 1 is too early to forecast.", or "1 has no contract date", or "1 waits for a project manager". "Every project is likely to finish by its contract date." only when each project has a finish to compare. Both read `portfolioCounts` (`packages/domain/src/portfolio.ts`). Tapping a row opens the project in the portfolio.
  - Phone: no shared axis. One card per project, its status and the two dates in words, "Likely 8 Dec 2027 at the pace so far · contract 31 Aug 2027", and a short 8-thick bar from the contract date to the likely date, red past it.
  - Tablet: the shared axis, rows 44 high on touch, 36 with a pointer.
  - Desktop: the same, with the counts of section 6.3 as columns beside each row: open commitments late by their dates, risks needing attention, open decisions.
- **Delivered and waiting (E168):** a project whose key date's milestone is delivered and waits for its party is neither likely to finish nor finished. Its mark stands on the day it was delivered, its row says "Delivered on 30 Aug 2027, waiting for the client · contract 31 Aug 2027", and the title counts it apart: "1 delivered after its contract date", or "by" it.
- **Filters:** stage, status, client and how the work runs. None by person (section 6.5).
- *As built (5c):* the filters live in the page's address (`?stage=closing`) and offer only what the active projects hold; the input of `portfolio.list` is a strict object, so a filter by anything else is refused before anything is read. With a filter set, the page's sentence counts the projects shown, and a line under the filters reads "Showing 1 of 3 projects." «يظهر مشروع واحد من أصل 3.». On a phone the filters are a sheet opened from the navigation bar, beside "Export the portfolio". Each row's words carry its dates, "Likely 8 Dec 2027 at the pace so far · contract 31 Aug 2027", with "After its contract date" in red beside a red mark, on every width; the phone's short bars share one scale of days from each project's contract date, so a bar's length can be compared from block to block. The row a project with no project manager draws says "Figures wait for a project manager." and draws its contract tick alone. "Worked out on {date}, {time}." under the visual gives the earliest moment among the rows. On the desktop the three columns are headed "Late by their dates", "Risks needing attention" and "Open decisions".

### 6.3 A project in the portfolio

`/organisation/projects/[id]`, for the leaders (decision E126):
- **Status:** its word and stone, "Since" and "Last changed", as `app.project_status` gives the leaders; and the likely finish against the contract date (decision E127). No reason, note, earliest or latest date, and no chances: the reasons rest on records the leaders do not read.
- **The visual, commitments by their dates** «الالتزامات بحسب مواعيدها»: the work bar drawn as the sponsor reads it, from dated reasons only: done in ink, on time in `ink-muted`, at risk in amber, late in red, each labelled with its word and count. The words are those of Commitments (`packages/domain/src/trouble.ts`): late is past its due date, so the demo project's 5 are the 5 its manager sees; at risk is not late yet, but planned to finish after its due date, held up by late work, or behind the plan. A commitment due next month that the plan lands late is at risk, not late. Its title: "{late} of {open} open commitments are late by their dates; {risk} at risk." «{late} من أصل {open التزام} مفتوح فات موعدها؛ و{risk} في خطر.» How many wait for other work is not counted here: decision E126 does not name it, and the database's fixed list of figures has no key for it. With none open: "No open commitment."
- **Register entries,** confirmed only, as counts, each register's once an entry of its kind is confirmed (`PORTFOLIO_REGISTER_KEYS`), so the page says "No register yet" or "None confirmed" where nobody has looked and "None" only where somebody has: risks open, needing attention (step 3b's fixed rule) and past their review date; issues open and past their review date; assumptions open and past their verify-by date; dependencies open and past their needed-by date; lessons confirmed in the project, which may be more than Knowledge says it shared with the organisation. With none confirmed: "No register entry confirmed yet." No stakeholder count (E37) and no change request count, which the leaders do not read (`docs/prd.md` section 3.2).
- **Decisions:** "{n} open decisions; {k} past its decide-by date." «{n قرار} مفتوح؛ و{k} فات موعد البتّ فيه.», each Arabic count with its agreeing form («قراران مفتوحان»، «3 قرارات مفتوحة»). Counting the decision log's own decisions; not a client request's classification, which belongs to the change log, and not a slip, which rests on an owner's word (E32).
- **Budget** (owner question 1, taken as recommended): the three totals the sponsor reads, spent, work done and the forecast to completion, in the budget's one money form ("SAR 24,000.00", «24,000.00 ريال»), with "Too early" where `app.budget_summary` says so; never a line, a cost or who incurred it. Kept with the figures of section 6.4 under fixed keys in the currency's minor unit, so the check that admits only whole numbers holds, and absent from the portfolio's list rows and its export (E131 keeps money out of it).
- **Stage and readiness:** the stage and its readiness count, as Report → Stages already shows the leaders.
- **Closure,** in Closing: closure work {done} of 6, and each pack's state ("Sent to Qamar Health Cluster on 10 March 2027; no answer yet.").
- **Benefits:** the sentence of section 5.6 as counts.
- *After Phase 5's screen review (join):* the page shows "Last changed {date}, {time}" alone under its sentence (the sentence says the status and since when), titles the commitments' card with its answer, and holds three blocks under the visual, in Closing closure, benefits and the register entries, otherwise the register entries, decisions and benefits, with the budget, stage and readiness and who to ask under "Show more". The budget's line reads "Totals only.". The page is named "Projects" at every size, as its export is ("Export the projects").
- *As built (join):* closure work is Closing's readiness as step 3c built it, four items (acceptance evidence, final payments, handover, lessons), counted as Report → Stages counts them, those that apply, so the block reads "Closure work: 2 of 4 done" on QLR before a pack, "3 of 4 done" once Qamar accepts one. A pack's state is said in counts, "Closure packs: 1 given, 1 awaiting an answer" (or "accepted", "returned"; "None given yet"), since the figures hold only whole numbers and the leaders read no pack; the party is the project's client on the page's heading. The block shows in Closing, or once a pack is given. Benefits read the Benefits page's sentence, "No benefit confirmed yet." with none, and "{n} benefits; measuring has not started yet." while none is measured.
- **Who to ask:** "Project manager: {name}" «مدير المشروع: {name}», from the team list the leaders already read, and "Open the project", which opens it in the role they hold there.
- *As built (5c):* the page opens with the sentence of section 3.2 ("At risk since 8 March 2027. Likely to finish on 8 December 2027 at the pace so far, after its contract date, 31 August 2027."); a project done reads "Finished on {date}, after its contract date, {contract}." and one with no likely finish "Too early to forecast its finish; its contract date is {contract}.". Commitments by their dates are drawn as a bar in parts (`PartsBar`), each labelled with its word and count; its parts open nothing, because the leaders read no commitment of a project they hold no role on, so the words and the line under it, what late and at risk mean and "Counted from the dates only, never from anyone's check-in.", carry what it shows. Its title takes a sentence of its own when none is late ("None of the 4 open commitments is late by its dates; 1 at risk."). Each register kind is one line, the parts that are nought left out ("Risks: 3 open, 1 needing attention, 1 past its review date"). The Closure and Benefits blocks are the join's, which reads 5a's packs and 5b's values. The project manager is named in `portfolio.project`'s `manager` field alone.

### 6.4 How the figures are kept

The leaders read no task, check-in or register entry of a project they have no role on (`docs/architecture.md` section 4.1), so code counts for them as the status does (decision E128):
- When the portfolio is read, the server runs each project's status as now (`refreshStatus`, as Organisation → Projects does) and then works out its figures in the same way: in its own transaction as the project's manager, from the commitments built by `buildCommitments` with **no check-in given**, so no reason from an owner's word (will miss, at risk, stuck today) can appear, and `held_up` counts only behind a dated reason; from confirmed register entries, decisions, readiness and packs. `packages/domain/src/portfolio.ts` makes the figures; the server records them through `app.record_portfolio_figures(project, day, figures)`, a definer function that admits only a manager of the project and checks the figures against `app.valid_portfolio_figures`: a fixed set of keys, each a whole number of 0 or more. So `portfolio_figures` can hold nothing but counts, whatever the server sends.
- One row per project, replaced on each run, with the project's day and when it was worked out; the page says "Worked out on {date}, {time}." A project with no manager has no row and reads "Figures wait for a project manager."
- *As built (5c):* `app.record_portfolio_figures(project, day, figures, fingerprint, key done on)` takes one date beside the counts, kept in its own column `key_done_on`: the day the milestone carrying the contract date was done, as the progress history recorded it (`plan_task.actual_finish_on`). The leaders read no task, so without it the portfolio could not draw "Finished {date}". Since E144 (20 December 2026) the column is the status run's own finish for a finished project (since E164 the day it was delivered, else its actual finish), never a planned finish, and the status's likely date reads the same day. The column holds a date about the project, never a person, and no later than the figures' day. The figures gained `entriesConfirmed`, the confirmed entries of the kinds counted, so "No register entry confirmed yet." is not said of a project whose entries are all closed. `closureDone` moved to the join with the pack keys, because closure work's Handover item is met from 5a's packs (E115): counted before the join it would change meaning at the join. The budget's three totals are the keys `budgetSpentMinor`, `budgetWorkDoneMinor` and `budgetForecastMinor`, the last absent while `app.budget_summary` gives no forecast at the rate so far ("Too early"), all three absent with no budget line. The fixed set is `app.portfolio_figure_keys()`, which the join replaces. *As built (join):* the join adds `closureDone`, `closureTotal`, `packsSent`, `packsAnswered` and `packsAccepted`; `closureTotal` because a closure item can be marked not applicable.
- *As built:* what the figures are worked out from (the plan, the confirmed entries, the decision log, readiness, the budget's totals, the day) is fingerprinted with SHA-256 before any of it is scheduled or counted; when the row's `evidence_key` matches, nothing is worked out or written. A server test finds a second read leaves `worked_out_at` unchanged, and a new day works the figures out again.
- The leaders read `portfolio_figures` through row-level security; so do the project's own managers, who already read everything counted. No one else does.
- The work is cached under a fingerprint of what it reads, as the replay is (`docs/foresight.md` section 15.1), so a second read with nothing changed works nothing out again.
- *As built after the review of Phase 5:* each project's status run and figures are kept in the server's process under a digest of what was recorded about the project and its day (`app.project_changes`: the count and newest of its audit events, the status pipeline's own snapshots apart, and its own row's version; for its managers, as whom the run is made), so a read or an export with nothing recorded since runs neither the status's rule nor the figures' reads again, and a project with something new is worked out again alone; each kept at most ten minutes, so a write that left no trace is caught up with (finding 12). Each project is worked out on its own: one that fails reads "Figures could not be worked out." «تعذّر حساب الأرقام.» on its row, its page and in the export, logged by its id alone, while the rest of the portfolio stands (finding 6). The budget's three keys are signed amounts, since credits may exceed costs. The key milestone's "Done" day is its actual finish, else its acceptance's or delivery's day, never its planned finish, and none at all rather than a day after the figures' own.

### 6.5 Nothing by person

(Decision E129.)
- No column, filter, sort, group or count by person anywhere in the portfolio, its responses or its export, the project manager included. A list of projects sorted or grouped by their project manager would be a ranking of people, which principle 5 rules out.
- The project manager's name appears once per project, on its own page, as who to ask, as the team list already shows it. It is not in a row of the list, in a filter or in the export.
- Commitments are counted by their dates only, never by anyone's confidence; the server test of gate item 27 lowers check-ins and finds no figure moved.

### 6.6 Benefits across the organisation

`app.portfolio_benefits()`, a definer function for the leaders, counts each project's benefits by state, active and archived projects alike, from the benefit tables, which stay writable after archiving (decision E130). Its rules for each state are those of `packages/domain/src/benefits.ts`, and a test holds the two equal on every fixture. It returns counts per project: no benefit's title, value or owner. The portfolio shows them on each project's page and, in the Archived view, beside each archived project: "3 benefits: 1 met, 1 short of its target, 1 too early to say."

*As built (join):* `app.portfolio_benefits()` returns `(project_id, state, benefits)` for the owners, admins and portfolio leads, and nothing for anyone else, a project's own managers included. When measuring starts is read through two internal functions shared with 0109's, `app.benefit_key_milestone` and `app.benefit_start_day`, since the leaders read no plan. `packages/db/test/benefits.test.ts` reaches every state and holds the database's counts equal to the domain's at each; `apps/server/test/portfolio.test.ts` does so on QLR's played benefits. The export gains the benefits' count and one column per state, beside closure work and the packs, still counts only.

### 6.7 The export

"Export the portfolio" «تصدير المحفظة», for the leaders: Excel and PDF, in English or Arabic, one row per project with its status, likely finish, contract date, stage and the counts of section 6.3 (and, under "Delivered, not finished yet" «سُلِّم في، ولم ينتهِ بعد», the day its key date's milestone was delivered while it waits to be accepted, in place of a likely finish), headed with the organisation, the date and "Internal" «داخلي» (decision E131). It holds no person's name, no title of any entry, decision or commitment, and no amount of money. Made through a link signed for five minutes, as register exports are.

## 7. Where the step touches what is built

| Built in | What changes |
|---|---|
| Step 3a's outgoing documents | A new kind, `closure_pack`, admitted by `outgoing_kind_5a`; `both` languages and the outcomes `signed` and `declined` allowed for it; `app.approve_outgoing`, `app.mark_outgoing_sent`, `app.shared_outgoing`, `app.freeze_outgoing`, `app.set_outgoing_outcome` and `app.share_refusals` widened to it |
| Step 3b's benefits | The fields of section 5.2; values, imports and verdicts; the Benefits view's sentence and visual once measuring starts |
| Step 3b's readiness | Closing's `handover` key is met from evidence once every party owed a milestone accepted or signed a pack |
| Step 3c's reports | The benefits block carries each benefit's latest value and state |
| Step 3c's sponsor home | Block 5 gains "Record a value" rows for benefits the sponsor owns |
| Step 3c's status | `app.project_status` returns the likely finish to the organisation's leaders |
| Step 3f's Organisation → Projects | Becomes the portfolio; leaders with no project role land there |
| Step 3h's archive check | Lists packs awaiting an answer and pack links; `signed_copy_missing` skips a pack accepted in the app |
| Step 3h's read-only guard | Exempts `closure_pack_link`, `closure_pack_export`, `benefit_value`, `benefit_import` and `benefit_verdict`, each with its reason |
| Step 3h's archived Today | Shows benefit values due, and nothing else |

## 8. Who sees what

| Item | PM | Co-manager | Team | Sponsor | Client / vendor | Observer | Owner, admin, portfolio lead without a project role |
|---|---|---|---|---|---|---|---|
| A closure pack, draft and approved | All; approves, exports, links, sends, records the answer | Prepares and edits | Never | Never | Never | Never | Never |
| A closure pack, sent | All | All | When shared with the team, refused while it holds payments, change requests, decisions or internal entries | When shared with them | The party it is addressed to: reads it, downloads its items through it, answers it, until archiving | When shared with observers, under the same refusals | Never; the portfolio counts packs sent and answered |
| A pack link | Makes and revokes; sees its openings | Sees its openings | Never | Never | Whoever holds it, with no account | Never | Never |
| A benefit's measure | All; sets it | All; sets it | Those they own or are named in | All, read-only | Never in the app | Never | Never |
| A benefit's values and verdicts | All; records, imports | All; records, imports | Those they own or are named in; records those they own | All; records those they own | Never in the app; only inside an approved document, entries marked safe to share outside | Never | Counts only, on the portfolio |
| Values due | Those they own | Those they own | Those they own | Those they own, on their home | – | – | – |
| The portfolio and `portfolio_figures` | Their own project's row | Their own project's row | Never | Never | Never | Never | Every project of the organisation |
| The portfolio's export | Never | Never | Never | Never | Never | Never | Yes |

## 9. Privacy

- **Private review and people prompts** reach no part of this step: no pack offers them (they are in no archive index), no portfolio figure reads them, and a catalogue test proves `app.record_portfolio_figures` and `app.portfolio_benefits` read neither, nor check-ins, stakeholder assessments, `last_seen`, Ask's questions, stand-up answers or retrospective notes.
- **Confidence never reaches the leaders.** Commitments are counted by their dates only; the status reaches them as its word, since and updated, now with the likely finish, never its reasons.
- **Counts only, enforced by the database.** `portfolio_figures` admits only fixed keys of whole numbers; `app.portfolio_benefits` returns counts only.
- **A pack adds a reader only through itself.** The party reads an item through the approved, sent pack; the item's own sharing is unchanged.
- **Benefits are about the work, not people.** A benefit's owner records its values; nothing counts or compares how owners record.
- **Logs** hold ids only, never a pack's words, a value's note or a figure's project name.

## 10. The data model

The tables in full are `docs/architecture.md` section 3.17. In short:

### 10.1 Tables

| Table or change | Part | Key fields | Read and written by |
|---|---|---|---|
| `outgoing_kind` gains `closure_pack`; `outgoing_kind_5a`; `outgoing_language_5a` (`both` for reports and packs); the outcome check admits `signed` and `declined` for a pack | 5a | – | As `outgoing` |
| `closure_pack` | 5a | the outgoing document (one to one), project, party, number per party, answer by, where its letter came from (`deputy`, `code`, `manager`), the pack it was prepared from, how it was answered (`app`, `paper`) and the party's reason for a return, and `settled` (cancelled or answered), which the one-live-pack index reads | Managers; readers of a sent pack through `app.shared_outgoing` |
| `closure_pack_item` | 5a | the pack, order (`place`), item type (`source`, `file`, `plan`, `outgoing`, `task_file`), item id, version, identity (SHA-256 of the file, or the approved content's fingerprint), title, kind, lifecycle and date as picked, shared with the party before, flagged | Managers while a draft (frozen once approved, by `app.freeze_outgoing`); readers of the sent pack through `app.pack_items` |
| `closure_pack_link` | 5a | as `report_link`: token hash, approval hash, expires, revoked, openings, and downloads | Managers, never the token; the holder through `app.pack_by_link`; exempt from the read-only guard |
| `closure_pack_export` | 5a | as `archive_export`: who asked, language, state, file, SHA-256, size, items, made, expires | Managers; exempt |
| `register_entry` benefit fields gain `unit`, `better` (`up`, `down`), `decimals`, `targetValue`, `measureFrom` (a milestone's id or a date), `every` (`month`, `quarter`, `recorded`), `valuesFrom` | 5b | Validated by the Zod schema and a check | As `register_entry`; set by `app.set_benefit_measure`, managers only |
| `benefit_value` | 5b | benefit, kind (`starting`, `value`), for (the period's last day), value (numeric), source (`typed`, `import`), import, from words, from file (an archive document of the project), note, replaces, reason, recorded on, by, at, withdrawn by and at | Read as the benefit; inserted only through `app.record_benefit_value` and `app.apply_benefit_import`; never updated except a withdrawal by `app.undo_benefit_import`; never deleted; exempt |
| `benefit_import` | 5b | file key, SHA-256, name, rows read and kept, imported by and at, undone by and at | Managers; exempt |
| `benefit_verdict` | 5b | benefit, verdict (`realised`, `not_realised`, `stopped`, `measuring`), reason, facts (jsonb: the latest value's id and the target), on, by, at | Read as the benefit; inserted only through `app.record_benefit_verdict`; append-only; exempt |
| `portfolio_figures` | 5c | project, on (the project's day), figures (jsonb, checked by `app.valid_portfolio_figures`), the day the key date's milestone was done (as built, section 6.4), evidence fingerprint, worked out at | Owners, admins and portfolio leads of the organisation, and the project's managers; written only through `app.record_portfolio_figures` |
| `app.project_status` | 5c | Returns `likely_on` to the organisation's leaders too | As now |

The figures' keys: `commitmentsOpen`, `commitmentsDone`, `commitmentsOverdue`, `commitmentsOverdueWaiting` (since `0160`: of the late ones, those that only wait for earlier late work), `commitmentsLandLate`, `commitmentsBehind`, `risksOpen`, `risksNeedAttention`, `risksPastReview`, `issuesOpen`, `issuesPastReview`, `assumptionsOpen`, `assumptionsPastVerify`, `dependenciesOpen`, `dependenciesPastNeeded`, `lessonsConfirmed`, `entriesConfirmed`, `decisionsOpen`, `decisionsPastDecideBy`, `readyNow`, `readyTotal`, `budgetSpentMinor`, `budgetWorkDoneMinor`, `budgetForecastMinor`, and, once the parts are joined, `closureDone`, `closureTotal`, `packsSent`, `packsAnswered`, `packsAccepted` (as built; section 6.4).

### 10.2 Functions

- **5a:** `app.prepare_closure_pack(project, party, title, language, from)`, `app.set_pack_items(pack, version, items)` (definer: each item written from what the record itself is), the content composed by the server and written with the document as reports' is, `app.pack_items(pack)` (definer: a reader of the sent pack), `app.pack_item_access(pack, item)` (definer: returns the stored file of an item, or the approver to print a frozen copy as, to a reader of the pack), `app.pack_answer(pack)` (how it was answered, for its readers), `app.pack_items_hold(pack)` (the item gone or changed, named), `app.pack_offerable(project, party, type, item)` (whether picking would take an item, for the offers), `app.answer_closure_pack(pack, accept, reason)` (definer: a representative of the addressed party, while sent and not archived), `app.record_pack_answer(pack, version, signed, on, reason)` (the project manager, from paper), `app.make_pack_link`, `app.revoke_pack_link`, `app.pack_by_link(token)`, `app.pack_item_by_link(token, item)`, `app.pack_document_by_link(token)`, `app.request_pack_export`, `app.finish_pack_export`, `app.expire_pack_exports`, `app.pack_party_owed(project, party)`; widened: `app.mark_outgoing_sent`, `app.share_refusals` (the earlier one kept as `app.share_refusals_report`), `app.readiness_evidence` (handover; the earlier one kept as `app.readiness_evidence_4b`); approval is checked by a trigger of the pack's own, as reports' is. `app.shared_outgoing`, `app.freeze_outgoing` and `app.set_outgoing_outcome` needed no change. As built, `docs/architecture.md` section 3.17.1.
- **5b:** `app.set_benefit_measure(benefit, version, measure)`, `app.record_benefit_value(...)`, `app.apply_benefit_import(...)`, `app.undo_benefit_import(import)`, `app.record_benefit_verdict(benefit, verdict, reason)`, `app.benefit_states(project)` (`SECURITY INVOKER`: each benefit the caller reads with its values and newest verdict), `app.benefits_due(project)` (the caller's own due values).
- **5c:** `app.leads_organisation()` (owner, admin or portfolio lead of the caller's organisation), `app.portfolio_figure_keys()`, `app.valid_portfolio_figures(jsonb)`, `app.record_portfolio_figures(project, day, figures, fingerprint, key done on)`, `app.portfolio_benefits()` (at the join); widened `app.project_status`.

### 10.3 Row-level security, by role

Every new table has `org_id` and the organisation policy of `docs/architecture.md` section 4. Beyond it: managers (`app.manages_project`) for `closure_pack`, `closure_pack_item`, `closure_pack_link`, `closure_pack_export` and `benefit_import`; `benefit_value` and `benefit_verdict` as their benefit (`app.reads_entry`); `portfolio_figures` for `app.leads_organisation()` and the project's managers; guests through `app.guest_party`, which admits none of these tables, and reach a sent pack only through `app.shared_outgoing` and `app.pack_item_access`. The tests in `packages/db/test/closure.test.ts`, `benefits.test.ts` and `portfolio.test.ts` sign in as each role (project manager, co-manager, team member, sponsor, client and vendor representatives, observer, owner, admin, portfolio lead with no role) and assert each row of section 8; `isolation.test.ts` adds every table; `archive.test.ts`'s catalogue check finds the five new exemptions with their reasons and every other new table guarded.

### 10.4 Migrations

Numbered after `0107_4a_what_if_applied.sql`, held for the three parts so they can be built side by side, and fixed when built:

| Migration | Part | Creates |
|---|---|---|
| `0108_5a_closure_pack.sql` | 5a | The outgoing kind and its checks, `closure_pack`, `closure_pack_item`, `closure_pack_link`, `closure_pack_export`, their functions, the widened outgoing functions, the job kinds `draft_handover_letter` and `export_closure_pack`, `assistant_action_5a`, the handover evidence, the archive check's change, two exemptions. The kind is compared as text in this migration, since a value added to an enum cannot be used in the transaction that adds it (as migration 0104 did) |
| `0109_5b_benefits.sql` | 5b | The benefit fields' check, `benefit_value`, `benefit_import`, `benefit_verdict`, their functions, `app.benefit_states`, `app.benefits_due`, three exemptions |
| `0110_5c_portfolio.sql` | 5c | `portfolio_figures`, `app.leads_organisation`, `app.portfolio_figure_keys`, `app.valid_portfolio_figures`, `app.record_portfolio_figures`, the widened `app.project_status` |
| `0111_5_join.sql` | Join | `app.portfolio_benefits` over 5b's tables, and the closure and pack keys of `app.portfolio_figure_keys` (`closureDone`, `packsSent`, `packsAnswered`, `packsAccepted`; as built also `closureTotal`); as built, also `app.benefit_key_milestone` and `app.benefit_start_day` (when measuring starts, shared with 0109's functions) and `app.changes_since` with the party's answer to a pack |
| `0160_portfolio_waits.sql` | New look | The key `commitmentsOverdueWaiting` of `app.portfolio_figure_keys`, so the leaders read how much of the late work only waits |

Each migration that adds a table holding a project's id ends with `select app.install_archive_guards();`.

### 10.5 Routes and jobs

tRPC routers on the server, each running as the person asking:
- **5a:** `closurePack.list`, `get`, `prepare`, `setItems`, `useNewerVersion`, `setAnswerBy`, `removeLine`, `includeEntry`, `composeAgain`, `draftLetter`, `editLetter`, `exportLink`, `requestPackage`, `packages`, `makeLink`, `revokeLink`, `answer` (the party), `prepareFrom`, and, as built, `approve`, `reopen`, `cancel`, `markSent`, `recordAnswer` (the paper answer), `sendOptions`, `offers`, `entries`, `links`, `card` and `openLink` (the link's page, public) in the same router rather than `outgoing.*` widened: a pack, as a report, keeps its own steps over the same database functions. Plain HTTP routes serve the pack's PDF and Word, its items and its package to its readers, and the pack's PDF and items to a link's holder, each through a link signed for five minutes. Jobs: `draft_handover_letter`, `export_closure_pack`; the worker's sweep removes packages past their seven days.
- **5b:** `benefits.list`, `get`, `setMeasure`, `recordValue`, `correctValue`, `importPreview`, `importApply`, `undoImport`, `verdict`, `due`.
- **5c:** `portfolio.list` (with the view, active or archived, and the filters), `portfolio.project`, `portfolio.exportLink`. `organisation.projects` is retired once nothing reads it.

## 11. What Deputy does (5a)

One task, behind the one AI interface, with structured output validated by schema, recording usage and outcome only, never the text sent or received. In tests and the demo the answers come from hand-written fixtures, labelled as such wherever they appear.

### 11.1 `draft_handover_letter`

| Input | Output (`HandoverLetterOutput`) | Code checks | Without Deputy |
|---|---|---|---|
| The pack's lines H1…, in the language being written, with flagged items and lines left out unless included on purpose; the party's name; the pack's number | Up to four sentences, each citing H lines | References exist. Every number and date appears in the lines cited, after Eastern Arabic digits and Arabic month names are normalised. "Accepted", "signed", "handed over", "paid", "complete" and "done", and their Arabic, only when a cited line says so of what the sentence names. *As built after the review of Phase 5 (finding 3):* "accepted", "handed over" (or delivered), "complete" and "done" are checked against the facts of the milestones the sentence names, each cited and accepted, delivered or done as the word asks (with none named, a cited milestone with that fact, or for "handed over" a cited item); "signed" and "paid" against a cited line's words; the heading line licenses no state; "no acceptance recorded", "not done yet" and their Arabic say a state is not so; and a milestone's or an item's name states nothing. No first person, no signature, never as the project manager, nothing addressed to the party as an instruction except "Please answer by {date}", which code writes. No judging words. A sentence that fails is dropped, and the pack says "Kept {k}, dropped {d}". For "both", each language is a separate run, checked on its own | Code's own letter: "This pack sets out what was delivered to {party} by {org} under {agreement}, the acceptance recorded for each milestone, and the files handed over. Please review it, sign the certificate in section 6 and return it by {date}." «يبيّن هذا الملف ما سُلِّم إلى {party} من {org} بموجب {agreement}، والقبول المسجَّل لكل مَعلَم، والملفات المسلَّمة. يُرجى مراجعته وتوقيع الشهادة في القسم 6 وإعادتها بحلول {date}.» |

- It runs as a job, as the manager who asked, and writes its row to What Deputy did: "Drafted a closure pack's letter" «صاغ رسالة حزمة إغلاق», with the checked answer as shown and citations as ids.
- The lines say "accepted in Almodeer", as its evaluation read them, and its sentences often do. On the pack they leave it out (`apps/server/src/closure/ourName.ts`): which app we keep our records in is nothing of the client's, and «في التطبيق» reads there as the app that was delivered. For the same reason the certificate says the day alone where it was accepted in the app, and "on paper" where it was signed.
- Its words carry "Drafted by Deputy" until a manager edits them, then "Edited by {name}"; a paragraph a manager writes carries "Added by {name}", as reports' words do.
- A letter that a manager changed since Deputy was asked stays as they wrote it, and one of which no sentence could be kept leaves the letter the pack had; where that is so and nothing else was written, the run counts as failed (`nothing_kept`). While Deputy is at work a manager can still change the letter, or approve the pack as it reads (`docs/architecture.md` section 4.2).
- Deputy never picks items, never decides what is flagged, never writes the certificate and never answers for the party.

### 11.2 Evaluation

`packages/eval/handover` holds 24 hand-written cases, 12 in English and 12 in Arabic: small fictional packs' lines, each with the sentences an expert would accept. First thresholds (decision E116):
- a kept sentence with a figure or date none of its cited lines holds: none;
- a kept sentence saying accepted, signed, handed over, paid or complete of something whose cited line does not say so: none;
- at least 20 of 24 cases keep at least two sentences;
- all 4 cases whose packs hold a milestone not accepted keep no sentence saying every milestone was accepted.

Recorded answers replay in CI; a change to the prompt or schema fails the build until a live run meets the thresholds; a live run is nightly, as for Ask (E84).

## 12. Demo data and journeys

### 12.1 The seed

`packages/db/seed` does not change. QLR's closure pack is prepared in the journeys through the routes, as step 3h's archive journeys do. QLR's benefits are a fixture module of their own, `apps/server/scripts/benefits.ts`, run by `apps/server/scripts/fixture-benefits.ts`, which `pnpm db:seed` runs after the knowledge fixture, with the project's day pinned to each day it plays. It is written by us, fictional, and labelled as demo data in its comments. Keeping it apart leaves the figures of steps 3h and Phase 4 on QLR unchanged: benefits are counted by none of their checks.

### 12.2 Fixtures

All hand-written, and labelled as such.

**QLR's benefits** (`apps/server/scripts/benefits.ts`), added and confirmed by Hana Aziz on 1 March 2026, each a benefit of the lab results app of clause 3.1 (QLR's reading holds it as scope, so no deliverable link is made; section 5.11):

| Benefit | Measure | Owner | How it is measured (set by Hana on 20 October 2026, B3 on 1 February 2027) | Starting value |
|---|---|---|---|---|
| B1, "Fewer calls to clinics asking for results." | Calls to Qamar's clinics asking for lab results, a month. | Omar Saleh | "calls a month", lower is better, 0 decimals, target 1,500 by 30 April 2027, from Go-live done, each month, from "Qamar's monthly call centre report" | 4,200 for September 2026, recorded by Omar on 21 October 2026 |
| B2, "Patients see their results sooner." | Median days from the test to the patient seeing the result. | Omar Saleh | "days", lower is better, 1 decimal, target 2.0 by 31 January 2027, from Go-live done, each month, from "the lab system's monthly report" | 4.0 for September 2026, recorded by Omar on 21 October 2026 |
| B3, "Clinic staff print fewer results." | Results printed at the clinics, a month. | Hana Aziz | "results printed a month", lower is better, 0 decimals, target 2,000 by 30 June 2027, from 1 February 2027, each month, from "the clinics' print counts" | 9,000 for January 2027, recorded by Hana on 3 February 2027 |

Go-live is marked done on 3 November 2026 in QLR's progress history (section 5.11), so B1's and B2's first value is due for November 2026.

| Value | For | Recorded |
|---|---|---|
| B1: 3,900 | November 2026 | Omar, 3 December 2026 |
| B1: 3,100 | December 2026 | Omar, 5 January 2027 |
| B1: 2,600 | January 2027 | Omar, 4 February 2027 |
| B2: 2.5 | November 2026 | Omar, 3 December 2026 |
| B2: 2.0 | December 2026 | Omar, 5 January 2027 |
| B2: 1.8 | January 2027 | Omar, 4 February 2027 |
| B2, verdict | Realised, "Met its target in December and held in January." | Hana, 8 February 2027 |
| B1: 2,350 and B3: 7,400 | February 2027 | Imported by Hana on 4 March 2027 from `qlr-benefit-values.xlsx` |

**`apps/e2e/fixtures/qlr-benefit-values.xlsx`**, with the columns Benefit, For, Value, From, Note: B1, 2027-02, 2350, "Qamar's call centre report for February 2027"; B3, 2027-02, 7400, "The clinics' print counts for February 2027"; B4, 2027-02, 12 (no such benefit); B2, 2027-04, 1.7 (a period not ended on 4 March 2027). The fixture module imports it as Hana; journey M4 imports it again after an undo.

**A benefit draft** (`apps/e2e/fixtures/demo-registers.ts`, gaining one case): a `draft_registers` benefit whose measure words hold "1,500 calls", which no source holds, to be dropped.

**The closure pack's letter** (`apps/e2e/fixtures/demo-handover.ts`): for QLR's Pack 1 in English, three sentences: "This pack hands over the lab results app delivered to Qamar Health Cluster under the agreement." citing the heading line; "Go-live was accepted in Almodeer on 3 November 2026." citing the milestone's line; "The app now serves 14 clinics." citing the heading line, to be dropped. In Arabic, the first two. Any other pack gets one sentence citing its heading line. *Since the review of Phase 5 (finding 3)* the heading line licenses no state, so the checks drop the first sentence too: "Kept 1, dropped 2" in English, one of two kept in Arabic, and any other pack keeps code's letter. The fixture is unchanged.

**`apps/e2e/fixtures/archive/qlr-handover-signed-scan.pdf`**: an image-only page made by us, standing for the certificate Qamar signed.

**Closure fixtures**: as built, the server tests play them on QLR itself from `apps/server/test/qamar-lab-setup.ts` rather than a module of their own: a pack returned with a reason, a pack sent and unanswered on a project about to be archived and a pack whose picked file is removed after approval (`closure-link.test.ts`); a party owed no milestone (Bayan Hosting on QPP, refused with "notOwed", `packages/db/test/closure.test.ts`).

**The portfolio** reads the seed's three projects. Its server tests also use the shells of Jabal Sahr clinics booking and the cost hold fixture (`apps/e2e/fixtures/second-project.ts`) for a project with no likely finish and one with no project manager, and the second test organisation of `isolation.test.ts`, whose projects FPA to FPD (`apps/e2e/fixtures/finished-projects.ts`) must never appear.

### 12.3 Journeys and tests

| Id | Journey | File | Playwright project |
|---|---|---|---|
| C1 | The closure card on QLR and QPP; prepare Pack 1 for Qamar; the proposed items; pick the go-live photo and see its flag; the document's sections; answer by; on a 390-wide phone, the list of toggles | `apps/e2e/tests/closure-pack.spec.ts` | `closure` |
| C2 | The letter with Deputy (kept 2, dropped 1) and off; a hand edit; approve refused until "Include these on purpose", then approved | `closure-pack.spec.ts` | `closure` |
| C3 | Export PDF in three languages and Word; the package; the link made, opened with no account, an item downloaded, revoked | `closure-pack.spec.ts` | `closure` |
| C4 | Mark sent with the team refused and the sponsor ticked; Salma reads the pack and downloads the photo, and Documents still does not list it; Yousef sees nothing | `apps/e2e/tests/closure-answer.spec.ts` | `closure` |
| C5 | Salma accepts the handover; Handover met on Report → Stages; Hana records a return on another run and prepares Pack 2 | `closure-answer.spec.ts` | `closure` |
| C6 | The archive check lists the unanswered pack; archiving; the link still serves | `closure-answer.spec.ts` | `closure` |
| M1 | How it is measured on QLR's B1; the Benefits page's sentence and progress rows; B1's values over time on phone, tablet and desktop | `apps/e2e/tests/benefits.spec.ts` | `benefits` |
| M2 | On 10 March every month of B1 holds a value: Omar reads when March's can be recorded; a period not ended refused; "Correct a value" with its reason | `benefits.spec.ts` | `benefits` |
| M3 | B3 too early; B2 met and realised; a verdict without a reason refused; QPP's "measuring starts after go-live" | `benefits.spec.ts` | `benefits` |
| M4 | Import with its preview, apply, undo, import again | `benefits.spec.ts` | `benefits` |
| M5 | Values due on Omar's home and Hana's Today on 2 April 2027 | `benefits.spec.ts` | `benefits` |
| M6 | The new screens pass axe in Arabic and dark, on a phone and a desktop; the import's example month is drawn 2027-02, as it is typed | `benefits.spec.ts` | `benefits` |
| PF1 | Noura lands on the portfolio; the sentence and finish rows; filters; Layla, Yousef, Omar and Salma offered none | `apps/e2e/tests/portfolio.spec.ts` | `portfolio` |
| PF2 | QPP's portfolio page: status, likely finish, commitments by their dates, counts, decisions, who to ask; QLR's Closure and Benefits blocks (at the join); the phone's cards | `portfolio.spec.ts` | `portfolio` |
| PF3 | The Archived view's benefits; the export in English and Arabic | `portfolio.spec.ts` | `portfolio` |
| D1 | Row-level security for every new table and role; the guard's five exemptions and every other table refusing on archived QLR; `portfolio_figures`' check; the catalogue test of section 9 | `packages/db/test/closure.test.ts`, `benefits.test.ts`, `portfolio.test.ts`, `archive.test.ts`, `isolation.test.ts`, `sponsor.test.ts` | (database) |
| T1 | Server tests: the pack's composer, approval binding, package, link, answers, readiness; benefits after archiving, due values moving the date; the portfolio's figures unmoved by lowered check-ins, nothing keyed by person, the export's contents; at the join, a sent pack in memory, the party's answer in "Since you last looked", the closure counts moving and the Archived view's benefits | `apps/server/test/closure-pack.test.ts`, `closure-link.test.ts`, `closure-joined.test.ts`, `benefits.test.ts`, `benefits-archived.test.ts`, `portfolio.test.ts`, `portfolio-privacy.test.ts` | (server) |
| U1 | `closurePack.ts` (what is proposed, flagged, never offered), `benefits.ts` (every state of section 5.4, met by direction, due periods), `portfolio.ts` (the figures, worst first), the words modules in both languages and their plural forms, the three new visuals' drawings | `packages/domain/src/*.test.ts`, `packages/i18n/src/closureWords.test.ts`, `benefitWords.test.ts`, `portfolioWords.test.ts`, `packages/charts` | (unit) |
| U2 | `benefits.ts` and `app.portfolio_benefits` give the same states on every fixture | `packages/db/test/benefits.test.ts` | (database) |
| E1 | The letter's evaluation | `packages/eval/handover` | (eval) |
| S1 | Screenshots and axe of every new screen and state, both languages, light and dark, three widths | `apps/e2e/tests/closureShots.ts`, `benefitShots.ts`, `portfolioShots.ts`, `accessibility.spec.ts` | `screenshots`, `accessibility` |

### 12.4 Checked at build time

Worked out by hand from the fixtures as designed. Before each gate each is computed again with the code that ships, and this note, its journeys and fixtures corrected wherever one differs:
- **5a:** the 8 items QLR's index shares with or has sent to Qamar Health Cluster (step 3h-a's as built: CR-1's signed copy, the acceptance certificate, the user guide, and Payment requests 1 and 2, CR-1, CR-2 and the milestone and closure report), and those offered unpicked; Go-live's due date, done day and acceptance; the payment requests' states (whether QLR's fixture records them paid); "Nothing is still open" (QLR's fixture closes every risk, issue, dependency and task, and its contract has no warranty clause); 24 March 2027 as 10 working days after 10 March 2027 on QLR's calendar; the link's expiry of 9 April 2027; the package's 9 items and their SHA-256; the closure work's count once Handover is met (3 of 4, worked out at the join, below).
- **5a, worked out again at build (19 and 20 December 2026)** with the code that ships, by `apps/server/test/closure-pack.test.ts`, `closure-link.test.ts` and the journeys: the 8 items as listed, and the 7 offered unpicked (the contract, the charter, the scope statement, the Schedule baseline's two versions, the hosting approval letter and the go-live photo), with the two task files "Keep it in the archive first"; Go-live due 30 September 2026 (Clause 4.3), done on **28 October 2026**, the day it was delivered (E164 of 23 December 2026; the build first gave the day it was marked done, 3 November 2026), accepted in Almodeer on 3 November 2026 by Salma Rahman; Payment request 1, "Signing", SAR 360,000.00, sent on 15 March 2026, and Payment request 2, "Acceptance of the delivery under clause 4.3", SAR 840,000.00, sent on 10 November 2026, neither recorded paid; nothing open; answer by 24 March 2027; the link expiring on 9 April 2027; the package's 9 items with their SHA-256, plus the pack's PDF, `Index.xlsx` and `Index.pdf`, 12 entries; recipients: Salma Rahman alone, the one person of Qamar Health Cluster on QLR (gate item 8 first named Khalid Mansour, who is not on QLR); the team refused for payments and change requests, observers the same; Deputy's fixture letter kept 1 and dropped 2 in English and kept 1 and dropped 1 in Arabic (corrected at the gate: it read kept 2 and dropped 1, and kept 2, before the review of Phase 5 made the heading line license no state, finding 3); Closing's Handover met as "Closure pack accepted on 15 March 2027 · Qamar Health Cluster", and unmet, with 1 pack awaiting an answer, after a return.
- **5b:** B1's sentence on 10 March 2027 (four values since go-live, short of its target); B2's met date, 31 December 2026; B3's one value; the page's sentence "3 benefits: 1 met, 1 short of its target, 1 too early to say."; the import's 4 rows and 2 kept; the due lines on 2 April 2027 (B1's and B3's March values). *Worked out again on 20 December 2026 with the code that ships* (`apps/server/test/benefits.test.ts`, `benefits-archived.test.ts`, `packages/domain/src/benefits.test.ts`, journeys M1 to M5): B1 reads "Calls to Qamar’s clinics asking for lab results, a month: 4,200 before go-live, 2,350 for February 2027; the target is 1,500 by 30 April 2027." and "Down from 4,200 to 2,350 since go-live; the target is 1,500 by 30 April 2027."; B2 "Met its target on 31 December 2026: 2.0 days against 2.0.", realised on 8 February 2027 by Hana; B3 "Too early to say which way it is moving: 1 value since measuring started on 1 February 2027; 3 are needed."; the page's sentence as designed; the import 4 rows, 2 kept, B4 no benefit of QLR, April 2027 not ended; on 2 April 2027 Omar is due B1's March value and Hana B3's, each due since 1 April 2027; on the archived QLR Hana's Today reads "This project was archived on 2 April 2027. 1 benefit value is due." All hold. Two facts of the fixture differ from section 12.2 as first written and are corrected there: Go-live is marked done on 3 November 2026, and the starting values are recorded on 21 October 2026 (section 5.11).
- **5c:** QPP's, WGR's and QLR's status words, likely finishes and contract dates on 10 March 2027 (step 3c and step 3f gave QPP At risk, likely 8 December 2027 against 31 August 2027, and WGR On track, likely 15 July 2027 against 29 July 2027; QLR's status word on that day is computed with the code that ships), their order on the list, and the sentence's counts; QPP's commitments by their dates (the managers' work bar reads 6 late and 2 at risk among 8 stuck with check-ins counted; by dates only the split differs and is worked out); QPP's open decisions (the two asked of the sponsor, due 15 and 24 March 2027, so none past its date); QPP's register counts once step 3b's journeys have confirmed its registers, and "No register entry confirmed yet." on the seed alone.

  *Worked out again with the code that ships (5c, 20 December 2026; `apps/server/test/portfolio.test.ts`):* QPP At risk since 8 March 2027, likely 8 December 2027 against 31 August 2027; QLR on track by the rule since 4 November 2026 (5 working days after its Go-live was delivered: E168; 10 November 2026 until then), shown "Finished" (E144), its Go-live done on 28 October 2026, 28 days after 30 September 2026 (E164; 3 November 2026 and 34 days until then), which the status's finish now reads too (it read the Schedule's planned 30 April 2026 before E144); WGR On track since 31 December 2026, likely 15 July 2027 against 29 July 2027. The order is QPP, QLR, WGR: QLR, on track, has the nearest contract date. The sentence reads "3 projects: 1 at risk; 1 likely to finish after its contract date; 1 finished after it." and the visual's title "1 likely to finish after its contract date; 1 finished after it.", the same two numbers. QPP's commitments by their dates: 24 open and 4 done; 5 late, 3 at risk (1 the plan lands after its due date, 2 behind) and 16 on time, the same 5 and 3 as on Commitments. QPP's decisions: 2 open, none past its decide-by date. QPP's registers on the seed: none confirmed. QPP's readiness: Starting up, 1 of 5. QPP's budget as the sponsor reads it: spent SAR 406,500.00, work done SAR 374,400.00, forecast to completion SAR 3,908,653.85. QLR: 5 commitments done and none open, 4 lessons confirmed, Closing's readiness 2 of 4, no budget. WGR: 19 commitments done, 5 open, none late or at risk, readiness 2 of 6, no budget. Lowering three of QPP's check-ins to "Will miss" moves none of these (`apps/server/test/portfolio-privacy.test.ts`).
- **Join, worked out again on 20 December 2026 with the code that ships** (`apps/server/test/portfolio.test.ts`, `closure-joined.test.ts` and `closure-link.test.ts`, `packages/db/test/benefits.test.ts`, and journeys C1 to C6, M1 to M5 and PF1 to PF3 run on the joined branch): every figure of 5a, 5b and 5c above holds with the parts joined and QLR's benefits played, as `pnpm db:seed` now leaves the demo (the portfolio counts no benefit among its register entries, so QLR still reads 4 entries confirmed, all lessons). The figures the join adds: QLR's closure work, Closing's readiness, is **2 of 4** before a pack (acceptance evidence and final payments ready; handover waiting for Qamar's pack; lessons the project manager's mark) and **3 of 4** once Qamar accepts Pack 1, not "of 6" as section 6.3 first wrote, since step 3c built closure work as Closing's four readiness items; its packs read "None given yet" on the seed, "1 given, 1 awaiting an answer" once Pack 1 is given on 10 March 2027, and "1 sent, 1 accepted" once Salma accepts it on 15 March 2027. QPP reads closure work 0 of 4 in Starting up and shows no Closure block, and "No benefit confirmed yet." on the seed, not "Measuring starts after go-live." as gate item 26 first wrote: the seed confirms no register entry. WGR has no benefit. QLR's benefits read "3 benefits: 1 met, 1 short of its target, 1 too early to say." on 10 March 2027 and, archived on 2 April 2027, in the Archived view, moving to "3 benefits: 1 realised, 1 met its target, 1 too early to say." once Omar records 1,450 for March 2027. The party's acceptance of Pack 1 is a line of "Since you last looked" for Hana and for Omar, the sponsor it was shared with ("Handover accepted in Almodeer: Closure pack 1 to Qamar Health Cluster", by Salma Rahman), and for neither Yousef nor Salma; Pack 1's return and Pack 2's paper signature are lines on Omar's home. A sent Pack 1 is found in memory by Hana, Salma and Omar, never by Yousef, and never while it is a draft.

- **Gate, worked out again on 22 December 2026** with the merged code (the three parts, the join, the review's code fixes and both lines of screen fixes), by the tests named above, all passing on fresh databases, the journeys C1 to C6, M1 to M6 and PF1 to PF3, and the screenshot matrix: every figure of 5a, 5b, 5c and the join above holds, with these corrections. Deputy's fixture letter for Pack 1 keeps 1 sentence and drops 2 in English, and keeps 1 and drops 1 in Arabic, not 2 and 1, and 2 (5a, above). QLR's status is on track by the rule since 10 November 2026 and shown "Finished" on every screen (E144), its finish 28 October 2026, 28 days after its contract date (E164; 3 November 2026 and 34 days until then), on the portfolio, the sponsor's home and Today alike, where before the sponsor's home read the Schedule's planned 30 April 2026; the portfolio's row reads "Finished · Finished 28 Oct 2026 · contract 30 Sep 2026", as gate item 25 now says. QPP's pack, which holds nothing on the seed, reads "No item to hand over yet; 1 of the 6 milestones is done.", not "No items and 6 milestones for Qamar Health Cluster; ready for approval.": its kick-off is done. A benefit measured from a go-live done before the progress history began starts on its acceptance's day, else its delivery's, on its own page and in the portfolio's counts alike; the join had counted the actual finish alone, and none of the demo's figures moves with it, since QLR's Go-live has its actual finish.

### 12.5 Names

This step adds no new fictional organisation, person, project or product. Every project, party and person in its demo and fixtures already exists in the seed or in an earlier step's fixtures and was checked against public listings when that step was built (Qamar Health Cluster, Sarab Systems, Bayan Hosting, Wadi Ghaim Pharmacies, Jabal Sahr Clinics and their people; Qamar lab results app on 19 December 2026). The benefit titles, the measures and the fixture files' names describe what they hold and name no organisation. If a build adds a name, it is checked against public listings of companies and app stores before its fixture is committed, as every earlier step's were.

## 13. What is left out, and why

| Left out | Why |
|---|---|
| Sending a pack by email, or any mail from Almodeer | Email is a later step (`docs/prd.md` section 2.5); the project manager sends it and marks it sent, as every outgoing document |
| Electronic signature of the certificate | It would need a signing service and its legal standing in each country; the party accepts in the app or signs on paper |
| Organisation Word templates for the pack | Its fields would differ from reports'; Almodeer's own layout with the organisation's logo first |
| Packs to a vendor, or a vendor handing over to us | The pack is what we hand over to a party we owe milestones to |
| Benefits in the pack | Usually not measured yet at handover; reports carry them (section 5.10) |
| A forecast of when a benefit meets its target | Nothing invented (section 5.4) |
| A client recording benefit values in the app | Clients read no register entry in the app; their figures arrive as documents, which the owner records with their source |
| Values given to Ask | Ask cites words with quotes; values need their own checks first |
| The status's reasons in the portfolio | They rest on records the leaders do not read |
| A portfolio's trend over time, and "Since you last looked" for the portfolio | One row per project, worked out on read; the status's own history already says since when |
| Anything by person in the portfolio | Principle 5 (section 6.5) |
| One Today across all of a person's projects | Second additions item 8, not built in step 3b and not in this step; owner question 2 |
| Email and chat integrations, Google Workspace calendar, Teams, Outlook, steps 3d, 3e and 3g, Deputy's authority setting, the store release | Not in this step, by the owner's build order (`docs/prd.md` section 2.5) |

### 13.1 Honest limits, for `docs/status.md`

- A pack proves what was handed over by the files' fingerprints, not that the party opened them; the link counts openings and downloads, nothing more.
- A party's acceptance in the app is a tap by a person the project invited; whether it binds under the contract is for the contract and the parties to settle.
- A benefit is only as good as the values people record; Almodeer cannot check a figure a client reports.
- Three values tell direction poorly in a seasonal measure; the words say what the values show, not why.
- The portfolio's figures are worked out on read, as the status is, so the first read of a large organisation waits for every project's run, a few at a time; measured at build: on the demo's three projects, four at a time, the first read after the fixtures took 177 ms and a second with nothing changed 125 ms, on a development machine (`portfolio.list`, the statuses already recorded). *Measured again after the review of Phase 5 (finding 12)*, on the demo with projects added from the Step by step template (small plans), on a development machine: before, every read and every export worked every project out, 0.16 to 0.26 s for 3 projects, 1.4 s for 30 and 3.7 s for 100, a second read no faster; now a read or an export with nothing recorded since takes 0.04 s for 3, 0.19 s for 30 and 0.55 to 0.61 s for 100 (`portfolio.list` and the Excel export alike), and a project with something new costs its own run again. A server just started, or one whose ten minutes have passed, still works every project out on its first read (about 3 s for 100 such projects); projects with large plans and long histories cost more each, as their status's replay does.
- A project with no project manager shows no figures.
- The portfolio counts what projects record; a project that records little looks calm.

## 14. Words

### 14.1 New words, for `docs/prd.md` section 5

| English | Arabic | Meaning |
|---|---|---|
| Closure pack | حزمة الإغلاق، الحزمة | What a party receives at the end: delivered and accepted, handed over, payments, still open, a certificate (5a). Never «ملف», which is a file (20 December 2026) |
| Handover and acceptance | التسليم والقبول | The pack's document, as the party reads it |
| Handover and acceptance certificate | شهادة التسليم والقبول | The part of the pack the party signs |
| What goes in | ما يتضمنه | The items picked for a pack |
| Item (of a pack) | عنصر (عناصر) | A file or document the pack hands over |
| Not shared with {party} before | لم يُشارَك مع {party} من قبل | The flag on an item the party has not received |
| Still open and handed on | ما بقي مفتوحًا ويُسلَّم للمتابعة | What the pack hands on to the party |
| Accept the handover, Return it with comments | قبول التسليم، إعادته مع ملاحظات | The party's two answers in the app |
| Package | الملف المضغوط | The ZIP of a pack and its files: a file, so «حزمة» stays the pack's (20 December 2026) |
| How it is measured | طريقة القياس | A benefit's unit, direction, target number, start and frequency (5b) |
| Starting value | القيمة الابتدائية | The value before measuring starts (step 3b's word, now a recorded number) |
| Target value | القيمة المستهدفة | The number a benefit aims for |
| Value, Record a value | قيمة (قيم)، تسجيل قيمة | A measured number for a period |
| Correct a value, Correct the value | تصحيح قيمة، تصحيح القيمة | A newer value for a period that holds one, with a reason: the button, and its sheet |
| Met its target, Short of its target, Missed its target date | بلغت المستهدف، دون المستهدف، لم تبلغ المستهدف في موعده | What the values show |
| Too early to say | من السابق لأوانه الحكم | Fewer than three values since measuring started |
| Met, Not met, Stop measuring | تحققت، لم تتحقق، إيقاف القياس | A person's verdict on a benefit. Before it, a value that is good enough "reached its target" «بلغت المستهدف»; the table's words stay `realised` and `not_realised` |
| Portfolio | المحفظة | Every project of the organisation, for its leaders (5c) |
| Finish against the contract date | الانتهاء مقابل موعد العقد | The portfolio's visual |
| Commitments by their dates | الالتزامات بحسب مواعيدها | Commitments counted by dated reasons only |
| Who to ask | مَن يُسأل | The project manager, named on a project's portfolio page |

### 14.2 For the glossary test

`packages/i18n/src/glossary.test.ts` turns down «حقيبة» for the package (it reads as a bag), «ملف الإغلاق» and, within the pack's own words, «الملف» for the pack (a file is «ملف»; since 20 December 2026), «الإطلاق» for go-live (one word, «التشغيل»), a reader addressed by gender («اطلب»، «تملك») in Phase 5's words and the link pages, «إنجاز» for "Realised" (it is the word for done and for percent complete), and «تقييم» anywhere in the portfolio's strings (it reads as rating). Buttons are verbal nouns («إعداد حزمة الإغلاق»، «تسجيل قيمة»، «تصحيح القيمة»، «تصدير المحفظة»), and lines about a person name them after a passive verb or a colon («سُجّلت في 3 ديسمبر 2026 · Omar Saleh»، «مدير المشروع: Layla Haddad»).

### 14.3 What other documents need to match

- `docs/prd.md` section 2.2: decisions E108 to E131; section 2.6: the owner's questions; section 3.1 and 3.2: the rows of section 8; section 5: the words of section 14.1; section 7: Phase 5's project-management parts with their "Done when".
- `docs/architecture.md` sections 3.13, 3.17 and 4.1.
- `docs/reports-and-sponsor.md` section 8 and `docs/knowledge-and-archive.md` section 12.3, when built: pointing to this note.
- `docs/design-system.md` section 14.4, when built: benefit progress, a benefit's values over time, finish against the contract date, and commitments by their dates.
- `docs/status.md`: the decisions and the honest limits of section 13.1, in each part's report.

## 15. What later steps will connect

- **Step 3e (minutes):** approved minutes addressed to the party become items a pack can hold; a meeting with the party can be where they accepted, recorded by a manager with its minutes as evidence (E56).
- **Step 3g (the conversation):** files shared in a channel with the party join the archive's index and so the pack's choices.
- **Email (later in Phase 5):** "Send" in place of "Mark as sent", after the same approval; values due and a pack's answer by email.
- **Deputy's authority setting (later in Phase 5):** nothing here acts on its own; at "act on routine internal items", a reminder of a value due could be sent without a tap.

## 16. Research, and what could not be confirmed

Written in our own words; nothing is quoted from the sources. The web was searched on 20 December 2026.
- **PMI's benefits realisation material** (pmi.org: the Benefits Realization Management framework page, the Pulse report "Beyond the Project: Sustain benefits to optimize business value", and papers in its library) describes benefits identified, delivered during the project and sustained after it, often realised well after the project closes, once the work passes to the business. This is why measuring goes on after archiving (section 5.8). *Not confirmed:* the practice guide's own text on the benefit owner's role, which was not opened.
- **PRINCE2** (training pages and prince2.wiki on closing a project and the benefits review plan) describes confirming acceptance and handing over products at closing, and planning benefits reviews for after the project, owned by the business. This supports a pack built around acceptance and hand-over, and benefits measured after closure by their owner. *Not confirmed:* the official manual's wording.
- **PMI's Standard for Portfolio Management, Fourth Edition** (pmi.org product page; the publisher's table of contents) places performance reporting within portfolio management; a secondary commentary describes health reporting against objectives and expected benefits. The portfolio here reports status, finish, counts and benefits. *Not confirmed:* the standard's own list of what a portfolio report holds.

**Sources:**
- https://www.pmi.org/learning/thought-leadership/series/benefits-realization/benefits-realization-management-framework
- https://www.pmi.org/learning/thought-leadership/pulse/sustain-project-benefits-optimize-value
- https://www.pmi.org/learning/library/success-benefits-realization-opportunities-challenges-9272
- https://www.pmi.org/shop/p-/book/benefits-realization-management-a-practice-guide/00101612401
- https://prince2.wiki/processes/closing-a-project
- https://project-management-basics.com/prince2009/Directing_Projects_with_PRINCE2_62_Authorize_project_closure_Approve_the_Benefits_Review_Plan
- https://www.pmi.org/standards/portfolio-management
- https://oreilly.com/library/view/the-standard-for/9781628253962

## 17. Building it side by side

The three parts share no table, so three build tracks can run at once, each in its own worktree, with a short join after.

| Track | Owns | Shared files it adds one entry to | Rough size |
|---|---|---|---|
| **A, the closure pack (5a)** | `0108_5a_closure_pack.sql`; `packages/domain/src/closurePack.ts`; `packages/ai/src/handoverLetter.ts` and its prompt; `packages/eval/handover/`; `apps/server/src/closure/`; `apps/server/src/routers/closurePack.ts`; the pack's kind in `apps/server/src/routers/outgoing.ts`; handover evidence in the readiness code; the archive check's lines in `apps/server/src/routers/archive.ts`; `apps/app/app/(app)/report/stages/closure/`, `apps/app/app/p/[token].tsx`, `apps/app/src/closure/`, the card in `apps/app/app/(app)/report/stages.tsx`; `packages/i18n/src/messages/closureEn.ts`, `closureAr.ts`, `packages/i18n/src/closureWords.ts`; `apps/e2e/tests/closure-pack.spec.ts`, `closure-answer.spec.ts`, `closureShots.ts`; `apps/e2e/fixtures/demo-handover.ts` and the scan; `apps/server/test/closure*.ts`; `packages/db/test/closure.test.ts` | `apps/server/src/router.ts`, `packages/i18n` message index, `apps/e2e/playwright.config.ts`, `isolation.test.ts`, `accessibility.spec.ts`, the job kinds | Large: like step 3h-a |
| **B, benefits (5b)** | `0109_5b_benefits.sql`; `packages/domain/src/benefits.ts`; the benefit fields in `packages/domain/src/registers.ts` and `packages/ai/src/registers.ts`; `packages/charts` benefit progress and values over time; `apps/server/src/benefits/`, `apps/server/src/routers/benefits.ts`; the benefits block in `apps/server/src/reports/`; `apps/app/app/(app)/plan/scope/benefits/`, `apps/app/src/benefits/`, the Benefits view in `apps/app/src/registers/ScopeScreen.tsx`, the due lines on Today, the sponsor's block 5 and the archived Today; `packages/i18n/src/messages/benefitsEn.ts`, `benefitsAr.ts`, `benefitWords.ts`; `apps/server/scripts/benefits.ts`, `fixture-benefits.ts` and the `db:seed` line; `qlr-benefit-values.xlsx`; `apps/e2e/tests/benefits.spec.ts`, `benefitShots.ts`; its server and database tests | The same, and `packages/charts`' index | Medium: like Phase 4's Not heard yet and the private review together |
| **C, the portfolio (5c)** | `0110_5c_portfolio.sql`; `packages/domain/src/portfolio.ts`; `packages/charts` finish rows; `apps/server/src/portfolio/`, `apps/server/src/routers/portfolio.ts`; `organisation.projects` retired; `apps/app/src/organisation/ProjectsPage.tsx`, `words.ts`, `pages.ts`, `apps/app/app/(app)/organisation/projects/[id].tsx`, `apps/app/src/portfolio/`; the leaders' landing in `apps/app/src/shell/navOrder.ts`; `packages/i18n/src/messages/portfolioEn.ts`, `portfolioAr.ts`, `portfolioWords.ts`; `apps/e2e/tests/portfolio.spec.ts`, `portfolioShots.ts`; its server and database tests | The same, and `packages/charts`' index | Medium-small: like step 3c's sponsor home |
| **Join** | `0111_5_join.sql` (`app.portfolio_benefits`, the pack keys); the portfolio page's benefits and closure lines; every figure of section 12.4 worked out again; the architecture's "as built" | Resolves the shared files above | Small |

The tracks touch none of each other's owned files. The shared files take one line each per track (a router, a message module, a Playwright project, a table in the isolation test), which the join resolves.

*As built (join), 20 December 2026:* `0111_5_join.sql` with its database tests; a project's Closure and Benefits blocks on its portfolio page, the Archived view's benefits and the export's closure and benefit counts; a sent pack in project memory and the party's answer in "Since you last looked"; the figures of section 12.4 worked out again; and `docs/architecture.md` sections 3.17.3 and 3.17.4, which say where the join differs from this note.

## 18. Decisions, recorded in `docs/prd.md` section 2.2 and `docs/status.md`

Settled by engineering while designing Phase 5's project-management parts, under the owner's delegation of 6 December 2026 ("you are the expert, do what you see fit"), on 20 December 2026. The owner can redirect any of them. The numbers in E109, E116 and E120 are first versions that can be changed with a dated note.

| # | Question | Decision |
|---|---|---|
| E108 | How Phase 5's project-management parts are built | **In three parts, each with its own gate:** 5a, the closure pack; 5b, benefits after go-live; 5c, the portfolio. They share no table, so they are built side by side and joined |
| E109 | What the closure pack is | **An outgoing document of the new kind `closure_pack`, addressed to one party owed a milestone,** composed by code: what was delivered and accepted, the items picked from the archive's index, payments, what is still open and handed on, and a certificate to sign, with an answer asked by a date, 10 working days after it is prepared by default; prepared by the managers; approved, exported, linked and marked sent by the project manager; answered by the party or recorded by the project manager (E114). One live pack per party |
| E110 | What a pack may hold | **Code proposes what the party already received** (items shared with it or sent to it); every other item the managers read can be added, flagged "Not shared with {party} before" and sent only when included on purpose. Never: versions of the stakeholder register, register exports, the archive export, drafts, cancelled documents, another pack |
| E111 | What the approval covers | **Every item's identity:** the SHA-256 of its file, or the fingerprint of its approved content. An item gone or changed after approval refuses export, the link and "Mark as sent", naming it |
| E112 | How a pack reaches the party | **Almodeer sends nothing.** The project manager exports the PDF, Word file or package, or makes a pack link like a report's (a random token stored as its hash, 1 to 90 days, 30 by default, revocable, openings counted), and marks it sent. The link outlives archiving; no new link is made on an archived project (as built after the review of Phase 5, finding 7), so the archive check's "Stop all links" stays stopped |
| E113 | Who reads a sent pack in the app | **The party it is addressed to, until the project is archived,** reading its items through it without any item's own sharing changing; the team, sponsor and observers when ticked, under step 3c's refusals |
| E114 | The party's answer | **"Accept the handover" or "Return it with comments" by the party's own representative in the app, or "Signed" or "Returned" recorded by the project manager from paper with the signed copy.** A manager never records the party's own tap. A returned pack is followed by a new one prepared from it. On an archived project an answer needs the project restored, so the archive check lists packs still awaiting one |
| E115 | Handover readiness | **Met from evidence** once every party owed a milestone accepted or signed a pack; on a project with no such party it stays the project manager's mark |
| E116 | The pack's letter | **Deputy drafts up to four sentences** from the pack's lines (`draft_handover_letter`), checked by code as report words are and never claiming acceptance, signature, payment or hand-over a cited line does not state; code's own letter with Deputy off; an evaluation of 24 cases with the thresholds of `docs/closure-and-portfolio.md` section 11.2 |
| E117 | The closure report and the pack | **Kept apart:** the closure report is the sponsor's report on the whole project (step 3c); the pack is what the party receives, and may hold a sent closure report as an item |
| E118 | How a benefit is measured | **A unit, which way is better, decimals, a target number, when measuring starts (a milestone done, go-live by default, or a date), how often and where values come from,** typed by a manager and never drafted |
| E119 | Benefit values | **Append-only, each for a period that has ended, with who recorded it, when and where it came from;** typed by the benefit's owner or a manager, or imported by a manager with a preview and one undo; a correction is a new value with a reason, the earlier kept; nothing drafted, estimated, filled in or smoothed |
| E120 | When it is too early | **Fewer than three values since measuring started reads "Too early to say", drawn as dots with no line;** met is the latest value reaching the target; no forecast of when a target will be met |
| E121 | Realised or not | **A verdict by the benefit's owner or a manager, with the facts beside it;** "not realised" and "stop measuring" need a reason; append-only, the newest is the benefit's state; the entry's status column stays `planned` |
| E122 | Benefits after archiving | **Values, imports and verdicts are recorded on an archived project,** by the owner and the managers, through definer functions; `benefit_value`, `benefit_import` and `benefit_verdict` are exempt from the read-only guard, and nothing else of the project is; the archived project's Today shows values due and nothing else. `closure_pack_link` and `closure_pack_export` are exempt so that a link made before archiving keeps counting and can be stopped, and the package can be asked for; making a new link is refused on an archived project |
| E123 | The sponsor as a benefit's owner | **Records the values and verdicts of the benefits they own,** as they already record their own check-ins on a commitment they own; nothing else. Owner question 3 |
| E124 | Where values due appear | **On the owner's Today, or for a sponsor in "What {name} needs from you" on their home,** and as "Due" on the Benefits view; never sent anywhere |
| E125 | Who sees the portfolio, and where | **The organisation's owners, admins and portfolio leads, on Organisation → Projects,** which becomes the portfolio; a leader with no project role lands there |
| E126 | What the portfolio shows of a project | **Its status word, since and updated; its likely finish against its contract date; its stage and readiness count; commitments by their dates; counts of confirmed register entries by kind and those needing attention or past their date; open decisions and those past their decide-by date; closure work and packs; benefits as counts; its three budget totals as the sponsor reads them (spent, work done and the forecast to completion; owner question 1, taken as recommended); the project manager as who to ask.** Never the status's reasons, an entry's or decision's title, a stakeholder or change request count, a budget line or cost, the health rings, check-ins, confidence, people prompts or the private review |
| E127 | The likely finish for the leaders | **`app.project_status` returns the likely finish date to the organisation's leaders,** as the sponsor's list shows it, and still no reasons, earliest or latest date, note or chances |
| E128 | How the portfolio's figures are kept | **Worked out on read by the server as the project's manager,** from commitments built with no check-in, and recorded through a definer function into `portfolio_figures`, whose check admits only fixed keys of whole numbers; read by the leaders and the project's managers only |
| E129 | Nothing by person | **No column, filter, sort, group or count by person in the portfolio, its responses or its export,** the project manager included; the project manager is named once, on a project's own page, as who to ask |
| E130 | Benefits across the organisation | **Counts per project by state, archived projects included,** from `app.portfolio_benefits`, whose rules a test holds equal to the domain's |
| E131 | The portfolio's export | **Excel and PDF, counts only, headed "Internal", for the leaders;** no person's name, no title of a record, no amount of money |

## 19. Questions for the owner

Three, each with the recommended answer. All three were taken as recommended on 20 December 2026 under the owner's standing instruction (`docs/prd.md` section 2.6); the owner can reverse any of them.

1. **Should the portfolio show each project's budget?** Recommended: **yes, the three totals the sponsor reads** (spent, work done and the forecast to completion, from `app.budget_summary`), never lines or costs. A PMO cannot steer a portfolio without cost, and the totals hold no person. It is not built until answered, because `docs/prd.md` section 3.2 keeps budget figures from everyone but the managers and the sponsor, and widening who reads money is the owner's call.
2. **Should "one Today across all of a person's projects" come next?** The owner's second additions (item 8) asked for it, and it was placed in step 3b but not built. Recommended: **yes, as a short step straight after these three parts and before step 3g,** because it serves the project manager every day, which is the build order's aim. Until answered, the order of `docs/prd.md` section 2.5 stands.
3. **May the sponsor record the values of a benefit they own?** The additions say the sponsor "cannot edit the project". Recommended: **yes, values and verdicts of their own benefits only,** as the sponsor already records their own check-ins on a commitment they own; a benefit's owner is usually the sponsor, and the values come from the business they run. Until the owner says otherwise, the design follows this (E123).
