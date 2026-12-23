# The owner's second additions and the interface redesign (design note)

Status: **decided, 7 December 2026.** The owner answered the fourteen decisions in section 3 and gave the go-ahead the same day.

The owner sent two requests on 7 December 2026:

- **Eight additions.** A delivery approach (waterfall, agile or hybrid). An agile workflow. Almodeer leading the project's rhythm. A full task page. A project conversation. A knowledge repository with lessons learned. A project archive. A set of smaller additions. The instruction: check what already exists first, and extend it instead of building a second version.
- **A redesign of the interface that changes no feature.** It should feel designed by Apple, be simple enough to use without training, answer each screen's question first, show data as visuals rather than lists, and work on the phone first.

This note maps each request against what is built and designed. It names the decisions only the owner can take and says where each piece goes in the build order. The detailed design of each piece follows in its step's own note, as for steps 3a to 3e.

## 1. What already exists

The product today is Phases 0, 1a, 1b and 2, the Project plan and Tasks pages, step 3a and the 77 UX recommendations, merged and tested (`docs/status.md`). Steps 3b to 3e are designed and not built. The four spaces (Today, Plan, Run, Report) are designed for step 3b; today navigation is still a list of pages per role.

Of the 80 or so points in the request, about a quarter are built, a quarter are already designed for steps 3b to 3e or Phase 5, and half are new. In summary:

| Request | Built | Designed, not built | New |
|---|---|---|---|
| 1. Delivery approach | The project's approach field (plan-driven, agile, hybrid), changed by the project manager in Project settings | Designed for step 3f (`delivery-and-agile.md`): suggesting it from the contract when a project is created (UX-42, 3f-a); Mixed planning and the spaces changing with the approach (3f-a); converting a project from one approach to another (3f-b) | – |
| 2. Agile workflow | One-tap check-ins with confidence; the Board with lanes by person or phase; Workload for availability; client acceptance of milestones (3a); the spaces and the shared charts (3b) | Designed for step 3f (`delivery-and-agile.md`): backlog, stories, bugs, epics, sprints, releases, the board's columns and limits, the agile roles, stand-up, sprint review, retrospective and the sprint charts (3f-a); Kanban as continuous flow, with flow over time and item age (3f-b) | – |
| 3. Almodeer leads the rhythm | Contract dates with reminders and Coming up (3a); the Next step; stage readiness; work prepared when a page opens | Reports prepared before they are due (3c); review dates on risks and assumptions (3b); meeting briefs and minutes (3d, 3e); each space's opening sentence and three things (3b) | A general rhythm engine for sprints, phases, reports and deadlines; an inbox of prompts with snooze; drafted notice letters; a cadence set per project |
| 4. Task page | Title, notes, owner, due date, status, check-in, history, links of all four kinds, subtasks as outline rows, comments with mentions and files | Links to risks and decisions (3b); escalation from PM to sponsor (3c); issues with an owner (3b) | Priority, acceptance criteria, checklist, followers, replies and reactions, voice notes, ask for help, a named blocker, escalation from the team to the PM, internal review, a reason to reopen, file versions and preview |
| 5. Project conversation | Task comments with mentions and files, live updates, records linked to each other, search and the archive's index, and Deputy proposing from task comments: the pieces to reuse | Designed for step 3g (`conversation.md`), in two parts: the team channel with replies, files, pins, announcements, previews and search, and turning any message into a commitment, task, decision, risk or lesson linked back, with Deputy's proposals (3g-a); a shared channel with one client or vendor, direct messages, voice notes and reactions, each of which can be left out (3g-b) | – (the two-way Teams link stays with the Microsoft block, D4) |
| 6. Knowledge and lessons | The lessons register and lessons drafted when a risk happens, an issue is resolved or a decision plays out (3b); a retrospective note made a lesson with one tap (3f-a) | Designed for step 3h-b (`knowledge-and-archive.md`): lessons for the whole organisation, with cost or saving and tags, confidential ones kept in their project; lessons drafted when a contract date is missed, a slip is decided or a change request is signed; lessons offered to projects where they fit; the Library of guides, terms, contacts, client questions and template files; one search across a person's projects; "Ask" with sources (D5) | – |
| 7. Project archive | The Documents page (sources, outgoing, sent), document kinds and replaced versions, access by role and party; reports and their history (3c) | Designed for step 3h-a (`knowledge-and-archive.md`): Documents as one index of every file, a lifecycle (received, draft, approved, sent, signed, replaced), tags in place of folders, preview, scans stored and previewed (D2), the archive check, read-only archived projects, restoring, the archive export, keeping and deleting. Minutes join with step 3e, conversation files with step 3g; the closure package is Phase 5's closure pack, picked from the archive | – |
| 8. Also | Roles and permissions with a guest role; plan approvals with fingerprints; the schedule baseline; import from Excel and Microsoft Project; one search palette across tasks, commitments, plans, passages and people | Budget lines and change requests (3b); decisions and lessons in search (3b); the sponsor's short list (3c); the portfolio view (Phase 5) | Time logging (not needed, D1); one Today across all projects. Designed for step 3f: project creation with templates (UX-42, 3f-a), bug tracking as backlog items (3f-a), Jira import (3f-b) |

## 2. How each addition fits what is built

The rule throughout: one record, one page, extended. Nothing gets a second version.

- **Delivery approach.** The existing `project.approach` field stays the single source. The words change to plain ones (decision D10), with Continuous flow added for agile work with no sprints, and the setting is called "How the work runs" «طريقة العمل» (`prd.md` E46). The contract reading suggests one once the contract is read, with at most two sentences of why, and the project manager chooses, at creation or later (UX-42's creation flow, built in step 3f-a; `delivery-and-agile.md` section 4).
- **Agile.** Stories, bugs and epics are rows of the same plan as tasks, with a kind, so the Schedule, Board, check-ins, links, history, comments and commitments all work on them unchanged. A sprint is a time box over those rows, and an item in a sprint takes its sprint's dates; a release groups items, set on each item as a fix version is, and points to a contract milestone. Hybrid (Mixed) is the same plan: phases and contract milestones on the outside, with sprints inside the phases marked for them, each such phase a block of its planned sprints in the Schedule. Converting a project is then a change of view and kind, never a copy: tasks become backlog items, phases become blocks of sprints or epics, and the reverse, with nothing deleted (step 3f-b). `delivery-and-agile.md` designs it (`prd.md` E47, E59).
- **The rhythm.** One engine generalises what 3a built for contract dates (a rule, an occurrence, a reminder window, prepared work). Every repeating moment is a rule: a sprint, a phase gate, a report day, a notice period, a meeting, a risk's review date. Each occurrence gives a countdown, a readiness check against where things should be by now, a warning with options, a prepared next step and a closing record. The "now and next" strip in every space reads from the same engine. Step 3b was designed and built without the engine, so step 3f computes a sprint's moments from the sprint's own rows, in the engine's shape, for the engine to take over when it is built (`delivery-and-agile.md` section 11).
- **Task page.** The task sheet that every page already opens becomes a full page on the phone and keeps its panel on desktop. New fields are added to `plan_task` and its side tables. "Blocked" and "escalate" create issues in the 3b register, so a blocked task and an escalation are each one issue with an owner, not a second tracking system.
- **Conversation.** Messages are new tables. The team channel is read by the managers and the team members of our organisation, as stand-up answers are: never by a guest, and not by the sponsor (`prd.md` E147, section 2.8). Turning a message into a task, commitment, decision, risk or lesson makes the record with the code its own page uses, linked both ways through step 3b's links between records, and the link shows only to those who read both. Deputy proposes commitments and decisions, and a person confirms each one. *Changed from the first plan:* the proposals wait beside their message in a table of their own rather than in step 3b's proposal flow, because that flow holds changes to register rows, and a commitment or a decision has no draft there. Designed in `conversation.md`, which also says what is deliberately smaller than a chat product and how nobody is watched (E146, E152).
- **Knowledge.** The 3b lessons register gains cost or saving, tags and an organisation scope. How-to notes, glossary, contacts, recurring client questions and templates are kinds in the same repository. A lesson marked confidential stays in its project. Designed in `knowledge-and-archive.md` (step 3h-b): the organisation reads the same lesson rows through one function that leaves out their people, and the other kinds are the Library, in Knowledge, outside projects; project and report templates stay in Organisation → Templates.
- **Archive.** The Documents page becomes the archive: one index over source documents, plan versions, outgoing documents, reports, minutes and every file on a task or in a project channel of the conversation (never one in a direct message, `prd.md` E161), each with one status lifecycle (draft, approved, sent, signed, replaced). The closure package is assembled from it in Phase 5's closure pack. Designed in `knowledge-and-archive.md` (step 3h-a), which adds "received" for documents that came in, uses tags rather than folders, and makes an archived project read-only at the database.
- **Also.** Budget lines and change requests are 3b's; the baseline compare extends the existing schedule baseline to scope and budget. Jira import joins the existing import preview, apply and undo. One Today across projects is the Today space reading every project the person is on. The portfolio list reuses the sponsor's worst-first list (3c).

## 3. Decisions for the owner

Each item conflicts with an earlier owner decision or a rule of the brief, or needs the owner's choice. Each had a recommendation; the owner's answers of 7 December 2026 follow the table.

| # | Question | Why it needs the owner | Recommendation |
|---|---|---|---|
| D1 | Time logging | E8: no per-person timesheets; costs by role or line, never by person (`prd.md` §2.2) | Allow it, optional per project. A person logs time against a task; managers see totals by task, phase and role, never one person's hours; each person sees their own. It feeds the budget and forecast. E8 is reworded to "no per-person timesheet screens" |
| D2 | Searching inside scans | Owner decision 18: no OCR; scans are refused (`prd.md` §2.1) | Keep no OCR for facts. Allow scans in the archive and on tasks as stored files with preview, found by name, tags and a typed description. Offer text recognition for search only (never facts) later, after an evaluation like the speech one |
| D3 | A shared channel with a client or vendor | Principle 2: nothing reaches a client without explicit approval (`prd.md` §4) | Allowed when the project manager opens it. Only the project manager and co-manager post there; anyone else's message is a draft the project manager approves |
| D4 | Two-way link with a Teams channel | E3: chat integrations are Phase 5 (`prd.md` §9) | Phase 5, with the customer's Microsoft 365 consent. Until then each channel has an "Open in Teams" link |
| D5 | Questions answered in plain words, across knowledge and the archive | A memory chat was rejected because its answers could not be checked (`living-plans.md` §11) | Allow "Ask" that answers only from passages and records it can cite, shows every source, and says "not found" when nothing supports an answer. No open chat box |
| D6 | Stand-up reminders and who has answered | Principle 5: no ranking or shaming of people (`prd.md` §4) | A reminder goes privately to the person. The team lead's summary shows the answers, stuck first, and only a count of answers still to come, never a list of names |
| D7 | Closing the loop automatically | Deputy only suggests until its authority setting arrives in Phase 5 (`prd.md` §6) | Every step is prepared and done with one tap by a person: retrospective actions to commitments, unfinished stories back to the backlog, the next sprint's scope |
| D8 | Reminders and notifications | No email until Phase 5; push needs the store apps (`architecture.md` §8.6) | An in-app inbox now, push with the store apps, email in Phase 5 |
| D9 | Voice notes and spoken stand-ups | No speech service until 3e's evaluation has a result; recording consent (E17) | Voice notes as recordings now, with a consent notice. Spoken stand-ups and transcripts after the 3e evaluation |
| D10 | Words | No jargon in the interface (`prd.md` §5); E21 chose "Commitments" | Interface words: "Step by step" (waterfall), "Sprints" (agile), "Mixed" (hybrid). "Stuck" for impediment. Roles: "Product owner", "Team lead", "Team". Keep "Commitments", which the owner's text calls promises |
| D11 | A client as product owner, or the client accepting stories | Client and vendor representatives never see the plan (`prd.md` §3.2) | The product owner is on our side. The client accepts at milestone or release level through 3a's acceptance, which the client already sees |
| D12 | The sponsor's view under agile | The status rule reads the Schedule (E9, E25) | The sponsor's screen stays the same. For agile work, progress comes from the release's done points against time, mapped to the same rings and the same finish date |
| D13 | One accent colour, and real glass | Native glass needs the store apps; the brand's accent is orange, which the design system reserves for Deputy | The web keeps today's glass, and the iPhone app uses the system glass when the store gate is built. The accent: see the correction below |
| D14 | Direct messages | People prompts are private by database rule (`prd.md` §3.3) | Direct messages are readable by their two people only, enforced by the database and tested; no administrator reads them |

**The owner's answers (7 December 2026).** Ten recommendations are approved as written (D2, D4 to D10, D12, D14). Three are decided differently, and one (D13) needs a correction:

- **D1, time logging: not needed.** Almodeer logs no time. E8 stands unchanged: no per-person timesheets, and costs by role or line.
- **D3, a shared channel with a client or vendor: anyone on the project may post there if the project manager allows it.** The project manager opens the channel and chooses who on our side may post in it: only the managers, or everyone on the project. The project manager's permission is the approval that principle 2 asks for, given once for the channel rather than per message. Guests still never see the team channel.
- **D13, correction.** The recommendation the owner approved named #C42532 as the brand colour. That was wrong: #C42532 is the darker red for red text on light grounds (`design-system.md` section 3.3), which the owner approved on its own on 7 December 2026. The brand's own accent is Almodeer orange, #FF5F1A (`brand/tokens.css`). Making it the single accent, for the one main action and the current place, means Deputy is no longer the only orange thing on screen (design-system principle 4), so Deputy would be told apart by its stone mark and its name. The owner gave the go-ahead the same day and left this choice to engineering: orange is the single accent, and Deputy is told apart by its stone mark and its name.
- **D11, the client in agile work: the project manager chooses, per project, whether there is a client in it.** With a client, the client's representative can be the product owner and accept stories and releases, and sees the backlog items shared with their party, as with every other shared item. Without one, the product owner is on our side and the client accepts at milestone or release level through step 3a's acceptance. Section 3.2 of `prd.md` gains this exception, as step 3f designs it: the project manager alone shares items with the party, by item, epic or release; a client's product owner orders the shared items, accepts or returns them, and asks for new work as a client request through the scope guard; a release is accepted through step 3a (`prd.md` E53 and E56; `delivery-and-agile.md` section 13).

## 4. Where each piece goes

The order respects two rules: step 3a's gate comes first (28 review points, `docs/status.md`), and nothing is built twice, which means the redesign comes before new screens. Otherwise every new screen would be built in today's look and rebuilt after.

| Order | Step | What it holds |
|---|---|---|
| 1 | **3a gate** | The 28 review points, then the gate |
| 2 | **R. Redesign** (no feature change) | The design foundations in section 5, then every existing screen redesigned against its question; the shared charts (`packages/charts`), brought forward from 3c; the phone shell with the spaces' tab bar |
| 3 | **3b. Spaces and registers**, extended | As designed, plus: the task page (section 2), the rhythm engine's core and the inbox, "now and next" in every space, review dates on risks and assumptions, lessons with cost, tags and organisation scope, budget lines, and one Today across a person's projects |
| 4 | **3c. Reports and the sponsor**, extended | As designed, plus the weekly report prepared the day before, and the portfolio list worst first for anyone who sees several projects |
| 5 | **3d. Meetings** and **3e. Minutes** | As designed, plus follow-ups prepared after the minutes |
| 6 | **3f. Delivery approach and agile** (new; built next by the owner's order of 13 December 2026, `prd.md` section 2.5) | Designed in `delivery-and-agile.md`, in two parts (`prd.md` E41). **3f-a:** project creation with templates and the suggested approach, and the Organisation area (UX-42, brought forward); Mixed (hybrid); backlog, stories, bugs and epics; sprints and releases tied to milestones; the board's columns and limits; stand-up, sprint review and retrospective as records, with no meetings; the sprint burndown, velocity and release progress; the client in agile work (D11); the Scrum moments of the rhythm. **3f-b:** Kanban as continuous flow, with flow over time and item age; converting between approaches; Jira import |
| 7 | **3g. Conversation** (new) | Designed in `conversation.md`, in two parts (`prd.md` E145). **3g-a,** useful alone: the team channel, replies, files, pins, announcements, previews, search, words said elsewhere, turning messages into records, Deputy's proposals. **3g-b,** which can be left out piece by piece: shared channels with a client or vendor (D3), direct messages (D14), voice notes (D9) and reactions. Engineering recommends 3g-a and the shared channels, and asks the owner whether voice notes should wait for step 3e, which would change D9 (`prd.md` section 2.8) |
| 8 | **3h. Knowledge and archive** (new; built after step 3f by the owner's order of 13 December 2026) | Designed in `knowledge-and-archive.md`, in two parts (`prd.md` E63). **3h-a:** the archive with its lifecycle, tags and preview, scans stored and previewed, the archive check, read-only archived projects, restoring, the export, keeping and deleting, and one search across a person's projects. **3h-b:** the organisation's lessons and the Library (how-to notes as guides, glossary terms, contacts, recurring client questions, template files), lessons offered to projects, "Ask" with sources (D5) |
| 9 | **Phase 4. Foresight** | Unchanged |
| 10 | **Phase 5. Closure and scale** | As designed, plus the closure package from the archive, the Teams channel link (D4), email and push for the inbox (D8) |

Each step keeps the gate every phase has had: all tests passing, the screenshot matrix, an independent review, the demo end to end, and a plain report in `docs/status.md`.

**The order since 13 December 2026.** The owner moved meetings, minutes and Teams to the end (`prd.md` section 2.5). Steps 3a, R, 3b and 3c are built; the order from here is 3f (3f-a, then 3f-b), 3h, Phase 4, Phase 5's project-management parts, 3g, and last 3d and 3e with the rest of the Microsoft 365 work. The table above keeps its first numbering so earlier documents' references still hold. Step 3b was built without most of the extras this table gave it (the task page's new fields, the rhythm engine's core and the inbox, "now and next", lessons with cost and tags, one Today across projects; the redesign made the task a full page on the phone); none of them is in step 3f, which computes the sprint moments it needs on its own (`delivery-and-agile.md` section 11).

## 5. The redesign

The aim: each screen answers one question, with one visual and one sentence, one main action within thumb reach, in English and Arabic, light and dark, on the phone first. The redesign keeps every feature and every word that the glossary and the 77 recommendations settled.

### 5.1 What stays and what changes

- **Stays:** the tokens, the floating glass navigation, the Deputy panel, the display type, the status colours and their words, right to left, the reduced-motion rules and the accessibility checks (`docs/design-system.md`).
- **Changes:** each screen leads with its answer as a visual; lists move one tap deeper; motion becomes spring-based and spatial; navigation becomes the four spaces on a glass tab bar on the phone and a glass rail on wider screens.

### 5.2 One question per screen

| Screen | The question | First thing shown | Main visual | One tap deeper |
|---|---|---|---|---|
| Today | What should I do today? | The few things that need me, each with one button | A stack of action cards with a ring of how many remain | The full list |
| Status | Where do we stand? | Done, moving, stuck | Three counts as a bar, tappable | The tasks behind each |
| On track | Are we on track? | One answer and the likely finish date | The milestone track: done, now, upcoming, with the contract date | The forecast's basis |
| People | Who needs me? | Only the people who need attention, larger and first | Avatars with a workload ring | Everyone, and Workload |
| Next | What is coming next? | The next event or deadline | Blocks of time in the day or week | Coming up |
| Tasks | Who does what? | My cards for today | Cards on a board or timeline with avatar and due date | The table |
| Risks | What could hurt us? | The few that matter most | Dots on a likelihood and impact map | The register |
| Budget | Are we spending as planned? | Spent against done, one sentence | Two bars or lines | The budget lines |
| Health | Is the project healthy? | One sentence | One ring per area | Each area's facts |
| Documents | Where is that file? | Recent and waiting | A grid of thumbnails | The archive's table |
| Who waits | Who waits on whom? | The chain that holds the most up | Chains of connected avatars | Holding others up |
| Sprint (3f) | Will the sprint land? | Time left, the goal, the items' state | The burndown against the ideal line | The board |

Full tables (the responsibility matrix, the registers) stay available, always one tap behind a visual and never the first thing shown.

### 5.3 The rules every screen follows

- **Simplicity.** One question, one visual, one sentence, one main action. Anything not needed for the answer moves deeper or goes.
- **Words.** Plain words, as section 3 D10 and `prd.md` §5. "Stuck", not "impediment".
- **Reach.** Anything in two taps from the space it belongs to. On the phone, the main action sits in the lower third, within thumb reach, on both sides for right to left.
- **Grid.** A 4-point base and an 8-point rhythm. Every element aligns to the grid; spacing comes only from the scale in the tokens.
- **Shape.** Continuous (squircle) corners at the radii of the tokens, the same radius for the same kind of element everywhere.
- **Type.** The current faces and scale (`design-system.md` §4.1): the system font for Latin text, provided by each platform and never shipped by the app; Inter for display text; IBM Plex Sans Arabic for Arabic, bundled.
- **Colour.** Neutrals for content, the two attention colours with their words, and one accent for the one main action and the current place: Almodeer orange (D13). Deputy is told apart by its stone mark and its name, not by colour alone.
- **Glass.** Navigation and controls float above the content as glass: the tab bar, toolbars, sheets, floating buttons and Deputy. Content underneath stays solid and readable. Glass never sits behind body text.
- **Shadows.** Three elevation levels, soft and layered, used only to show that something sits above something else.
- **Motion.** Springs, not fixed curves. Things move from where they came from to where they go: a card opens into its page, a ring fills, a marker slides along its track, a sheet rises from its button. Reduced motion replaces movement with a short fade.
- **Phone first.** Every flow is designed for the phone, then given more room on tablet and desktop, never shrunk from desktop.
- **Speed.** Visuals draw from data already on the device, and the network fills in after; no screen waits on a spinner when it has something true to show.
- **Both languages, both appearances.** Each visual mirrors for right to left (time runs right to left in Arabic); light and dark use the same tokens.

### 5.4 Limits

- Real system glass exists only in the native iPhone and iPad app, which needs the store gate and the owner's Apple accounts. The web shows the current glass made with the browser's blur.
- No Apple icons, artwork, wallpapers or trademarks are copied; the icons stay Phosphor.
- The brand mark is used as given and never redrawn.
- "The most beautiful tool anyone has used" is the aim. The tests can check alignment, contrast, touch size, motion settings and both languages; beauty is judged by the owner on the screenshots of each screen.

## 6. Honest limits

- This is a large body of work: the redesign and steps 3f to 3h roughly double what remains of Phase 3. Each step is gated, so the owner sees and can redirect each one.
- Voice, Teams and email depend on outside services and the customer's consent (D4, D8, D9).
- The owner's answers fix the scope: no time logging; scans are stored and previewed, not read; a shared channel's posting is the project manager's choice; the client's part in agile work is chosen per project.
