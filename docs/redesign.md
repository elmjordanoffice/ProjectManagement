# The interface redesign (design note)

Status: **approved to build, 7 December 2026.** The owner asked for the redesign on 7 December 2026 and gave the go-ahead the same day. It changes no feature. Its aims and rules are in `docs/second-additions.md` section 5; this note says what changes in the product, in what order, and how the result is checked.

Most of what the owner asks for is already designed in `docs/design-system.md`. That covers the elevation levels (section 6.1), glass (6.2), spring motion (7), the four spaces with the phone tab bar (8) and the rules for showing data with their visuals (14). The redesign builds those, brings the spaces forward from step 3b, and adds the owner's new rules: one accent colour, an answer first on every screen, and visuals rather than lists, on the phone first.

## 1. What changes in the design system

| Area | Today | After the redesign |
|---|---|---|
| Accent (decision D13) | Primary actions are ink pills; orange marks Deputy alone (principle 4) | Almodeer orange #FF5F1A is the one accent: the main action's fill and the marker of the current place (the current space and tab; a segmented control stays neutral, its chosen segment raised). Labels on orange are ink: #1D1D1F on #FF5F1A measures 5.53:1, which passes AA, while white measures 3.04:1, which fails. Deputy is told apart by its stone mark and its name, and keeps its glow edge, which nothing else carries |
| Corners | Rounded corners at the token radii | The same radii, drawn continuous (squircle) where the platform can: `borderCurve: 'continuous'`, which React Native draws on iOS only; on Android and the web, the rounded corner stays |
| Elevation | Five levels (6.1) | Unchanged, applied strictly: content on level 0 or 1, controls that float on glass at level 2 or 3, and no shadow anywhere else |
| Motion | Springs and the reveal (7) | Unchanged, plus three moves the owner names: a card opens into its page (the page grows from the card's place), a ring fills from its last value, and a marker slides along its track. Each falls back to a 150 ms cross-fade under reduced motion |
| Navigation | A list of pages per role (8.5, "until step 3b") | The four spaces (8.1 to 8.3), built in the redesign rather than in step 3b: phone tab bar, tablet rail, desktop sidebar, every page within two taps. On the phone, the phone's own conventions (section 4). The registers and other new pages of step 3b come with step 3b |
| Screens | Lists and tables first on several pages | Each page opens with its sentence and one visual (14.1). Lists and tables move one tap deeper |

Principle 4 becomes: **"Orange is the one accent."** It marks the one main action and where you are. Deputy's orange stone, its name and its glow edge make Deputy itself recognisable.

## 2. The visuals

The visuals come from section 14.4, drawn by one shared set of components (14.6, `packages/charts`) so that every screen, Word export and slide uses the same drawing. The redesign builds those whose data exists today. Those that need step 3b's registers or step 3c's forecast are built with their step.

| Visual | Answers | Built in the redesign | With its step |
|---|---|---|---|
| Today ring and the stack of action cards | What should I do today? | Yes | |
| Work bar: done, on track, late, at risk | What is the status? | Yes, from the commitments | |
| Milestone track: done, now, upcoming, with the contract date | Are we on track? | Yes, from the Schedule and contract dates | The finish forecast, 3c |
| People: avatars with a workload ring, attention first and larger | Who needs me? | Yes, from Workload and the people prompts | |
| Time blocks for the day or week | What is coming next? | Yes, for contract dates and meeting briefs | Meetings, 3d |
| Cards on a board or timeline, with avatar and due date | Who does what? | Yes, Tasks and the Board | |
| Chains of connected avatars | Who waits on whom? | Yes, from Holding others up | |
| Lifecycle track | Where are we in the project? | Yes, Stages | |
| Thumbnail grid | Where is that file? | Yes, Documents | The archive, 3h |
| Risk map: dots by likelihood and impact | What could hurt us? | Yes, from the plan set's approved risk register, on Today's "Risks and issues" under "Show more", its title naming the risk the register rates highest | The registers, 3b |
| Health rings, one per area | Is the project healthy? | | 3c |
| Spent against done | Are we spending as planned? | | Budget, 3b |
| Burndown, burnup, velocity, flow | Will the sprint land? | | Agile, 3f |

Every visual can be tapped to open the detail behind it, has an accessible name that states its answer, mirrors in Arabic, and passes the contrast tests in light and dark (14.5).

## 3. Screen by screen

The table in `docs/second-additions.md` section 5.2 names each screen's question, the first thing shown, its visual and what sits one tap deeper. The redesign applies it to the screens that exist today:

- **Today** (now the Overview): the sentence, the Today ring and the stack of action cards, each with one button. Under them, the work bar, the milestone track, the people who need me and the next thing coming. Prepared work and the project at a glance are under "Show more" (8.1).
- **Plan**: the milestone track first. The Schedule's grid and timeline, Commitments' "What we committed to", Charter and plans, Documents and Team are its sub-pages.
- **Run**: the work bar first. Tasks, how each commitment is going and Workload are its sub-pages.
- **Report**: the lifecycle track and the stage's readiness first (until step 3c brings its home).
- **Tasks**: My tasks as cards (avatar, due date, confidence), the Board as columns of cards, All tasks one tap deeper as the table.
- **Commitments**: Holding others up as avatar chains; the list one tap deeper.
- **Team**: avatars by party, with workload rings for our side; the people table one tap deeper.
- **Documents**: a thumbnail grid of the files, the reading's state on the contract's thumbnail; the list one tap deeper.
- **Stages**: the lifecycle track with the current stage's readiness ring.
- **The task page**: a full page on the phone (a sheet that opens to full height), the panel on wider screens; its header shows status, owner's avatar, due date and confidence.

## 4. Made for the phone

The owner's first look at the phone (7 December 2026): "it looks like a web app scaled for a phone, not made for a phone." So on the phone Almodeer follows the phone's own conventions, Apple's iOS first, since the brand direction is Apple's, without copying any of Apple's icons or artwork. Android and a phone browser get the same layout. These rules replace the floating orange button and the sub-page row of `docs/design-system.md` sections 8.1 and 8.3 on the phone; tablet and desktop keep the sidebar, the rail and the sub-page row.

1. **No web header.** There is no bar of project switcher, search and account at the top of every screen. Each screen has a navigation bar: a large title at the top of the scroll, which shrinks into a small centred title on a thin glass bar as the person scrolls. A deeper page has a back button at the leading edge: a chevron and the previous screen's name ("‹ Plan"), mirrored in Arabic. Buttons in the bar are icons, 44 × 44 points, tinted orange: "+" for the page's main action, search on a space's home. The project's name, with its switcher, sits on Today above the large title, as built; the account is a button in Today's bar.
2. **A tab bar like the phone's.** The four spaces are tabs, an icon over its name. The chosen tab's icon and name are orange; the others are muted ink. Nothing fills behind the chosen tab. The bar is glass and floats above the bottom edge. Deputy is a round glass button of the bar's height beside it, at the trailing end, as the phone places its own separate search button; it is mirrored to the leading end in Arabic. A badge is a small red count on the icon. Tab labels are chrome, at the phone's own tab-label size: 11 points in Latin, as iOS sets them, and 12 in Arabic with the caption's taller line, so the script's marks are not cut; the 13-point floor of rule 4 is for content.
3. **Pages are a list to drill into.** A space's home gives its answer first, then its pages as an inset grouped list: a leading icon, the page's name, a count where something waits, and a chevron. A tap pushes the page, with the back button. Inside a page, a segmented control switches between two or three views of the same things, neutral, the chosen segment raised; more views are a menu in the bar. No row of chips that scrolls off the screen.
4. **Content as the phone shows it.** Under the large title there is no eyebrow line and no description paragraph; a short subtitle only when it carries a fact. Lists are inset grouped: rounded groups on the grouped background, hairline separators inset from the leading edge, rows at least 44 points high with a leading avatar or icon, a title and one second line, and a value or chevron at the trailing end. Never a card inside a card. Body text is 17 points in Latin and 18 in Arabic, second lines 15, and 13 only for small facts such as a date.
5. **The main action in the bar.** A page's main action is the "+" or a named button in its bar. A full-width button at the foot is for sheets and forms only. Nothing floats over the content.
6. **Orange is a tint, used sparingly**: the chosen tab, the buttons in the bar and the one main button. On the bars it is drawn in `accentInk`, the nearest orange that passes 4.5:1 over their glass with any card beneath; that shade is put to the owner (`docs/status.md`).
7. **Touch, not pointer.** Sheets rise from the foot with a grabber and stop at their heights. A row's "…" menu opens an action sheet. No keyboard hints ("Ctrl K") and no hover states on a touch screen. Touch targets are at least 44 points.

A page's sentence and visual fit on the first phone screen, 390 × 844, in both languages.

## 5. Order of work

1. **R1, foundations.** Tokens (the accent, continuous corners), the motion presets for the three named moves, the shared visual components with unit tests, and contrast tests for orange.
2. **R2, the spaces.** The phone tab bar, the tablet rail, the desktop sidebar and the sub-page row; the routes keep working, so links and journeys still reach every page.
3. **R3, the screens.** Each screen in section 3, phone first.
4. **The gate.** All unit, database, journey and accessibility tests; the screenshot matrix (390 × 844, 820 × 1180 and 1440 × 900, English and Arabic, light and dark); the visual baselines made again after each difference is looked at; one independent review; and the report in `docs/status.md`.

## 6. Limits

- Real system glass waits on the native iPhone app (store gate); continuous corners show on iOS only, until Android and the browsers draw them.
- The visuals that need data not yet built (health, budget, forecast, agile) come with their steps, as the table in section 2 says.
- A card opening into its page (section 1) comes with the native app. On the web the router keeps no card under the page it opens, and a page lays itself out in steps as its data arrives, so the page would grow from a skeleton and stretch its text on the way. The ring filling from its last value and the marker sliding along its track are built.
- Beauty is judged by the owner on the screenshots. The tests check alignment to the grid, contrast, touch size, motion settings and both languages.
