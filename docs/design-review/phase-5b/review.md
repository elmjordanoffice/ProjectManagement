# Phase 5b, benefits after go-live: screen review

22 December 2026. Forty-two shots, each at three sizes: phone (390 × 844), tablet (820 × 1180) and desktop (1440 × 900), in English and Arabic, light and dark, giving 504 images in `after/`, all retaken at the gate on the merged branch (`apps/e2e/tests/benefitShots.ts`). They follow Qamar lab results app (QLR) as its fixtures play it with its benefits, on 10 March 2027 unless said: the Benefits page and its states, each benefit's page, recording, correcting and importing values, the values due on 2 April 2027 where their owner acts, the archived QLR where values and verdicts are still recorded, the verdicts on 3 May 2027, the closure report's benefits block, and the Qamar patient portal (QPP) before its go-live. The table under "Screen by screen" says what each shows.

Nothing here comes from Deputy: how a benefit is measured is typed by a manager, its values are recorded or imported by people, and every sentence is composed by code from them. Nothing is estimated, filled in, smoothed or forecast.

The test server pins the demo's today to Wednesday 10 March 2027, and moves it to 2 April and 3 May 2027 where a shot says so. QLR, QPP, Qamar Health Cluster, Sarab Systems and their people are fictional.

## What was checked

- **The part's journeys** M1 to M6 (`apps/e2e/tests/benefits.spec.ts`, Playwright project `benefits`), on the real screens: how B1 is measured and who set it, Hana changing where its values come from, the Benefits page answering first and B1's values over time at three widths (M1); every month of B1 holding a value, so Omar is told when March's can be recorded, March refused, and November's second value a correction with its reason (M2); B3 too early, drawn as one dot, B2 met and realised, a verdict without a reason refused, and QPP measuring after go-live (M3); the import undone, imported again with its preview, and once more finding each value already recorded (M4); on 2 April 2027 Omar's home and Hana's Today asking for the values due, recording clearing each (M5); and the new screens passing axe in Arabic and dark on a phone and a desktop, the import's example month reading as it is typed (M6).
- **Server and database tests** prove what a browser cannot see: the measure set by the managers alone, each field with who set it and when, and kept by every other write; values, imports and verdicts read as the benefit is read and written only through the definer functions, by the benefit's owner (the sponsor among them) and the managers; every rule of a value and a verdict; the import applied and undone as one change; the archived project still taking values, imports and verdicts while everything else refuses; and `app.portfolio_benefits` counting every state as the domain does.
- **Tests.** Every package typechecks and lint passes. The unit and database suites, 4,499 tests in 334 files, pass on the merged branch. Every Playwright project passes on its own fresh database, one at a time under the shared lock: journeys 210, accessibility 404, sponsor 48, projects 21, reports 22, sprints 23, sprints-b 4, flow 5, archive 11, knowledge 9, foresight 19, foresight-b 16, portfolio 7, benefits 6, closure 6 and the visual comparison 21, 832 in all. The visual comparison found no picture changed, so no baseline was updated: Phase 5's screens, the sponsor's status words for a finished project and the page title's room are not among its 21 pictures, and the title's room moves nothing on a computer. The journeys failed once in each of two runs at the gate, each time on a plan journey whose double click on a cell opened no editor: the grid timed each click when it was handled, and on a busy machine the first click's work (selecting the row draws the grid again) held the second back past the 350 milliseconds a double click allows. It now times each click by when it happened (`apps/app/src/plan/doublePress.ts`, with its test). Two other journeys, one in the journeys project and one in sprints, read Plan's list of pages the moment Plan opened, before the pages a role is offered had loaded, and failed once each; they now read it once those pages have come, as the rest of their checks already did, with the same expectations. Both projects pass on that build; the others passed on the build before it, which differs only in the plan grid's double click, used by the journeys alone.

## The gate, item by item

Section 1.2 of `docs/closure-and-portfolio.md`, on QLR as its fixtures play it, with today pinned to 10 March 2027.

| Item | How it is proved |
|---|---|
| 13. How it is measured, typed by a manager | `apps/server/test/benefits.test.ts` ("how it is measured"): B1's unit, direction, target, start, frequency and source, each set on 20 October 2026 by Hana Aziz; Hana changes the source, which then reads her name and the day; Yousef and Omar refused. `packages/db/test/benefits.test.ts`: set by the managers alone, refused out of shape, kept by every other write. Journey M1 (`after/benefit-b1-measure`, `after/benefit-measure-sheet`). |
| 14. Values with their date, who and where from | `benefits.test.ts` ("values"): B1's sentence and four values since go-live, each with who recorded or imported it; March 2027 refused; November's second value only as a correction with a reason, both kept. Journey M2 (`after/benefit-b1`, `after/benefit-b1-history`, `after/benefit-record`, `after/benefit-correct`). |
| 15. Too early, in words | `benefits.test.ts`: B3 "Too early to say which way it is moving: 1 value since measuring started on 1 February 2027; 3 are needed."; journey M3 finds one dot and no line, and QPP's benefits reading "Measuring starts after go-live." (`after/benefit-b3-too-early`, `after/benefits-before-go-live`, `after/benefit-before-go-live`). |
| 16. Met, and realised | `benefits.test.ts`: B2 met on 31 December 2026, realised by Hana on 8 February 2027; "Not realised" and "Stop measuring" without a reason refused. Journey M3 (`after/benefit-b2-realised`, `after/benefit-stop-measuring`, `after/benefit-mark-realised`). |
| 17. The Benefits page answers first | `benefits.test.ts`: "3 benefits: 1 realised, 1 short of its target, 1 too early to say."; journey M1 reads it over one progress row per benefit (`after/benefits-progress`, `after/benefits-as-list`). |
| 18. Import | `benefits.test.ts` ("the import"): the fixture's import undone, both values withdrawn and kept marked withdrawn; importing again reads 4 rows and 2 to keep, B4 no benefit of QLR, April 2027 not ended; once more, nothing to add. `packages/db/test/benefits.test.ts`: applied and undone as one change. Journey M4 (`after/benefit-import`, `-preview`, `-first`, `-correct`, `after/benefit-withdrawn`). |
| 19. Due, where the owner acts | `benefits.test.ts` ("values due"): on 2 April 2027 Omar is due B1's March value and Hana B3's, each due since 1 April 2027; recording clears each; B2 asks for nothing. Journey M5 (`after/sponsor-benefits-due`, `after/today-benefits-due`, `after/benefits-due`). |
| 20. After archiving | `apps/server/test/benefits-archived.test.ts`: on the archived QLR Omar records B1's March value and Hana a verdict; every other table holding QLR's data still refuses every write; `benefit_value`, `benefit_import` and `benefit_verdict` the only exemptions this part adds; Hana's Today reads "This project was archived on 2 April 2027. 1 benefit value is due." (`after/today-archived-benefits-due`, `after/sponsor-archived-benefits-due`, `after/benefits-archived`, `after/benefit-record-archived`). |
| 21. Who records and reads | `benefits.test.ts` ("who records and reads") and `packages/db/test/benefits.test.ts` ("who reads values…", "who records"), every role and both organisations (`isolation.test.ts`); Yousef refused a benefit's page (`after/benefit-refused`). |
| 22. In reports | `benefits.test.ts` ("in reports"): the closure report's block carries each benefit's latest value and state in the Benefits page's words; a report to Qamar holds only B2, marked safe to share outside, and adding B1 flags it (`after/closure-report-benefits`). |
| 23. Figures checked | Below, "The figures of section 12.4". |

## The figures of section 12.4

Worked out again at the gate with the merged code, by the tests that pin them (`apps/server/test/benefits.test.ts`, `benefits-archived.test.ts`, `packages/domain/src/benefits.test.ts`, `packages/i18n/src/benefitWords.test.ts`) and journeys M1 to M5:

- **B1 on 10 March 2027:** "Calls to Qamar's clinics asking for lab results, a month: 4,200 before go-live, 2,350 for February 2027; the target is 1,500 by 30 April 2027." and "Down from 4,200 to 2,350 since go-live; the target is 1,500 by 30 April 2027.", four values since go-live, the first November 2026's, since Go-live was done on 3 November 2026.
- **B2:** "Met its target on 31 December 2026: 2.0 days against 2.0.", realised on 8 February 2027 by Hana Aziz. **B3:** "Too early to say which way it is moving: 1 value since measuring started on 1 February 2027; 3 are needed."
- **The page:** "3 benefits: 1 realised, 1 short of its target, 1 too early to say."
- **The import:** 4 rows read and 2 kept, B4 no benefit of QLR and April 2027 not ended; once the values are recorded, "4 rows read; nothing to add."
- **2 April 2027:** Omar due B1's March value and Hana B3's, each due since 1 April 2027; on the archived QLR, "This project was archived on 2 April 2027. 1 benefit value is due."

All hold as section 12.4 has them. None moves with the gate's fix to when measuring starts, since QLR's Go-live has its actual finish.

## The independent review of the code: Phase 5b's points

An independent review read the whole of Phase 5 (79b4dac to 5972a83). Of its sixteen points, four concern benefits (4, 14, 15 and part of 16); the rest are the closure pack's and the portfolio's (`docs/design-review/phase-5a/review.md`, `phase-5c/review.md`). Each is fixed, with a test that holds the fix.

4. **Benefits never started on a project whose go-live was done before Phase 4's progress history (medium).** Such a go-live has no actual finish, so every benefit measured from it read "Measuring starts after go-live." for good. Measuring now starts on recorded evidence, its acceptance's day, else its delivery's (`app.milestone_done_on`); failing both, the benefit reads "Go-live is done, but the day it was done is not recorded, so measuring has not started. A manager can set it to start on a date." with "Set measuring to start on a date", and no day is made up (`packages/db/test/benefits-start.test.ts`; `after/benefit-no-done-day`).
14. **The measure's guard was a session setting the app role could set itself (nit).** The measure opens only under a grant keyed by its transaction, which the app role can neither read nor write (`benefits-start.test.ts`, "the measure opens for its own function alone").
15. **A numeric cell skipped the import's checks (nit).** A number is read as its exact decimal, never in exponent form, and a value too large or with more decimals than the benefit keeps is refused in the preview, each refused row named by the file's own row number (`packages/domain/src/benefits.test.ts`; `after/benefit-import-preview`).
16. **An import's file key was trusted (nit).** It must be the organisation's own, for its SHA-256 (`benefits-start.test.ts`, "an import's file").

## The independent review of the screens: Phase 5b's points

The review read the shots at 5972a83: 26 folders of this part, every size, language and appearance. Forty points: 1 to 11 run across Phase 5, 24 to 34 are this part's, and the rest the closure pack's and the portfolio's. Each of this part's was fixed on the lines of work merged into this branch, and each fix is visible in the new pictures.

**Across Phase 5 (this part's share).**
1. **QLR's finish was told three ways (high).** Omar's home and Hana's Today now read Go-live done on 3 November 2026 against its contract date, as the portfolio does: Today's track is titled "Finished on 3 November 2026, 34 days after its contract date, 30 September 2026." with "Go-live is drawn on the day it was done." under it, and the sponsor's block 2 gives each done milestone the day it was done (decision E144; `after/sponsor-benefits-due`, `after/today-benefits-due`).
2. **Names inside Arabic lines.** A benefit's measure words and title are set apart, kept whole or in «…» with their own full stop (`after/benefit-b1` on a phone no longer reads "results, a month 4,200"); the sheets' subtitles keep their full stop.
5. **Go-live's Arabic word.** «التشغيل» on every benefit page, held by the glossary.
6. **The refusal addressed a man.** «… أو لا صلاحية للوصول إليها.» (`after/benefit-refused`).
8. **Two orange buttons on the failed page (medium).** "Benefits couldn't load." «تعذّر تحميل المنافع.» with "Try again" its one main action, "Add a benefit" left out while the page has failed (`after/benefits-error`).
9. **A benefit's page stacked five blocks (medium).** It shows its answer, the visual and three blocks (the answer's card, the verdict, how it is measured), with its words as written and its history under "Show more" (`after/benefit-b1`, `after/benefit-b1-history`).
10. **The skeleton was plain bars (medium).** The Benefits page loads as progress rows with their tracks (`after/benefits-loading`).
11. **The values' axis named no year (low).** The months are named with their year at each January and at both ends, "Oct 2026 … Jan 2027 … Apr 2027".

**Benefits (24 to 34).**
24. **The Arabic import instruction read its month backwards (high).** Its example is held left to right, as every typed date example in the Arabic strings now is (`packages/i18n/src/ltrExamples.test.ts`); journey M6 measures that "2027" is drawn left of "02" (`after/benefit-import`).
25. **B2, realised, offered "Record a value" (medium).** A realised, not realised or stopped benefit asks for no value until "Measure again" (`after/benefit-b2-realised`).
26. **"Record a value" offered only months that held one (medium).** It offers the periods ended with no value; with none, B1's page says "Every month so far has a value; March 2027's can be recorded from 1 April 2027.", and "Correct a value" is a path of its own (`after/benefit-b1`, `after/benefit-correct`).
27. **B3's row drew a run from one value (medium).** While too early, its row draws the value as a dot on an un-inked track.
28. **A benefit link was cut on an Arabic tablet (medium).** Each box grows to hold its name (`after/benefits-before-go-live`).
29. **The import's preview (medium).** "4 rows read; nothing to add.", B4's month as "February 2027", and the first import's preview pictured (`after/benefit-import-preview`, `after/benefit-import-first`). Import stays a page, not the sheet section 3.1 drew (Left as they are).
30. **The Arabic title split its verb from its object (low).** «منفعة واحدة من أصل 3 منافع بلغت المستهدف.»; "Show as a list" is «عرض كقائمة», as on Reports.
31. **B1's card said its facts twice (low).** The line under the chart is left out where it repeats the sentence; "Each set on 20 October 2026 · Hana Aziz" is said once under the fields; the target's label keeps clear of today's line.
32. **Titles cut on a phone's list (low).** They wrap in full, and "Import values" stays under the benefits (`after/benefits-as-list`).
33. **The refusal sat under the label "Benefit" (low).** It is the title, with a lock tile and who reads a benefit (`after/benefit-refused`).
34. **The archived Today's action was grey and its badge read 2 (low).** "Record a value" is orange and the badge counts the 1 value due (`after/today-archived-benefits-due`).

**States missing from the matrix.** All added: no value since measuring started, a value withdrawn, the first import's preview and "Correct the values", "Due" on the Benefits page, recording on the archived project, the sponsor's archived home with a value due, a target date missed, not realised, stopped and "Mark as realised", the empty Benefits page and the closure report's benefits block (`after/benefit-no-value`, `after/benefit-withdrawn`, `after/benefit-import-first`, `after/benefit-import-correct`, `after/benefits-due`, `after/benefit-record-archived`, `after/sponsor-archived-benefits-due`, `after/benefits-missed`, `after/benefit-missed`, `after/benefit-not-realised`, `after/benefit-stopped`, `after/benefit-mark-realised`, `after/benefits-closed`, `after/benefits-empty`, `after/closure-report-benefits`).

## The two lines of fixes, joined

Benefits' own screen items (24 to 34) and the "across Phase 5" items (1, 2, 5, 6, 8 to 11) were fixed on two lines of work and joined at this gate. Where both changed a benefit's page, each finding's behaviour was kept: the page has "Show more" over its words as written and its history, the lock tile on its refusal in gender-neutral Arabic, "Record a value" and "Correct a value" as their own paths, and the sheets' Arabic subtitles set apart. Both lines had named the year on the values' axis; the benefits line's layout, which places each month's name and year where it covers nothing, was kept, so the year reads beside the month ("Jan 2027") on one line rather than under it.

## What looking at them changed while building

- **A month's value sat on the next month's line.** Values were drawn at their period's last day, so November's dot stood on December's gridline and read as December's. Each value of a month or a quarter now sits in the middle of its period, over its month's name; B3's starting value no longer sits on the line where measuring starts.
- **Two lines at the foot of the chart.** The axis line and a target near the lowest value were drawn a few points apart and read as one. The axis line is gone: the month lines and their names carry the time axis, and the target is the one horizontal line.
- **"Record a value" opened on a correction.** It offered the newest month first, which on 10 March already held a value, so the sheet opened as "Correct the value". It now offers the oldest month that holds no value, or none when every month holds one, and the person picks.
- **The list said what the values show but not the state.** "Show as a list" now carries each benefit's state as its tag, "Realised" among them.
- **The progress rows' links were named apart from their words**, which axe reported (`label-content-name-mismatch`). Each row is now named by its own words: the benefit, its state, a value due and what its values show.
- **The sponsor's home opened on the short list.** Omar sponsors two projects, so the shot and journey M5 open his home on QLR.
- **An archived project's Today said nothing was needed a moment before it counted the values due.** It now waits for them.
- **The Qamar patient portal's benefits read as if their start were not set.** A benefit that names no start measures from go-live's milestone, but the database found that milestone only when a start was written down, so QPP's benefits read "Measuring starts after go-live, once how it is measured is set." and offered "Record a value". They now read "Measuring starts after go-live.", and "Record a value" is offered once how often a benefit is measured is set.
- **Labels covered each other on a phone.** On B3 the latest value's label covered the starting value's ring and its label; on B2 in Arabic the target's label ran into the latest value's. Each label now takes the first place where it covers no mark and no other label, the latest value's first, and on a phone the target reads "Target 1,500" where its date has no room beside the others.

## Found at the gate

- **The join had undone the review's fix for a go-live done before the progress history.** Migration 0111 made when measuring starts one rule for the benefit's page and the portfolio's counts, but carried the milestone's actual finish alone, so `packages/db/test/benefits-start.test.ts` failed on the joined branch: a benefit measured from a go-live with an acceptance but no actual finish read "Go-live is done, but the day it was done is not recorded" again. The rule now reads the same recorded evidence as `app.milestone_done_on` (its actual finish, else its acceptance's day, else its delivery's) through an internal `app.milestone_done_day`, and the catalogue test of `app.portfolio_benefits` lists it, reading no private table.
- **A withdrawn value's shot could not find the history**, which the screen fixes had moved under "Show more" while the benefits fixes added the shot; it now opens "Show more" first (`after/benefit-withdrawn`).
- **QLR's colour on the benefits shots was not the portfolio's.** A project keeps the identity colour fewest of its organisation's projects held when it was made, so it follows the order the projects were made in: the matrix taken for this part alone made QLR before WGR, where `pnpm db:seed` and the portfolio's shots make WGR first. The shots now make WGR first, and QLR is green on every Phase 5 picture, as on the portfolio.
- **Looking at the 504 pictures** found nothing else to fix. A unit typed in English still reads in English inside an Arabic line, as left below.

## Screen by screen

Each shot was looked at at the gate: every one in English on a desktop, Arabic on a phone in light and Arabic on a tablet in dark, and the Benefits page and B1's page in all twelve versions. What each shows:

| Shot | What it shows |
|---|---|
| `benefits-progress` | Plan → Scope and quality → Benefits as Hana Aziz: "3 benefits: 1 realised, 1 short of its target, 1 too early to say." over a progress row per benefit, the title answering "1 of 3 benefits has met its target." |
| `benefits-as-list` | The same as a list: each benefit's state as a tag, what its values show beneath |
| `benefits-sponsor` | The page as Omar Saleh, the sponsor, who reads every benefit and is offered no import |
| `benefits-loading`, `benefits-error` | The rows' skeleton; the page's error with "Try again" |
| `benefits-empty` | Wadi Ghaim refill app, which records no benefit, as Hana Aziz: "No benefit recorded yet." |
| `benefits-due` | On 2 April 2027, the managers' Benefits page with "Due: March 2027" beside B1 and B3, and the title "The value of B1 for March 2027 is due." |
| `benefit-b1`, `benefit-b1-measure`, `benefit-b1-history`, `benefit-b1-as-list` | B1's page: its sentence over its values over time, "Lower is better", the months named with their year at January and at both ends, and, every month that has ended holding a value, "Every month so far has a value; March 2027's can be recorded from 1 April 2027." with "Correct a value"; the verdict and how it is measured, "Each set on 20 October 2026 · Hana Aziz" said once; under "Show more", the measure's words as written and the history, newest first; the values as a list |
| `benefit-b3-too-early`, `benefit-no-done-day` | B3, too early to say: one value as a dot, no line; B1 as it reads where go-live is done with no done day recorded: "Go-live is done, but the day it was done is not recorded, so measuring has not started. A manager can set it to start on a date." with "Set measuring to start on a date", nothing drawn after the starting value |
| `benefit-b2-realised` | B2, met on 31 December 2026, realised on 8 February 2027 with its reason; it asks for no value until "Measure again" |
| `benefit-record`, `benefit-correct` | On 2 April 2027, "Record a value" as Omar offering March 2027, the one month ended with no value; on 10 March, "Correct a value" with November chosen: "Correct the value" with its reason |
| `benefit-no-value`, `benefit-withdrawn` | The fixture's import undone: B3 reads "No value recorded since measuring started on 1 February 2027. The first is due for February 2027."; B1's February value withdrawn, struck through in its history with "Withdrawn on 10 March 2027 · Hana Aziz" |
| `benefit-measure-sheet`, `benefit-stop-measuring` | "Set how it is measured", with the target as written beside the number; "Stop measuring", whose button waits for a reason |
| `benefit-loading`, `benefit-error`, `benefit-refused` | The chart's skeleton; "This benefit couldn't load." with "Try again"; Yousef Karim, who reads no benefit: the lock tile and "This benefit isn't here, or you don't have access to it." as the title, «… أو لا صلاحية للوصول إليها.» in Arabic, with who reads a benefit under it |
| `benefit-import`, `benefit-import-preview` | "Import values" with the fixture's import and its "Undo this import", the Arabic example month reading 2027-02 as it is typed; the same file chosen again: "4 rows read; nothing to add.", "This file was imported on 4 March 2027 · Hana Aziz.", each value already recorded, "Row 4: B4 · February 2027 · 12" no benefit of this project and "Row 5: B2 · April 2027 · 1.7" a period that has not ended |
| `benefit-import-first`, `benefit-import-correct` | The first import's preview once the fixture's is undone: "4 rows read; 2 to keep.", B4 no benefit of this project and April 2027 not ended; the file imported again, then a file holding other values for B1's January and B3's February, kept with "Correct the values" and one reason |
| `today-benefits-due`, `sponsor-benefits-due` | On 2 April 2027: Hana's Today with B3's March value due; Omar's home with B1's in "What Hana Aziz needs from you", "Record a value · Due since 1 April 2027" |
| `today-archived-benefits-due` | QLR archived on 2 April 2027: "This project was archived on 2 April 2027. 1 benefit value is due." with B3's line and its orange "Record a value", Today's badge counting 1 |
| `sponsor-archived-benefits-due`, `benefits-archived`, `benefit-record-archived` | The archived QLR: Omar's home with B1's March value due in "What Hana Aziz needs from you"; the Benefits page with "Archived: values and verdicts are still recorded here."; Omar recording B1's March value there |
| `benefits-missed`, `benefit-missed` | 3 May 2027, B1's target date passed: "3 benefits: 1 realised, 1 missed its target date, 1 too early to say.", B1's track ending red with "Missed its target date", the only red in benefits; B1's page in red words, "Mark as not realised" first |
| `benefit-not-realised`, `benefit-stopped`, `benefits-closed` | B1 marked not realised and B3 stopped by Hana on 3 May 2027, each with its reason and "Measure again", no value asked for; the Benefits page: "3 benefits: 1 realised, 1 not realised, 1 no longer measured." |
| `benefit-mark-realised` | B2 measured again, met: the "Mark as realised" sheet with the latest value and the target kept beside it |
| `closure-report-benefits` | The closure report prepared on 10 March 2027, its benefits block: each benefit's latest value and state in the Benefits page's words, and its figures named by what they are |
| `benefits-before-go-live`, `benefit-before-go-live` | The Qamar patient portal with its benefits confirmed: step 3b's page, "measuring starts after go-live", each benefit link's box as tall as its name, and a benefit's page that draws no values |

## Left as they are, and why

- **A unit typed in English reads in English in Arabic** ("2.0 days"): the unit is the project manager's own words, kept as typed and set apart so its direction holds.
- **Import values is a page**, not the sheet section 3.1 drew: it holds the imports with their undo beside a preview that can run long (`docs/closure-and-portfolio.md` section 5.11).
- **A benefit's values over time within one year** (B3's, February to June 2027) name no year on the axis: its sentence, its latest value's label and its target's label carry 2027, and the axis names the year only where it runs past one, as the portfolio's does.
- **The year at the axis's far end** goes on the last month whose name fits with it: on B2's values over time the axis reads "Jan 2027, Feb 2027, Mar", since "Mar 2027" has no room beside today's line on a computer.
- **The verdict shots are taken on 3 May 2027 on the archived QLR**, after every shot that reads QLR on 10 March or 2 April; the closure report's shot comes last of all, since the report is an outgoing document every archive and pack shot would list.

## Honest limits

- **A benefit is only as good as the values people record**; Almodeer cannot check a figure a client reports.
- **Three values tell direction poorly in a seasonal measure**; the words say what the values show, not why.
- **A benefit on an archived project whose go-live was done with no done day recorded** cannot be given a start date until the project is restored, since how a benefit is measured stays read-only on an archived project; its values wait with it.
- **The sponsor's home on an archived project** keeps its blocks, with the values due in block 5; only Today on an archived project shows the values due alone.
- **The import's file must name each benefit** by its number or its exact title.
