# The pages by person, and across projects

Eighteen pages: what each person opens on (Yousef, Omar, Salma), what stands across projects (All my projects, the portfolio and one project in it), and the pages of Plan, Run and Report that say how the project stands with its people, its money, its contract and its stages. They follow [house-style.md](../house-style.md); this file says only what is particular to them. It is the design the pages were built from in December 2026; `docs/design-system.md` says what the app does today, and the drawn pages, pictures and kit it names are not in this repository.

| Page | Whose | Kind | What owns it | Address in the app |
| --- | --- | --- | --- | --- |
| [Today, for the team](#1-today-for-someone-on-the-team) | Yousef | Brief | "One of your tasks is past its date" | `/today` |
| [Today, for the sponsor](#2-the-sponsors-today) | Omar | Brief | "Two decisions wait for you" | `/sponsor` |
| [Today, for the client](#3-the-clients-today) | Salma | Brief | "Your review waits on two late designs" | `/today` |
| [All my projects](#4-all-my-projects) | Layla | Brief | "6 things need you on two projects" | `/today`, with All my projects chosen |
| [Projects](#5-projects-the-portfolio) | Noura | Brief | "One project needs attention" | `/organisation/projects` |
| [A project in it](#6-one-project-in-the-portfolio) | Noura | Brief | "At risk since 8 March" | `/organisation/projects/[id]` |
| [Run](#7-run) | Layla | Brief | "5 commitments are past their dates" | `/run` |
| [Not heard yet](#8-not-heard-yet) | Layla | Brief | "No word for 21 days from the client" | `/run/not-heard` |
| [Team and roles](#9-team-and-roles) | Layla | Brief | "11 people in three parties" | `/plan/team` |
| [A party](#10-a-party) | Layla | Brief | "They owe us two, we owe them seven" | `/plan/team/[partyId]` |
| [Stakeholders](#11-stakeholders) | Layla | Brief | "No message planned for two parties" | `/plan/stakeholders` |
| [Budget](#12-budget) | Layla | Brief | "SAR 3.91 million", with its basis under it | `/plan/budget` |
| [Benefits](#13-benefits) | Hana | Brief | "One benefit is short of its target" | `/plan/scope?view=benefits` |
| [A benefit](#14-one-benefit) | Hana | Brief | "850 calls to go by 30 April" | `/plan/scope/benefits/[id]` |
| [Stages](#15-stages) | Layla | Brief | "3 things still open in Starting up" | `/report/stages` |
| [Project health](#16-project-health) | Layla | Brief | "6 of 7 areas need attention" | `/report/health` |
| [Contract](#17-contract) | Layla | Brief | "4 points to settle in the contract" | `/plan/contract` |
| [Scope and quality](#18-scope-and-quality) | Layla | Brief | "5 deliverables lack acceptance criteria" | `/plan/scope` |

All eighteen are briefs: each answers one question and ends. None is a surface somebody works in for an hour, and none is a document. A state in `code` opens on the built page with `#state=` and its name, and most have a picture named after them; the others are described here and follow the same parts.

## What these pages share

- **One arrangement.** The page's name on the left, one fact about the page itself at the end of that line, the large thing, one drawing or list that is the answer, the one action, then the rest in grey bands and white parts. Two columns from a content width of 900. At 820 the rail stands beside a layout of its own: short pairs stay side by side (`two(…, { halves: true })`), everything longer is one column at the full width, and a heading's actions stand under it in one line.
- **On a phone** the first action stands on the first screen, before the drawing when the drawing is long. The fact at the end of the first line is never dropped: it stands under the large thing when both don't fit, and "Managers only" keeps its lock. Tables become one part a row with its facts two by two. The page's one orange action has the page's full width on every phone page.
- **The large thing comes from fixed forms** in `kit/roles/forms.mjs`: one for trouble, one for good news, one for nothing to do, one for a first day or too little data. A person's own data never chooses the words, only the form and its numbers. `build.mjs` refuses a form that is too long for two lines. A tab or a state that changes the answer changes the large thing.
- **How old the figures are** stands at the end of the first line where a page is worked out once a day: "Updated today, 09:00", the same time on every page, and the day itself when it was earlier.
- **When nothing is recorded**, the page is the one every empty page is (house-style.md section 12): the page's own pale drawing, one sentence and the way to begin. While it is still being read, or didn't load, the kit's skeleton and *Try again* stand under its name.
- **One orange action, or none.** Where nothing is clearly next (the portfolio, a project in it, Team, Budget, Benefits) there is no orange button; the likeliest way is outlined.
- **An answer leaves its words behind.** After a press the button becomes a tick with what was done and *Undo*, in the same place. Everything on the page that the answer changes says so too.
- **Every drawing has its list** behind *Show as a list*, except where the drawing already is one.
- **One letter to one person.** Whatever page asks for a message to Salma opens the same draft, named *Message to Salma*, with the contract's open questions and what we owe before her review can start. Once it is drafted every page says *Read and send* in its place. It is in `kit/roles/letter.mjs`.
- **Clauses in the contract's own words.** Every clause a page shows comes from `kit/roles/clauses.mjs`, and the check compares each with the seed. A shortened sentence has "…" where the words are left out.
- **In Arabic** a commitment and a milestone are «متأخر», a task is «متأخرة». A record's English name stands alone in its own direction, and nobody is named in the middle of an Arabic sentence. Roles are functions («إدارة المشروع»), so nobody is given a gender. Amounts under each other stand units under units. An English quotation starts at the right edge of its column.

### Dates, and what a mark may say

- **A promise is an outlined diamond, whether its day has passed or not.** One that wasn't met keeps its outline; its stem and its words are red. The four corners stand only where something is now expected to land. Until now a missed promise wore the corners, and read as an estimate.
- **Two dates for one testing.** Clause 4.3 says 15 June and Annex B says 22 June. Until the question is settled every page says "15 or 22 June", every drawing has both diamonds, and the days are "19 or 26 days late". Once it is settled on Contract, the other fades.
- **Lateness is in calendar days**, red with its word. What only waits for something late is amber, and is said to wait before it is said to be late. So Salma's review is "Waits for our two late designs" wherever a page speaks of the client, with "needed by 28 February" in ink. Only Run, which counts every commitment past its date, gives it its days, beside "Waits for both of them".
- **A milestone's name used as an event has its verb**: "Solution design not accepted by its date", never "7 Mar, Solution design accepted".
- **A dashed run holds whole dashes only**, evenly apart. Where two don't fit there is one short solid run.
- **How much a drawing holds.** Past 45 days the ticks become a bar with its months marked. Past 20 stones a month gives its number. A line with two sides shows what is late and the next six, and gives the rest to its list. With no rows a drawing is nothing, and the page says it in one line.

### At 130%, at 200%, and in an enlarged window

- Every phone page has a picture in Arabic at both sizes, and nothing leaves the screen. In a window 720 wide at 200% and 320 at 400%, nothing scrolls sideways.
- Rows that hold a name, a bar and an amount put each on its own line. A sum breaks after each of its signs. One benefit's months become a line each, with the bar across the page under them.
- Equal answers stack as soon as one of them needs a second line, all of them together. The days of the week keep one size and shorten («أحد»), and their full names stay for the reader.
- A name a person has to decide on is never cut. Where a row's stones move under its words, every row of that drawing does the same.

## Every form of the large thing

The numbers and dates are examples. The words are fixed.

| Page | Trouble | Good news | Nothing to do | First days, or too little to say |
| --- | --- | --- | --- | --- |
| Team's Today | One of your tasks is past its date | All your tasks are done | Nothing is due from you this week | Your first task is due 21 March; No tasks for you yet |
| Sponsor's Today | Two decisions wait for you; At risk since 8 March, with its stone | The project is on track | The project is on track | The project began on 10 January; No report yet |
| Client's Today | One delivery waits for your answer; Your review waits on two late designs | Nothing waits for your answer | the same | Your first date is 28 February |
| All my projects | 6 things need you on two projects; 4 things need you on what was loaded | Nothing needs you on any project | the same | Two projects began this week |
| Projects | One project needs attention; One project may finish late | Every project is on track | the same | The first project began this week; No projects yet |
| Projects, archived | none | none | 2 projects in the archive | Nothing is archived yet |
| One project | At risk since 8 March, with its stone | On track since 10 Jan 2027 | Live since 3 Nov 2026 | No status yet |
| Run | 5 commitments are past their dates; No word yet on 3 commitments | 4 commitments kept this week | Nothing is late | The first commitment is due 17 January; No commitments yet |
| Not heard yet | No word for 21 days from the client; Two answers are due to you | No word is overdue | the same | The first word is expected 17 January |
| Team and roles | none | none | 11 people in three parties | One person in three parties |
| Responsibilities | 5 deliverables have no one to answer | Every deliverable has its person | the same | No deliverables to answer for yet |
| A party | They owe us two, we owe them seven; We owe them seven and they owe nothing | Everything owed is done | the same | Nothing owed on either side yet |
| Stakeholders | No message planned for two parties | Every party has a planned message | the same | No stakeholders yet |
| Budget | SAR 3.91 million, and its basis | SAR 3.54 million, and its basis | the same | SAR 3.6 million, nothing spent; No budget yet |
| Benefits | One benefit is short of its target | 2 benefits met, none short | the same | Benefits are measured after go-live; No benefits yet |
| One benefit | 850 calls to go by 30 April; Not realised, 850 calls short | Target met on 31 Dec 2026 | the same | Too early to say: two more values |
| Stages | 3 things still open in Starting up | Planning is complete | Nothing is open in this stage | 5 things to do in Starting up |
| Project health | 6 of 7 areas need attention | Every area is on track | the same | Too little recorded to judge yet |
| Contract | 4 points to settle in the contract; 3 questions only the client can answer | No question is open | the same | 33 facts to check in the contract; No contract added yet |
| Deliverables | 5 deliverables lack acceptance criteria | 2 deliverables accepted so far | Every deliverable has acceptance criteria | 5 deliverables in the contract; No deliverables yet |
| Changes | One request waits for your answer | Every request has its answer | the same | No change asked for yet |

## 1. Today, for someone on the team

**Large thing.** "One of your tasks / is past its date".

| Part | Its job |
| --- | --- |
| His late task and what waits behind it | One line: his face, the task and what he last said, a red tick for each late day up to Today, then the client's review, the acceptance, the 15 after it, and 2 that wait on the document alone. On a phone his task is the first part, and the line starts at the review |
| When will it be done? | The next three weeks as days, with weekends in grey and *A later day*; how sure the day is; how far the work is; *Send to Layla*. *Say what would help* opens a line for it |
| Who sees it | "Layla and the team see it. Omar and the client don't." |
| Next for you | His next dates. The one whose day no longer holds says so, with *Still likely* and *Say another day* in the row, and beside them what the work needs: "It can start once the design is accepted, 4 April at best, and needs 40 working days" |
| What your work waits for | The two decisions with Omar that his work needs, by their dates |
| Foot | *What changed since you last looked*, *Your other two projects* |

**On a phone** the day, how sure it is and *Send* come first and stand on the first screen: one row of days with *Another day*. How far the work is keeps the last figure and waits behind *Change*.

**Moved or merged.** "What matters now", the check-in and "You're waiting on" were three cards about one task; they are the drawing and the question under it. "Who waits on me" is the drawing's right half. Tasks further off are in Run, Tasks. The project's status is in the sidebar.

**States.** `asked`: Layla's question stands above the drawing. `picked`: a day and how sure it is are chosen. `told`: the question becomes "Layla has your answer: 18 March, likely" with *Undo*, the line of his task says "60% done · 18 March, likely, sent today", and the drawing runs once from Today to that day. *Undo* puts the old words back. `done`: Done chosen, no day asked, the button is *Say it's done*. Sent with no day: the missing part is said aloud and focused. Nothing late: the next task takes the first place and the question asks whether its day holds.

**Fed by** `commitments.list` (mine, chains, owners, lateBy), `commitments.checkIn` (day, percent, confidence, note) or `commitments.expectLanding` when late, `decisions.list` by task, `notHeard.mine`, `since.list`, `projects.list`.

## 2. The sponsor's Today

**Large thing.** "Two decisions / wait for you". When both are answered: the status with its stone, "At risk / since 8 March", never "nothing to do" while it is.

| Part | Its job |
| --- | --- |
| Each decision | By when and in how many days; what is asked, as Layla wrote it; why, in one sentence; two answers of equal weight. *Ask a question first*, *Open the decision*. Once sent it is one line with *Undo*, and stands after what still waits |
| At risk since 8 March | Report's drawing of time and money against what was promised, on both bases, with the one reason. *How we know*, *Latest report* |
| The contract's other dates | Each contract date but Go-live, which the drawing above has: where it lands and by how many days, with both June dates |
| What could make it worse | The two risks shared with him, each with what would settle it |
| Since you last looked | What isn't already said on the page: "Solution design not accepted by its date", with the contract's day under it |
| Your other two projects | Each finish against its contract on one scale |

In the drawing the landing "if the rest goes to plan" is in ink and the one "at the pace so far" in red, as Report draws its two bases.

**Moved or merged.** The five links (Why, How this status is set, Comments, How this forecast is worked out, needs two things) are one panel, *How we know*; comments are in the decision and in the report. "Too early for chances" is one line in that panel. The answer sheet is gone: the first press answers, a reason may follow, *Send to Layla* confirms.

**He never sees** anyone's check-in, confidence or workload, a private review, or a risk that isn't shared. The panel says that the figures come from dates, costs and records.

**States.** `picked`: an answer chosen, the reason and *Send* appear under it; this is the page's only orange. `clear`: both sent. The status is the large thing and is said once, and the band under it opens with why. A benefit he owns whose value is due joins the decisions as one more. One project only: "Your other projects" isn't drawn.

**Fed by** `sponsor.home` (status, forecast, asks, milestones, budget, risks), `sponsor.answer`, `sponsor.projects`, `since.list`, `benefits.due`.

## 3. The client's Today

**Large thing.** "Your review waits / on two late designs". Once a delivery reaches her: "One delivery waits / for your answer".

| Part | Its job |
| --- | --- |
| The two designs your review needs | "They haven't reached you yet. Layla can say when." *Ask Layla when they will arrive* is the page's first action |
| Ten working days | The length her review takes from the day both arrive, as days without a date, with the days off lower. *Give a day already* opens the days to choose from, for when she can |
| What the contract gives you | Ten working days for a review; no answer counts as accepted. Each opens its clause |
| You owe two, Sarab owes you seven | Both sides on one line of time. *Open Commitments*, *Show as a list* |
| Shared with you, Who to ask | Her two documents; Layla and Yousef, with *Message* |
| Foot | *What changed since you last looked*, *Stages* |

**Moved or merged.** The welcome card and "Your side's commitments" and "What is owed to you" are the one drawing.

**She never sees** a forecast: the sidebar and the top bar say 31 August in the contract. She never sees our side's work either: no task by its name, nobody's lateness, and no "no new date yet". What she is owed is said at the level it was promised. There is no Knowledge in her sidebar.

**States.** `asked`: Layla has her question, with *Undo*. `told`: her day is with Layla. `delivery`: the solution design has been delivered on 18 March, so her ten working days run to 1 April. The page says how many are left and offers *Accept it* and *List what is wrong* with what each brings; nothing on her side is late any more, and the question about her day belongs here. Another client's guest with nothing owed gets the dates and who to ask.

**Fed by** `commitments.party` (relation, due, overdue, links), `commitments.checkIn` (expectedOn, note), `acceptance.waiting`, `acceptance.answer`, `projects.documents`, `projects.people`, `projects.get`, `since.list`. The clauses come from `registerPages.clauses`; today the page would need them opened to a client.

## 4. All my projects

The design is `docs/one-today.md`; this is how it looks.

**Large thing.** "6 things need you / on two projects".

| Part | Its job |
| --- | --- |
| One list, by date | Late first, then by the day it is needed, then what can be done any day. Each row: its day, its project's name, what it is, one line why, and its own action. The first row carries its proof: the two faces and their red ticks. "Four questions for Salma" has *Open the questions* and *Brief for the call* |
| Your two projects | Each finish against its contract, with its status and since when. Its name opens its Today |
| Others wait on you | "Getting the solution design accepted", 3 days late, and who waits, with its way |
| Not heard yet | The two silences from every project; *Open the page* |
| From an earlier project | One lesson that fits, with *Useful*, *Make it a risk*, *Not here*; *Two more*. On a phone the three stand behind *Say if it fits* |
| Private to you | Closed, with no number on it |

Plan, Run and Report in the sidebar stand under the name of the project they open, and the phone's bar says the same name. The square for all projects has a sign of its own and no initials.

**Moved or merged.** A project's own Today keeps its page; here its matters are rows. Two lines about Qamar's silence are one.

**States.** `asked`: the late row is answered, leaves the count and goes to the end of the list with *Undo*. `failed`: one project couldn't be loaded. Its row in "Your two projects" is its name, "Couldn't be loaded" and *Try again*, with no stone, bar or date; the count and the large thing speak only of what was read. `clear`: "Nothing needs you / on any project". `loading`: bones the shape of the rows. One project: this page isn't offered.

**Fed by** `projects.list`, and for each project what its Today reads: `commitments.list`, `decisions.list`, `reading.questions`, `plan.moveUnfinishedPreview`, `sprintMoments.today`, `notHeard.list`, `lessons.offers`, `privateReview.list`, `status.read`, `since.list`. `docs/one-today.md` proposes one route that returns the matters.

## 5. Projects, the portfolio

**Large thing.** "One project / needs attention". Good news: "Every project / is on track".

| Part | Its job |
| --- | --- |
| Current, Archived; Filter, Export, New project | The ways of the page |
| Every project's finish | One scale for all: solid to today, the contract's diamond with its date, the dashed forecast, and in words the date, the days and the basis. Worst first; what is already live last |
| What stands open | A row a project: commitments, how many are past their dates, risks, decisions, stage. On a phone what isn't open is left out |
| Foot | "Counted from dates and records, never from anyone's check-in", and that a stage changes when the project manager moves the project on, whatever its work has reached |

**Moved or merged.** The sentence of counts is the large thing and the drawing. Each project's card is one row in the drawing and one in the table. Statuses are the stones by the names. "In progress" is *Current*, because one of the three is already live. *May create projects* stays in the organisation's settings.

**States.** `archived`: its own large thing, "Nothing is / archived yet", and one line on what comes here; with projects, *Restore* and *Delete for good*. `risk`: filtered to one status, the filter says which and clears with a second press. No project yet: *New project* in orange.

**Fed by** `portfolio.list` (filters stage, status, client, approach), `portfolio.exportLink`. The page counts lateness as Run does, 5 past their dates and 3 held up by them; the app's own page says 6 late and 2 behind for the same project. One rule must feed both.

## 6. One project in the portfolio

**Large thing.** "At risk / since 8 March", with the amber stone before it.

| Part | Its job |
| --- | --- |
| Its finish | The same drawing as in the portfolio, alone and larger. *How we know*, *Latest report* |
| 5 of 24 open commitments are past their dates | The 28 commitments as stones in their months, today between them, with the key Run has |
| In the registers | Risks, assumptions, dependencies, decisions, each with what is past its day |
| Go further | Stages, Team, Documents, and Layla with *Message* |

**Moved or merged.** The status card, the forecast card and the budget link are the drawing and its panel. It is read only: *Open the project* is there for someone who is on it. Names of people stand only against work they answer for, never against lateness.

**Fed by** `portfolio.project`.

## 7. Run

**Large thing.** "5 commitments are / past their dates".

| Part | Its job |
| --- | --- |
| The five | First the two that hold up the rest, the design document and then the prototype: a face, the name, its date, a red tick for each day, and what moves it. *Ask both for a date*, *Open Commitments*. Then, set apart, "Three more are late behind them" |
| 28 commitments, month by month | Every commitment as a stone in its month: 4 done, 5 past their dates, "3 at risk, can't start on their dates", 16 to come. Under it: 19 of them wait on the two, 3 already late and 16 still ahead |
| In Run | Tasks, Decisions, Not heard yet, each with the one line that matters. Tasks: "12 should have started: 4 done, 5 past their dates, 3 held up" |
| Next dates | The next four |

The rows are ordered by how much each holds up, never by days, so the drawing isn't a table of people by lateness.

**Moved or merged.** "8 of 12 are stuck" and "3 people are waiting on you" were one sentence with four numbers. The first is the drawing, and the second is told where it is asked. The badges stay only on what asks for an answer. A project that works in sprints opens on its sprint instead, which another set designs.

**States.** `asked`: both rows say "Asked today", and *Undo* stands where the button was.

**Fed by** `commitments.list` (chains, lateBy, heldUpBy, owners, percentComplete), `decisions.list`, `notHeard.list`, `notHeard.askForWord`, `since.list`.

## 8. Not heard yet

**Large thing.** "No word for 21 days / from the client". Where several sides are silent: "Two answers / are due to you". When all is heard: "No word / is overdue".

| Part | Its job |
| --- | --- |
| Each silence | Who, what was expected and by when; the days without a word as ticks, all in ink, because silence isn't lateness, with the day it was needed marked among them. For something still ahead, the days that are left. The two stand on shared lines: the ticks, Today and the ways |
| What is true of the work | Under Qamar's silence, in amber: "Waits for our two late designs" |
| Its ways | *Message to Salma* drafts with Deputy and opens for reading; *Open the review* or *Open the task*; *We heard* asks how (by phone, in a message, in a meeting); *Not needed* |
| Expected next | The next two things others owe a word on |
| Foot | What this page reads, and what it never reads |

**Moved or merged.** Qamar's silence and its late review were two lines about one thing: they are one, so the count is 2 and not 3. Messages waiting to be sent are in Deputy.

**States.** `drafted`: the button becomes *Read and send*. `clear`: a matter that was heard keeps its name, how it was heard and *Undo*, and what is still true of its work: "Their review still waits for our two designs". `how`: the three ways of hearing are open.

**Fed by** `notHeard.list` (lastWordOn, neededOn, ask, sentOn), `notHeard.answer`, `notHeard.message`, `notHeard.approveMessage`, `notHeard.markMessageSent`, `notHeard.cancelMessage`.

## 9. Team and roles

**Large thing.** "11 people / in three parties". At the end of the first line: "5 can't sign in yet". Responsibilities has its own: "5 deliverables have / no one to answer".

| Part | Its job |
| --- | --- |
| Team, Responsibilities; Show as a list, Invite someone | The two views of one page |
| Our side | A row a person: face, name, role, then eight weeks of planned work against a dotted line at five days, with what is over it hatched and said in words, "Over five days in 3 weeks, up to 10 in the week of 7 March"; then *Message* or *Invite* |
| The client, the vendor | Their people without any load, and *Open their page* |
| Responsibilities | A row a deliverable, in the contract's order: who answers for it, as an empty face to fill. Who does the work, is asked and is told open with the row. *Full table, person by person*, *Export* |

**A chart is drawn only for work that is planned.** An empty one reads as free time. So Dana's row says "Nothing planned. The prototype is 28 days late and isn't planned again" with *Plan it again*, and someone with nothing planned has those two words.

**Moved or merged.** The grid of 11 people by 5 deliverables with letters is the full table; the page asks the question the letters answer. Invitations are a button in a person's own row. Work over five days is never red, and there is no total and no order by load. Moving work is in Run, Tasks, Workload.

**States.** `roles`. `invited`: "Invited" with *Undo* in the row. A person's name opens their sheet, as today. An invitation that ran out unused says so for thirty days, "The link expired on 31 December", with *Make a new one*, which begins with its address, its part and its side. Someone who isn't a manager sees the names and roles, without the weeks and the invitations.

**Fed by** `projects.people`, `tasks.workload` (assignedDays, capacityDays), `invitations.list`, `invitations.expired`, `invitations.create`, `invitations.revoke`, `matrix.state`, `matrix.setLetter`, `registerPages.deliverables`, `registerPages.exportLink`.

## 10. A party

**Large thing.** "They owe us two, / we owe them seven".

| Part | Its job |
| --- | --- |
| Both sides on one line of time | Theirs above, ours below, each at its date with the date first and the name on one line. Done is solid. What we haven't met is red with its days. Their review is amber, "Waits for our two late designs". At 820 the line stands in the middle with a side on each hand; on a phone it is one list that says whose each is |
| Ways | *Message to Salma*, *Brief for the call*, *Show as a list* |
| Their people | With who speaks for them, *Message*, *Invite* |
| What they can read | The documents shared with them |

It is the page Layla opens with the client on the call. So its sidebar opens folded, and the sidebar and the phone's bar say 31 August in the contract, as a client's own do: the forecast isn't on the screen.

**Moved or merged.** "Everything between Qamar and the project in one place" and the two lists are the drawing. "Nothing recorded since 17 February" is at the end of the first line, and Not heard yet has the rest.

**States.** `drafted`: "Four questions to Salma, drafted" with *Read and send*. Nothing owed on one side: that side says so in words on its line. The vendor: the same page, "Nothing is owed yet", and the approval it waits for.

**Fed by** `commitments.list` by owedToPartyId and owners' party, `projects.people`, `projects.documents`, `reading.questions`, `briefs.create`, `notHeard.list`.

## 11. Stakeholders

**Large thing.** "No message planned / for two parties".

| Part | Its job |
| --- | --- |
| A row a party | What they are owed with its clauses; the days since their last word, as ticks up to one Today line; then their next message and its action. Nothing is drawn after Today until a message has a day |
| Ways | *Plan a message* for Qamar; for Bayan *None needed* or *Plan one*, in Bayan's own row; *Set the first day* for the team's stand-up; *Settle which one holds* for the two rhythms Qamar is owed; *Add another message*, *Communication plan* |
| How to deal with each person | The three who are placed, each with their way of working and why in words. *Show on the map* draws influence against interest with the four real boundaries |
| Seven to place | Our own side, seven faces, each a press away from being placed. *Add a person or group*, *Full table*, *Export* |

**Moved or merged.** The register and the communication plan were two tabs about the same people: the plan is the page's first half, the register its second. The map is one press away because three people on it say less than three lines do.

**States.** `dismissed`: Bayan's row says "No message needed" with *Undo*, and the count is one. `map`. Only managers see this page, and its first line says so at every width.

**Fed by** `stakeholders.list`, `stakeholders.add`, `stakeholders.assess`, `stakeholders.assessments`, `communication.items`, `communication.add`, `registerPages.reach`, `registerPages.messageDates`, `registerPages.clauses`, `gaps`' dismiss.

## 12. Budget

**Large thing.** "SAR 3.91 million", and under it, always, "SAR 308,654 over the budget" in red with its basis.

| Part | Its job |
| --- | --- |
| The budget as one bar | Seven lines cut to scale with their names, spent in ink, and past the end of the budget the hatched part with both landings marked: 3.63M if the rest is on budget, 3.91M at the cost so far. On a phone a bar a line, which is the table |
| Ways | *Import costs*, *Add a cost*. On a phone they stand under the sum |
| The extra so far is all in Design | For each line that has started: what it cost beside what its work is worth. This is where the overrun comes from |
| How this is worked out | The two sums, in figures, and what they rest on |
| Seven lines | Budget, spent, left. The amounts stand here and nowhere else. A name opens its sheet. *Add a line*, *Full table*, *Export* |
| Costs, month by month | Each month's total and its costs; March "not entered yet" with *Import* |

**Moved or merged.** Lines and Costs were two tabs; they are the last part, side by side. "No line is over its budget" was true and misleading beside a total that was going over: it is replaced by where the extra is. "SAR 1.00 of work has cost SAR 1.09" is the sum. Imports, with *Undo this import*, are in the import sheet.

**What it never does.** No line drawn over a calendar: the budget has no months. No amount against a person.

**States.** No budget yet: *Add a line* in orange and *Import costs*. Too early: under 10% of the work the forecast isn't given and the large thing is what has been spent. No cost for a month: said at the end of the first line.

**Fed by** `budget.page`, `budget.forecast`, `budget.addLine`, `budget.updateLine`, `budget.addCost`, `budget.updateCost`, `budget.importPreview`, `budget.importApply`, `budget.undoImport`, `budget.exportLink`.

## 13. Benefits

**Large thing.** "One benefit is short / of its target". Before go-live the page says when the first value can be recorded.

| Part | Its job |
| --- | --- |
| Deliverables, Changes, Benefits; Show as a list, Add a benefit | The three views of the page |
| The three benefits | One scale for all: the share of the way from where it began to its target, with the real figures at the start, now and at the target. A bar ends plainly at its value and the target is an upright line; there is no diamond, because a value isn't a milestone. A value past its target goes past the line |
| Next | The day the next values can be recorded, and the day the next target falls due |
| Values | Where the last ones came from. *Import values*, *Full table*, *Export* |

**Moved or merged.** The two titles ("one is short", "progress of three") are the large thing. The state tags are the stone's word: "Short of its target" is amber with its stone here and on the benefit's own page.

**Fed by** `benefits.list`, `benefits.due`, `benefits.imports`, `benefits.importPreview`, `benefits.importApply`, `registerPages.exportLink`.

## 14. One benefit

**Large thing.** "850 calls to go / by 30 April", with the benefit's own name under it in the size of a sentence.

| Part | Its job |
| --- | --- |
| Its values | A bar a month against the dotted target, the value before go-live in grey, go-live between them. A month without a value keeps its place: October is empty, March stands empty with the day it can be recorded, and April's target is dashed. The values stand on the bars and nowhere else |
| Correct a value | And *Record March's value* from the day it can be |
| Where each value came from | Month, when it was recorded or imported, and by whom |
| Who answers for it, Verdict | Its owner with *Message*; *Mark as not realised*, *Stop measuring*, and *Mark as realised* once the target is reached |
| How it is measured, As written | What is counted, which way is better, from where, how often, *Change*; the target in its own words and who set it |

**Moved or merged.** The seven rows of "How it is measured" are four; the value before and the target are in the drawing. History and the list of values are one.

**States.** `verdict`: "Not realised, / 850 calls short", the first line says who marked it and when, and the chart ends at the last value. *Undo* brings all of it back.

**Fed by** `benefits.get`, `benefits.recordValue`, `benefits.correctValue`, `benefits.setMeasure`, `benefits.verdict`.

## 15. Stages

**Large thing.** "3 things still open / in Starting up".

| Part | Its job |
| --- | --- |
| The path | Four stages, the current one heavy, a stone for each of its checks and how many are ready in words, and Keeping on course under Planning and Delivering. Pressing a stage opens its list. On a phone the path stands upright, with the same heavy line beside the current stage |
| The stage's checks | Under what the stage is for: "The contract is understood and the right people are known". What is open comes first: the check, why it is open, the way to settle it under the page's own name, or "Yours to confirm"; and *Mark as ready or not needed* |
| Start Planning with these open | At the end of the list, because it is a choice and not the next step |
| Foot | Which checks Almodeer makes itself |

**Moved or merged.** *Mark ready* and *Not applicable* on every row are one way that opens both. "What a strong project manager has ready" is gone. The closure pack's card and the archive are in Closing's list.

**States.** `mark`: the two answers open in the row. `planning`: another stage's list, without the way to move on. Everything ready: *Start Planning* in orange. A guest or a client gets the path alone, and its stages aren't buttons.

**Fed by** `projects.get` (phase), `readiness.get`, `readiness.mark`, `readiness.clear`, `readiness.moveStage`, `closurePack` in Closing. "Gaps in the contract" counts the four points Contract counts.

## 16. Project health

**Large thing.** "6 of 7 areas / need attention".

| Part | Its job |
| --- | --- |
| Seven areas | In Report's order: a name, a stone for each check (red, amber, ink, or a dash where there is no data), and the one reason under it, in red where it is late or over. One key under them with its counts: 4 missed or over, 8 need attention, 9 fine, 6 no data. Pressing an area opens it below; nothing else moves |
| The open area | Its answer as a heading, the evidence, and the one place to act: *See what moves them*, *Plan a message to Qamar*, *Check the first one*, *Open Budget*, *Open Team and roles*, *Write the criteria* |
| What was checked | Every check in words with its stone, passed or not |
| How the finish is worked out | Under Schedule only: the sum behind 8 December, and the other basis |
| Too early to say | What the chances and past projects still need, as stones filled so far |

Schedule draws the six contract dates and where they land. Finance draws what the work cost beside what it is worth. Resources draws the two loads that go over five days. The Schedule holds 13 May for the production environment because the contract's 15 May is a Saturday, and the row says so.

**Moved or merged.** Seven rings gave every area a share of a circle that measured nothing: they are the checks themselves. The budget card is Finance's evidence; the whole of it is in Budget. More work than a week holds is amber here and never red.

**One table, two pages.** Each area's order, stones and reasons come from `HEALTH()` in `kit/roles/data.mjs`, and `check-set.mjs` fails when Report says otherwise.

**States.** The areas `scope`, `finance`, `risk`, `resources`, and by the same address `stakeholders` and `governance`; Schedule opens first because it is the worst. Only managers see this page.

**Fed by** `status.health`, `status.read` (forecast), `status.trend`, `forecast.replay`, `gaps`.

## 17. Contract

**Large thing.** "4 points to settle / in the contract". When they are settled and promises still ask for a day: "9 dates to set / in the contract", the same number as over the promises, on Plan and on Today. When nothing is left: "No question / is open".

| Part | Its job |
| --- | --- |
| The four points | Each question, why it matters and its clause; beside it the answers the contract itself gives, or *Add the file* for Annex A. *Message to Salma* drafts one message; *Read the contract* opens the paper. An answered question keeps its place until all four are |
| Dates, and the fee they release | The contract's dates on one line, and under it the fee as one bar cut into its five shares, each joined to the date that releases it. The share on signature is filled, "fee not requested yet"; the share whose date was missed has a red edge |
| Before the first payment request | The client, the fee, value added tax, when invoices are paid, each with its clause; *Confirm these four*, *Change one* |
| If go-live is late | The clause in words. No sum before the fee is confirmed |
| 13 promises with no date | Set in groups by what would date them: a day that follows from the words, something else that has to happen first, or a promise that always holds. Each has its words, the day they give and *Use this day*; a group can be used at once. *Add a date from a clause*, *Open the 33 facts* |

**Moved or merged.** Three notices "This relies on…", the banner and six rows that said "Confirm About the contract" are the four points and the four facts, each once. Coming up, Later and Earlier are the line. Keeping a date off the calendar and stopping its reminder are in a date's own sheet. These are the same four questions as on Today; answering one here answers it there.

**What was settled.** While other points are open it is one line under them, "2 settled", that opens onto each: its name, the answer, who gave it and on which day, and *Change*. Changing opens the point again with what was said beside it. An answer just recorded has *Change* beside it too. A point answered "Not yet" stays under its own question with who said so and when.

**The contract's line.** The contract's mark stands on the contract's own day, open once the date was met on another one, and the day it was met has the filled mark: "met 28 Oct, 28 days late".

**States.** `settled`: each question is one line, the question and its answer, with *Change*, and the dates rise to the first screen. Every page then says 22 June, that promise leaves the list and the count is 12, Today's badge falls to 3, and the confirmed fee gives the delay in riyals: SAR 24,000 a week, SAR 480,000 at most. `drafted`: *Read and send*. No contract yet: the page's drawing is a line of dates with what stands on each, under it *Add the contract* in orange and *Add by hand* beside it, and then what can follow when its reader is ready (house-style.md section 12).

**Fed by** `dates.view`, `dates.propose`, `dates.fromClause`, `dates.save`, `dates.keepOff`, `contract.setup`, `contract.confirm`, `reading.items`, `reading.findings`, `reading.questions`, `matters.questions`, `matters.answer`, `matters.openAgain`. The hosting question needs a finding behind it for its answer to be kept.

## 18. Scope and quality

**Large thing.** Deliverables: "5 deliverables lack / acceptance criteria", then "3 deliverables lack / acceptance criteria", then "Every deliverable has / acceptance criteria". Changes: "No change / asked for yet".

| Part | Its job |
| --- | --- |
| Deliverables, Changes, Benefits | The three views |
| The contract already gives the releases a test | Clause 7.2 in its own words, with its subject, "The Portal release…". So *Use it for the two releases*, and *Write the criteria* on the other three, which no clause gives a test for |
| Five deliverables | Each with its clause; the milestone it would hang on, never cut; the share of the fee it releases. "None of the four steps has begun for any of them" is said once, and the steps are drawn on a row once one has. *Link these five milestones*, *Add a check*, and *More* for *No criteria needed*, *Full table* and *Export* |
| How a delivery is accepted | The contract's three steps with their clauses, numbered on a desktop and down a plain line on a phone, and what no answer means |
| Changes: What did they ask for? | A box for their own words and the day, *Record the request*; beside it the clause that says what is outside the scope, and that Annex A is missing |
| The way of a request | Asked, weighed, answered, signed. A step is marked as the current one only once a request exists |

**Moved or merged.** "Gaps to look at" is the large thing. "No milestone is linked" five times is one press. A deliverable's name opens its sheet, where a delivery is recorded and shared. Benefits has its own entry above.

**States.** `set`: the criteria stand on the two releases and *Link these five milestones* is next. `changes`. `asked`: the request in its own words, the ten working days that end on 24 March, and *Add Annex A* first, because what the annex describes can't be compared without it; *Compare with the clauses we have* stands beside it. The words in that state are an example typed for the page, not a record. A request that exists is one row with its way and opens its own page.

**Fed by** `registerPages.deliverables`, `registerPages.clauses`, `quality.checks`, `quality.add`, `quality.record`, `acceptance.forProject`, `acceptance.deliver`, `plan.updateTask` for the milestones, `changes.list`, `changes.record`, `changes.askDeputy`.

## What was added to the kit

In `../kit/roles/`, beside the shared kit and without changing it. What proves useful elsewhere can move up.

| File | What it adds |
| --- | --- |
| `shell.mjs` | The sidebar, rail, top bar and tabs for any person and any project: what each may open, the open project's name over its spaces, the organisation's own, a client's go-live without a forecast |
| `forms.mjs` | The fixed forms of the large thing for these pages, checked for length when they are built |
| `parts.mjs` | The opening of a brief, two columns that may stay side by side on a tablet, text tabs, some weeks to pick a day from, dated rows, a small table that becomes facts on a phone, a person's row, one project that couldn't be loaded |
| `roles.css` | The few rules these arrangements need, beside the kit's own |
| `data.mjs` | People, parties, projects, commitments, budget lines and the checks of health, as the running app has them |
| `clauses.mjs`, `letter.mjs` | The contract's clauses word for word; the one letter to the client |
| `draw/shared.mjs` | What every drawing here uses: a promise's mark, a date given twice, whole dashes, how many rows a drawing holds, a label that stays inside its frame |
| `draw/finish.mjs` | Several projects' finishes on one scale, and one alone |
| `draw/slips.mjs` | Contract dates and where they land, a row each |
| `draw/sides.mjs` | What two sides owe each other: along a line, down the middle of a tablet, down a phone |
| `draw/behind.mjs`, `draw/given.mjs` | A late task and what waits behind it; the day someone just gave, and a number of working days as a length without a date |
| `draw/months.mjs` | Commitments as stones in their months |
| `draw/lates.mjs` | Late work, a person a row, with what moves it |
| `draw/silence.mjs` | Days without a word, and days left |
| `draw/load.mjs` | Eight weeks of planned work against five days |
| `draw/standing.mjs` | People by influence and interest |
| `draw/money.mjs` | The budget as one bar; cost beside worth |
| `draw/benefit.mjs` | Benefits on one scale; one benefit month by month |
| `draw/stages.mjs` | The path of four stages |
| `draw/terms.mjs`, `draw/stairs.mjs` | The contract's dates and the fee they release; names that step up where dates are close |
| `build.mjs`, `pictures.mjs`, `wanted.mjs` | Build and picture this set: `node docs/ui/kit/roles/build.mjs`, then `pictures.mjs` |
| `check.mjs`, `check-set.mjs` | The kit's own check on these pages, then what only this set promises |

`check-set.mjs` fails when a clause or an English quotation isn't in the seed word for word, when one of the two June dates stands without the other, when Health and Report disagree, when a word leaves the screen at any size, and when a drawing breaks with no rows, one, thirty or two hundred.

## What the app would need

- One count of lateness for Run, the portfolio and a project in it.
- "8 stuck" in Run's own page said as here: 5 past their dates, 3 held up.
- The clauses a page quotes opened to the client on her own Today, and our tasks closed to her.
- The finding behind the hosting question, so that its answer is kept.
- Which commitments behind a late one can be moved by asking: the owner of the next step, derived from the chain.
- One draft for one person: every page adds its part to a letter that is waiting, and opens it.
- A deliverable's suggested milestone, matched by name, before a person links it.
