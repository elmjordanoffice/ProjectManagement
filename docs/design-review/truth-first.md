# Truth first: what the app said, and what it says now

23 December 2026. This work changed what the app says and counts, not how it looks. The new screens are built on top of it.

Eight audits found pages that gave different answers to one question, and sentences that were not true. After the first round of fixes, two reviews read the app and its code again and found 35 more. Each was checked, and all 35 were true and are fixed. Reading the pages and running the journeys again after that found three more of the same kind, and they are fixed too. The examples are from the demo on 10 March 2027.

## Dates

| It said | It says now |
| --- | --- |
| Go-live on 22 August, 26 September or 8 December 2027, depending on the page | Every date says what it rests on: 31 August is the contract's, 26 September is "if the rest goes to plan", 8 December is "at the pace so far". 22 August stands only where unfinished work is moved |
| What if: Wadi Ghaim finishes on 20 April 2027, while every other page said 15 July | The same date as every other page, with sprints laid out as the Schedule lays them |
| "161 days past the contract date", growing each day, on a project that had finished | "Finished on 28 October 2026, 28 days after its contract date", for every reader: the day it was delivered. That the client accepted it on 3 November is said beside it and not counted. No forecast and no scenario |
| "Go-live · Done · 30 September 2026": the day it was due | The day it was done, and beside it the day it was due |
| "Due 15 June" for the testing release, for which the contract also gives 22 June | Both days, with their clauses, until the project manager keeps one. The earlier one counts |
| Lateness in working days on some pages and in calendar days on others | Calendar days everywhere. "Working days" is said only of work |

## Late, at risk, waiting

| It said | It says now |
| --- | --- |
| "Late", "overdue", "behind" and "at risk", each counted by its own test | One test for each. Five late and three at risk on every page, in reports and in custom reports |
| A person whose work waits for someone else's late work was told they were late, and counted for it | "1 waits for earlier work", with every piece it waits for and its owners. It counts in no ring or badge of theirs. The map of who holds others up and the list of what changed since the last look now say it waits too |
| "Overdue" to the client and in search, "Late" to the team, for one fact | "Late" to everyone. "Overdue" is kept for a payment, for news that has not come by the day it was needed, and for a risk past its review date |
| To the client, our late milestone "waits on your review" | Our milestone has passed its date, said first |
| "Kept", for work done 28 days late | "Done 28 October 2026" |
| "Late tasks: 27" in a custom report, most of them only expected to finish late | "Late tasks" is the Schedule's count. The wider one is "Tasks that finish late", and the report says that it holds what is expected to |
| A milestone the client had accepted: done in one paragraph of a report and late in the next | Done, from the day it was accepted |
| "Sami Odeh has 10 days of work in the week of 7 March" | The same, and "10 days of it wait for earlier work." |

## What is not known

| It said | It says now |
| --- | --- |
| "Risks needing attention: None", where nobody had recorded a risk | "No register yet", and in the sponsor's reports "No risk confirmed yet." |
| "Every instalment was requested", on a project with no instalment | "No instalment is recorded from the contract.", and the check is left out of the count |
| "All fine", over checks with no data | All fine only when every check has data |
| "No summary yet", on a report whose summary arrived while the page was being read | "Deputy is drafting the words…", and then the words. A closure pack's letter does the same |
| The organisation "has no other finished project" | It has none run the same way |

## What each reader is told

| It said | It says now |
| --- | --- |
| To the sponsor, that the owners' check-ins are not used, or are shown when they were not | Nothing about them |
| To readers who are not managers: "No party is owed a milestone", "No report is late" | Only what was shared with them |
| A report to a client that listed part of what each side owes as if it were all | Where the list stops, and how many come later |
| "Due" and "planned" for one date | "Due" is a contract date. A date from the first saved plan is "as first agreed" |
| To the product owner, a button to a page they may not open | A button to the items that wait for their acceptance |

## Why it should stay true

Each fact has one rule, in one place, that every page, report, file and spoken label reads. `docs/architecture.md` section 3.19 lists them. A new screen should read the rule and not work the fact out again. `apps/server/test/truth.test.ts`, and the journeys truth-a and truth-b, ask several pages the same question and fail when two answers differ.

## Left for the new screens

- The sidebar's search and Today's Next step offer to add a document. The link opens Documents, but not the form.
- "Next" in Today's line on a person's own commitments may still name a piece that waits.
- The portfolio does not say how much late work is the project's own and how much only waits.
- An issue does not link to the question it came from.
- A project that is closing still asks for "13 dates to set".
- On a tablet, the sponsor's risk names run to three lines. On the Schedule, the contract date's tick stands almost on the mark beside it.

## Left for the owner

- **Load that only waits.** Both overload prompts in the demo, Sami's and Tariq's, rest wholly on work that cannot start yet. They now say so. Should such a prompt be raised at all, and should waiting work count in the workload?
- **Release 1 and the client.** The client still reads that Release 1 is planned for 8 April 2027. The team expects 22 April at the pace so far. `docs/delivery-and-agile.md` keeps the client's date as agreed.
- **Who waits on whom.** All my projects says that three people wait on Layla for a milestone that is itself held up. `docs/one-today.md` decided it.
- **A date in a hand-written draft.** The demo's report draft says the kick-off was held on 17 January. It was held on 21 January, so the check drops the sentence. Nobody has rewritten the draft.
- **Deputy's recorded sentences.** Those in the evaluation sets keep the old words until the sets are recorded again.
- **The product document.** `docs/prd.md` still has older words at lines 449, 481, 671, 709 and 952, for example a work bar of done, moving and stuck.
