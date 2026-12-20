# Phase 5a, the closure pack: screen review

20 December 2026. Twenty-five shots, each at three sizes: phone (390 × 844), tablet (820 × 1180) and desktop (1440 × 900), in English and Arabic, light and dark, giving 300 images in `after/`. They follow Qamar lab results app (QLR) through its closure pack as `docs/closure-and-portfolio.md` sections 3 and 4 place it, in this order: the closure card under Report → Stages → Closing before any pack, loading, failed, and on a project owing no one a milestone (`closure-card*`); Pack 1 as a draft with the go-live photo picked and flagged (`pack-draft`), the pack loading and failed, the approve sheet with "Include these on purpose" and the letter's sheet; on the Qamar patient portal as seeded, a pack whose "What goes in" has nothing to hand over (`pack-items-empty`); Pack 1 approved with its export, package, link and "Mark as sent" sheets; sent, as Hana Aziz (`pack-sent`) and as Salma Rahman with her answer card (`pack-party`) and the return sheet; the archive check listing the pack awaiting an answer (`archive-check-packs`); the packs' list; the pack link opened with no account (`pack-link-page`) and once stopped (`pack-link-stopped`); Pack 1 returned on 15 March 2027 with "Prepare a new pack from this one"; Pack 2 accepted in the app (`pack-accepted`); and Closing's Handover met from it (`stages-handover-met`). On a phone "What goes in" is a list of switches and the document the second view; on a tablet they are stacked; on a computer side by side.

**Deputy's part is labelled.** The letter's sentences carry "Drafted by Deputy" with Deputy's mark, "Kept 2, dropped 1", and "A hand-written test answer, not from Deputy" while the fixtures answer. Everything else on these screens is composed by code from the project's records.

The test server pins the demo's today to Wednesday 10 March 2027, and to Monday 15 March 2027 from the return on. QLR, Qamar Health Cluster, Sarab Systems and their people are fictional, made by the fixture through the app's own routes.

## What was checked

- **The journeys** C1 to C6 (`apps/e2e/tests/closure-pack.spec.ts` and `closure-answer.spec.ts`, Playwright project `closure`), with axe on the card, the draft, the phone's views, the approve sheet, the link page, the send sheet, Salma's page, the archive check, the return and Handover met.
- **Axe** in the accessibility project on the card under QPP's Closing and a QPP pack, in both languages and appearances.
- **Every picture was looked at.** What was found and fixed is below; each fix is in the pictures.

## What the pictures showed, and what changed

1. **The pack's state was said twice.** The title had the state under it and again as its status beside the main action. It is said once, as the status, with its colour and its word (`pack-draft`, `pack-approved`, `pack-sent`, `pack-returned`, `pack-accepted`).
2. **Two orange buttons on the party's page.** "Accept the handover" was the page's main action and again in the answer card. The answer card holds it alone, beside "Return it with comments" (`pack-party`).
3. **Two orange buttons on an empty "What goes in".** The empty state's way to Documents was a primary button beside the page's "Approve". It is a secondary button (`pack-items-empty`), and the picture is of a pack that truly holds nothing (QPP as seeded), not of a full pack with its offers hidden.
4. **Preparing a pack on QPP failed.** The seeded contract is shared with Qamar but has no stored file; code offered it, and the database refused the pick. The offers now keep to what the database takes (`app.pack_offerable`), with a database test for every role and a server test on QPP as seeded.
5. **A refused reader looked choosable.** In "Mark as sent" the team's and observers' switches looked like the sponsor's, and only a toast refused them. They are greyed and cannot be changed, with their reasons under them (`pack-send-sheet`).
6. **The link's days had no visible label.** The field read "30" alone. It reads "Days it lasts", with "From 1 to 90 days." under it, as a report's link does (`pack-link-sheet`).
7. **An approved or sent letter said its lines had changed.** The warning is for a draft, where the letter can be drafted again; it no longer shows once the pack is approved (`pack-approved`, `pack-sent`).
8. **"Read in the app by The sponsor".** The history line reads "Readers in the app: The sponsor".
9. **Shots that showed the wrong thing.** The card sat below the fold of its own pictures; each shot now scrolls what it is of into view (`closure-card*`, `archive-check-packs`, `stages-handover-met`). The card's failed state failed every request sent with it, readiness included; only the card's answer fails now (`closure-card-error`). The letter sheet on a phone opens from the document view, where its letter is.
10. **"no items and 6 milestones".** A pack holding no item opened its sentence in lower case; it reads "No items and 6 milestones for Qamar Health Cluster; ready for approval.", with a test (`pack-items-empty`).
11. **Screen readers.** Axe found the item cards' checkboxes wrapping their list items, and the packs' list the same with its links. Each list item now holds its checkbox or link, and the newer version's button sits beside a card's checkbox rather than inside it.

## Left as it is, and why

- **The approval day on a moved demo day.** Once the demo's day moves to 15 March 2027, an approval made on 10 March reads "Approved on 15 March 2027" in the history (`pack-returned`): on the demo every time is the real clock's, put on the pinned day, as for every earlier step's records. In real use the day is the day it happened.
- **English names in Arabic lines.** Qamar Health Cluster, Sarab Systems, the agreement's title and the photo's description are the records' own words, kept in their direction within each Arabic line.
- **The stopped link's page** is the report link's own (`pack-link-stopped`): one sentence naming whom to ask, and the language switch.

## After the review of Phase 5

Seventeen shots retaken and two added into `after/`, each at the three sizes, in English and Arabic, light and dark (228 images): `pack-draft`, `pack-items-empty`, `pack-approve-sheet`, `pack-entries-sheet` (new), `pack-letter-sheet`, `pack-approved`, `pack-export-sheet`, `pack-package-sheet`, `pack-link-sheet`, `pack-send-sheet`, `pack-sent`, `pack-party`, `pack-party-item-errors` (new), `pack-return-sheet`, `pack-link-page`, `pack-returned` and `pack-accepted`. The shots of the card, the loading and error states, the archive check, the list, the stopped link and Handover met are unchanged and were not retaken.

- **Deputy's letter keeps one sentence of three.** The letter's checks no longer let the heading line, "Handover and acceptance from …", license a state, so the fixture's "This pack hands over the lab results app…", which cites the heading alone, is dropped with the figure it never had: the pack reads "Kept 1, dropped 2" with "Go-live was accepted in Almodeer on 3 November 2026.". The Qamar patient portal's pack, whose only fixture sentence cites its heading, keeps code's own letter. The hand-written answers are unchanged.
- **"Add an entry from the registers"** sits under "Still open and handed on" while the pack is a draft and opens a sheet of the project's confirmed entries, each one not marked safe to share outside flagged with the amber flag and its words; an entry added is taken out with "Remove from the pack" on its line. The remove button's name now starts with its visible words ("Remove from the pack: {line}"), which axe asks for.
- **Mark as sent names the items** the team and observers do not read on their own, under each refused switch, beside the payments and change requests.
- **Salma's page** says, beside an item, "Changed since the pack was approved. Ask Sarab Systems for it again." or "No longer kept. Ask Sarab Systems for it again.", with the amber warning mark and no download; a download that fails says whether the item changed, is gone or could not be printed. The shot rewrites the page's answer in the browser to show both states, as the other states' shots do.

Looked at in every size, language and appearance.
