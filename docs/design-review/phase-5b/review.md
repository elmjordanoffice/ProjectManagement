# Phase 5b design review: benefits after go-live

The screenshot matrix's shots of benefits after go-live (`apps/e2e/tests/benefitShots.ts`), in `after/`: each at 390 by 844, 820 by 1180 and 1440 by 900, in English and Arabic, light and dark, on Qamar lab results app as its fixtures play it with its benefits, on 10 March 2027 unless said.

| Shot | What it shows |
|---|---|
| `benefits-progress` | Plan → Scope and quality → Benefits as Hana Aziz: "3 benefits: 1 realised, 1 short of its target, 1 too early to say." over a progress row per benefit, the title answering "1 of 3 benefits has met its target." |
| `benefits-as-list` | The same as a list: each benefit's state as a tag, what its values show beneath |
| `benefits-sponsor` | The page as Omar Saleh, the sponsor, who reads every benefit and is offered no import |
| `benefits-loading`, `benefits-error` | The rows' skeleton; the page's error with "Try again" |
| `benefit-b1`, `benefit-b1-measure`, `benefit-b1-history`, `benefit-b1-as-list` | B1's page: its sentence over its values over time, "Lower is better", what the values show and "Record a value"; how it is measured, each field set on 20 October 2026 by Hana; the history, newest first; the values as a list |
| `benefit-b3-too-early` | B3, too early to say: one value as a dot, no line |
| `benefit-b2-realised` | B2, met on 31 December 2026, realised on 8 February 2027 with its reason |
| `benefit-record`, `benefit-correct` | "Record a value" as Omar, every month that holds a value; November chosen, which turns the sheet into "Correct the value" with its reason |
| `benefit-measure-sheet`, `benefit-stop-measuring` | "Set how it is measured", with the target as written beside the number; "Stop measuring", whose button waits for a reason |
| `benefit-loading`, `benefit-error`, `benefit-refused` | The chart's skeleton; the page's error; Yousef Karim, who reads no benefit: "This benefit isn’t here, or you don’t have access to it." |
| `benefit-import`, `benefit-import-preview` | "Import values" with the fixture's import and its "Undo this import"; the same file chosen again: 4 rows read, each value already recorded, nothing to add |
| `today-benefits-due`, `sponsor-benefits-due` | On 2 April 2027: Hana's Today with B3's March value due; Omar's home with B1's in "What Hana Aziz needs from you", "Record a value · Due since 1 April 2027" |
| `today-archived-benefits-due` | QLR archived on 2 April 2027: "This project was archived on 2 April 2027. 1 benefit value is due." with B3's line, and nothing else |
| `benefits-before-go-live`, `benefit-before-go-live` | The Qamar patient portal with its benefits confirmed: step 3b's page, "measuring starts after go-live", and a benefit's page that draws no values |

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

## Left as they are, and why

- **A unit typed in English reads in English in Arabic** ("2.0 days"): the unit is the project manager's own words, kept as typed and set apart so its direction holds.
- **The import's preview is shot with the fixture's import in place**, so it shows each value already recorded. The preview of a first import, 4 rows and 2 to keep, is proved by journey M4 and the server's tests rather than pictured, since undoing the fixture's import would change what the shots after it show.

## After the review of Phase 5

Two shots retaken and one added into `after/`, each at the three sizes, in English and Arabic, light and dark:
- **`benefit-no-done-day`** (new): B1 as it reads on a project whose go-live is done but whose done day the progress history never recorded, with no acceptance day to start from either (the answer rewritten in the browser for the shot, as the other states' shots do). The state line says "Go-live is done, but the day it was done is not recorded, so measuring has not started. A manager can set it to start on a date." («اكتمل التشغيل، لكن يوم اكتماله غير مسجَّل…», in the benefits' own word for done), with "Set measuring to start on a date" as a secondary button beside "Record a value", which stays the one orange action. No day is drawn or made up.
- **`benefit-import-preview`** (retaken): a row the import refuses is named by the file's own row number, "Row 4: B4 · 2027-02 · 12" and "Row 5: B2 · April 2027 · 1.7", so it can be found in the spreadsheet; the rows that add nothing because they are already recorded keep their plain names.

Looked at in every size, language and appearance: the new line wraps within its card on a phone, and the Arabic reads right to left with the benefit's English title kept in its own direction, as before.
