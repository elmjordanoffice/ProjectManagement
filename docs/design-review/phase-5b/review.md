# Phase 5b design review: benefits after go-live

The screenshot matrix's shots of benefits after go-live (`apps/e2e/tests/benefitShots.ts`), in `after/`: each at 390 by 844, 820 by 1180 and 1440 by 900, in English and Arabic, light and dark, on Qamar lab results app as its fixtures play it with its benefits, on 10 March 2027 unless said.

| Shot | What it shows |
|---|---|
| `benefits-progress` | Plan → Scope and quality → Benefits as Hana Aziz: "3 benefits: 1 realised, 1 short of its target, 1 too early to say." over a progress row per benefit, the title answering "1 of 3 benefits has met its target." |
| `benefits-as-list` | The same as a list: each benefit's state as a tag, what its values show beneath |
| `benefits-sponsor` | The page as Omar Saleh, the sponsor, who reads every benefit and is offered no import |
| `benefits-loading`, `benefits-error` | The rows' skeleton; the page's error with "Try again" |
| `benefits-empty` | Wadi Ghaim refill app, which records no benefit, as Hana Aziz: "No benefit recorded yet." |
| `benefits-due` | On 2 April 2027, the managers' Benefits page with "Due: March 2027" beside B1 and B3, and the title "The value of B1 for March 2027 is due." |
| `benefit-b1`, `benefit-b1-measure`, `benefit-b1-history`, `benefit-b1-as-list` | B1's page: its sentence over its values over time, "Lower is better", and, every month that has ended holding a value, "Every month so far has a value; March 2027's can be recorded from 1 April 2027." with "Correct a value"; how it is measured, "Each set on 20 October 2026 · Hana Aziz" said once; the history, newest first; the values as a list |
| `benefit-b3-too-early` | B3, too early to say: one value as a dot, no line |
| `benefit-b2-realised` | B2, met on 31 December 2026, realised on 8 February 2027 with its reason; it asks for no value until "Measure again" |
| `benefit-record`, `benefit-correct` | On 2 April 2027, "Record a value" as Omar offering March 2027, the one month ended with no value; on 10 March, "Correct a value" with November chosen: "Correct the value" with its reason |
| `benefit-no-value`, `benefit-withdrawn` | The fixture's import undone: B3 reads "No value recorded since measuring started on 1 February 2027. The first is due for February 2027."; B1's February value withdrawn, struck through in its history with "Withdrawn on 10 March 2027 · Hana Aziz" |
| `benefit-measure-sheet`, `benefit-stop-measuring` | "Set how it is measured", with the target as written beside the number; "Stop measuring", whose button waits for a reason |
| `benefit-loading`, `benefit-error`, `benefit-refused` | The chart's skeleton; the page's error; Yousef Karim, who reads no benefit: "This benefit isn’t here, or you don’t have access to it." |
| `benefit-import`, `benefit-import-preview` | "Import values" with the fixture's import and its "Undo this import", the Arabic example month reading 2027-02 as it is typed; the same file chosen again: "4 rows read; nothing to add.", B4's month read as "February 2027" |
| `benefit-import-first`, `benefit-import-correct` | The first import's preview once the fixture's is undone: "4 rows read; 2 to keep.", B4 no benefit of this project and April 2027 not ended; the file imported again, then a file holding other values for B1's January and B3's February, kept with "Correct the values" and one reason |
| `today-benefits-due`, `sponsor-benefits-due` | On 2 April 2027: Hana's Today with B3's March value due; Omar's home with B1's in "What Hana Aziz needs from you", "Record a value · Due since 1 April 2027" |
| `today-archived-benefits-due` | QLR archived on 2 April 2027: "This project was archived on 2 April 2027. 1 benefit value is due." with B3's line and its orange "Record a value", Today's badge counting 1 |
| `sponsor-archived-benefits-due`, `benefits-archived`, `benefit-record-archived` | The archived QLR: Omar's home with B1's March value due in "What Hana Aziz needs from you"; the Benefits page with "Archived: values and verdicts are still recorded here."; Omar recording B1's March value there |
| `benefits-missed`, `benefit-missed` | 3 May 2027, B1's target date passed: "3 benefits: 1 realised, 1 missed its target date, 1 too early to say.", B1's track ending red with "Missed its target date", the only red in benefits; B1's page in red words, "Mark as not realised" first |
| `benefit-not-realised`, `benefit-stopped`, `benefits-closed` | B1 marked not realised and B3 stopped by Hana on 3 May 2027, each with its reason and "Measure again", no value asked for; the Benefits page: "3 benefits: 1 realised, 1 not realised, 1 no longer measured." |
| `benefit-mark-realised` | B2 measured again, met: the "Mark as realised" sheet with the latest value and the target kept beside it |
| `closure-report-benefits` | The closure report prepared on 10 March 2027, its benefits block: each benefit's latest value and state in the Benefits page's words, and its figures named by what they are |
| `benefits-before-go-live`, `benefit-before-go-live` | The Qamar patient portal with its benefits confirmed: step 3b's page, "measuring starts after go-live", each benefit link's box as tall as its name, and a benefit's page that draws no values |

## What looking at them changed

- **A month's value sat on the next month's line.** Values were drawn at their period's last day, so November's dot stood on December's gridline and read as December's. Each value of a month or a quarter now sits in the middle of its period, over its month's name; B3's starting value no longer sits on the line where measuring starts.
- **Two lines at the foot of the chart.** The axis line and a target near the lowest value were drawn a few points apart and read as one. The axis line is gone: the month lines and their names carry the time axis, and the target is the one horizontal line.
- **"Record a value" opened on a correction.** It offered the newest month first, which on 10 March already held a value, so the sheet opened as "Correct the value". It now offers the oldest month that holds no value, or none when every month holds one, and the person picks.
- **The list said what the values show but not the state.** "Show as a list" now carries each benefit's state as its tag, "Realised" among them.
- **The progress rows' links were named apart from their words**, which axe reported (`label-content-name-mismatch`). Each row is now named by its own words: the benefit, its state, a value due and what its values show.
- **The sponsor's home opened on the short list.** Omar sponsors two projects, so the shot and journey M5 open his home on QLR.
- **An archived project's Today said nothing was needed a moment before it counted the values due.** It now waits for them.
- **The Qamar patient portal's benefits read as if their start were not set.** A benefit that names no start measures from go-live's milestone, but the database found that milestone only when a start was written down, so QPP's benefits read "Measuring starts after go-live, once how it is measured is set." and offered "Record a value". They now read "Measuring starts after go-live.", and "Record a value" is offered once how often a benefit is measured is set.
- **Labels covered each other on a phone.** On B3 the latest value's label covered the starting value's ring and its label; on B2 in Arabic the target's label ran into the latest value's. Each label now takes the first place where it covers no mark and no other label, the latest value's first, and on a phone the target reads "Target 1,500" where its date has no room beside the others.

## What the Phase 5 screen review changed (items 11 and 24 to 34)

Retaken: `benefits-progress`, `benefits-as-list`, `benefits-sponsor`, `benefit-b1`, `benefit-b1-measure`, `benefit-b1-as-list`, `benefit-b3-too-early`, `benefit-b2-realised`, `benefit-record`, `benefit-correct`, `benefit-refused`, `benefit-import`, `benefit-import-preview`, `today-archived-benefits-due` and `benefits-before-go-live`. Added: `benefits-empty`, `benefits-due`, `benefit-no-value`, `benefit-withdrawn`, `benefit-import-first`, `benefit-import-correct`, `sponsor-archived-benefits-due`, `benefits-archived`, `benefit-record-archived`, `benefits-missed`, `benefit-missed`, `benefit-not-realised`, `benefit-stopped`, `benefits-closed`, `benefit-mark-realised` and `closure-report-benefits`. The others are as they were.

- **The Arabic import instruction read the month backwards** (02-2027). Its example is held left to right, as every typed date example in the Arabic strings now is, and journey M6 measures that "2027" is drawn left of "02".
- **B2, realised, offered "Record a value".** A realised, not realised or stopped benefit offers neither recording nor correcting until "Measure again".
- **"Record a value" on 10 March offered only months that held a value.** It now offers the months ended with no value; with none, B1's page says when March's can be recorded, and "Correct a value" is a path of its own.
- **B3's progress row drew a run from one value.** While too early, the row draws the value as a dot on an un-inked track, as its chart does.
- **The QPP benefit link was cut after two lines** on an Arabic tablet. Each box grows to hold its name.
- **The import's preview** said "0 to keep" and showed B4's month raw. It says "4 rows read; nothing to add." and "February 2027".
- **The Arabic title split its verb from its object**; it reads «منفعة واحدة من أصل 3 منافع بلغت المستهدف.», and "Show as a list" is «عرض كقائمة», as on Reports.
- **B1's card said its facts twice**: the line under the chart is left out where it repeats the sentence; "Set on 20 October 2026 · Hana Aziz" is said once under the fields; the target's label keeps clear of today's line, and a value's label runs away from it on a phone.
- **The list's titles were cut on a phone**, and "Import values" moved between the views. Titles wrap in full, and the action stays under the benefits.
- **The refusal sat under the label "Benefit".** It is the title, with a lock tile and who reads a benefit.
- **The archived Today's one action was grey and its badge read 2.** "Record a value" is orange and the badge counts the 1 value due.
- **The months of a benefit's values over time ran across two years with no year.** The year is named at each January and at both ends.
- **Looking at the closure report's benefits block** found its figures labelled "baseline date" for the starting value, "target_date" and "met_on" by their keys, and numbers as "2350.00". Each figure is now named by what it is, its number kept to the benefit's decimals.

## Left as they are, and why

- **A unit typed in English reads in English in Arabic** ("2.0 days"): the unit is the project manager's own words, kept as typed and set apart so its direction holds.
- **The import's preview is shot with the fixture's import in place**, so it shows each value already recorded; the first import's preview is `benefit-import-first`, shot once the fixture's import is undone, after every shot that reads the fixture's values, and the file is imported again before the shots after it.
- **Import values is a page**, not the sheet section 3.1 drew: it holds the imports with their undo beside a preview that can run long (`docs/closure-and-portfolio.md` section 5.11).
- **A benefit's values over time within one year** (B3's, February to June 2027) name no year on the axis: its sentence, its latest value's label and its target's label carry 2027, and the axis follows the portfolio's rule of naming the year where the axis runs past one.
- **The verdict shots are taken on 3 May 2027 on the archived QLR**, after every shot that reads QLR on 10 March or 2 April; the closure report's shot comes last of all, after the closure pack's, since the report is an outgoing document every archive and pack shot would list, and it measures B1 and B3 again and marks B2 realised again first, so the report reads 10 March's states.

## After the review of Phase 5

Two shots retaken and one added into `after/`, each at the three sizes, in English and Arabic, light and dark:
- **`benefit-no-done-day`** (new): B1 as it reads on a project whose go-live is done but whose done day the progress history never recorded, with no acceptance day to start from either (the answer rewritten in the browser for the shot, as the other states' shots do). The state line says "Go-live is done, but the day it was done is not recorded, so measuring has not started. A manager can set it to start on a date." («اكتمل التشغيل، لكن يوم اكتماله غير مسجَّل…», in the benefits' own word for done), with "Set measuring to start on a date" as a secondary button beside "Record a value", which stays the one orange action. No day is drawn or made up.
- **`benefit-import-preview`** (retaken): a row the import refuses is named by the file's own row number, "Row 4: B4 · 2027-02 · 12" and "Row 5: B2 · April 2027 · 1.7", so it can be found in the spreadsheet; the rows that add nothing because they are already recorded keep their plain names.

Looked at in every size, language and appearance: the new line wraps within its card on a phone, and the Arabic reads right to left with the benefit's English title kept in its own direction, as before.

## After the independent screen review (20 December 2026)

Track `s5-fixs1` took 15 of these folders again for the screen review's items 1, 2, 5, 6 and benefits' share of 8 to 11 (benefits' own items 24 to 34 are another track's): `sponsor-benefits-due`, `today-benefits-due`, `benefits-error`, `benefits-loading`, `benefit-b1`, `benefit-b1-history`, `benefit-b1-measure`, `benefit-b1-as-list`, `benefit-b2-realised`, `benefit-b3-too-early`, `benefit-refused`, `benefit-record`, `benefit-correct`, `benefit-measure-sheet` and `benefit-stop-measuring`. Looked at:

- **QLR's finish** reads the same on Omar's home and Hana's Today: Go-live drawn on 3 November 2026, after the contract line, "Done, 3 November 2026", and Today's track titled "Finished on 3 November 2026, 34 days after its contract date, 30 September 2026." with "Go-live is drawn on the day it was done." under it (E144).
- **benefits-error** reads "Benefits couldn't load." with "Try again" its one orange action; "Add a benefit" is left out while the page has failed. **benefits-loading** is the progress rows with their tracks.
- **A benefit's page** shows its answer, the visual and three blocks; its words as written and its history are under "Show more" (`benefit-b1-history` opens it). The values' axis names 2026 and 2027 under their first months and January.
- **Arabic.** The measure words, too long for one line, are set in «…» inside their own direction (`benefit-b1` on a phone no longer reads "results, a month 4,200"); the sheets' subtitles keep their full stop; `benefit-refused` reads «… أو لا صلاحية للوصول إليها.».
