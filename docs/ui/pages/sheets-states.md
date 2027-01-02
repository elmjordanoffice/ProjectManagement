# The moments between pages

Fourteen things a person does or meets on the way from one page to another: a task opened from anywhere, a date given, a decision made and looked back on, a risk added, a private review, search and Ask, Deputy, the project switcher, an invitation, a new project, Settings, sign-in, the team conversation, and whatever stands in the place of a page that can't be itself. They follow [house-style.md](../house-style.md); this file says only what is particular to them. It is the design the pages were built from in December 2026; `docs/design-system.md` says what the app does today, and the drawn pages, pictures and kit it names are not in this repository.

| Page | Kind | What owns it | Address in the app |
| --- | --- | --- | --- |
| [A task](#1-a-task-opened-from-anywhere) | Panel | How far it is from its date | Over the page it was opened from, `?task=[id]` |
| [Giving a date](#2-giving-a-date) | Panel | The day | The same panel, one step in |
| [A decision](#3-a-decision) | Brief | "5 days left for an answer" | `/plan/decisions/[id]`; the sponsor's own from `/sponsor` |
| [A question to decide](#4-a-question-to-decide) | Panel | The question | Over any page |
| [Adding a risk](#5-adding-a-risk) | Panel | One line: what could go wrong | Over any page |
| [A private review](#6-a-private-review) | Brief | "This milestone passed its date" | `/today/review/[id]`, `/today/review` |
| [Search, and Ask](#7-search-and-ask) | Over the page | The field; then the answer | Over any page, `Ctrl K` |
| [Deputy](#8-deputys-panel) | Panel | The words it drafted | Over any page, `Ctrl J` |
| [Projects, and the account](#9-the-project-switcher-and-the-account-menu) | Menu | Each project's own go-live line | From the shell |
| [Inviting someone](#10-inviting-someone-and-being-invited) | Panel; a brief for who receives it | Who, and what they will see | Over Team and roles; `/invite/[id]` |
| [A new project](#11-a-new-project) | Brief, in three steps | "Start with the contract" | `/projects/new` |
| [Settings](#12-settings) | Workbench | The rows | `/settings`, `/settings/project` |
| [Sign-in](#13-sign-in) | Brief | "Every project needs a manager" | `/sign-in` |
| [The conversation](#14-the-team-conversation) | Workbench | What was said | new: `/run/conversation` |
| [In place of a page](#15-in-place-of-a-page) | The page it is met on | What is missing, and the way on | Any address |

A state in `code` can be opened in the built page with `#state=…`; most have a picture. The others are described here and follow the same parts.

## What they share

- **A panel** is 420 wide beside the page on a desktop, over a dimmed page on a tablet, and on a phone a sheet with a short handle at its top, which shows that it can be pulled to the whole screen. A sheet that is read rises to 78% of the screen; one that is filled in rises to 88%, so the foot never stands on the field being asked for. Its head is the thing's own name (or the question it asks), with ⋯ and the way to close. Its foot is outside the part that scrolls, so the one action is always in reach, and what scrolls under it fades over 32 points and is never cut through a word.
- **While any panel is open the page's own orange action is an outline**, whether or not the panel has an orange action yet, and it turns back only when the panel closes. So nothing on the page flickers with each press inside the panel.
- **Escape, a press on the dimmed page, a pull down and the back gesture** close it, and the focus goes back to what opened it, or to the page's heading when nothing did. Opened from its own address, it takes the focus on its name, and where it dims the page, the page behind it can't be reached. Words written and not saved are kept as a draft for that place until they are saved or thrown away.
- **What can't be done yet says why, beside it.** The button stays in the reach of the keyboard and of a screen reader, drawn in `fill` with mute words; pressing it goes to the field that is missing. It never waits in silence.
- **A thing done stands in the button's place**, with *Undo*. There is no toast. The change shows where it was made at once; the button turns to its spinner only after half a second, and keeps its words. If the server refuses, the value goes back and one line above the button says "Not saved.", why, and that what was written is still there; the button then reads *Try again*.
- **A fold** is a row with its name, what is in it at the end, and a caret. Its last line is enough for most visits: "Tariq Habib, 9 March", "After Requirements workshops", "40 working days", "None". What it opens is brought into view as far as it fits, so a press low in a panel never seems to do nothing.
- **A day is given on the days themselves** (`givenDay`), the ruler of the Risks page: the day in the title's size, a day back and a day on beside it, the ruler across the whole width with today in blue, and *Type a date*. It moves by finger, pointer or arrow keys. What is typed moves the ruler as soon as it is a day that can be given, and what follows from it, and the button, move with it. Everything keeps its place in every state; a day that can't be given says so in red under the date, once. No day before tomorrow can be given.
- **A day that is usually one of a few** has those few in one frame of four equal parts, each with its date; *Another day* opens the ruler under them (`dayFrame`).
- **What is chosen has two looks.** Answers stand in one frame of equal parts, and the chosen one is filled with ink. A choice between things to read is a list of cards, and the chosen one has an ink edge of 2 and a tick. There are no rows of outlined pills.
- **Words are written and sent in one form of field** (`writing`): a comment, a message to the team, a question to Deputy. The arrow is grey until something is written.
- **A date that passed unmet is the plain outline diamond where it was promised**, then a red tick a day to today, then its red words. The diamond of four corners is only where something is heading. A stone always has its word on the same line.
- **Every question has its own words above the field**, and they stay there once something is written.
- **Faces to choose from** come before a list to search. All of them are light until one is chosen; the chosen one has a ring and a tick. *Someone else* opens the project's people, each with how full the coming weeks are (`plan.busy`), which the assignment needs and nobody else sees.
- **Who may not change a thing reads it.** Facts stand where fields would, with no lock and no grey control.
- **An English name in an Arabic page** stands whole on its own line, and so does a quote: it is as wide as its longest line, against the face or the bar it belongs to, and its lines keep their own direction.
- **With many.** A list that opens from a drawing or a panel shows ten of a group and says how many more; past twenty in all it can be searched (`task`, `list`). Choosing people shows five faces, then *Someone else*, a list with a field to search. The switcher has a field past seven projects. Deputy shows ten drafts, the oldest first, then "12 more". Search shows five of a group. The conversation loads a week at a time above what is read. Nothing is shortened to a number that can't be opened.

## 1. A task, opened from anywhere

**The panel's own line.** The task's stone and name, where it belongs and what rests on it ("In Design, holds go-live"), who does it. Then one drawing owns it: the plan, today and the due date on one line, with how far apart they are. There is no large thing; the page behind it keeps its own.

| Part | Its job |
| --- | --- |
| Head | Stone, name (pressing it changes it), phase, *holds go-live* when it has no slack |
| Who does it | The face and name, and "24 days late" beside it. Pressing opens the people, with how full their weeks are and, when two share it, how much of each one's time it takes |
| Start, due, today | The bar of the work, solid where it happened; a tick at the due date; one red tick a day up to today. Work still ahead is an outline, with "Due 18 Apr" over its tick and "Planned 25 Apr, 7 days after" at the end of the bar |
| *Ask for a date* · *Record the answer* | The one thing to do about late work of someone else's; the second is for an answer that came by phone |
| 60% done | − and + by ten, or typed |
| Wait on it | What this holds up: the first two with their owners, then all 19 as a list (`list`), grouped by what each waits for. The client's own review says what it waits for, and never that it is late: the delay isn't hers |
| What was said | Comments, check-ins and changes in one list by date, with *Everything*, *Comments*, *Changes*; the field to write in, "@" for a person, a file. Its closed line is who spoke last, and when |
| Dates | Start, finish, length, how it is placed, contract date, who it is promised to, when it started, the first plan, slack. Each opens its own field. Its closed line is the length |
| Order | What it starts after and what follows, each with its days and a menu to change or remove it; *Add a link* |
| Notes and files | The note, the clause it quotes, the files |

- **Your own task** (`mine`) asks one question in the same place: "Will it be done by 18 April?" with *Sure*, *Likely*, *At risk*, *Will miss*, each with what it means. The answer is kept at the press. *At risk* (`risk`) then asks "What would help?", which only the project manager reads, and it says so. The new part is brought whole into view, and the comment field steps back while it is open: one place to write at a time. *Will miss* goes to [Giving a date](#2-giving-a-date). The answers are the app's own four in both languages, from one list.
  - The stone in the head turns only once the answer is saved. Refused by the server (`notsaved`): "Not saved. Almodeer didn't answer. Everything you wrote is still here", with *Try again*. With no connection (`kept`): the answer stays chosen and says "Goes when you're online again", with *Undo*.
- **A milestone owed to the client** (`milestone`) has no share of work. Its path stands there: delivered, in review until the day the clause gives, accepted, invoiced, each with its clause. The step it is at has the ink stone and the bold name. *Accepted* has a date of its own, so it says "3 days late, due 7 March", and once the design is delivered "By 24 March, 17 days after 7 March". Nothing is recorded as delivered that isn't: until the two tasks it waits for are done, the orange action is *Ask both for a date*, with *Record the delivery* beside it; after that (`delivered`) *Ask Qamar to answer here* and *Record the answer*. Under it stands what it waits for.
  - The client listed defects: the second step reads "Changes asked on 20 March", and the action is *Record the delivery* again.
  - The review ended without an answer: "The review ended on 24 March" and *Count it as accepted*, shown with the clause that allows it. Without such a clause the button isn't there.
  - A delivery recorded in error is removed from ⋯. The payment's number and state stand on the fourth step once there is one.
- In a project in sprints a phase says "Planned in sprints" and opens the backlog in place of its dates.
- **⋯** holds *Assign more people*, *Record the delivery* when it is owed to someone, *Show it in the Schedule*, *Delete the task*. Who may not change the plan has only the third. Deleting closes the panel and leaves the row its place with Undo ([states](#15-in-place-of-a-page)).
- **Moved or merged:** twelve sections into five folds; comments, activity and check-in history into *What was said*; predecessors and successors into *Order*; the percent slider and its four presets into one value; "Open full page" goes, because the panel is the whole of it.
- **States:** (none) late and someone else's; `asked`; `more` all open; `list`; `milestone`; `delivered`; `mine`; `risk`; `notsaved`; `kept`. A task on time has no action of its own colour. A done one says "Done on 8 February" with *Undo* for the day. While it loads the name shows at once, from the row that was pressed.
- **Fed by** `plan.get`, `plan.busy`, `commitments.list`, `comments.list`, `acceptance.forTask`, `payments`, `dates`. Changes: `plan.updateTask`, `setProgressMany`, `assign`, `addLink`, `updateLink`, `removeLink`, `deleteTasks`, `restoreTasks`; `commitments.checkIn`; `comments.add`; `acceptance.deliver`, `deliverAgain`, `record`, `share`, `countAsAccepted`, `remove`.

## 2. Giving a date

**The panel's own line.** "When will it land?", the task's name under it, and one line of what is known: "24 days late, due 14 February. On 2 March you said Likely." The day owns it, at the title's size over its ruler. A caret goes back to the task.

| Part | Its job |
| --- | --- |
| The day and its ruler | Choose the day; it reads back in words, "Wednesday, in 7 days" |
| Then, by the Schedule | What that day does to the two who wait first, worked out as it moves, with whatever else holds them ("Also waits for the prototype, 21 Mar") |
| Say why, if it helps | One sentence. Deputy shows the one it can make from the person's own two comments, with *Use this*; nothing goes in under anybody's name until it is taken (`why`), and *Leave it out* takes it away again |
| 60% done | The same value as on the task |
| *Save 17 March* | The button says the day it saves |

- The same panel answers *Will miss* on a check-in, *Record the answer* on someone else's task, and "Give a new date" in a decision about a slip.
- **Moved or merged:** the date dialog, the landing dialog and the "Will miss" note into one.
- **States:** (none) no day yet; `day`; `typed`, with the days already at it; `wrong` a day that has passed, "Give tomorrow or a later day"; `why`; `saving`; `saved`, where the panel is the whole task again, with its folds, its comments and its menu. The new day is drawn on it as a red dashed line and four red corners, because it is past the date it was due: "It lands on 17 March", "31 days late", "Said today. Layla sees it" and *Undo*.
- **Fed by** `commitments.list`, `commitments.drafts`, and the schedule's own rules run on `plan.get` in the browser. Saves with `commitments.expectLanding`, or `commitments.checkIn` with its day. Neither moves the plan: the manager does that.

## 3. A decision

**Large thing.** One of ten fixed forms, by where the decision is and who reads it. For the one who asked: "5 days left / for an answer". For the one who decides: "Your answer by 15 March", on one line on a desktop so that both answers stand on the first screen. Decided in words only: "Decided yesterday, / not recorded yet". After it: "Approved / on 10 March". On its day: "How did it / turn out?", then "It turned out / worse than expected". The forms are in `kit/sheets-states/forms.mjs`; none names a person or the matter.

| Part | Its job |
| --- | --- |
| The days left | One tick a day to the answer, today in blue, "Monday 15 March" at the end |
| Who, and what to do about it | Omar's face, "Your question, since 9 March", *Remind Omar* and *Take the question back*, straight beside the days and under them on a phone. After the press "Reminded today" with *Undo* stands there (`reminded`) |
| The question | In its own words, in the title's size |
| What it rests on | The fact behind it, drawn: 35 working days in the first plan, 40 in the plan now, a tick a day, the last five in ink with "5 more". Then what follows: "Due 30 April. Lands 30 May if the rest goes to plan, 30 days late" |
| If approved, if declined | What each answer does, before it is given. What isn't known is said and can be put right: "Not known yet: the cost, and the days it would save", *Enter the cost*, *Work out the days* (a run of the Schedule). Declining says what stays: "Integration complete stays at 30 May, 30 days past its date" |
| Comments | The talk about this one matter |

- **The one who decides** (`omar`) has the two answers as two equal halves, each with its consequence, beside the question. What isn't known yet is said there too, with *Ask Layla for both*. Choosing one (`chosen`) opens "Why?" under them, which is needed, and only then is there an orange button: *Send the approval*. What is sent stays as it is (`approved`), the page then says what happens now, and both read the same page.
- **A manager's own decision** (`record`) begins with where it was said: the words, who said them, *Open the conversation*. Then the options in one frame with what each means, *Another option*, *Ask Deputy to weigh them*; Why?; who agreed with it, as faces, nobody chosen beforehand; whether to look back on it, in the frame of four days. *Record the decision* waits for the reason.
- **Looking back** (`back`) puts three things in one row of reading: what was chosen and why, what wasn't, and what has happened since, on one line: the solid diamond of the day it was decided, the thin planned line to the outline of the day the review was to end, and ten red ticks to today. No bar is drawn for work that hasn't started. The question and its four answers are Today's own, from one list: *As expected*, *Better*, *Worse*, *Mixed*, kept at the press (`turned`), and the large thing keeps its height so nothing moves under the finger. Anything but the first asks what happened and drafts a lesson to confirm. *Look back on another day* moves the day.
- When a fact it rested on has changed, the look-back has a row "What has changed since you decided", with the value then and now.
- For a decision about a slip, "Give a new date" is one of the options and opens the days under it.
- **⋯** holds *Take the question back*, *Ask the sponsor instead*, *Change the question*, *Record a change to it*, *Raise a risk from it*, *Delete*, whichever apply. The whole log is downloaded from Decisions and lessons.
- **Moved or merged:** the status chip, the due date and the days left into the large thing; the options' table into the two halves; the outcome form into four answers; the log of who changed what into Comments.
- **States:** (none) waits for someone; `reminded`; `omar`; `chosen`; `approved`; `record`; `back`; `turned`. The answer's day today, and past, have forms of their own. A sponsor who opens a decision that isn't theirs meets the words of [a missing entry](#15-in-place-of-a-page).
- **Fed by** `decisions.get`, `comments.list`, `plan.get` for what it rests on. Changes: `decisions.decide`, `recordOutcome`, `setLookBack`, `addressSponsor`, `withdrawAsk`, `askDeputy`, `addOption`, `removeOption`, `update`, `raiseRisk`, `remove`; the sponsor answers with `sponsor.answer`. **Needed:** a reminder to the one who decides, which shows on their Today; a cost on a question. `decisions.list` has to give the sponsor's name. `decisions.decide` has to take the day it was decided, which may be before today.

## 4. A question to decide

The same decision, being asked for. In `sheets-states/decision.html#state=add`.

| Part | Its job |
| --- | --- |
| What has to be decided? | One line, and the only thing that is needed |
| The first option, the second | Two empty fields, and *Another option* |
| Who decides? | Two faces: the manager, already chosen, and the sponsor. Choosing the sponsor changes the button to *Send the question* |
| By when? | Three likely days and *Another day*, in the frame of four |
| What it is about, Background, and who to ask | Two folds, both "Optional" |

- **Moved or merged:** eight fields of one weight into one line and four choices.
- **States:** (none), waiting for its question; written. Saving, refused and saved are the panel's own.
- **Fed by** `decisions.sponsors`. Saves with `decisions.create`, then `addressSponsor` when it goes to the sponsor; from an issue, `decisions.fromIssue`.

## 5. Adding a risk

**The panel's own line.** "A new risk", and a line to write on with the cursor in it: "What could go wrong?" That line is enough.

| Part | Its job |
| --- | --- |
| What could go wrong? | The risk, in a sentence |
| How bad? | The square of the Risks page with its names on it: *Likelihood* up the side from *Rare* to *Almost certain*, *Impact* along the foot from *Negligible* to *Severe*, and *Needs attention* beyond the dashed step. Pressing a place sets both; two menus under it do the same by keyboard and voice. The line under them has its room from the start, so nothing moves as it is filled |
| Who watches it? | Faces |
| What does it threaten? | The task or the milestone; filled in when it was opened from one |
| More about it | Folded: the response, the first sign, cause and effect, the day to look again, *Safe to share outside*, off until it is turned on |

- **Moved or merged:** the two selects of five into the square; fourteen fields of one weight into four and a fold; the same panel adds an issue, an assumption or a dependency, with its own first question and without the square.
- **States:** (none); `filled`; `more`; `wrong` saved without its line; `failed`. Once it is added (`added`) the panel is the risk itself, "Needs attention, risk R3", with its place on the square, who watches it, what is still to write, and "Added today" with *Undo*; in the list behind, its row stands in its place, the heading counts it, and it is lit for a moment.
- When a lesson fits what is being written, it stands under the first line: "Last time this cost SAR 64,000", with the project it is from.
- **Fed by** `registers.entries`, `lessons.forRisk`, `plan.get`. Saves with `registers.create`, then `registers.link` for what it threatens. A risk is never deleted: *Undo* on a new one and *Set aside* later both use `registers.setAside`, which asks why.

## 6. A private review

**Large thing.** What became of the milestone: "This milestone / passed its date", "came 6 days late", "was met on its date", or before the first one "Your first review / is still to come". Its name and dates stand under it. For one that came late and has nothing else to show (`kickoff`), a small line stands there too: its start, its date, four red ticks, the day it was held.

| Part | Its job |
| --- | --- |
| Only you can see this | Said once, beside the way back, with a lock |
| What would you do differently? | The manager's own words, beside the large thing, before any evidence. Deputy never reads them, and it says so. *Save your words* waits until there are some |
| When the first sign came | The page's one drawing, under a title of its own, with what a sign is said once: a check-in of At risk, or a risk raised. A row for each piece of work: its due date, the two weeks before it, and the first sign with its words beside its stone, "At risk, 4 March, 22 days after its date". The rows without one are said once: "No sign came for the other four". The rows name work, never a person |
| Next time | One habit, if you want one: up to three that this project's records call for, each saying which rows it is drawn from; *One of your own*; *Suggest one more*, which gives Deputy the rows and nothing else. Each is kept as it is chosen, apart from the words above; *Choose none* |
| How your decisions turned out, Your other reviews | Side by side on the grey band at the foot, quiet, as rows. Each decision opens [its page](#3-a-decision) |

- It opens from the folded row "Private to you" on Today, from the milestone's panel and from "Your other reviews". It never shows on a page someone else can open, in a count, in search, in a report or in an export. There is nothing to print, copy or share.
- **⋯** holds only *Delete this review*, which asks once, because it can't be brought back.
- **Moved or merged:** the list of reviews into the foot; the habit no longer comes before what it is drawn from; the three separate evidence cards into one drawing.
- **States:** (none); `kickoff`, one that came four days late, with no drawing of signs because there was nothing to see; `none`, set on 12 January, before the project's first milestone: "It opens when Project kick-off is reached or passes its date"; `last`, with the habit chosen last time said above the new ones and not offered again; `saved`. A milestone met on its day says so and draws nothing.
- **Fed by** `privateReview.list`, `get`, `prepare`. Changes: `save`, `suggestHabit`, `remove`.

## 7. Search, and Ask

One field for a name and for a question. It belongs to no page, so it stands in the middle over a dimmed one at 680 wide, and on a phone it is the whole screen.

| Part | Its job |
| --- | --- |
| The field | A name finds; a question asks. Clear, and on a phone *Close* |
| This project, All my projects | Where to look |
| With nothing typed | Opened lately (3), your last questions, then what can be done from here: *Add a risk*, *Add a question to decide*, *Invite someone*, and *Every action* |
| Records | The name whole, then its state in words beside its stone, its owner, its kind and number: "Needs attention · Yousef Karim · Risk R1". The state is the one its own page has |
| In the documents | Passages in quote marks, cut around the words that were searched and never before them, with the words marked and the clause under it |
| *Ask Deputy: …* | The last row for a name; the first, already chosen, when the words are a question |
| The answer | Two sentences at 20 with the facts in bold, each with a number to its source; the sources under it as rows with the exact words in quote marks. The question stands once, in the field, which grows to hold it |
| Its foot | *It helped*, *Something is wrong*, *Remove the question*, and "2 sources you can read. Deputy can be wrong." |

- Arrows move, Enter opens, Escape closes; the keys are named at the foot, and a row stands chosen before a press, on a desktop only.
- Every group holds five rows and *Show more*. The groups keep the app's order (`GROUPS` in `shell/paletteRecent.ts`), with what the project itself holds before what stands in a document, and both before other projects. What a person can't open isn't there and isn't counted.
- A question about a person's work gets a refusal that says what can be asked: "Almodeer doesn't compare people", then *Ask what is late*.
- **Moved or merged:** twenty page names go from the empty field, and show when typed; the orange Ask button becomes the row; the row numbers of the plan go.
- **States:** (none); `hosting` a name; `question`; `wait` with the sources it is reading; `answer`; `refused`; `nothing`, which offers to ask and to look in all projects.
- **Fed by** `search.find`, `search.everywhere`, `ask.offered`, `ask`, `question`, `results`, `mine`, `feedback`, `remove`; what was opened lately is kept on the device. The answers in these pictures are written by hand; the app's own line that says so belongs to the demo and isn't part of the design.

## 8. Deputy's panel

**The panel's own line.** Deputy, and "Drafted for you 4", so its four are never taken for Today's. The words it drafted own it: each row is the draft itself, not its kind.

| Part | Its job |
| --- | --- |
| Drafted for you | Each draft in its own words, with its kind as a small word over it |
| One draft (`draft`) | The words, *Change the words*, the sentence it comes from and who said it, the owner and what it is about, then *Record as an issue* or *Set aside* |
| Ask about this page | Two questions this page can answer. On the hosting risk: "What waits on the hosting approval?" and "How long did the client take last time?". They come from the record's own links; where nothing fits, the part is called *Ask about the project* |
| What Deputy did | Folded, "Last today"; open (`log`), by day, a line for each thing, what was kept and dropped |
| Foot | "Nothing is sent or changed until you approve it." |

- After a draft is recorded (`done`) the panel stays on it with *Undo* and *Next draft*; the count goes down once. The page behind has it at once: the heading counts seven, and the issue stands in its group, lit for a moment.
- When nothing waits (`clear`) the words have the flat ink stone, which means done.
- What it drafts goes in under the name of the person who records it, and the panel says so before the press.
- A client's or a vendor's representative has no Deputy in the shell; what Deputy is stands under About in Settings.
- **Moved or merged:** "Ready" chips and the sentence about counting nowhere go; the warning about hand-written text belongs to the demo and isn't drawn here.
- **States:** (none) four wait; `draft`; `edit` its words being changed; `done`; `clear` nothing waits; `log`. While it works, the stone in the shell glows and the panel says what it reads.
- **Fed by** `registers.proposals`, `plans.list` for second opinions, `drafting.state`, `deputy.actions`. Changes: `registers.applyProposal`, `setAsideProposal`, `registers.create`; questions as in [Ask](#7-search-and-ask). `deputy.actions` has to name the plan or report it wrote.

## 9. The project switcher, and the account menu

**Projects.** Under the project's name in the shell: each project with its state in words and its own go-live line. All the lines stand on one calendar with one Today through them, so they can be compared, and their words stand in the order of their marks. The choice is made on what they say. The open project has its name and a tick, and not its dates again.

| Part | Its job |
| --- | --- |
| A project | Name, *At risk* or *On track* with its stone, the line, two dates |
| Finished, 1 | One row for those that are over; opens them |
| *All projects* · *New project* | The portfolio; [a new project](#11-a-new-project), for who may start one |
| *Settings of this project* | |
| Sarab Systems | The organisation: members, projects, templates, settings |

**The account** (`account`). The name and address, *As the device*, *Light* and *Dark*, the same three as in Settings; *English* and *العربية*; Settings; Sign out.

- **Moved or merged:** the codes and the round badges go; Knowledge has its own place in the shell; the shortcuts and About are in Settings.
- **States:** (none); `account`. With one project the menu holds it, *New project* and the settings. With more than seven, a field to find one stands first.
- **Fed by** `projects.list`, `me.get`; for each project's line, the two dates `portfolio` reads for each project. Changes: `me.updatePreferences`.

## 10. Inviting someone, and being invited

**The panel's own line.** "Invite someone", then the person. Opened from a name on Team and roles without an account, that person is already there; from the button (`person`) it asks for a name and an address.

| Part | Its job |
| --- | --- |
| Who | Face, name, what they do; *Someone else* |
| Work email | The invitation works for this address only |
| What will they do here? | Six roles, each with what it lets them see, in a sentence. The client's and the vendor's name the company; when the project has two vendors, choosing that role opens their names under it |
| *Make the invitation* | "You get a link to send yourself. No email is sent yet." |
| The link (`link`) | "The invitation is ready to send", the address it is for, until when, "Nobody has been told yet"; *Copy the link*, *Open an email*, *Withdraw it*. The row behind says "Link ready, not sent"; it says "Invited today" only once the link is copied or put in an email (`sent`) |

- Someone already on the project, or already invited, is said under the address, with *Copy the link again* for the second.
- **What the invited person opens** (`received`) is a brief of its own: "You're invited / to a project", who asks and as what, *Join the project*, *Not now*. Beside it, or under it on a phone, the project's own card: its line from the start to the date in the contract, with today on it, and over that line their own task as it stands, "28 days late, due 10 Feb". Nobody joins to find that out. Their own face is ink, as it is on every page of theirs. Until they sign in, only the first line and the two ways in show.
- **Somebody who has the app open already** reads the same in one line over the page they open it on, a Today or the organisation's projects: who invites them, to what and as what, with *Read and answer*. It stays there until it is answered, withdrawn or over.
- `expired` says the same for an invitation that is for another account, withdrawn or over, shows the account they are signed in with and offers *Use another account*. It doesn't say which of the three it is.
- **Moved or merged:** the role's explanation out of its own card; the organisation role is set from the project role and changed on Members.
- **States:** (none); `person`; `link`; `sent`; `received`; `expired`.
- **Fed by** `invitations.list`, `projects.people`, `me.get` for what waits. Changes: `invitations.create`, `revoke`, `accept`. *Open an email* opens the person's own mail with the words and the link in it.

## 11. A new project

**Large thing.** The step it is at: "Start with / the contract", "Reading / the contract", "Check the name / and the dates", "Who is on it?", "Your project / is ready". A page of its own without the shell: three steps at the top, a way to close that keeps a draft, and beside the words the project's card, which fills as things are known. What isn't known is a short grey line, never made up. On a tablet and a phone the card is one line under the steps, and the step's own name and "Step 2 of 3, kept as a draft" stand at the top beside *Back*. The action stands in a foot of its own, so it is on the first screen at every size.

| Step | Its parts |
| --- | --- |
| Contract | *Choose the contract*, in orange, "or drop it anywhere on this page"; while a file is held over the page (`over`) the card takes an ink edge and says "Let go to read it". Other files of the agreement go with it. *Start without a contract*; *Start from a template* |
| Reading (`reading`) | The file, *Stop*, and what is found as it is found, each with its clause. It can be left |
| Details (`about`) | Name, client, short code, start and contract date, each with the clause it came from. How will you work: four ways, each drawn; the one the contract asks for is chosen and says why. Without a contract, *Decide later*, and the first step says "No contract yet" with no tick |
| People (`people`) | Two sides, ours and the client's, each with its people, their roles, *Add someone* (name, address, job, role). *Someone else* as the project manager, for an owner or an administrator. In a project in sprints, whether the client takes part in them |
| Ready (`ready`) | "31 duties, payments and penalties from the contract wait for your review", with *Review the contract* as the one action and *Open the project* beside it. Then two rows for when there is time: *Send 3 invitations*, *Set the first sprint, 4 to 15 April* |

- "Nobody hears about it yet": the invitations are made and wait on Team and roles.
- **Moved or merged:** the sheet of three steps becomes a page; the way of working has its drawing instead of a paragraph; our company's name is taken from the organisation and changed by pressing it on the People step; the approach a template brings is stated, not asked.
- **States:** (none); `over`; `reading`; `about`; `blank`, the same without a contract; `wrong`, a name missing and a code that is taken; `people`; `ready`. A scan says "This file has no text to read" with *Choose another* and *Start without a contract*. A file or an invitation that failed is one line on Ready with *Try again*; the project stands.
- Drawn with a second contract of Wadi Ghaim's, for a project that isn't in the switcher.
- **Fed by** `newProject.access`, `setup`; reading the contract, `reading.state`, `findings`. Changes: `newProject.create`, `contractMilestones`, `addContractMilestones`, the upload route, `invitations.create`. **Needed:** the contract is read before the project exists today only as a file in the browser; reading it first needs a draft project that is thrown away when the person stops.

## 12. Settings

**Compact line.** Settings. Yours, Qamar patient portal. There is no action: a value takes effect as it is left, and "Saved" with *Undo* stands in its row. What could move the plan never works that way.

| Yours | Its job |
| --- | --- |
| You | Face, name; the address, which is where they sign in and can't be changed here; on how many other devices or browsers they are signed in, where there are any, with *Sign out on other devices*, which asks once |
| Language, Appearance | Each choice shows itself: Aa and أبجد; three small pages |
| Keyboard | The five that matter, and *Every shortcut* |
| About | The logo, what Almodeer is, what Deputy does and doesn't, the version |

| This project | Its job |
| --- | --- |
| Details | Name, client, short code |
| Dates | "Neither moves the plan until you have seen what it moves." The start, with *Change*; the contract's go-live date, shown with its clause and never a field, with *Record an agreed change* |
| Working days, holidays | The week as seven days to press; each holiday, *Add a holiday* |
| Way of working | What it is, drawn; *Change*, which shows what changes for the plan first |
| What Deputy may do | Stated, because the app doesn't let anyone change it: "Suggest only" |
| Template | *Save as a template*, for the organisation's next project |

- **What moves the plan says so first** (`holiday`, `week`, `start`): the change in hand, then "What it moves". On a desktop each milestone has a row set against its own date in the contract, an upright tick: its old place in eight dots, its new one in four corners, and the three dates in columns that are named; on a phone the columns alone. Every new landing past its own date is red, not only go-live's; the place each one leaves is quiet, and one sentence closes it: "Go-live lands 33 days past the contract, against 26 days late now". *Add the holiday*, *Leave it as it is*. Where nothing would move, it says that: "No date moves. What is left starts from today, whatever day the project began."
- **The contract's date** (`agreed`) changes only by recording what both sides agreed: the new date, who agreed for the client, what was agreed and where. It is kept as a decision, and the contract's own date stays beside it, here and in go-live's own sheet, with the way to what was agreed.
- **Go-live is the milestone that it is,** and not whichever has the contract's date. The project's date and the milestone's are one: a new day for either is the other's too. In the milestone's sheet a new day asks what allows it: *Both sides agreed* opens this page with that day filled in, and *It was copied wrongly* corrects it in its place. To choose between two dates that the contract gives asks nothing. Only the project manager changes it.
- Who may not change the project's settings reads them. The organisation's settings are under its name in the switcher.
- **Moved or merged:** two pages in two places into two views of one; the shortcuts' window and About out of the account menu.
- **States:** (none) your own; `project`; `start`; `week`; `holiday`; `agreed`; `wrong`, said under its field, with the old value still in use.
- **Fed by** `me.get`, `me.otherDevices`, `projects.get`, `approach.get`, `plan.get`, with the schedule's own rules run in the browser for what a change would move. Changes: `me.updatePreferences`, `updateProfile`, `signOutOthers`; `projects.updateDetails`, `saveAsTemplate`; `plan.setCalendar`; `approach.convert`.

## 13. Sign-in

**Large thing.** "Every project / needs a manager". The logo over it, untouched. Under it "Sign in with your work account" and the two ways in, of equal weight, so neither is orange; the one used last on this device comes first and says so. The other language stands at the top. The headline has one place in every state: what went wrong and the development list open under the ways in and push nothing up. On a phone it all fits in 844.

- Beside it, where the kit counts the content as wide (`env.wide`, 1,000 and over), one drawing of what the app keeps in view: a go-live line with today, the contract's date and where it lands, both days in the title's size, labelled "An example". Its days are invented, so nobody takes it for their own project. Under it on a tablet and a phone.
- **States:** (none); `failed`, one line under the ways in; `dev`, the list of people for development, shown only where the server allows it, folded; opened with a link to a page, it goes there after.
- **Moved or merged:** the description, the background picture and the footer go.
- **Fed by** `/api/config` and the auth routes. Google's and Microsoft's marks are their own, in their own colours, as their rules ask.

## 14. The team conversation

Its rules and routes are in the design note of step 3g, `docs/conversation.md` on that step's branch. This is its page.

**Compact line.** Conversation, "2 things said here are not recorded yet". Messages, Recorded. ⋯. *Announce*, for a manager. For a team member the line is about their own words only: "1 thing you said may be a commitment". No other number is on the page.

| Part | Its job |
| --- | --- |
| The announcement | One, over the messages, whole until *Got it*, then one line with until when; nobody is told who pressed it |
| The messages | Rows, never bubbles: face, name, time, words, by day. They scroll in an area of their own that opens at the newest, or at the first unread one, under a line that says "New"; the writing box stays under them. A mention reads "@Layla Haddad". A reply shows the first line of what it answers. A record named in a message is a card with its owner and state as the reader sees it now |
| "2 things said here are not recorded yet" | Pressing it goes to the first of them and lights it (`first`). Once both are recorded: "Nothing here waits to be recorded" |
| Beside a message | What it could become, its top level with the top of the words it came from, pushed down only where the card above needs the room: "A commitment. Send the interface list. Yousef Karim, by Thursday 11 March", then the words themselves with who said them, which go to the message when they are pressed; *Add to the plan* and *Dismiss*. From 1,200 wide in a column of its own; below that under its own message |
| Yousef's own (`mine`) | "Did you promise this?" with *That's right* and *Not a commitment* |
| The field | "Write to the team", with a file, a photo, "@" for a person and "#" for a record |
| Under the newest message | Who reads this, and that Deputy does, with *Stop Deputy reading* for a manager |

- **On a message**, on hover, focus or a long press: *Turn into…*, *Reply*, and ⋯ with *Pin*, *Copy the link*, *Change*, *Remove*. On a touch screen the three dots are always there.
- **Turn into…** (`turn`) opens the panel with the kind as one line that opens the other four, the words quoted under it with the ones it was filled from underlined, then what that kind needs: what is promised, by when in the frame of four days, by whom as faces. When the project already holds it, that stands first: "Already in the project", *Link to this instead*. A team member's button reads *Propose it*. A decision goes in with the message's own words as its reason and can be opened to say more ([a decision](#3-a-decision), `record`).
- **Recorded** (`recorded`): the message carries a small link to what it became, with *Undo*, and that is the only place it is said. The view *Recorded* lists them all, newest first.
- **⋯** holds *Add what was said elsewhere*, *Files and pinned messages*, *Find in the conversation*, *Open in Teams* when a link is set.
- What was said elsewhere names who said it and where, and who added it, and is never drawn as that person's own message.
- An edited message says "Edited"; a removed one keeps its place with "Message removed".
- **Nothing shows who has read, who is here, who is writing, or how much anyone writes**, and nothing can be filtered by person.
- **States:** (none) a manager's, at the newest; `first`; `recorded`; `turn`; `mine`; `notsent`, the message in its place with *Try again* and *Remove*; `empty`, which says what the page is for and offers *Add what was said elsewhere*, with the writing box where it will stay. New messages below what is on the screen show as "New messages" at its foot, with no number.
- **Fed by** `conversation.channels`, `page`, `newer`, `details`, `previews`, `mentionable`, `recordable`; `conversationRecords.waiting`, `recorded`, `prefill`. Changes: `conversation.post`, `edit`, `remove`, `pin`, `announce`, `endAnnouncement`, `gotIt`, `keepPlace`, `setDetails`; `conversationRecords.record`, `link`, `propose`, `sayRight`, `notACommitment`, `dismiss`. Files go through `/api/conversation/:channelId/files`.

## 15. In place of a page

A state is a moment of the page it is met on, not a page of its own, so each is drawn there. The shell works throughout.

| State | What stands there | Large thing |
| --- | --- | --- |
| Loading, (none) | What the last visit held, at once, with how old it is in the place of the date: "As it was yesterday at 17:40. Updating now." Then only what changed fades in | |
| A first visit, `first` | After 300 ms, this page's own frame at its own heights: the greeting, two lines of the large thing, the chain with its faces, one button, the band of questions. The check holds each to Today's own places, so nothing moves when it arrives | |
| Slow, `slow` | After ten seconds: "This is taking longer than usual", *Try again*, where the date will be | |
| One part didn't load, `part` | In that part's place at the last height it had, with its face and its heading: "Questions for Salma", "This didn't load", *Try again*. The connection is named only when the browser is offline. The page never puts something else first because of it. If the whole page fails and a kept copy exists, the copy stays, with its time | |
| No connection, `offline` | In the date's place, so nothing moves: "You're offline. This page is as it was at 09:12." What must reach the server is drawn as "can't yet", with "Needs the connection" once in each part. What can wait stays live: a question for a date, a check-in, a tick, *Not this week* | |
| Asked while offline, `waits` | In the button's place: "Goes when you're online again", with *Undo* | |
| Saving, not saved | On the button, as in [what they share](#what-they-share): give-date `saving`, task `notsaved`, risk `failed` | |
| Saved | In the button's place with *Undo*: give-date `saved`, decision `turned`, conversation `recorded` | |
| Two people changed it, `conflict` | "Your day isn't saved yet. Another was given a moment ago." Both values as equal cards, each with who gave it; under them what each would move, or that both move the same; one press keeps one, with *Undo*. Neither is marked as right. What didn't clash is saved, and says so | |
| Too little to say, `little` | How much there is and how much is needed: three weeks of four, the fourth a plain outline, "The fourth ends 7 Feb". Then what can be said today, as facts. No grey chart and no guess | Too early to say / how it is going |
| Nothing yet, `empty` | The page every empty page is (house-style.md section 12). On Risks: what will be said of each, drawn pale, "Deputy can draft the first ones from the contract", *Have Deputy draft them* and beside it *Write one yourself*; under the tile the way to the rehearsal room | No risks / written down yet |
| Nothing left to do | A good end, on the page's own large thing; the forms are in house-style.md | |
| Kept for another role, `refused` | Whose page it is, their face, *Write to Layla*, *Back to Today*. No figure and no blurred picture of what is behind. It replaces landing on another page without a word | The budget isn't / shared with you |
| No such page, `nowhere` | Search, and the last three places this person was | This page / doesn't exist |
| No such entry, `missing` | The same words whether it isn't there or isn't theirs, so nothing leaks; the list it would be in | This isn't here, / or isn't shared |
| Deleted, `deleted` | On the real Schedule: the row keeps its place and says "Deleted", its bar becomes the dotted place it has left, one line says what the deletion moved, "No date moves", and *Undo* stands there until the person leaves the page | |
| A link to something deleted, `gone` | Its name, who deleted it and when; for the one who did, *Bring it back*, for a day | This task / was deleted |
| A wrong field | Under it, in red, what to do: "Give tomorrow or a later day". Server trouble never paints a field red | |

- Only tasks are deleted and brought back. A register's entry is set aside, with a reason, and can be found under "Set aside" in its table.
- A client's link that has ended (`/r/[token]`, `/p/[token]`) is drawn with the papers, in [paper.md](paper.md).
- **Moved or merged:** one skeleton for every page, one full-page error, the grey strip that pushed the page down, 216 toasts and one centred empty state into the rows above; the framework's own "Unmatched Route" goes.
- **Fed by** the query's own state on each page; `projects.get` for the role and the manager's name; `plan.restoreTasks`. **Needed:** a route that says of a deleted task who deleted it and when, for the ones who could see it; a queue on the device for what can wait.

## What was added to the kit

All of it is in `../kit/sheets-states/`. No shared file was changed.

| File | What it holds |
| --- | --- |
| `parts.mjs` | The panel for a record, a menu's row, a fold, a fact, a share of work, faces to choose, one of several, a switch, steps, busy, can't yet, not saved, where words are written and sent, the day given on its ruler, the frame of four days |
| `record.mjs` | What a task's panel is made of: who does it, what waits, its folds, its comments, the four levels of a check-in |
| `draw.mjs` | A task's time, two lengths in days, the first signs, what followed a decision, the projects on one calendar, what a change moves, weeks of work against weeks needed, the four ways of working, the example on sign-in, a project's span, the named square |
| `moments.mjs` | The frame for whoever is signed in, the switcher, the account menu, Deputy's panel, search and Ask |
| `waiting.mjs` | Today's own frame, held while it loads for the first time |
| `forms.mjs` | The large thing's fixed forms for these briefs, held to the kit's length |
| `behind.mjs` | The pages that stand behind a panel here: a team member's tasks, Team and roles |
| `icons.mjs` | Phosphor icons the kit didn't have |
| `sheets-states.css` | Their arrangement; every colour and size comes from the kit's variables |
| `build.mjs`, `pictures.mjs`, `check.mjs` | `node docs/ui/kit/sheets-states/build.mjs`, `pictures.mjs`, `check.mjs`; the check also runs at 320 and 720 with `--at=320,720`. `pictures.mjs --stale` takes none and fails when a picture is older than its page, is missing, or is of a state that is gone. It goes by what a page is made of, kept in `taken.json` beside the pictures, and not by the time of a file |
| `rules.mjs` | What the check holds here beyond the kit's own: a panel opened from its address has the focus and keeps it; each state of Today stands at Today's own heights; no command, Latin comma or mixed form of "if the rest goes to plan" in Arabic |

The deleted task is drawn on the Schedule of the workbench set, so `states.mjs` imports that page from `pages/workbench/src/schedule.mjs`.
