# Phase 2, commitments and daily use: screen review

6 December 2026. Fourteen screens. Each was captured at three sizes: phone (390 × 844), tablet (820 × 1180) and desktop (1440 × 900). Each size was taken in English and Arabic, light and dark, giving 168 images in `after/`.

`before/` holds the last version of the screens this phase changed:
- the Overview and Commitments, from the Phase 1b review;
- the task panel, My tasks (as the project manager and as a team member) and Workload, from the Project plan and Tasks review.

The Commitments list, the people view, a client representative's commitments, the meeting brief and its sheet, and the Overview's prepared section and co-manager view are new, so they have no before. `commitment-task/` is the same task panel as `plan-task/`, scrolled to the new Commitment section.

**Deputy's text on these screens is hand-written test text.** The test server answers Deputy's two daily tasks, the progress draft and the brief's difficult topic, from `apps/e2e/fixtures/demo-daily.ts`, through the real jobs and their checks. It is not model output, and every screen where it appears says so in a yellow note. The people prompts are not Deputy's: code raises them from the plan and the check-ins, and the app words them.

The test server pins the demo's today to 10 March 2027, two months into the project. Its seeded check-ins and comments are fictional data written for the product.

What was checked everywhere:
- **Axe.** It ran on every signed-in screen in both languages and both appearances. That is 100 checks, now including the Commitments list and people views, a meeting brief, a commitment in the task panel, a team member's check-ins and a client representative's commitments.
- **Browser journeys.** There are 38, five of them new (`apps/e2e/tests/commitments.spec.ts`):
  - the project manager runs the week from the Overview: decisions, commitments at risk, a commitment's chain, the full list, a meeting brief with its difficult topic, and a person to talk to;
  - a team member updates every commitment they own in under a minute, confirming Deputy's draft on one;
  - a client representative checks in on their side's commitment and is thanked;
  - the co-manager sees no people prompts, on screen or through the API;
  - the co-manager signing in next on the same browser never sees the project manager's prompts, even for a moment.
- **Contrast.** Unit tests measure the contrast of every text colour, now including red text on every solid surface, the grey panels inside cards included.

Fixed during this review:
- **A whole line turned red** when one date in it was past, so "Yousef Karim · Due 14 Feb" read as an alarm about Yousef. Only the date is red now; the reason, "Past its due date", is muted text beside it. The task panel's due line is ink, and only the reasons "overdue" and "will miss" are red.
- **Arabic lines that start with an English name** ran left to right, putting the date and the middle dots in the wrong order. Every line now takes the interface's direction, and each part keeps its own, so "Yousef Karim · الاستحقاق 14 فبراير" reads from the right.
- **Red text failed contrast on grey panels.** The date past due on the owner's panel in the task sheet measured 4.39:1 in light appearance. Red text on light grounds is now #C42532, which measures 5.27:1 on the panel grey and 4.70:1 on a chip; the stone and button fill keep the brand red. It is added to `design-system.md` section 3.3 for approval with the other shades.
- **"Nothing is waiting for your decision" showed while the Overview loaded,** and could stay when the people prompts had just been worked out. The section now shows grey bars until it knows, and the prompts are read only after they are recorded.
- **People prompts on a desktop** ran as one long column. They now sit side by side, with their buttons aligned at the foot of each card.
- **Accessibility.** "You wait on" in What matters now was a list without list items; each entry is now an item.
- **The meeting sheet ran off a phone's edge.** "Who is it with" offered its four choices as one segmented control, and "A vendor" was cut off at 390 points. The choices are now chips that wrap, as the organisation choice below them already was.

The five questions:
1. Purpose: what is this screen for, in one sentence?
2. Next step: what is the one thing to do next, and is it obvious in two seconds?
3. Remove: what can be removed?
4. Holds up: does it survive no data, too much data, a slow network, Arabic, dark appearance and a screen reader?
5. Craft: is every pixel on the grid, and every transition purposeful?

## Overview (`overview/`)

1. **Purpose.** Today, for the project manager: what waits for a decision, which commitments are at risk, and what was prepared.
2. **Next step.** The dark next-step card still names the one most useful action ("Answer the second opinion"). Below it, each line under "Waiting for your decision" opens the place where that decision is made, so the second step is as plain as the first.
3. **Remove.** Nothing new. The decisions list shows only kinds with something in them; here that is two lines, not seven. The next step speaks of the scope statement's 6 points while the list counts 7 across all plans: the step is one plan, the list is the whole set, and both are true.
4. **Holds up.**
   - With nothing waiting, the section says "Nothing is waiting for your decision." and with nothing at risk, "No commitment is at risk."
   - While the page loads, grey bars stand in for the decisions; it never says nothing is waiting before it knows (fixed in this review).
   - Commitments at risk show five, worst first, with "See all" for the rest (journey).
   - In Arabic, each line reads from the right, with English names in their place.
5. **Craft.** The decisions card and the at-risk card share the column width. Only the date past due is red, so five overdue rows do not turn the card red.

## Prepared for you (`overview-prepared/`)

1. **Purpose.** What Almodeer prepared for the project manager: meeting briefs, and people worth a conversation.
2. **Next step.** "Prepare for a meeting" in the briefs card, or a brief to open. Each person card ends in "We talked", with "Not now" quieter beside it.
3. **Remove.** Nothing. Each person card holds the kind, the facts that raised it and a way to start, and nothing else: no score, no colour by person, no count of check-ins.
4. **Holds up.**
   - With no briefs, the card says so and says who a brief can be for.
   - The lock line "Only you can see these." is the section's first line. The database refuses everyone but the project manager, and two journeys prove the co-manager never sees the section, even on the same browser just after the project manager.
   - Answering a prompt removes it with a toast that says it will not come back for the same reason (journey).
   - In Arabic the task names stay in English inside Arabic quotation marks, and each sentence reads from the right.
5. **Craft.** The briefs card has the Deputy edge, because the difficult topic in each brief is Deputy's. The people prompts do not, because code raises them. On a desktop the person cards sit two across, with their buttons aligned at the foot.

## Overview as the co-manager (`overview-co-manager/`)

1. **Purpose.** The same Today for the co-manager, without what is private to the project manager.
2. **Next step.** The same next step and decisions, without the people line.
3. **Remove.** The people prompts and their line in the decisions are not there, by rule, not by hiding: the API answers the co-manager with nothing.
4. **Holds up.** The co-manager prepares and reads briefs as the project manager does. The journey checks the screen and the API, and that the refresh of prompts is refused.
5. **Craft.** The page closes up where the private section would be; there is no empty gap.

## Commitments, blocked chains (`commitments/`)

1. **Purpose.** Where the project is held up: each chain starts at a commitment at risk that nothing earlier explains, and follows what waits on it.
2. **Next step.** The first card is the chain that holds up the most, "Holds up 19 commitments". Its first step, in red, is the one to act on. A tap opens it in the task panel.
3. **Remove.** Nothing. Each step shows its owner and due date; the reason is shown on the root only, where it is the cause.
4. **Holds up.**
   - With nothing blocked: "Nothing is blocked", with a line on what would appear.
   - Long chains show six steps and "And 14 more further on".
   - On a phone the chain reads top to bottom with the same line and dots; in Arabic it runs down the right side.
5. **Craft.** The rail's dots sit on the first line of each step, and the line between them is the same grey as the hairlines. Red is kept for the root's dot and the overdue dates.

## Commitments, all (`commitments-list/`)

1. **Purpose.** Every commitment in one list, filtered to what the manager is looking for.
2. **Next step.** The filters: open, at risk, mine, kept. "At risk" is the one the Overview's "See all" opens (journey).
3. **Remove.** Nothing. The confidence label is on the far edge so the eye can run down it.
4. **Holds up.**
   - A filter that matches nothing says "Try another filter."
   - "No check-in yet" is said in words with a grey dot, never a blank.
   - Each reason is a sentence: "On the plan it finishes after it is due", "Less is done than the plan expects by now".
5. **Craft.** Each row has one line for the name, one for owner and date, and one for the reason. In dark appearance, "Likely" uses a white dot; only at risk and will miss carry a colour.

## Commitments, who waits on whom (`commitments-people/`)

1. **Purpose.** The people on the project and what links them: what each owns, who they wait on, and who waits on them.
2. **Next step.** None is required; it is for reading before a conversation. Each card's first line, "4 open commitments · 2 at risk", says where to look.
3. **Remove.** Nothing. A card holds a person's role, their counts, and two name lists.
4. **Holds up.**
   - People outside the team, such as Salma Rahman at the client and Rami Aoun at the hosting company, have cards, because they owe things too.
   - In Arabic a long list of English names wraps inside a name now and then, as text does; the order stays right.
   - No card has a score, a rank or a colour by person.
5. **Craft.** The cards flow in columns as the width allows, with the avatar, name and role in the same place on every card.

## Commitments, as a client representative (`commitments-party/`)

1. **Purpose.** For the client's director: what their side owes us, and what is owed to them.
2. **Next step.** The check-in on their own commitment: one tap on how sure they are, and the percent stepper beside it.
3. **Remove.** The chains, the people view and the filters are not there: they show the team's own work. Our side's confidence is held back from the client; the database returns only what involves their party.
4. **Holds up.**
   - Saying it is at risk is thanked, "Thank you for saying so early." (journey).
   - Kept and overdue are labelled in words.
   - In Arabic every line reads from the right, and "0%" keeps its sign after the number.
5. **Craft.** The two lists share one card style; the check-in sits under its commitment, not in a separate panel, so what is being rated is never in doubt.

## Meeting brief (`brief/`)

1. **Purpose.** One page to read before a meeting with the client, composed from the project as it is today.
2. **Next step.** The one difficult topic, first and in the Deputy card: the item, why it is hard, and a way to open it.
3. **Remove.** Nothing. The four sections are what they are waiting for, what you owe them, what they owe you, and open decisions; each says "Nothing at the moment." when empty, and a long section ends with a count of the rest.
4. **Holds up.**
   - While Deputy chooses, the card says so and the page checks every few seconds.
   - If the brief changes after Deputy chose, the card says "The brief has changed since Deputy chose." and offers "Choose again".
   - Without Deputy, a rule chooses and the page says so.
   - The hand-written note says the topic is test text.
   - The headings name the client ("What Qamar Health Cluster is waiting for"); for a team or sponsor meeting they are worded for that audience.
5. **Craft.** The eyebrow carries the meeting's day, the subtitle the day it was composed, so it is never mistaken for minutes. "Delete brief" is quiet and asks to confirm (journey).

## Prepare for a meeting (`brief-prepare/`)

1. **Purpose.** Ask for a brief: who the meeting is with, which organisation, and the day.
2. **Next step.** "Prepare the brief", the filled button. The client and the only client organisation are already chosen.
3. **Remove.** Nothing. The title is optional and says so.
4. **Holds up.**
   - The day field takes "2027-03-15" or "15 Mar 2027", and a date it cannot read is refused with an example.
   - When no organisation of the chosen kind exists, it says so instead of offering an empty choice.
   - On a phone the choices wrap (fixed in this review).
5. **Craft.** Both choices are chips of the same height, with the filled chip for the chosen one, so the sheet has one visual language.

## Task panel (`plan-task/`)

1. **Purpose.** One task: its status and progress, and now the commitment it is.
2. **Next step.** For the task's owner, the check-in inside the Commitment section; for the manager, reading who waits on it and what it holds up.
3. **Remove.** Nothing. The Commitment section comes after status and percent, where it does not push the task's own controls down.
4. **Holds up.** The section appears only for a task with someone assigned. A summary task has none.
5. **Craft.** The section heading uses the same size as Status, and the owner panel uses the same grey surface as other panels in the sheet.

## Task panel, commitment (`commitment-task/`)

1. **Purpose.** The commitment the task is: confidence, the due date and where it comes from, each owner's last check-in, who waits on it, who it is owed to, and its chain.
2. **Next step.** For the manager, "Owed to": choose the client for a milestone. For an owner, the check-in in their own panel.
3. **Remove.** Nothing. "Past its due date" is the only red line; the due line itself is ink (fixed in this review).
4. **Holds up.**
   - "Due 14 Feb 2027, the agreed date" says where the date came from: the contract, the baseline or the plan.
   - Each check-in says who recorded it when the manager recorded it for someone without an account.
   - The chain marks the current step with a grey fill, and every step opens its own commitment; the journey checks the chain lists the step that waits on this one.
   - On a phone it is the bottom sheet, scrolled to the section.
5. **Craft.** The chain uses the same rail as the Commitments page. The owner's panel keeps the avatar, name, last check-in and label in one row.

## My tasks, as the project manager (`tasks-mine/`)

1. **Purpose.** The manager's own work, headed by what matters now.
2. **Next step.** "Next": the commitment to finish first, here "Solution design accepted", past its due date. Below it, "How sure are you?" asks one tap per commitment.
3. **Remove.** Nothing. "Waiting on you" and "You wait on" are the two lists a person needs before a stand-up.
4. **Holds up.**
   - While it loads, a grey block holds its place, so the list below does not jump.
   - The commitments others wait on come first, marked "Others wait on this".
   - Without Deputy, each check-in has a percent stepper that starts at the current value.
5. **Craft.** The two lists sit side by side on a tablet and desktop and stack on a phone. Their names line up with the avatars.

## My tasks, as a team member (`tasks-team-member/`)

1. **Purpose.** Yousef Karim's own work, and the one minute it takes to update every commitment they own.
2. **Next step.** The Deputy draft on the solution design document: read it, then tap how sure you are to save it with the note. "Change" and "Set aside" are quieter.
3. **Remove.** Nothing. The draft says which comments it came from and that they do not say how much is done.
4. **Holds up.**
   - The journey taps every commitment in under a minute and reads back that each one carries the owner's word and that the drafted note is recorded as a draft.
   - The hand-written note marks the draft as test text.
   - In Arabic the draft reads from the right with English task names in place.
5. **Craft.** The draft has the Deputy edge and sits between the commitment's name and its confidence chips, so the tap that saves it is directly under what it saves.

## Workload (`tasks-workload/`)

1. **Purpose.** Each person's working days, week by week, against the days they can work; now with an early warning above the grid.
2. **Next step.** The warning names who has more work than days, and in which week: "Sami Odeh has 10 days of work in the week of 7 Mar 2027, with 5 available."
3. **Remove.** Nothing. The warning shows only the first such week for each person, not every week.
4. **Holds up.**
   - With nobody over, the box keeps its place with a green edge and says "No one has more work than working days in the next eight weeks."
   - A team member sees only their own warning.
   - In Arabic the sentence was rewritten to read naturally, not translated word for word.
5. **Craft.** The warning's red edge matches the red of the over-capacity cells below, so the box and the cells read as one signal.
