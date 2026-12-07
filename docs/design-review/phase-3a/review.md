# Step 3a, contract dates and money: screen review

7 December 2026. Thirteen screens, each at three sizes: phone (390 × 844), tablet (820 × 1180) and desktop (1440 × 900), in English and Arabic, light and dark, giving 156 images in `after/`. `before/` holds the Overview and the task panel as they were before step 3a; every other screen is new.

**Deputy's text on these screens is hand-written test text.** The test server answers Deputy's reading of the contract from `apps/e2e/fixtures/demo-reading.ts`, through the real jobs and their checks. The contract's dates, the payment request's amount and its due date are worked out by code from the facts the project manager confirmed, never by Deputy.

The test server pins the demo's today to 10 March 2027. The contract, its parties and its figures are fictional.

## What was checked

- **The gate's eight checks** (`docs/living-plans.md` section 1.1) pass on the seeded Qamar patient portal contract, in the contract's three journeys (`apps/e2e/tests/living.spec.ts`): J1 confirms About the contract and every date the contract sets; J2 records the solution design's delivery, has the client accept it in Almodeer, composes Payment request 1 for SAR 960,000.00 (20% of the SAR 4,800,000.00 fee, clauses 8.1 and 8.2), approves it, downloads it as Word and PDF in both languages and marks it sent, falling due on Saturday 24 April 2027, flagged as not a working day; J3 checks who may do what.
- **Approval fingerprints.** Download, copy and "Mark as sent" are refused unless the latest approval matches the document exactly, in the database and in the journeys.
- **Axe** ran on every screen of the step in both languages and both appearances.
- **Tests.** Every type check and lint rule passes; all 1,595 unit, database and server tests pass; all 413 journeys and accessibility checks pass in the browser; and the 21 visual baselines match, after the three Overview baselines were made again for the reworded "dates to set" row, each difference looked at first.

## The final review's 28 points

An independent review of the step raised 28 points before the gate. Each was checked again against the merged code:

| Outcome | Points |
|---|---|
| Real, fixed with a test that failed before the fix | 21 |
| Already settled by the merge with the UX pass | 6 |
| Not a problem: the access it described is the one the design asks for | 1 |

The ones that mattered most:

- **The payment method.** When a contract term gave a percentage and an amount that agreed, code recorded "amount" as if the project manager had chosen it, so a later fee change silently kept the old figure. Now only the project manager's own choice is kept; a method code worked out is worked out again, a disagreement comes back with both figures shown side by side, and approval is refused until the project manager chooses.
- **Approving what was seen.** Approving a draft could take in content recomposed in the same moment, after a new reading or a changed fee. A draft is now rewritten silently only when nothing but the reading's ids changed; anything else waits for the project manager to compose it again and look.
- **A request's title.** A request made from an event was titled with the contract's own words, which people who must not read the contract could see. It is now titled with the project manager's note.
- **Disputed dates.** An open issue about one date in a clause used to spread to every date quoted from the same passage. It now concerns only the dates its quotes are about.
- **The review's end.** Changing a review rule's length moved the calendar but not the stored end, which could block "Count as accepted" for good. The stored end now follows the rule as it stands, from the moment the rule is saved.
- **Nothing guessed.** The rule form no longer pre-selects a unit, a direction, a rhythm or who owes the duty when the contract says nothing; the manager chooses. A date on the anchor's own day (zero days) needs no unit, since it is that day either way.
- **Words.** One Arabic term each for "sent", "paid" and "defects listed"; notice periods compared as numbers of days; "Almodeer" where the English said "Code"; read-only contract values that no longer reuse option labels; an example in every date field; Documents subtitles that match the view. The sheets that mark a document sent or paid quote its title, so a request named after the manager's note ("The agreement was signed.") still reads as one sentence.

## Screen by screen

Each screen was looked at in all twelve versions. What each one shows, and what was checked on it:

1. **Contract dates** (`after/dates`). Commitments → Contract dates lists every date the contract sets, with where it comes from (a clause, or the Project plan), who owes it, and the day its reminder starts. "About the contract" and "Add a date from a clause" sit above the list. "Coming up" holds the dates whose reminder has started and those that passed without being marked, "Passed and not marked" in red. A date that rests on an open issue carries the amber stone with "Open issue", and its explanation says nothing is chosen until the issue is settled.
2. **Changing a rule** (`after/dates-rule-sheet`). The sheet quotes the contract with its clause and page, links to the passage in the document, and warns in amber when the rule relies on an open issue. The managers change what is due, who owes it, the unit, the direction and the reminder; nothing is pre-selected that the contract does not say.
3. **A date from a clause** (`after/dates-clause-rule`). Chosen from the clause picker, the sentence is shown with what Almodeer could not read in it. What is due and who owes it start empty: the manager fills them in, and the rule reaches the calendar only once confirmed.
4. **About the contract** (`after/contract-setup`). The client, the fee and VAT, each with its clause, its page and the contract's own words, and a link to the passage. Almodeer lists every candidate it finds and the manager chooses; nothing is chosen for them.
5. **Delivery and acceptance in the task panel** (`after/task-acceptance`). A milestone's panel names whom the delivery is owed to, the delivery and its state (here "Accepted", with the green stone and the word), the day it was delivered, the review rule, and the instalment it releases.
6. **Documents → Outgoing** (`after/outgoing-list`). Drafts and sent requests in two groups, each row with the request's number, amount and state in a stone and a word. A sent request shows its due date and says when that day is not a working day.
7. **A payment request, draft** (`after/payment-request-draft`). The request made from an event: what happened and the day it happened, as the manager entered them, its basis quoted from clauses 8.1 and 8.2, the amount worked out by code, and "Approve" as the one main action. "Draft, not approved" says plainly that nothing can be downloaded or sent yet.
8. **A payment request, sent** (`after/payment-request-sent`). The milestone's request after approval and "Mark as sent": who accepted the delivery and when, in Almodeer, the basis, the amount and the due date. "Mark paid" is the next action.
9. **Mark as sent** (`after/mark-sent`). The manager records the day they sent it from their own email and, if they have it, the day the client received the invoice, which starts the due date. The note says Almodeer sends nothing. The client's representatives can read the request once it is marked sent; the manager ticks whoever else may.
10. **What Deputy did** (`after/deputy-log`). Deputy's panel shows its log of jobs on the project: the reading of the documents, who asked for it and what it kept and dropped. The amber note says the answer behind these screens is hand-written test text.
11. **Coming up on the Overview** (`after/overview-coming-up`). The project manager's Overview shows the next contract dates with their state and source, and "See all contract dates" opens the full list.
12. **Waiting for the client's answer** (`after/client-waiting-answer`). The client's representative sees what was delivered to them, the day it was delivered and the day the review ends, with "Accept" and "List defects".
13. **What was sent to the client** (`after/sent-list`). The client's representative sees the requests sent to them, and nothing still in draft.

In Arabic every screen reads right to left: the stones, the clause chips and the sheet buttons are mirrored, and quotes, amounts and clause numbers keep their own direction inside the Arabic text. In dark mode the amber, red and green stones keep their contrast with the card.

## Honest limits

- The reading behind these screens is hand-written test text; the live model's reading waits on the Anthropic key, as for steps 1a, 1b and 2.
- A payment request is not a tax invoice, and says so; the invoice is issued from the customer's finance system.
- Almodeer sends nothing: the project manager downloads or copies the approved document and sends it, then marks it sent.
