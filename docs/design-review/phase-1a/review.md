# Phase 1a screen review

6 December 2026. Sixteen screens, each captured at phone (390 × 844), tablet (820 × 1180) and desktop (1440 × 900), in English and Arabic, in light and dark: 192 images in `after/`. `before/` holds the Phase 0 version of the four screens that changed (Today, Sources, a document, the Deputy panel). The other six Phase 0 screens (sign-in, Path, Promises, People, invite, command palette) were captured again unchanged.

**The reading on these screens is test data, not model output.** The review screens show hand-written test answers (`apps/e2e/fixtures/demo-reading.ts`) about the demo contract. They are replayed through the real reading pipeline (quote verification, storage and review), and the run records its model as `hand-written-e2e-fixture`. No live model has read the contract yet, because that needs the Anthropic key (`docs/status.md`).

What was checked everywhere:
- Axe on every signed-in screen in both languages and appearances, now including the three review tabs (36 checks).
- The fifteen browser journeys, five of them new in this phase: reading and review, a citation opening the document, adding a Word file and downloading it, a scanned PDF refused, and a team member kept out of the reading.
- Contrast of every text colour, measured by unit tests.

Fixed during this review:
- **Segmented controls in dark appearance.** The chosen segment had the same colour as its track (`#2C2C2E` on `#2C2C2E`), so nothing showed which option was on, most visibly in the correction sheet. A new colour role, `selectedFill`, gives the chosen segment `#636366` in dark appearance (white in light), as iOS does. Its text measures 5.9:1.
- **Upload sheet.** The file area repeated the sheet's description, cut off after two lines. It now says "No file chosen yet" until a file is chosen, then shows the file's name and size.

The five questions:
1. Purpose: what is this screen for, in one sentence?
2. Next step: what is the one thing to do next, and is it obvious in two seconds?
3. Remove: what can be removed?
4. Holds up: does it survive no data, too much data, a slow network, Arabic, dark appearance and a screen reader?
5. Craft: is every pixel on the grid, and every transition purposeful?

## Today (`today/`)

1. **Purpose.** Where the project stands this morning, and what to do next.
2. **Next step.** The ink spotlight follows the reading.
   - It says, in order: add the contract, read the documents, see the reading in progress, the reading stopped, review the facts, settle the issues, answer the questions.
   - After the demo reading it reads "33 facts from the documents are waiting for you", with one button, "Review the facts".
   - Before, the button was "Read the contract" and led only to the document.
3. **Remove.** Nothing new was added except the step itself.
4. **Holds up.**
   - Each state of the reading has its own sentence in both languages, with correct Arabic plural forms.
   - Team members keep their own next step: they never see the reading.
5. **Craft.** Unchanged layout. The Deputy tile now says what Deputy does on this project, instead of when it will start.

## Sources (`sources/`)

1. **Purpose.** The documents the project rests on, and Deputy's reading of them.
2. **Next step.** The Deputy card above the documents carries the one primary button for each state:
   - "Read the documents" before a reading;
   - a three-step progress bar while it runs;
   - "Try again" with the reason if it stopped;
   - "Review" with the counts when it has finished.
   "Add a document" is a secondary button in the header, so it never competes with the reading.
3. **Remove.** The document tiles no longer show a passage count while a file is processing, because the count is not known yet.
4. **Holds up.**
   - With no documents, the manager sees one empty state with "Add a document".
   - A file being processed shows a spinner, and the list refreshes by itself every two seconds until it is done.
   - A refused file says why in plain words: scanned, password-protected, too large, too many pages, an unsupported type, unreadable or empty. A scanned file names its scanned pages.
   - Team members see the documents without the reading card or the add button. The server refuses them too (journey test).
5. **Craft.** The Deputy card uses the Deputy edge like every Deputy surface. "Read again" is a quiet text button beside the primary "Review".

## Add a document (`upload/`)

1. **Purpose.** Bring a PDF or Word file into the project and say what it is.
2. **Next step.** "Choose a file", then "Add document", the sheet's one primary button.
3. **Remove.** The duplicated description in the file area (fixed above). "Answer" is left out of the kinds, because answers come from the questions.
4. **Holds up.**
   - The title defaults to the file's name.
   - The kind defaults to Contract, or to Annex once the project has a contract.
   - Files over 50 MB are stopped before upload.
   - A file already in the project is recognised by its contents, with "Open it" to go to the copy already there (journey test).
   - On a phone the sheet rises from the bottom with full-width buttons.
5. **Craft.** The file area's edge turns from dashed to solid once a file is chosen.

## A document (`document/`)

1. **Purpose.** Read one source, clause by clause, and get the original file.
2. **Next step.** Read. "Download the original" is the header action for anyone who may see the text. It uses a signed link that expires after five minutes.
3. **Remove.** Nothing.
4. **Holds up.**
   - While a file is processing or refused, the passages give way to the same state the Sources tile shows.
   - Opened from a citation, the page scrolls to the cited passage and marks it.
5. **Craft.** Unchanged apart from the header action.

## Review: facts (`review/`, `review-all/`, `review-correct/`)

1. **Purpose.** Decide what is true: confirm, correct or reject each fact Deputy read, with the passage it came from beside it.
2. **Next step.** "Confirm", the one primary button on the card. "Correct" and "Reject" are beside it, and "Reopen" replaces them once a fact is reviewed.
3. **Remove.**
   - The card shows the fact's fields, not the raw extraction.
   - Fields the documents do not state are left out instead of showing "none".
   - The passage list collapses to the cited passages only.
4. **Holds up.**
   - **Layout.** On desktop the fact and its source sit side by side (five to seven), on tablet and phone they stack.
   - **The check-this notice.** When a fact's date or number is not in its quoted words, an amber notice asks the manager to check it before confirming (the M4 milestone in the demo).
   - **Corrections.** The form is built from the fact's own fields, so every kind has the right controls:
     - dates are checked as real dates, in year-month-day form;
     - numbers accept Arabic-Indic digits, and percentages stop at 100;
     - currencies take three letters;
     - optional fields offer "Not stated".
     After a correction, "Deputy read" keeps what was read beside the correction.
   - **Concurrency.** A fact changed by the co-manager in the meantime refreshes, with a toast, instead of overwriting their change.
   - **Progress.** "0 of 33 reviewed" is a progress bar with its value read out.
   - **Navigation.** "To review" hides what is done. "All facts" lists every fact by kind, and choosing one jumps the stack to it.
   - **Arabic.** In Arabic the stack mirrors and the arrows turn. Fact text keeps the interface's start side, with its own direction for punctuation and numbers.
5. **Craft.** The quote is highlighted with a fill band and an underline, so it is found without colour alone. Status dots pair colour with words.

## Review: issues (`review-issues/`)

1. **Purpose.** See the contradictions, gaps and ambiguities Deputy found across the documents, and settle each one.
2. **Next step.** "Mark resolved", with a note on how it was settled. "Dismiss" is quieter beside it.
3. **Remove.** Nothing. Each issue is a title, why it matters and the passages that show it.
4. **Holds up.**
   - Open issues carry the Deputy edge.
   - Settled ones lose it and show the note and "Reopen".
   - With no issues, an empty state says so in words.
5. **Craft.** Severity is a word and a dot, never colour alone.

## Review: questions (`review-questions/`)

1. **Purpose.** Answer what only the manager can know, so the next reading can use it.
2. **Next step.** Type an answer and "Save answer". After the first answer, a card offers "Read again" to use it.
3. **Remove.** "Save answer" was a primary button on every question. It is secondary now, so the screen keeps one primary action.
4. **Holds up.**
   - An answer becomes a source document of its own, cited like any other.
   - "Set aside" keeps an unanswered question out of the way, and "Bring back" undoes it.
5. **Craft.** Each question shows the passages that prompted it, so the answer can be checked against them.

## Deputy panel (`deputy/`)

1. **Purpose.** What Deputy does on this project.
2. **Next step.** None yet. The panel explains that Deputy reads the documents when the manager asks, from Sources.
3. **Remove.** The old "it starts on this project when…" sentence.
4. **Holds up.** As in Phase 0.
5. **Craft.** Unchanged.

## Unchanged screens

Sign-in, Path, Promises, People, the invitation sheet and the command palette were captured again and match Phase 0, apart from the dark segmented control fix where they use one.

## Still open

- Manual screen reader passes (VoiceOver, NVDA), carried from Phase 0.
- **Arabic readings.** A reading done in English shows English facts inside the Arabic interface, as here. A reading asked for in Arabic is written in Arabic. With live recordings, the Arabic set will be reviewed on real output.
