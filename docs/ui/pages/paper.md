# The paper pages

Ten pages where a document is the thing: a report before and after it is approved, the closure pack and its link, the charter, the contract, a file, Documents, a lesson and Knowledge. They follow [house-style.md](../house-style.md); this file says only what is particular to them. It is the design the pages were built from in December 2026; `docs/design-system.md` says what the app does today, and the drawn pages, pictures and kit it names are not in this repository.

| Page | Kind | What owns it | Address in the app |
| --- | --- | --- | --- |
| [Report, being approved](#1-a-report-being-approved) | Paper | The sheet its reader gets | `/report/reports/[id]` |
| [Report, as its reader gets it](#2-the-same-report-as-its-reader-gets-it) | Paper | The same sheet | `/r/[token]`; signed in, `/report/reports/[id]` |
| [Closure pack, being prepared](#3-the-closure-pack-being-prepared) | Paper | The pack, with its files as pages | `/report/stages/closure/[id]` |
| [Closure pack, from its link](#4-the-closure-pack-from-its-link) | Paper | The same pack | `/p/[token]`; signed in, `/report/stages/closure/[id]` |
| [Charter](#5-the-charter-in-its-editor) | Workbench whose surface is a sheet | The charter | `/plan/plans/charter` |
| [Contract, being read](#6-the-contract-being-read) | Paper | The agreement | `/plan/documents/[documentId]` of a source |
| [A file](#7-a-file-in-the-archive) | Paper | The file's own page | `/plan/documents/[documentId]` of an archive file |
| [Documents](#8-documents) | Brief | "A file the contract names is missing" | `/plan/documents` |
| [Lesson](#9-a-lesson) | Brief | "Last time this cost SAR 64,000" | `/knowledge/lessons/[id]` |
| [Knowledge](#10-knowledge) | Brief | "3 lessons fit this project" | `/knowledge` |

A state in `code` has a picture; the others are described here and follow the same parts.

## What the papers share

- **The sheet** is 720 wide with 72 inside, corner 4, on `quiet`, and starts 96 from the top. It is `paper` in the light and `raised` in the dark; stored scans and first pages stay as they are, a little dimmed.
- **One line above it**, 76 high, sticky: the way back, the document's name, how far it has come as stones with words, then what is rarely needed behind ⋯, then the one orange action. On a tablet the steps become one word ("Draft") beside the name.
- **Orange counts what still has to be answered.** While something on the paper is known to be wrong or unanswered, the action is *Settle 1 date*, *Settle 1 file*, *Settle 3 points* or *Settle 5 things*, and pressing it goes to the first. It becomes *Approve* when nothing waits. A note that is only worth knowing never holds the paper back.
- **Notes** stand in a column of 300, 44 from the sheet, each level with the words it is about, joined by a hair line of 26. A note is plain words; it becomes a raised card only when it asks for an answer. Where two would lie on each other the lower one moves down and its line bends back to its words. `check.mjs` fails when a note is more than a line from its words without that line.
- **What changes one thing opens beside that thing.** A date, a reason or a fact opens as a card in the column, level with its words, and moves no neighbour. A panel is for a list or a long form.
- Under a content width of 1,000 there is no column. A note becomes a `quiet` strip across the sheet under the words it is about, with its actions on the same line where there is room.
- **On a phone** a paper is a page of its own: the bar at the top holds the way back, the name and its state; the tabs give way to the one action and Deputy. The sheet has no edges and runs the width of the screen.
- **Whoever approves sees the reader's sheet**, the same to the pixel. The two are one component with one input. Only the notes, the dotted lines and the ticks on files are the author's.
- **One mark for words with a source:** a dotted line of 1 in `control`, under the figure or the date and never a whole clause. It turns to ink when the words or their note are pointed at. What is still open has a solid ink line and an outlined stone. Amber isn't used: nothing here is a risk.
- **The sheet speaks the document's language; what stands beside it speaks the reader's.** A contract and a charter written in English are English, left to right, inside an Arabic page. Only a report has a switch, because it exists in both. An English name never stands inside an Arabic sentence: the sentence says «العميل», and the name has its own line.
- **An action that can't be done yet** is a pill in the fill colour with what it waits for beside it ("Choose the file first"). It turns orange when there is something to do (`gate.mjs`).
- **Approving freezes.** The column of notes is then replaced by "Give it to Qamar": *Copy the link*, *Download*, who it goes to, *Mark as sent today*. Orange moves from the first to the last once the link is copied. On the day of approval the day it was sent is a fact with no choice; later the days offered run from the approval to today, and no earlier day can be typed. The one reader is a fact too, with *Someone else*. The app sends nothing, and the page says so.
- **At large text** nothing is cut and no word breaks in the middle. From half again the text size, files, payments and clauses become rows whose parts stand under each other, a drawing's lengths take a line of their own, the bar keeps only its action, and on a phone the action comes before the pages it is about.
- **For someone who listens,** a note comes right after its clause in the order of the page, not in a list after the whole document. In these prototypes the words carry `aria-details` to their note, and each note begins with its clause's number; the app should place it in the tree as the phone does.

## 1. A report being approved

**Compact line.** Client report: Prepared, **Approve**, Give to Qamar. English / العربية. ⋯. *Settle 1 date*, then *Approve the report*.

| Part | Its job |
| --- | --- |
| Head of the sheet | Whose report, for which project, the period, for whom |
| Summary | The one thing the client must know, larger. After *Say it in the summary too*, one clause about the date that moved |
| What we need from you, What we owe you | What each side does next and the clause it stands on. No dates: the drawing carries them |
| Milestones | One line from kick-off to the last date on it, margin to margin, with today on it and the days late as red ticks. Down the page on a phone, with 10 March on it too |
| No change requests, open issues, deliveries or payments this period | One sentence for every part that is empty. A part is named in it only when it is truly empty |
| Foot | Prepared by and when; Approved by, once it is |
| Note: figures from today, 09:00 | How old the figures are; *Refresh* |
| Note: Deputy wrote this | *Change it*, *Write it again* |
| Note: this waits for us, not for Qamar | The record counts the client's review as 10 days late, but the design isn't sent. The sheet says "10 working days, once we send you the design"; *Change it* |
| Card: the plan's 25 April has moved | The one thing that holds the approval; *Say 30 May*, *Leave it* |
| Note: 2 risks are ours alone | *Share one* opens both as Qamar would read them, none chosen; *Leave this line out* |
| Under the sheet | *Add a part*, which offers only what this reader may see |

- *Say 30 May* writes "30 May if the rest goes to plan" and draws it: a dashed diamond at 30 May joined by a dashed line to the outlined one at 30 April. *Leave it* closes the note to "Keeps 25 April" with *Undo*, and says that Qamar isn't told.
- A figure with a dotted line opens where it comes from and a field for another value. A value typed over it carries a pen that only the author sees.
- A part's heading opens its order, its place and *Leave it out*.
- **Moved or merged:** commitments, overdue lists and approvals into the two columns; the empty parts into one sentence; the edit, flag and approval bars into the notes; the format, language and template choices into *Download*; the kinds of live link, export and send into "Give it to Qamar".
- **⋯** holds *Add a part*, *Comments*, *Download the draft*, *Cancel the report*; after approval *Reopen it*, *Comments*, *Cancel the report*.
- **States:** draft, one date to settle; `settled`, 30 May said; `change` a date open beside itself; `share`; `approved`, which names everybody who will read it in the app once it is given, whoever only observes from the client's side too; `how` on the day; `later`, two days on, with the days to choose from; `sent`, where the column says who has it, until when the link opens, and "Next report: 24 March or 10 April" with *Settle the rhythm*, because clause 6.2 and Annex B, B.3 differ. One date stands there once that is settled.
- **Fed by** `reports.get`, `reports.live`. Changes: `reports.editFigure`, `editWords`, `draftWords`, `composeAgain`, `setBlocks`, `setParts`, `setEntries`, `setCustom`, `approve`, `reopen`, `cancel`. Delivery: `reportDelivery.exportOptions`, `exportLink`, `links`, `makeLink`, `revokeLink`, `sendOptions`, `markSent`. Next report: `reports.rules`.

## 2. The same report, as its reader gets it

**Compact line.** The other language and *Download*; the company's name is on the sheet, so it isn't said twice. No sidebar: this person has no account and is asked for nothing but to read.

- The sheet of page 1, in the middle of the window, without a note, a dotted line or a tick. On a phone it runs to the foot; nothing floats over it. It carries the date the author settled, 30 May, and its basis. The browser prints the sheet alone.
- **States:** open; `expired` or stopped: "This link no longer opens. Ask Sarab Systems for a new one", on the app's own ground under its logo, and nothing about the project.
- A signed-in client reads the same sheet inside the app, in the frame of their own pages, with Deputy.
- **Fed by** `liveLink.open` with the token; signed in, `reports.get` (view `shared`).

## 3. The closure pack, being prepared

**Compact line.** Closure pack: Prepared, **Approve**, Send, Qamar answers by 24 March. ⋯. *Settle 1 file*, then *Approve the pack*.

| Part | Its job |
| --- | --- |
| Opening words | "You accepted go-live on 3 November 2026. This pack hands over the rest, and asks you to accept the handover." The asking goes once the answer is in |
| 1 Delivered and accepted | Due, live, accepted, one tick a day: 28 red ticks to the day it went live, then 6 in ink for the client's own days |
| 2 Handed over | Every file as the head of its first page, large enough to read its title and its sum, then its name, its state and its day. In the order they happened |
| 3 Payments requested | What was asked for, when, under clause 8.1, "No payment recorded yet" under each, and the whole |
| 4 Still open | What was checked: "No work, change request or duty is still open." |
| 5 Certificate | The words the client signs, room for exceptions, the two sides, the day to answer by |
| Card: the signed copy of CR-2 isn't here | What holds the approval; *Add the signed copy*, *Send without it*, after which its caption says "Copy not held" |
| Note: the pack doesn't say why it was late | Qamar's hosting approval took seven weeks; *Add the approval letter*, which the project holds |
| Note: Deputy wrote this | *Change it*, *Write it again* |
| Note: 8 of the project's 17 files | *Add more files* opens the other nine as pages |
| Note: no payment is recorded for either | *Record a payment* |
| Note: Qamar has 14 days to answer | *Change the date* |

- **Lateness is counted to the day a thing was delivered**, never to the day the client accepted it. Up to 45 days are ticks; past that, a bar on the project's own months (`short`, `long`).
- On a phone, and from half again the text size, the files are rows: a small page, the name, the state and the day.
- **Moved or merged:** the checklist of items, the letter and the preview were three pages; they are one sheet. "Use the newer version" is a note at its file. Entries from the registers come from ⋯ and stand under 4, each with *Take it out*.
- **⋯** holds *Put it together again*, *Add an entry from the registers*, *Download the draft*, *Cancel the pack*; after approval *Reopen it*, *Stop the link*, *Cancel the pack*.
- **States:** draft; `settled`; `add` the files outside the pack; `approved`; `how`; `answered`: "Qamar accepted the handover", by whom, where and when, and *Close the project*. Returned: the same place says "Returned, with 2 points to change", the client's words, and *Prepare pack 2* in orange. A signature on paper is recorded there too.
- **Fed by** `closurePack.get`, `offers`, `entries`; the delivery and acceptance days from the acceptance record; `archive.thumbnails` for the pages. Changes: `prepare`, `prepareFrom`, `setItems`, `useNewerVersion`, `setAnswerBy`, `includeEntry`, `removeLine`, `composeAgain`, `draftLetter`, `editLetter`, `approve`, `reopen`, `cancel`. Delivery: `exportLink`, `requestPackage`, `packages`, `links`, `makeLink`, `revokeLink`, `sendOptions`, `markSent`, `recordAnswer`.

## 4. The closure pack, from its link

**Compact line.** The other language; signed in, the reader's face and name.

- **The column beside the sheet** says one thing: "Please answer by 24 March 2027", how, *Download the pack* in orange, that it holds the pack and its files, and until when the link works. *Sign in to answer here* is for someone who has an account. On a phone and a tablet the same words come before the sheet. Once the project is archived it asks for nothing: with no answer yet it says "The project is archived" and whom to ask, and the certificate names no day.
- **The files** open one by one from their pages.
- **State `signed`,** the client signed in: *Accept* and *Return it* in one frame, equal. Accept offers a line for exceptions; Return asks what has to change.
- **State `accepted`, the one moment of movement in the set.** As they choose Accept, their name and role write themselves on the certificate in outline; as they send it, both turn to ink and the day is filled in, over 200 ms. Under reduced motion it is simply there. The opening words then no longer ask.
- **Fed by** `closurePack.openLink` with the token; signed in, `closurePack.get` (view `shared`) and `closurePack.answer`.

## 5. The charter, in its editor

**Compact line.** Charter: Draft, version 1 (opens the versions), "Changes save as you type". ⋯. *Settle 3 points*, which counts down and becomes *Approve version 1*.

| Part | Its job |
| --- | --- |
| Outline, 156 wide | The sections, where you are, and an outlined stone where a point waits, with "1 to settle" on hover, on the row you are in and to someone who listens. On a tablet and a phone, *11 sections* above the sheet |
| The sheet | The charter as it will be read. Every line is typed over where it stands. Its clause stands as a number in the sheet's outer margin on a desktop, and after its last word elsewhere |
| What is handed over, and when | Deliverables and milestones as one table: the day, what, the clause that dates it. "15 or 22 June" as long as the contract says both |
| Payments | One bar: what is signed solid, the rest outlined, each share over its words. On a phone the list alone |
| Second opinion, beside the words | What is wrong in one line, *Why*, the words that would settle it, *Add it*, *Doesn't apply* |

- **A number nobody gave is left blank.** "At least __% of appointments booked online within three months" has a line to write on, and *Add it* waits for it.
- *Doesn't apply* asks for a sentence, in the card itself, which is kept with the charter so the point isn't raised again. "Keep it as ours" gives its own reason, so it asks for nothing.
- Points of one kind come together: "3 deliverables have no acceptance criteria" is one card with *Fill them in* and *Answer one by one*, never three cards.
- *Approve* stands back until every point is answered. Without a second opinion the orange action is *Ask for a second opinion*, with *Approve without it* beside it. If the Schedule's dates have moved since the draft, a note at the dates offers *Use the plan's dates* and comes first.
- The sidebar folds to its rail while the page is open and comes back when it is left.
- **Moved or merged:** the tab for the second opinion is now the notes; the list of sections with an edit button each is the sheet; deliverables and milestones are one part; RACI and the other tables of the other plans keep their table inside the same sheet.
- **⋯** holds *Download* (Word or PDF, English, Arabic), *Comments*, *Draft it again*, *Ask for a new opinion*.
- **States:** three points waiting; `ready`; `ask`, no opinion yet; `edit`, a section open on a phone, where typing in the sheet isn't comfortable; `no`, the reason. A reader without the right to edit gets the approved sheet with no notes and *Download*.
- **Fed by** `plans.get`. Changes: `plans.editSection`, `draft`, `newVersion`, `refreshMilestones`, `challenge`, `respond`, `respondAll`, `approve`, `export`. The other plans use the same page.

## 6. The contract, being read

**Compact line.** Services agreement, "27 confirmed, 5 to settle", *Find in the contract*, ⋯, *Settle 5 things*.

| Part | Its job |
| --- | --- |
| Outline | The fifteen clauses, with a stone and its words where something waits |
| The sheet | The agreement as it was signed, with its numbers outside the edge and its pages marked |
| Fact, beside its clause | One line, on its clause's own line, led by its number: "4.2  24 February, 45 days after the start" |
| Open point, beside its clause | One line like the facts, in ink with an outlined stone: "15 June or 22 June?" |
| The one that is open | A card over the column, moving nothing: why it matters, and the answers themselves. *15 June*, *22 June*, *Ask Salma which* |

- **One card at a time.** *Settle 5 things* opens the first that is left and counts down. An answer closes the card to a line that says it, with *Undo* when it is opened again. The five are told in one place each: the action counts them, the outline shows where, the line says what.
- The two answers of a contradiction are buttons with the dates on them, so settling it is one press. What needs another page says so: *Add Annex A* opens Documents with the panel already named.
- The count is this document's own: 27 here and 6 in Annex B. The 33 on Documents is both.
- **Find** keeps the whole page and marks every match, headings too: "2 of 9", before, next. It never filters the clauses out.
- On a phone and a tablet the facts are the underlined words themselves. On a phone the panel quotes the clause with its words marked, and is as tall as what it holds. The open points are strips under theirs.
- **Moved or merged:** the review stack, the findings, the questions and the passages were four views of one document. Reading a fact and confirming it now happen beside its words. Ten of the same kind can be confirmed at once from Contract.
- **⋯** holds *Open the original PDF*, *Add a fact*, *Hide what was read*.
- **States:** read; `open` 4.3 to settle; `rhythm`, the question a report leads to; `card`, a fact open; `settled`; `find`; `fact` on a phone; being read, where the sheet is there at once and the facts arrive beside it; refused, a scan: the page is a picture with "Its words can't be read" and *Keep it in the archive instead*; not shared with this reader: the name, and who to ask.
- **Fed by** `projects.document` (the words, clause by clause), `projects.fileLink`, `reading.state`, `reading.items`, `reading.findings`, `reading.questions`. Changes: `reading.review`, `setFinding`, `answer`, `setQuestion`, `start`; `contract.confirm`.

## 7. A file in the archive

**Compact line.** Acceptance certificate, "Signed 3 November 2026", ⋯, *Download*.

- **The sheet is the file:** every page as stored, one under the other. A Word file is its words. What can't be shown is its name, its size and *Download*.
- **The column, in the order people ask:** *Who can see it* (faces, then *Change who can see it*), *What it is* (its description, tags, *Add a tag*, *Change the words*), *Where it is used*, *How it came here* (added, signed, replaced, with a name and a day; *Add a new version*). On a tablet and a phone the four stand under the page.
- **On a phone** the page opens at the width of what is written on it, 300 high, so its words can be read and *Who can see it* is on the first screen. *Show the whole page* gives the rest.
- *Where it is used* says how far that got: "Closure pack 1, not sent yet", and "Handed over" with its day once the client accepts.
- *Change who can see it* names people, not roles, where a role is one person, and says what is lost when a tick is taken away. Its action waits until something has changed.
- **Moved or merged:** four sheets (state, tags, sharing, details) into the column and ⋯. A signed copy stands with the paper it belongs to: the certificate and its scan are two pages with one name, and a paper without its signed copy says so with *Add the signed copy*.
- **⋯** holds *Open the page on its own*, *Rename or change its stage*, *Change its state*, *Mark as replaced*.
- **States:** a scan; `share`; older version open: "Version 1 of 2, replaced 14 September 2026" with *Open the current one*; kept on a task: its task's name and *Keep it in the archive*; archived project: the same page with nothing to change.
- **Fed by** `archive.file`. Changes: `archive.setLifecycle`, `setTags`, `setSharing`, `setDetails`, `keepTaskFile`.

## 8. Documents

**Large thing.** "A file the contract names is missing". Every named file here: "No file the contract names is missing". Finished project with a gap: "A signed copy is missing".

| Part | Its job |
| --- | --- |
| The files the contract is made of, as pages on one foot | What there is, and the shape of what there isn't, dashed |
| Read from these files | 33 facts, 5 things to settle; both open the contract |
| *Add Annex A*, *Ask Salma for it* | Close the gap yourself, or have Deputy write to the person who holds it |
| Find, *Pages* or *List*, *Add a file* | One field for names and for words inside files, with the sentence that matched |
| Our plans | The seven plans as rows: a small page, the name, "Drafted 10 March" |
| Sent and signed | What has gone out; empty until something has |

- **A full shelf** (`finished`, seventeen files): the ways a small one doesn't need appear. *By kind*, *By stage*, *Newest first*; *Filter* offers only what the files differ by, each with its count, so here it offers the state and nothing else. One grid from margin to margin: a group is as many columns wide as it has files, so two short ones share a line. A stage with nothing in it says "Nothing yet". On a phone the files are rows.
- **Two hundred files** (`many`, `manylist`, stand-ins that carry only a number and a day). A kind with more than a line of files shows its newest line and *All 96*, which opens the list narrowed to that kind, newest first. Pages never shows more than a line of a kind; whoever chooses List finds it there next time.
- **The gap in a finished project** comes from the check before archiving: CR-2 was signed, and its signed page isn't here. *Say why it isn't here* answers the check with a sentence. "9 of 10 checks in place" opens the check itself.
- *List* gives names, kinds, states and dates in columns that sort. A file the contract names and nobody sent is its first row, "Not received". It replaces "Every item in the archive".
- *Take everything with you* (one file, with its list in English, Arabic or both, and the copies of the last seven days) is under ⋯, and at the foot on a phone.
- **Search** says what it looked through: "2 contract files say “hosting”, in 3 places", each with its sentence and its clause. The one with the date, Annex B, B.5, comes with them.
- **Moved or merged:** the tabs Files, Contract reading, Outgoing and Sent are one page. Contract reading is on the contract. What waits to be sent is on Reports.
- **States:** a file missing; every file here (after *Add it*); `list`; `found`; `add`; `new`, day one, a dashed sheet that is one button, with "No contract yet" on the project's own line and no date anywhere; `finished`, `finishedstage`, `finishedlist`; `many`, `manylist`; `narrow`, the filter. Archived: the band "Read-only. Archived on …" above, and *Add a file* gone.
- **Fed by** `projects.documents`, `archive.items`, `archive.thumbnails`, `plans.list`, `outgoing.list`, `reading.state`, `archive.check`, `search.find`. Changes: `archive.dismissCheck`, `requestExport`, `exports`; adding a file is the upload route the app has, one for what is read and one for what is only kept, chosen by "Should Deputy read it?".

## 9. A lesson

**Large thing.** "Last time this cost SAR 64,000", at 96 like every brief. Without an amount: "Last time this took seven weeks". Something that worked: "Last time this saved SAR 18,000".

| Part | Its job |
| --- | --- |
| The lesson's own sentence | The title of the drawing under it, because it is a person's |
| Last time, this time | Seven weeks against the ten working days promised, solid. The five days there are now, outlined; after them, dashed in red, how long it would be if it went as last time |
| Under the dashed part | "If it takes seven weeks again, it comes on 28 April and hosting is ready about 13 June. Annex B asks for 15 May." The sentence to repeat on a call |
| Send the hosting form this week | What can be done today, `title` size, and what to do about it. The advice as it was written, "in the first week", stands under What we learned |
| What happened, What we learned | What the drawing doesn't say: go-live moved to 28 October 2026 |
| Why it fits this project | The risk and the dependency it touches, each a way in |
| More on hosting approvals | The guide and the person that share its tags |

- **One rule for the orange action.** The thing it warns about is in this project with no owner: *Give the approval an owner*. Nothing here covers it: *Make it a risk*, which drafts one for Risks and issues to confirm. Otherwise *Useful*. *Useful* and *Not for this project* always stand beside it, before and after. What worked is never offered as a risk.
- **Nobody is chosen for the person who gives it.** The four who could follow it stand one to a line with what they do here, and the action waits for the choice.
- A reader who isn't on the project it came from isn't told who wrote it, who was in it or its records, and the page says that in a line.
- **⋯** holds *Make it a new risk*, *Copy the link*, and the lessons with each of its tags. For its author: who may read it, this project or everyone at Sarab Systems.
- **States:** offered; `owner`; `done`, where the owner's face and "Needed by 15 March" stand on this time's bar; already answered, with who and when; opened from Knowledge without a project, with no "Why it fits" and no orange action.
- **Fed by** `lessons.lesson`, `lessons.offers`, `knowledge.library` for what is near it. Changes: `lessons.answer`, `makeRisk`, `setScope`; the owner through `registers`.

## 10. Knowledge

**Large thing.** "3 lessons fit this project". All answered: "2 lessons used on this project". None fits: "42 lessons from past projects". Day one: "No lessons yet".

| Part | Its job |
| --- | --- |
| The three lessons, worst first | What each cost or saved, as a figure and a length on one scale, solid because both have happened; the lesson; what was learned; what to do this time; why it fits; its answers |
| Find, the seven tags | One field over the Library and the lessons. The tag that is pressed has the ink line the kinds have |
| Kinds with their counts | Everything, Lessons, Guides, Terms, Contacts, Client questions, Template files. They wrap on a tablet; on a phone they move under a finger and fade where there is more |
| The Library | Each kind in its own shape: a guide is its page, a contact a face with *Write to Khalid*, a term its two languages, a question its answer. Every page is one size, 64, so the words share an edge. Lessons says that the three are above |

- A guide, a template and a long answer open in the panel. Everyone reads it, copies it, and can ask its keeper to check it. **Its keeper** is asked one thing, "Is it still right?", with the reason beside the question: *Still right*, *Change it*; *Hand it on* and *Retire it* stand above.
- "Due for a check" is the only state shown: ink, with the day it was due in grey.
- *Filter* (how the work ran, the stage) appears once what is kept differs by it. Three lessons from one project don't.
- **Two hundred entries** (`many`, stand-ins that carry only a number). Past a dozen of a kind, Everything shows its three newest under its name and its count, with *All 96*.
- *Add to the Library* asks what it is first, one to a line with what it is for, and then only what that kind needs. Whoever adds it keeps it.
- **⋯** holds *Lessons by project and stage* and *Templates that are filled here* (Organisation → Templates).
- **Moved or merged:** the page's tabs Lessons and Library are one page; the filter card is *Filter*; the table of lessons is the kind Lessons; the pages for an item and for a new one are the panel, at the same addresses.
- **States:** three lessons; `hosting`, found or a tag pressed: one list of everything that says it, each with what it is; `guide`; `keeper`; `add`, `addcontact`; `new`, day one, with three dashed pages where a guide, a term and a form will stand; `many`.
- **Fed by** `lessons.offers`, `lessons.organisation`, `knowledge.library`, `knowledge.item`, `knowledge.keepers`. Changes: `lessons.answer`, `makeRisk`; `knowledge.save`, `stillRight`, `handOn`, `retire`, `fileLink`.

## Added to the kit, in `kit/paper/`

| File | What it adds |
| --- | --- |
| `frame.mjs` | A paper's frame on a phone, the frame of a link with no account, a person with one line about them |
| `sheet.mjs` | The compact line, its steps, the sheet and its parts, notes level with their words, the outline, the two-way switch |
| `giving.mjs` | How it was sent: the day, never before the approval, and who else reads it |
| `gate.mjs` | An action that waits, with what it waits for; a place for a file |
| `covers.mjs` | A file as its first page or the head of it, a page that is missing, the papers the app composes, a shelf |
| `draw.mjs` | `track` a report's milestones; `delivery` due to accepted; `shares` a fee in parts; `twice` last time against this time |
| `clauses.mjs`, `icons.mjs` | The clauses these pages cite; five icons |
| `paper.css` | All of the above |
| `build.mjs`, `pictures.mjs`, `check.mjs` | These pages alone, so nothing shared is rebuilt |

Three things belong in shared files once these pages are accepted: the large words for a lesson, for a signed copy ("A signed copy is missing") and for a full archive ("17 files, and none missing") in `forms.mjs`; `ck`, the square for several choices, in `kit.css`; and one rule there too, `[lang=ar]` drawn in IBM Plex Sans Arabic, which `paper.css` carries for these pages only. Without it every Arabic word on an English page is drawn by whatever the device has.

`node docs/ui/kit/paper/build.mjs [page]`, then open `paper/<page>.html#ar,dark,state=approved`. `node docs/ui/kit/paper/pictures.mjs [regex]`. `node docs/ui/kit/paper/check.mjs [regex]` looks at every picture's page, seven of them at twice the text size on an Arabic phone, for words under 13, small targets, words past their box, notes on each other or away from their words, captions that touch, a second orange action, no action on the first screen, Arabic drawn by another family, an English name inside an Arabic sentence, and what axe finds. Then it presses every control with the keyboard.

## What the app doesn't hold yet

- **First pages of what it writes itself.** `archive.thumbnails` has pictures only for stored files. Plans, reports, requests, the pack and the contract need theirs rendered once on the server, or these shelves are empty tiles.
- **What a lesson fits.** `lessons.offers` gives the reason as a score and words. The page needs the risk or dependency by id, and whether it has an owner.
- **How long it took and how long it should have**, as days. The drawing on a lesson needs both; today they are inside its sentence. Until then the drawing is left out where there are no days.
- **Where a file is used.** `archive.file` doesn't name the packs and sections that hold it.
- **The sentence a word was found in**, for words inside archive files. `search.find` gives it for sources.
- **"Ask Hana to check it"** needs a place for the request to land: a line on Today for the keeper.
- **Who has opened a pack's or a report's link** is known as a count. The page shows the last day it was opened, and doesn't claim who.
- **The day a fact was confirmed.** The app keeps it (`reviewedAt`), but the demo's value wasn't read for these drawings, so the card says who confirmed it and not when. The built page adds the day.
- **Whether a client's duty can start.** The record counts Qamar's review as late although it waits for our document. The report reads the dependency to say so; `reports` needs it with the commitment.

## To correct in the app before these pages are built

These are in code this work doesn't touch. Without them the built pages would bring back what the drawings put right.

- `apps/server/scripts/knowledge.ts`: the Library's term for go-live is «الإطلاق»; the app's word is «التشغيل». The same word is in `whatIfAr.ts`.
- `packages/i18n/src/messages/closureAr.ts`: «المدفوعات» says the money was paid. The heading is «الدفعات المطلوبة».
- The report's composer reads the planned day of a finished milestone (kick-off, 17 January). It should read the day it was finished, 21 January, and say it was 4 days after its date.
- The composer writes "The client review of the design" as overdue without looking at what it waits for.
- Whether Qamar is owed a report every two weeks (clause 6.2) or monthly (Annex B, B.3) is open in the demo's contract, and no report rule exists. Until it is settled no page may state the next report's day.

## Decided here, and open to change

- The certificate is printed in the pack with room for a signature on paper even when the client answers in the app: many clients need both.
- The demo's own lines ("Fictional, written by us", "Written by hand for this demo") stand only where the app puts them. They aren't part of the design.
- Hana Aziz's role, "PMO analyst", is printed on the certificate because that is what the demo records. A person should be asked whose name signs for the company before a pack is approved for the first time.
- Only a date the plan has already moved holds a report back. The client's review waiting for us is a quiet note, because the words on the sheet are already true.
- Going without CR-2's signed copy is allowed, and the pack then says "Copy not held". Refusing would stop a handover over a scan.
- The pack's files show the head of a page, not the whole of it. The whole page at that size is a white rectangle; its head can be read.
- The contract's five answers are given where they are found. The app's own places for them, Dates and Fee, stay, and an answer given here shows there.
