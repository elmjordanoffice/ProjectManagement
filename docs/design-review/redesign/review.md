# The interface redesign: screen review

7 December 2026. Eighteen screens, each at three sizes: phone (390 × 844), tablet (820 × 1180) and desktop (1440 × 900), in English and Arabic, light and dark, giving 216 images in `after/`. The screens as they were before the redesign are in the earlier reviews: `../phase-3a/after/`, `../ux-consultant/` and `../phase-2/`.

The redesign changes no feature (`docs/redesign.md`). Every page, action and permission is the same for every role; what changed is how each screen answers its question and how the app moves between them. Deputy's text on these screens is hand-written test text, as for the earlier steps. The test server pins the demo's today to 10 March 2027; the project, its parties and its figures are fictional.

## What was checked

- **Navigation by role.** The set of pages each role reaches is the same before and after, for all eight roles; every page is within two taps on the phone, and every old link still opens its page (unit tests in `apps/app/src/shell/navOrder.test.ts` and the role journeys).
- **Privacy.** The project manager's people prompts are theirs alone, in the app as well as on the server; workload rings appear only where the viewer may see that person's workload; client and vendor representatives see no plan, readiness or contract dates.
- **Numbers.** Each visual's sentence and drawing come from the same figures, and tapping a part opens exactly what it counts: Today's badge, ring and sentence agree, and each part of the work bar opens a list of the same length (unit tests and journeys).
- **Axe** on every redesigned screen in both languages and appearances, including the phone's Today, the space homes, the filter sheet and the bar's views menu.
- **Tests.** Every type check and lint rule passes; all 1,766 unit, database and server tests pass; in the browser, 421 of the 422 journeys and accessibility checks passed in the final full run, and the one that did not (a contrast check on a phone screen, caught while a card was changing) passed all 12 times when run again; the 216 screenshots are taken; and the 21 visual baselines are made again from the redesigned screens, each new one looked at beside the old, and match on a second run.

## The independent review

One independent review of the whole redesign raised 29 points, after reading the code and the screenshots against the spec and the product rules. It found no page or action lost for any role and nothing shown to a role that must not see it. Every point was checked against the code: 24 are fixed in the product, each with a test where one could catch it, and 5 judgement calls are settled by writing down what was built (the Today ring's size, the project switcher above Today's title, a space home's visual title as its sentence, the sponsor's Today, and "What we committed to" staying in Run until step 3b). The ones that mattered most:

- **Arabic sentences that begin with an English task name** were laid out left to right ("«Solution design accepted» من مسؤوليتك…" with the name at the far left). Only text people typed now takes its direction from its first letter; sentences the app writes run right to left, with names isolated inside them.
- **Two numbers for one thing.** Today's badge counted the items (44) while the screen said "4 things need you today". Both now come from one list. The status line under Today said "8 commitments at risk" beside a work bar saying "6 late, 2 at risk"; it now uses the bar's words and numbers.
- **A tap that opened the wrong list.** Each part of the work bar now opens the commitments it counted, and no others.
- **One word for two things.** In Arabic, the Run space and the Delivering stage were both «التنفيذ»; the stage is now «التسليم», as decision E23 says.
- **Facts lost on the phone.** Hiding every line under a large title also hid facts: a brief's meeting date, when a document was sent, a request's number, the plans approved. They are back, as one line under the title.
- **Order for keyboards and screen readers.** The phone's bar came after the page; it now comes first, as a landmark.
- **Orange.** Chosen chips and the chosen view are neutral and raised, as the phone's own controls are, so orange marks only the main action and where you are.
- **A missing row.** Opening Today composes a payment request while the page's first answer is still on its way, and the request did not show until a reload. A refresh now cancels the stale answer and asks again.
- **Smaller points**: one back button on deeper phone pages, not two; each document's thumbnail counts its own facts; "1 of 12 is stuck" agrees in both languages; tags read aloud on the phone's Team list; gender-neutral Arabic («بانتظارك»); one Arabic word for "due"; no unused code (the ring now fills from its last value, and the risk map draws the register's rated risks).

## Found at the gate

The final runs found two more faults, both fixed with a test:

- **"People to talk to" could be missing from Today.** The navigation's badge reads the project manager's prompts as the app opens, before Today records the new ones; when nothing new was recorded, that earlier empty answer stayed for half a minute. Today now reads the prompts again after every refresh.
- **A task named a different task it waits for on each visit.** When a task waits for several, they came in no fixed order, so a card read "Waiting for Migrate data…" once and "Waiting for Production…" the next time. They now come in the plan's own order.

## Screen by screen

Each screen was looked at in its twelve versions (three sizes, two languages, two appearances). What each shows first now:

1. **Sign in** (`after/sign-in`): unchanged in what it asks; the main button is orange with an ink label.
2. **Today** (`after/overview`): the ring of the things that need the project manager today, with "4 things need you today.", then the next step as the first card with the one orange button, then the cards waiting for a decision, three shown and "Show N more". On the phone the large title "Today" shrinks into the bar as the page scrolls; the project's name sits above it.
3. **Today for the co-manager** (`after/overview-co-manager`): the same, without the project manager's private people prompts.
4. **Plan's home** (`after/space-plan`): the milestone track, titled with its answer ("Go-live is planned 9 days before its contract date."), then Plan's pages as a list to tap into.
5. **Run's home** (`after/space-run`): the work bar, titled with its answer, then Run's pages. Each part of the bar opens the commitments it counts.
6. **Project plan** (`after/plan`): the schedule; on the phone and tablet, the outline at today with the bar's Today and Add task.
7. **A task** (`after/plan-task`): on the phone a full page, on wider screens the panel; its header says the task's state, due date and confidence first, then its owners.
8. **My tasks** (`after/tasks-mine`): the person's tasks as cards, owner, due date and confidence on each, late first.
9. **The board** (`after/tasks-board`): columns of the same cards; on the phone one column at a time.
10. **All tasks** (`after/tasks-all`): the table, one tap behind the cards; on the phone the filters open as a sheet from the bar.
11. **Commitments** (`after/commitments`): the chain that holds the most up, with its sentence, names quoted; late links in red.
12. **The commitments list** (`after/commitments-list`): one tap deeper, with its filters.
13. **Team** (`after/team`): "11 people in 3 parties.", then avatars by party, a workload ring for our side where the reader may see it; the people as a grouped list on the phone, a table behind "Show as a list" wider.
14. **Documents** (`after/documents`): a grid of thumbnails, each with its own state and its own count of facts; Deputy's reading under it.
15. **Stages** (`after/stages`): the lifecycle track with each stage's readiness, the band for keeping on course, then the current stage's readiness list.
16. **Charter and plans** (`after/plans`): the plans with their state; on the phone "N of 7 approved" under the title.
17. **Deputy** (`after/deputy`): Deputy's panel, from the round button beside the tab bar on the phone, the sidebar wider.
18. **Search** (`after/palette`): the spaces first, then each page with its space beside it.

In Arabic every screen reads right to left: the tab bar, the back button, the chevrons and every visual mirror, sentences the app writes run right to left with English names isolated inside them, and in dark mode every stone and the orange keep their contrast.

## Honest limits

- Real system glass, continuous corners and the native tab bar come with the native iPhone app (store gate); the web draws glass and rounded corners. The move "a card opens into its page" comes with the native app too: on the web there is nothing under the new page to grow from.
- Visuals that need data not yet built come with their steps: health rings and the finish forecast (3c), budget (3b), sprint charts (3f), the archive (3h). On the demo, "next thing coming" is often empty until meetings arrive in step 3d, and the risk map appears only once the risk register is approved with rated risks.
- On tablet and desktop a space still opens on its first page; the homes are drawn and reachable, and pointing the sidebar at them comes with step 3b.
