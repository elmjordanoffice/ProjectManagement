# Phase 1b, facts to plan: screen review

6 December 2026. Fifteen screens. Each was captured at three sizes: phone (390 × 844), tablet (820 × 1180) and desktop (1440 × 900). Each size was taken in English and Arabic, light and dark, giving 180 images in `after/`.

`before/` holds the last version of the three existing pages that this phase changed, from the Project plan and Tasks review:
- the Overview, whose next step now leads through the plans;
- Stages, whose readiness list is now checked against the project;
- Commitments, whose empty state said something that was no longer true.

Charter and plans, the seven plan pages, the editors, the export sheet and the kickoff drafts are new, so they have no before.

**Deputy's text on these screens is hand-written test text.** The test server answers every Deputy task from `apps/e2e/fixtures/demo-plans.ts` (and the reading from `demo-reading.ts`), through the real pipeline. It is not model output, and every screen where it appears says so in a yellow note. The plan set is shown in one state throughout:
- the charter, the stakeholder register and the communication plan approved;
- the scope statement and the responsibility matrix waiting on second-opinion points;
- the schedule and the risk register drafted but not yet challenged.

The test server pins the demo's today to 10 March 2027. Approvals carry the real date, so they read "6 Dec 2026".

What was checked everywhere:
- **Axe.** It ran on every signed-in screen in both languages and both appearances. That is 76 checks, now including Charter and plans, the charter, the scope statement, the responsibility matrix and the kickoff drafts.
- **Browser journeys.** There are 33, nine of them new. They take the demo contract to an approved plan set:
  - drafting all seven plans in English;
  - editing a section, and filling every deliverable's acceptance criteria;
  - accepting, adjusting and dismissing second-opinion points, including a dismissal refused without a reason;
  - challenging and approving all seven plans;
  - a Word export in English and a PDF in Arabic, checked for type, name and the embedded Arabic font;
  - the kickoff outline and the client email drafted, edited, copied and marked as sent;
  - readiness turning ready as the plans are approved, a manual mark and a stage move;
  - what a team member, the co-manager and a client representative may do;
  - on a phone, the status card's link to the second opinion;
  - the plans in Arabic.
- **Exports.** Every plan was exported in both formats and both languages, 28 files. All 14 Word files open in LibreOffice and match their PDFs page for page.
- **Contrast.** Unit tests measure the contrast of every text colour.

Fixed during this review:
- **Text spilled out of narrow fields.** In the matrix editor on a phone, "Solution design document" ran past the field's border and covered the move-up button. A web input keeps a width of about twenty characters unless it is allowed to shrink. Every text field in the app can now shrink, so text stays inside and scrolls.
- **The matrix editor** had three faults:
  - It listed the matrix's people under the label "Add a column". They now sit under "Columns", with "Add a column" as the button after them.
  - A chosen "none" used the selected fill, which is white in light appearance: on a white card it looked unchosen. It now has a grey fill.
  - Each row's tools (move up, move down, remove) shared a line with the activity, leaving the field 138 points wide on a phone. They now sit on a "Row 1" line of their own, as in the table editor, and the field has the full width.
- **Dates in plan tables** read "2027-06-15" where the contract gives an exact date. They now read "15 Jun 2027", or "15 يونيو 2027", as the exports already did.
- **The test note showed twice** on a draft: once on the page and again inside the second opinion. It now shows once.
- **The way to the second opinion on a phone.** On a phone or tablet the second opinion comes after the whole document, while the status card at the top says to answer it first. The card now offers "Go to the second opinion", which scrolls to it. A journey checks it.
- **Accessibility.**
  - Each plan tile was named "Open the charter", which does not contain the words on the tile. Tiles are now named by what they show.
  - On the selected version in a plan's version list, the grey date measured 2.33:1 on the dark selected fill. It now uses full ink, 5.99:1.
- **Commitments** said they "appear here once the plan is approved". Approving a plan does not create commitments: the PRD tracks them from Phase 2. The page now says they are not tracked yet, and that the contract says who owes what.

The five questions:
1. Purpose: what is this screen for, in one sentence?
2. Next step: what is the one thing to do next, and is it obvious in two seconds?
3. Remove: what can be removed?
4. Holds up: does it survive no data, too much data, a slow network, Arabic, dark appearance and a screen reader?
5. Craft: is every pixel on the grid, and every transition purposeful?

## Charter and plans, before drafting (`plans-empty/`)

1. **Purpose.** Where the plan set starts: seven plans, none drafted yet.
2. **Next step.** "Draft the plans" is the page's one filled button, at the top. It opens a sheet that asks for the language, English or Arabic, and says Deputy drafts from the confirmed facts and the answers given.
3. **Remove.** Each tile used to repeat "Not drafted" at its foot as well as at its top. The repeat was removed during the build; the status chip says it once.
4. **Holds up.**
   - Before any fact is confirmed, the page is one empty state, "No confirmed facts yet", with "Review the facts" as its button.
   - Each tile still explains its plan in one sentence, so the empty page teaches what the set holds.
   - A client or vendor representative sees "Not shared with you" instead (journey).
5. **Craft.** Seven tiles and the kickoff tile on one three-column grid, equal heights per row. The kickoff tile has the Deputy edge, because it is Deputy's work for the client.

## Charter and plans (`plans/`)

1. **Purpose.** The state of the whole plan set at a glance.
2. **Next step.** "3 of 7 approved" heads the page. Tiles with points waiting show "6 points waiting" in the Deputy colour, which is where the manager goes next.
3. **Remove.** Nothing. Each tile carries status, version, its one-line purpose, points waiting, sections written, and who approved it and when. Each answers a question a manager asks of the set.
4. **Holds up.**
   - Every state has its words: not drafted, drafting, draft, approved, and approved with a new version in draft (journey).
   - While Deputy drafts, the page polls every two seconds and stops when the work settles.
   - In Arabic the grid mirrors, and the counts use Arabic plural forms.
   - Each tile is one link, named by its content.
5. **Craft.** The progress bar and the "sections written" line share the tile's baseline, so the bars line up across a row.

## An approved plan (`plan-approved/`)

1. **Purpose.** The charter as approved: read, export, or start the next version.
2. **Next step.** "Start a new version" is the filled button in the status card. Export and Draft again sit beside each other below it.
3. **Remove.** The editing pencils, because an approved version does not change. The database refuses changes too, even from its owner (database tests).
4. **Holds up.**
   - The status card says who approved it and when.
   - Every entry shows where it came from: clause chips for the contract, "Suggested by Deputy" with Deputy's reason as a labelled line, "From the team list", or "Edited by hand".
   - Arabic headings sit beside the English content Deputy drafted; each paragraph takes its own direction.
5. **Craft.** On a desktop the document column and the 380-point side column align at the top. Sections are separated by hairlines, not boxes.

## A draft with a second opinion (`plan-draft/`)

1. **Purpose.** The scope statement being worked on, with what still blocks its approval.
2. **Next step.** The status card says it: "Answer the 6 open points in the second opinion first." Approve stays visible but greyed, so the manager sees where approval will be. On a desktop the second opinion is right below; on a phone or tablet, "Go to the second opinion" scrolls to it.
3. **Remove.** The second opinion's own hand-written note, removed during this review.
4. **Holds up.**
   - Approve is greyed out while points are open, and quiet when the version has had no second opinion. It is filled only when approving is the normal next step.
   - Every section has an edit pencil named "Edit: Included", and so on.
   - "5 points waiting" marks the section the points are about.
5. **Craft.** The yellow note, the status card and the document start on the same left edge.

## The second opinion (`plan-second-opinion/`)

1. **Purpose.** Almodeer's certain checks and Deputy's points on this version, each with the manager's answer.
2. **Next step.** "Accept" is filled on each open point; "Adjust" and "Dismiss" are quieter. Adjust and Dismiss ask for a reason in a sheet, and an empty reason is refused with "Say why, so the reason is kept with the plan." (journey).
3. **Remove.** Nothing. Deputy's points are laid out as weak point, why it matters, what usually goes wrong and suggested fix, the four parts the brief asks for, each labelled.
4. **Holds up.**
   - Each answer shows who gave it, when, and the reason, and can be reopened.
   - When the plan changes after a review, the panel says the opinion is out of date and offers "Ask again".
   - A failed run, Deputy switched off, and no points found each have their own line.
   - Every button carries its point in its spoken name, such as "Accept: No acceptance criteria."
5. **Craft.** The panel has the Deputy edge, the same as everything Deputy wrote. The checks and Deputy's points are two groups, each with its own icon.

## The schedule (`plan-schedule/`)

1. **Purpose.** Each milestone's planned date beside the contract's date, and the time held back.
2. **Next step.** "Ask for a second opinion" is the panel's filled button. Approve is quiet, with "This version hasn't had a second opinion." under it.
3. **Remove.** Nothing.
4. **Holds up.**
   - Planned dates come from the Project plan and say "From the Project plan". Approving the schedule saves a baseline of the Project plan (journey).
   - Where the contract gives no date, the cell is empty, not invented.
   - On a phone or tablet each milestone becomes a card, each date under its column's name, so nothing scrolls sideways.
5. **Craft.** Dates use tabular figures, so they line up down the columns.

## The responsibility matrix (`plan-matrix/`)

1. **Purpose.** For each deliverable: who does it, who answers for it, who is asked and who is told.
2. **Next step.** The one open point: "It does not say which of the two testing dates the plan follows."
3. **Remove.** People with no letter in any row still have a column. Kept, because an empty column is itself information: Hana Aziz, the co-manager, has no letter anywhere.
4. **Holds up.**
   - Each letter is a circle, with A filled, so the one accountable person stands out by shape as well as colour.
   - Arabic uses its own letters (ن م س ع), and the columns run right to left.
   - On a phone the matrix becomes one card per deliverable, listing each person with their letter in words.
   - Every cell has a spoken name, such as "Layla Haddad: Accountable".
   - On a tablet and a desktop the matrix scrolls sideways when the team is wide, and the scrolling area can be reached with the keyboard.
5. **Craft.** Person columns share one width; names wrap onto two lines rather than shrink.

## Editing a table section (`section-editor/`)

1. **Purpose.** Change one section entry by entry; here, each deliverable with its acceptance criteria.
2. **Next step.** The first empty "Accepted when" field. Save is the filled button.
3. **Remove.** Nothing.
4. **Holds up.**
   - A wrong date is refused before saving, with the expected format.
   - Empty entries are dropped on save.
   - If someone else saved the plan meanwhile, the save is refused with "Someone else changed this plan. It now shows their version."
   - On a phone it is a full-height sheet with Save and Cancel full width at the foot.
5. **Craft.** Each row is a bordered group named "Row 1", with move up, move down and remove on its own line.

## Editing the matrix (`matrix-editor/`)

1. **Purpose.** Choose who is responsible, accountable, consulted and informed, one row at a time.
2. **Next step.** The letters for the first row. Each person's choices are a group of five: none, R, A, C, I.
3. **Remove.** Nothing more. This review moved the row tools to their own line and renamed the people's label.
4. **Holds up.**
   - The arrow keys move between letters and follow the reading direction in Arabic.
   - Each group is announced as "Choose for Layla Haddad on Solution design document", and each letter by its full name.
   - Removing a column also clears its letters.
   - "Add a column" offers only people on the team who are not in the matrix yet.
5. **Craft.** A chosen letter is filled in ink; a chosen "none" is filled grey, quieter than a letter.

## Exporting (`plan-export/`)

1. **Purpose.** Download a version as a Word document or a PDF, with headings in English or Arabic.
2. **Next step.** Download, with both choices already set: Word, and the language you are reading in.
3. **Remove.** Nothing. Two choices and a button.
4. **Holds up.**
   - The file is named from the project code, the plan and the version, in the chosen language, such as "QPP ميثاق المشروع v1.pdf" (journey).
   - The link is issued after a permission check, checked again when used, and expires after five minutes.
   - If the export fails, the sheet stays open and a message says "The file couldn't be prepared. Try again."
5. **Craft.** Segmented controls, the same as everywhere else in the app.

## Kickoff drafts (`kickoff/`)

1. **Purpose.** The outline for the kickoff deck and the first email to the client, ready to copy.
2. **Next step.** On each card, "Mark as sent" is the filled button, after Copy.
3. **Remove.** Two test notes, one per card. Kept, because each card is a separate draft that could come from a separate run.
4. **Holds up.**
   - Until the charter is approved, the page says so and links to it.
   - Almodeer sends nothing, and says so under the title. "Mark as sent" asks for confirmation, then the email stops changing.
   - The email raises the open issues and questions only the client can settle, numbered.
   - Copy puts the subject and body on the clipboard; the journey reads the clipboard back.
5. **Craft.** Side by side on a desktop, stacked on a phone. Slides are numbered in circles, and clause chips sit under the points they support.

## Charter and plans for a team member (`plans-team-member/`)

1. **Purpose.** The approved plans, for someone who works from them but does not change them.
2. **Next step.** Open a plan to read it. One note says so: "You are reading the approved version. The project manager and co-manager edit the plans."
3. **Remove.** Plans with no approved version, the draft button, points waiting and the kickoff drafts. A team member sees three tiles, not eight.
4. **Holds up.**
   - The database lets team members and the sponsor read approved and replaced versions only (database tests).
   - Before anything is approved, the page says the plans will appear once the project manager approves them.
   - On a plan, the edit pencils and the second opinion are absent (journey).
5. **Craft.** The same tiles as the manager's, so the two can point at the same thing.

## Overview (`overview/`)

1. **Purpose.** Where the project stands today, and the one thing to do next.
2. **Next step.** The dark "Next step" card now leads through the plans. In order:
   - draft them once the facts are reviewed;
   - answer the second opinion ("6 points on the scope statement are waiting for you.");
   - ask for one where none was asked;
   - approve;
   - or, for the co-manager, wait for the project manager's approval.
3. **Remove.** Nothing was added beyond the next step itself.
4. **Holds up.**
   - Earlier steps still come first: facts to review and issues to settle lead before the plans.
   - Each step names its plan in the sentence, in both languages.
5. **Craft.** Unchanged from the last review, apart from the new steps.

**Before.** The demo stood earlier, with 33 facts waiting for review, and the next step ended with the reading: there was nothing after it to lead to.

## Stages (`stages/`)

1. **Purpose.** Where the project is in its life, and what a strong manager has ready at each stage.
2. **Next step.** "5 of 5 ready" heads the list. When a stage is ready, "Move to Planning" is the filled button, and only the project manager sees it.
3. **Remove.** The old footer note moved into the panel, under the list.
4. **Holds up.**
   - Starting up and Planning are checked against the project, and each item says why in a line, such as "Stated in the approved charter." or "Every issue and question is settled."
   - Later stages are marked by the manager from a menu on each item: ready, not applying, or clear the mark. A note is required, and the item shows who marked it and when.
   - Moving forward with items still missing names how many in the confirmation (journey).
   - Client and vendor representatives see the fixed checklist without the project's state.
   - In Arabic the stage line runs right to left.
5. **Craft.** Ready items carry a filled green check; missing items an empty circle; items that do not apply a minus. Shape, not only colour, tells them apart.

**Before.** The same list for every project, with every item an empty circle and no reasons.

## Commitments (`commitments/`)

1. **Purpose.** Who owes what to whom. Not tracked yet: the PRD tracks commitments from Phase 2.
2. **Next step.** "Open the contract", which says who owes what until then.
3. **Remove.** The promise that commitments would appear "once the plan is approved". Approving a plan does not create them.
4. **Holds up.** The page is the same for every role, and the button is offered only to someone who can read the contract.
5. **Craft.** The app's one empty-state pattern: an icon, a title, one paragraph and one button.

**Before.** The same layout, with the old sentence.

