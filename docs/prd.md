# Almodeer: product requirements

Version 1, 5 December 2026. Version 2, 6 December 2026, adds the owner's six additions to the brief (the four spaces, meetings anyone can propose, minutes from meetings, the project registers, the sponsor view and the reporting tool) and their rule for showing data. Owner decisions are recorded in section 2.1, and the engineering decisions made under the owner's delegation of 6 December in section 2.2. Anything else decided by engineering is marked as such and listed in `docs/status.md`. On 7 December 2026 version 2 was brought into line with the design documents written for the additions: section 2.2 records the four decisions that changed or were corrected and the decisions added under the same delegation, and sections 3, 5 and 7 follow them.

## 1. The product in one paragraph

Almodeer is the one tool a project manager needs from the day they are handed a contract to the day the project closes. The unit of work is a **promise**: who owes what to whom, by when, how confident they are, and where it came from. The PM uploads the contract; Almodeer reads it, points at the exact clause behind every fact, asks only what it cannot know, and drafts the plan set, then challenges that plan like a second opinion. A discreet assistant called **Deputy** prepares drafts, watches promises and deadlines, and mostly coaches. It gives options, consequences and reasons. It never decides, never speaks for the PM, and nothing leaves the product without approval. The test for every feature: does the PM come out of it more capable, or more dependent? We build only the first kind.

## 2. Decisions

### 2.1 Owner decisions (5 December 2026)

| # | Question | Decision |
|---|---|---|
| 1 | Assistant name | **Deputy** (Arabic: «النائب»). Almodeer is the product. |
| 2 | Who gets accounts | **Everyone**: PMO, PMs, team, sponsors, clients, vendors. Each account has a role that sets responsibilities, access and what it sees. |
| 3 | Who buys | **Both** organisations (a PMO) and individual PMs. |
| 4 | First customer | **The owner's company PMO.** |
| 5 | Calendar | **Gregorian** only. |
| 6 | Real test documents | Not now. Evaluation uses fictional contracts. |
| 7 | Accent colour | **Keep the brand rule**: orange means Deputy and nothing else; primary buttons are ink (black). |
| 8 | Type | **As proposed**: each platform's system font in the product; IBM Plex Sans Arabic for Arabic where there is no native Arabic system face; Inter is not used in the product. |
| 9 | Brand | **Unchanged.** The stone story stays as drawn (goals, milestones, tasks, next step). |
| 10 | Apps | **One app, one codebase.** Engineering's choice (see architecture). |
| 11 | Platforms | **Desktop web first** (the owner's daily use now), then iOS and Android in the stores. Mobile approach is engineering's choice. |
| 12 | Hosting | Engineering recommends (see architecture). |
| 13 | AI | **Claude** (Anthropic). |
| 14 | Sign-in | **Google (Gmail) and Microsoft.** |
| 15 | Integrations | Not now. Overridden on 6 December 2026 for Microsoft 365 calendar and Teams only (E3). |
| 16 | Repository | Engineering's choice: this repository, as a monorepo next to `brand/`. |
| 17 | Timeline | **Keep working until done**, phase by phase. |
| 18 | Documents | **No OCR.** Uploads are digital PDF and Word files with a text layer. |

Consequences of these decisions:

- Because the owner uses the desktop web app now, **each phase is designed and finished on desktop web first**, with phone and tablet layouts built in the same phase from the same components. Capabilities that need a native app (camera scan, share-in, widgets, lock-screen status, biometric lock, haptics, push actions) are built when the app goes to the stores, as a dedicated phase gate (section 8). This reverses the brief's "phone first" order, at the owner's direction.
- Because there is no OCR, scanned documents are detected and refused with a plain explanation, never guessed at.

### 2.2 Engineering decisions under the owner's delegation (6 December 2026)

On 6 December 2026 the owner sent six additions to the brief. Engineering replied with where each fits, what it changes in the data model, the conflicts, a critique and ten questions, each with a recommended answer. The owner answered: "Its just suggestions, you are the expert, do what you see fit , and what you see best". The recommended answers are therefore decisions made by engineering under that delegation. They are not owner decisions, and the owner can redirect any of them. Where the additions sit in the phases is section 7.

| # | Question | Decision |
|---|---|---|
| E1 | The PM's home | **Today** replaces the Project plan (now the Schedule) as the project manager's landing page. The additions win over the navigation decision made earlier on 6 December. The Schedule is one tap away inside Plan. |
| E2 | Phone first or desktop first | **Owner decision 11 stands in practice.** Desktop web is the daily reference, and every phone and tablet layout is designed and built in the same step from the same components. Nothing is desktop-only. |
| E3 | Microsoft 365 and Teams | **Moved ahead of Phase 5 to step 3d.** This overrides owner decision 15 for calendar and Teams only; email and chat stay in Phase 5. Live use needs an app registration in the customer's tenant, an administrator, and a meeting policy that allows transcription and recording. Until then everything is built and tested against a fake provider. |
| E4 | Audio for the speech evaluation | Engineering cannot record meetings, and the public Arabic sets that allow commercial evaluation are read speech or YouTube speech, not meetings (`docs/research/speech-groundwork.md` sections 0 and 2). The deciding test set is about two hours of the customer's own mock meetings: Gulf and Levantine Arabic with English mixed in, 3 to 6 speakers, laptop and phone microphones, and every speaker agreeing in writing. Until then: the harness, text normalisation, scoring, and a sanity check on CC0 and CC-BY sets (Common Voice, FLEURS, MASC), labelled as not representative. |
| E5 | Speech services to compare | Microsoft Azure AI Speech (the only one that documents processing in the UAE and Qatar), Teams' own transcript (in the customer's tenant), Speechmatics (documents a bilingual Arabic and English pack), ElevenLabs (documents switching language mid-sentence in its live mode) and Google Cloud Speech-to-Text (lists Gulf and Levantine locales). Sources: `docs/research/speech-groundwork.md` sections 0 and 1. Accounts and billing are the owner's, an external dependency. The research estimates the services' spend for the whole test at tens of US dollars (same file, section 4, item 5), so the suggested cap is in the tens of US dollars on each account. Recording the audio and human reference transcripts are a separate and larger cost (same place). |
| E6 | Where data is processed and stored | Stored data stays in AWS me-central-1 (UAE), as already planned (`docs/architecture.md`, hosting). For speech, processing in the Gulf (Azure UAE North or Qatar Central) is preferred when quality is comparable, and any processing outside the Gulf is named in the privacy notice. Training on customer audio is switched off with every vendor before any real audio is sent. |
| E7 | Who the sponsor is | **Internal** to the PM's organisation. The client's sponsor gets approved reports, never the live view. |
| E8 | What "budget" means | The **internal cost budget**: budget lines and actual costs, typed in or imported from finance's Excel export. Work done comes from schedule progress (earned value, explained in plain words). No per-person timesheets; costs are by role or by line, never by person. |
| E9 | How the status changes | By a **written rule**, the same on the PM's and the sponsor's screens, so the PM cannot hold it back and it does not flicker. A status changes at once on a dated fact (a missed contract date, an acceptance), and on softer signals (confidence drops) only once they have held for a set time stated in the rule. Confidence counts only for commitments owed to a party or carrying a contract date, so one person's honest answer on internal work never moves the sponsor's status (principle 5; `docs/reports-and-sponsor.md` section 9.2). The rule is shown in plain words on both screens. Today warns the PM before a change the rule can foresee. An example of the wording: "Tomorrow at 9:00 the sponsor will see At risk unless 7.1 is accepted." The rule works in whole days, so the design shows the day of the change, not an hour (`docs/reports-and-sponsor.md` section 10). |
| E10 | Other roles | Team members, clients, vendors and observers get the same four spaces, showing only what they may see, each with their own Today (the team's is headed "What matters now"). The sponsor gets its own home. Pages a role cannot use are not shown. |
| E11 | Arabic names | Today «اليوم», Plan «الخطة», Run «التنفيذ», Report «التقارير». «سير العمل» was rejected for Run because Arabic software uses it for "workflow". Inside Plan, the page called "Project plan" «خطة المشروع» becomes "Schedule" «الجدول الزمني», so it does not clash with the space. |
| E12 | Charts | **One shared chart set drawn by our own code** (react-native-svg in the app, and the same drawing code rendered to SVG for PDF, Word and PowerPoint exports), instead of each platform's native charting. The additions' own rule says a chart in a report must look the same as in the app, our code controls right-to-left, and desktop web has no native charting. The shared visual language lives in `docs/design-system.md`. |
| E13 | How the agent joins a meeting | **Teams' own transcript and recording, read through Microsoft Graph after the meeting, come first.** Our Teams app in the meeting chat is the visible, named presence and posts a notice there; the organiser removes it to turn the agent off for that meeting. The research does not say what notice Teams itself shows when recording or transcription starts, so that, and any notice the customer's policies require, is asked of the customer (`docs/research/teams-and-calendars.md`, open questions 11 and 12). A bot that joins as a participant is not built now (section 9). Corrected on 7 December 2026 (below). |
| E14 | Arabic in Teams | Teams transcription lists only Arabic (Saudi Arabia) and Arabic (United Arab Emirates), no Levantine locale, and documents no mixed Arabic and English mode (`docs/research/teams-and-calendars.md` section 3). So for Levantine or mixed meetings the Teams recording goes through the speech service that wins the evaluation. Teams' own transcript stays a candidate. |
| E15 | Live report link | External readers see the **approved, frozen version only**, through a link that expires, made from a random token stored only as its hash. Internal signed-in readers who may read the report, the sponsor among them, may open a live view: code recomposes it from today's data under the reader's own access, without Deputy's words (`docs/reports-and-sponsor.md` section 12.8). Corrected on 7 December 2026 (below). |
| E16 | Report templates | Word (.docx) and PowerPoint (.pptx, .potx) templates with named fields that Almodeer fills. PDF templates are not accepted, because they cannot be filled reliably. A PDF is printed in Almodeer's own layout and carries the chosen template's branding: its logo and colours, and the text of its header and footer (`docs/reports-and-sponsor.md` section 12.7). Changed on 7 December 2026 (below). |
| E17 | Recording consent | **Not built**, at the owner's direction. Listed in the backlog as a pre-launch item with engineering's note (section 9). The data model reserves a recording-notice setting so it can be added without rework. The note was corrected on 7 December 2026 (below). |
| E18 | Pages that belong to two spaces | The contract's obligations and what was committed sit in Plan; how each commitment is going sits in Run: the same records, two views. The team list and responsibilities (RACI) sit in Plan; workload and "who needs me" sit in Run. |
| E19 | Custom reports in words | A **validated query description** over a fixed catalogue of measures and dimensions, run under the reader's access rules. Never a free-form database query. Every figure links to its source. |
| E20 | Principle 2 | **Narrowed, not dropped.** The sponsor's live status is the exception to "nothing reaches a sponsor without approval". Written out in full, the exception covers what the other decisions allow: live data computed by code (the sponsor's home and the internal live view of a report, E9 and E15), which the PM cannot change, hide or hold back; and a meeting invitation or slot link, which goes out only after the proposer's own confirmation (E3). Reports as sent, minutes, drafts and messages still need the PM's approval (section 4). |
| E21 | Vocabulary | The interface keeps **"Commitments"** (owner request, 6 December 2026) where the additions say "promises". |

**Four decisions changed or corrected on 7 December 2026.** Writing the design documents showed that four of engineering's recommended answers, as first sent to the owner, could not stand as worded. The table above gives each as it now stands. What changed, and why:

- **E13, the notice in a Teams meeting.** The answer first said that Teams shows its own recording notice. Nothing in `docs/research/` supports that, so no document claims it. The visible presence is our own Teams app's notice in the meeting chat. Whatever notice Teams shows, and any notice the customer's own policies require, is asked of the customer (`docs/research/teams-and-calendars.md`, open questions 11 and 12).
- **E15, the live report link.** The answer first described the external link as signed and expiring. Nothing signs it: it carries a random token, stored only as its hash, with an expiry, and it can be revoked, as the slot link does (`docs/architecture.md` section 9). So no document calls either link signed.
- **E16, PDF output.** The answer first said that PDFs are produced from the filled Word layout. Turning a Word file into a PDF needs a document-rendering engine, which is not in the stack, and `docs/research/` compares none. So Word and PowerPoint files use the organisation's uploaded template with its named fields, and a PDF uses Almodeer's own layout with the template's branding. PDF templates are still not accepted.
- **E17, engineering's note on recording consent.** The note first said that voice recordings are personal data under Saudi and Jordanian data protection law, to be confirmed by a lawyer. Nothing in `docs/research/` covers what the law asks, so the note no longer names a law. It now gives the plain reason, that a recording holds people's voices and what they said, and leaves what the law asks to a lawyer, before the first real meeting outside the test group is recorded (section 9).

**Decided later under the same delegation (7 December 2026).** These were settled by engineering while writing the design documents, under the owner's delegation of 6 December, like the decisions above. The numbers in E24 to E29 are stated in the words the reader sees, and each is a first version that can be changed with a dated note. E30, E31 and E33 to E36 narrow something the additions ask, each for the reason given; E32 settles when one of their rules starts.

| # | Question | Decision |
|---|---|---|
| E22 | The Phase 1b plan called "Schedule" | Renamed **"Schedule baseline" «خط الأساس للجدول الزمني»**, as a consequence of E11. Approving it saves the Schedule's baseline (`docs/plan-set.md` section 4), and without the change Plan would hold two different things called Schedule. The page inside Plan stays "Schedule" «الجدول الزمني». The interface's plan names change in the step 3b build, not before. |
| E23 | The Delivering stage in Arabic | **«التسليم»**, because «التنفيذ» is now the Run space (E11), and one word for a space and a stage would make Run read as a stage, which the additions rule out. The Keeping on course band, which runs beneath Planning and Delivering, ends «والتسليم». The interface's words change in the step 3b build (`docs/design-system.md` section 14.4). |
| E24 | How long a reason must hold before the status changes | The confidence reason must hold for **5 working days**; any reason that had to hold stops counting once it has been absent for 5 working days; Today's warning looks 5 working days ahead. The forecast and cost reasons must hold for **10 working days**. Five matches step 3a's default reminder, so the PM gets the notice a contract date gets, and one week smooths a single answer. Ten keeps one plan edit from changing the sponsor's status, because these figures move with every edit, and still falls inside one monthly steering cycle (`docs/reports-and-sponsor.md` sections 9.4 and 19.3). |
| E25 | When the finish forecast gives a date | No pace is measured before **20 working days** since the baseline's first task started, and before the baseline has planned **5%** of its work by today. Below a pace of **0.2** no likely date is given, and the status rule counts the likely finish as after the contract date. A pace from fewer days, or from a sliver of the plan, is the ratio of a handful of tasks; a date more than five times the plan away is too far to be useful and is certainly after the contract date (same file, sections 6.3 and 19.3). |
| E26 | When the cost forecast gives a figure | No forecast at the rate so far until work done reaches **5%** of the budget, because the rate of the first few riyals of work says little about the rest (same file, sections 7.4 and 19.3). |
| E27 | How reports are prepared on schedule | **A sweep.** The worker sweeps the report rules when it starts and then every 15 minutes, and queues a job only for work due in each project's own today. It never queues a job for a later date, because the queue's clock follows neither each project's time zone nor the pinned date of tests and the demo, so such a job could come due on the wrong day (same file, section 12.9). |
| E28 | How long a report link lives | **1 to 90 days, 30 by default**, chosen by the PM for each link. Long enough for a monthly cycle and a reminder; short enough that old links lapse (same file, section 12.8). |
| E29 | How far "Since you last looked" reaches | **30 days and 200 lines.** It keeps the list and its stored ids small, and the list says where it stops (same file, section 13). |
| E30 | Who sees the health rings | **The project manager and co-manager only**: on Report → Health, and as the visual of the managers' Report home. Never on the sponsor's home or What the sponsor sees, and in no report or export. The additions put the rings in Report, which other roles also open (E10), but some of their checks count data only the managers read, such as stakeholder engagement and workload, and a ring with those checks taken out would be a different measure under the same name. The rings explain; the written status rule (E9) decides, from reasons of its own that never rest on a check the sponsor cannot read (`docs/reports-and-sponsor.md` sections 5.1 and 19; `docs/design-system.md` section 14.5). |
| E31 | What is not drafted from the contract | The additions say each register is first drafted from the contract. Three things are not. **Stakeholder assessments**, and the influence and interest of people on our own side, are never drafted, because they are the managers' judgements about people and nothing in a contract supports them (`docs/spaces-and-registers.md` sections 2 and 6.3). **The budget** is typed in or imported, because no source the product reads holds the internal cost budget, and the contract's fee is the client's price, not our cost (E8; same file, section 6.10). **The change log and the decision log** fill as client requests arrive through the scope guard and as decisions are made, because their entries are events of the running project. Issues and lessons come from the managers, from code and from Deputy's proposals (section 6). |
| E32 | When the sponsor stops reading confidence | **From step 3b.** From then the sponsor reads no one else's check-in or confidence, no people prompt and nothing of the private review, and sees about commitments only their dated reasons: overdue, lands late, behind. Row-level security enforces it, a test proves it in step 3b, and step 3c tests it again for the sponsor's home. The design documents first started the rule with the sponsor's home in step 3c, but the sponsor already sees the four spaces, Run among them, in step 3b, so the rule starts there. Until step 3b ships the sponsor reads check-ins as Phase 2 designed; it is the next step built, so nothing ships in between. UX-12's list of at-risk commitments for the sponsor changes to match at the step 3b merge (`docs/architecture.md` section 4.1). |
| E33 | Who can propose a meeting | **Everyone on the project except observers.** An observer who is invited answers the times offered, like any invitee. The additions say any project member can propose. Observers are read-only reviewers, such as an auditor or a PMO reviewer, who do nothing on the project (section 3.1), and a proposal reads calendars and leads to an invitation, so they answer but do not propose (`docs/meetings-and-minutes.md` section 4.2). |
| E34 | Whose calendars are read | **Only those of invitees in the proposer's own party**, whose mailboxes sit in the same Microsoft 365 organisation as the proposer's. Everyone else answers by tapping the times offered. The additions say Almodeer reads the invitees' calendars; this narrows it so that a proposer never asks one organisation's server about another organisation's people (`docs/meetings-and-minutes.md` section 4.2). Working days, hours, time zones and prayer settings come from Almodeer's own working patterns for every invitee (same file, section 5). |
| E35 | Who gets an attendee brief | **Each attendee with an account**, built only from what that attendee may read, with "Decisions needed" only for those who may read decisions. A client or vendor representative's brief has none, because they read decisions only inside documents sent to them (section 3.2). An invitee with no account gets no brief. A brief is composed under its reader's own access, which someone with no account does not have, and sending them one would put project content in front of them without anyone's approval (principle 2). Their invitation holds the meeting's purpose only (`docs/meetings-and-minutes.md` section 9). |
| E36 | Booking without a connected calendar | A proposer with no connected calendar, such as a client representative whose calendar is not connected, still gets three times, chosen from working patterns and answers only, and the sheet says "No calendars were read". After agreement they book the time in their own calendar and record it in Almodeer, which creates no event for them. The additions say the booking is made from the proposer's own account; without a connected account there is none to book from, and Almodeer never books from anyone else's (`docs/meetings-and-minutes.md` section 6.5). |

### 2.3 Conflicts with the brief and earlier owner decisions

The additions say they win where they disagree with the brief, and ask to be told about each conflict. These are the conflicts, and how each was settled.

1. **The home screen.** Earlier on 6 December the owner asked for the PM to land on the Project plan. The additions keep Today as the home. Today becomes the home (E1).
2. **Navigation.** Two earlier designs give way to the four spaces: the brief's phone tab bar (Today, Path, Promises, People; brief section 8b), and this morning's per-role pages and phone tabs (UX review items UX-03, UX-31 and UX-22, approved and built in the UX pass). Their rule that no role is offered a page it cannot use carries into the spaces (E10). The additions describe the current tabs as Today, Track, Work and People, which matches neither the brief nor the app: the app's tabs were set per role (the project manager's were Project plan, Overview and Commitments, in `apps/app/src/shell/navOrder.ts` on the UX branch). The four spaces replace what the app has.
3. **Principle 2.** The brief says nothing reaches a sponsor without the PM's approval; the additions give the sponsor live status with no publishing step. The principle is narrowed for live data computed by code and for meeting invitations the proposer confirms (E20, section 4).
4. **Owner decision 15 (integrations not now).** The additions ask for Microsoft 365 calendars and Teams meetings. Decision 15 is overridden for Microsoft 365 calendar and Teams only, in step 3d (E3). Email and chat stay in Phase 5.
5. **Owner decision 11 (desktop web first).** The brief and the additions say phone first. Decision 11 stands in practice: desktop web is the reference, and every phone layout is built in the same step (E2).
6. **Health and forecast.** The brief puts the seven domain dials and probabilistic forecasts in Phase 4; the additions put seven health rings and a finish forecast in Report. Their first honest versions are pulled forward to step 3c. Deeper probabilistic forecasts stay in Phase 4.
7. **Lessons and benefits.** The brief puts lessons learned and benefits tracking after go-live in Phase 5; the additions list a lessons register and a benefits tracker among the registers. Both registers are built now, in step 3b. Measuring benefits after go-live stays in Phase 5.
8. **Vocabulary.** The additions say "promises". The interface keeps "Commitments" (E21).

## 3. Who uses it

### 3.1 Roles

Roles exist at two levels. A person can hold one organisation role and a different role on each project.

**Organisation roles**

| Role | Who | Can |
|---|---|---|
| Owner | Whoever created the organisation | Everything an admin can, plus billing and deleting the organisation |
| Admin | PMO administrators | Manage members, roles, sign-in policy, data region, templates (including report templates and branding), and whether meeting audio is kept after minutes are approved |
| Portfolio lead | PMO head | See every project's health, readiness and decisions; cannot see private items (section 3.3) |
| Member | Employees | Create projects (if allowed by admins), join projects they are invited to |
| Guest | People from client, vendor or partner organisations | Only the projects they are invited to, only through a project role |

**Project roles**

| Role | Typical person | Sees | Does |
|---|---|---|---|
| Project manager | The PM | Everything on the project, including their own private items | Owns plans and registers, confirms drafts, approves every report, set of minutes and external draft, sets Deputy's authority, invites people, adds a note beside the live status, proposes meetings |
| Co-manager | A deputy PM or PMO analyst | Everything except the PM's private items | Edits plans, registers and promises, confirms register drafts, drafts reports and minutes, proposes meetings; cannot approve or send external communication unless the PM delegates it |
| Team member | Internal staff | Their own Today, headed "What matters now"; their own promises and promises that involve them; confirmed register entries they own or are named in, the whole responsibility matrix, and the quality checks of deliverables where they are responsible or accountable; approved versions of the charter, scope statement, Schedule baseline and responsibility matrix (read), but no version of the stakeholder register, risk register or communication plan; documents shared with the team; meetings they are invited to | Update their own promises, confidence and the register entries they own, comment, propose changes, propose meetings |
| Sponsor | An executive in the PM's own organisation (E7) | Their own home, which the additions call the sponsor view: live status with the likely finish date, milestones, budget spent against work done, the top risks, what the PM needs from them, what changed since they last looked; confirmed register entries except the change log, and approved plans, read-only; commitments involving them, with dated reasons only and without anyone's confidence; reports sent to them; several projects as a short list, worst first | Approve, decide and comment on what is addressed to them, propose meetings. Never edits the project |
| Client representative | Guest | Promises between their organisation and ours, documents and reports shared with them, approvals asked of them, meetings they are invited to, minutes sent to their party | Confirm promises, accept deliverables, answer requests, pick meeting slots, propose meetings |
| Vendor representative | Guest | Promises between their organisation and ours, documents and reports shared with them, meetings they are invited to, minutes sent to their party | Confirm and update their promises, pick meeting slots, propose meetings |
| Observer | Auditor, PMO reviewer | Read-only: documents shared with observers; reports and minutes the PM shares with observers when marking them sent; the project's status, in the sponsor's words; meetings they are invited to | Nothing, except answering the times offered for a meeting they are invited to. Observers cannot propose meetings (E33) |

Responsibilities follow from roles and from the project's responsibility matrix, a register in Plan from step 3b. The product shows each person what they are responsible for on their Today; it never shows a ranking.

### 3.2 Who sees what, at a glance

| Item | PM | Co-manager | Team | Sponsor | Client / vendor | Observer | Portfolio lead |
|---|---|---|---|---|---|---|---|
| Source documents and passages | All | All | Shared to team | Shared to sponsor | Shared to them | Shared with observers | Metadata only |
| Promises | All | All | Theirs and involving them | Involving them, with dated reasons only (see below) | Between their party and ours | Never | Counts and health only |
| Each person's confidence (check-ins) | All | All | All on the project | **Never** | Their own party's people | Never | Never |
| Plan documents | All | All | Approved versions of the charter, scope statement, Schedule baseline and responsibility matrix; no version of the stakeholder register, risk register or communication plan (see below) | Approved versions; of the stakeholder register, only versions composed from the register from step 3b | Shared versions | Never | Approval state |
| Register entries, draft | All | All | Never | Never | Never | Never | Never |
| Register entries, confirmed | All | All | Those they own or are named in, the whole responsibility matrix, and the quality checks of deliverables where they hold R or A; they update the ones they own | All, read-only, except the change log | Never in the app; entries marked safe to share outside can appear in an approved report sent to them | Never | Counts and health only, from Phase 5 |
| Stakeholder assessments (attitude, engagement, what each person needs to hear), and the influence and interest of people on our side | All | All | Never | Never | Never | Never | Never |
| Client requests and the change log | All; decides | All; records | Never | Never | Change requests sent to their party | Never | Never |
| Gap checks and their answers | All | All | Never | Never | Never | Never | Never |
| Budget lines and costs | All | All | Never | Totals only, from step 3c: budget spent against work done | Never | Never | Never |
| Decisions | All | All | Involving them | Involving them; decides, approves or comments on those addressed to them | Only inside documents sent or shared to them | Only inside documents shared with them | Open count |
| Comments | All; replies | All; replies | On subjects they can read | On subjects they can read | Never | Never | Never |
| Live status and finish forecast | All, with the names behind a confidence reason; adds a note beside it | All, the same | Read, in the sponsor's words | Live, in the sponsor's words, with the time it was last updated and the PM's note | Only inside an approved report | Read, in the sponsor's words | Status only |
| Health rings and their reasons (E30) | All | All | Never | Never | Never | Never | Never |
| The sponsor's home | Preview, from Report → What the sponsor sees | Preview, the same | Never | Their own | Never | Never | Never |
| Reports, draft | All; approves and sends | Drafts and edits | Never | Never | Never | Never | Never |
| Reports sent, and report history | All | All | Sent to the team | Sent to them | Sent to their party | Shared with observers | Never |
| Meetings and meeting proposals | All on the project | All on the project | Those they proposed or are invited to | Those they proposed or are invited to | Those they proposed or are invited to | Those they are invited to | Never |
| External slot links | All on the project | All on the project | For meetings they proposed | For meetings they proposed | For meetings they proposed | Never | Never |
| Attendee brief | Their own | Their own | Their own | Their own | Their own | Their own | Never |
| Meeting brief (the PM's preparation, Phase 2) | All | All | Never | Never | Never | Never | Never |
| Calendar connection and working pattern | Their own | Their own | Their own | Their own | Their own | Their own | Their own |
| Minutes, draft | All; approves | Drafts and edits | Never | Never | Never | Never | Never |
| Minutes, approved | All | All | Sent or shared to them | Sent or shared to them | Sent to their party | Shared with observers | Never |
| Notes behind minutes, recordings and transcripts | All, until deleted | All, until deleted | Never | Never | Never | Never | Never |
| Glossary | All | All | Never | Never | Never | Never | Never |
| Deputy actions (audit log) | All | All | Their own | Their own | Never | Never | Never |
| People prompts | **PM only** | Never | Never | Never | Never | Never | Never |
| Private review | **PM only** | Never | Never | Never | Never | Never | Never |

- **Draft and confirmed.** Register drafts, whether Deputy or code prepared them, reach the PM and co-manager only. Confirming is shared work, as with contract dates (`docs/living-plans.md` section 4.2); deciding, approving and sending stay the PM's alone.
- **Stakeholder assessments** (attitude, engagement now and wanted, what each person needs to hear) are the managers' working notes about people. No one else reads them, including the person assessed, and the approved stakeholder register that others read leaves them out. The same holds for the influence and interest of people on our own side.
- **Safe to share outside.** Every register entry is internal until the PM or co-manager marks it safe to share outside. External reports leave internal entries out by default (internal risks, margin, team issues), and adding one is flagged before approval.
- **The sponsor** sees the status the written rule computes (E9), in the sponsor's words. Confidence counts towards it only for commitments owed to a party or carrying a contract date, and the sponsor's words name no person and no commitment behind a confidence reason (`docs/reports-and-sponsor.md` section 9.2). A commitment shows the sponsor only its dated reasons for being at risk (overdue, lands late, behind) and never a mark that comes from an owner's check-in ("at risk", "will miss"; `docs/commitments.md` section 4). UX-12's list of at-risk commitments for the sponsor changes to match. No check-in, no confidence trend, no people prompt and nothing of the private review reaches the sponsor. Data-layer rules enforce this from step 3b, when the sponsor first sees the four spaces, and tests prove it.
- **Team members** read, from step 3b, only the register entries they own or are named in, plus every approved version of the responsibility matrix, which they read whole. An approved version of the stakeholder register, risk register or communication plan holds every confirmed row, not only theirs, and stakeholder versions approved before step 3b also hold notes on what named people need and how to engage them. So team members read no version of these three plans, old or new, and of the stakeholder register only the rows they own or are named in, without any assessment. The app shows them those three plans as links to the registers, where they see their own entries (`docs/architecture.md` section 3.8.1).
- **Observers.** "Shared" for an observer means a sharing step that exists: a document shared with the observer role, or a report or set of minutes the PM shares with observers when marking it sent. No step shares commitments, plans, register entries, budget lines or budget figures with observers, so they read none of them. Of the project's live data they read the status alone, in the sponsor's words. Invited to a meeting, an observer answers the times offered but cannot propose one.
- **A saved custom report** runs under the reader's own access, so two people opening the same report can see different rows.
- **Comments** are readable by whoever can read their subject: a decision, a register entry, a report or the status.
- **Calendar connections and working patterns** belong to the person alone, with no exception for admins. A calendar's token is decrypted only on the server, for its owner (`docs/architecture.md` section 4.1).
- **The external slot link** shows its holder only that meeting's purpose, length, the proposer's name and the offered slots, and records their answer. It needs no account, expires, and opens nothing else in the project.
- **An external invitee with no account** gets no attendee brief; the invitation they receive holds the meeting's purpose and nothing else from the project.
- **Recordings and transcripts** stay with the PM and co-manager, as the notes behind minutes do in the Phase 3 design: approved minutes carry only what was approved. For every other reader, a decision, commitment or risk made from minutes shows the item's time in the meeting and opens the approved minutes, never the transcript. Retention is in step 3e.

### 3.3 Private items

People prompts and the private milestone review belong to the PM who holds them. No other role sees them, including admins, portfolio leads and owners. This is enforced by the database, not only by the interface, and is tested. Section 9 of `docs/architecture.md` states exactly what that guarantee covers. The sponsor is also kept from each person's confidence (section 3.2), enforced and tested the same way.

### 3.4 Buying

- **An organisation** (a PMO) signs up, sets sign-in rules and invites people. Projects belong to the organisation.
- **An individual PM** signs up alone and gets a personal organisation. If their employer later adopts Almodeer, the PM can move projects into the company organisation with the admin's consent. Nothing moves without both sides agreeing.

## 4. Principles

When two conflict, the earlier one wins.

1. **Nothing invented.** Every extracted fact, date, amount and obligation links to its source passage. Unclear sources are flagged and asked about. No guessed numbers.
2. **The PM decides.** Nothing reaches a client, sponsor or vendor without explicit approval. Deputy never makes a project decision and never speaks as the PM. The exception, made on 6 December 2026 (E20), is narrow: the sponsor's home and the internal live view of a report show live data computed by code, with the status set by a written rule and the PM's note beside it, which the PM cannot change, hide or hold back; and a meeting invitation or slot link goes out after the proposer's own confirmation, holding only the meeting's purpose. Everything else (reports as sent, minutes, drafts and messages) still needs the PM's approval.
3. **The PM grows.** Every suggestion carries its reasoning in at most two sentences, with options and consequences instead of verdicts.
4. **No data entry for its own sake.** If it can be inferred or drafted, people only confirm.
5. **Honesty is safe.** Lowering confidence on a promise is treated as help. No ranking, scoring or shaming of people.
6. **Calm.** Colour, sound and notifications appear only when a person needs to act.
7. **One next step.** Every screen makes the most useful next action obvious.

## 5. Vocabulary

Use these words in the product, in both languages. No PMI process numbers or jargon in the interface. RACI and RAID are kept in register names because PMOs know them by those letters; each page explains its letters in plain words.

**Counts in Arabic.** Every Arabic sentence with a count follows Arabic plural rules (zero, one, two, few for 3 to 10, many for 11 to 99, and other), through the interface's plural forms. A single plural is never put after every number: «3 التزامات», but «12 التزامًا».

| English | Arabic | Meaning |
|---|---|---|
| Commitment | التزام | Something one person or party owes another, with a date and a source. This document calls it a promise; the interface says commitment (owner request, 6 December 2026) |
| Owner (of a commitment) | المسؤول | Who owes it |
| Waiting on it | المنتظِر | Who receives it |
| Confidence | الثقة | The owner's own estimate that it will land on time: sure, likely, at risk, will miss |
| At risk, late | في خطر، متأخر | The only two attention colours. Amber, "at risk", covers both work that is held up and work that is behind; red covers work that is late or missed (`docs/design-system.md` section 14.2) |
| Source | المصدر | The passage, meeting or message a fact came from |
| Today | اليوم | The space that answers "What needs me now?": decisions, approvals, commitments at risk, the next meeting. Everyone's home (was "Overview" «نظرة عامة»). A team member's Today is headed "What matters now" «ما يهم الآن», which was their My tasks page |
| Plan | الخطة | The space that answers "What did we commit to, and how will we deliver it?": the contract and commitments, the Schedule, the budget, the team and roles, every register, Charter and plans, and Documents |
| Run | التنفيذ | The space that answers "How is the work going, and who needs me?": work status, how each commitment is going, workload, meetings and decisions |
| Report | التقارير | The space that answers "What do I tell people, and what do they see?": reports, what the sponsor sees, health, the finish forecast, Stages and closure |
| Schedule | الجدول الزمني | The page inside Plan with tasks, milestones, links and dates. No longer anyone's landing page (was "Project plan" «خطة المشروع», which clashed with the Plan space). It is also the register the additions call "schedule and milestones" |
| Schedule baseline | خط الأساس للجدول الزمني | The Phase 1b plan that sets out the schedule's approach, its milestones against the contract's dates and the time held back. Approving it saves the Schedule's baseline. In Charter and plans (was "Schedule" «الجدول الزمني», which clashed with the page) |
| Charter and plans | الميثاق والخطط | The Phase 1b plan documents, each drafted, challenged, approved and exported. In Plan |
| Tasks | المهام | Who does what: my tasks, all tasks, the board, the workload. In Run |
| Documents | المستندات | The contract and other files, and Deputy's reading. In Plan (was "Sources") |
| Commitments | الالتزامات | Who owes what to whom. What was committed is in Plan; how each is going is in Run (was "Promises" as a page name) |
| Team | الفريق | The people and parties on the project, and their roles. In Plan (was "People") |
| Stages | المراحل | The project's lifecycle and where it is now, shown as the path in Report (was "Path"). The four stages are Starting up «الانطلاق», Planning «التخطيط», Delivering «التسليم» (E23) and Closing «الإغلاق», with Keeping on course «الحفاظ على المسار» running beneath Planning and Delivering |
| Readiness | الجاهزية | What a strong PM would have ready at this point |
| Second opinion | رأي ثانٍ | Deputy's challenge of a drafted plan |
| Responsibility matrix (RACI) | مصفوفة المسؤوليات (RACI) | For each deliverable: who does the work, who answers for it, who is consulted and who is informed |
| RAID log | سجل المخاطر والافتراضات والمشكلات والاعتماديات (RAID) | Risks, assumptions, issues and dependencies in one list. A view of the same entries as their own registers, never a copy |
| Risk register | سجل المخاطر | Each risk with its likelihood, impact, owner, response and status |
| Stakeholder register | سجل أصحاب المصلحة | Who has a stake in the project, their influence and interest, and how to engage them |
| Issue log | سجل المشكلات | Problems that have happened and need handling. Not the issues found in the contract's reading, which are gaps and contradictions in the documents («المسائل») |
| Assumption log | سجل الافتراضات | What the plan takes as true, and whether each has been confirmed |
| Dependency log | سجل الاعتماديات | What the project waits on, inside or outside it |
| Change log | سجل التغييرات | Every change request and what became of it |
| Change request | طلب تغيير | A client request treated as a change, with its effect on scope, dates and fee |
| Decision log | سجل القرارات | Every decision with its options, the choice, the reason and how it turned out. Open decisions also show in Run and on Today |
| Lessons learned | الدروس المستفادة | What the project learned, written down while it is fresh |
| Communication plan | خطة التواصل | Who hears what, when and how. It sets when reports are prepared |
| Budget and costs | الميزانية والتكاليف | The internal cost budget by line, the actual costs, and the work done against them |
| Quality and acceptance checklist | قائمة التحقق من الجودة والقبول | What each deliverable must meet before acceptance, and whether it does |
| Benefits tracker | متابعة المنافع | The benefits the project is meant to bring and how each will be measured. Measuring after go-live is Phase 5 |
| What the sponsor sees | ما يراه الراعي | The page in Report that shows the PM and co-manager the sponsor's home exactly as the sponsor sees it. The sponsor's home itself, which the additions call the sponsor view, opens from the sponsor's Today tab «اليوم»: live status, milestones, budget against work done, top risks, what the PM needs from them, what changed |
| Since you last looked | منذ آخر زيارة لك | What changed since the person last visited, listed for them alone; each line clears once opened |
| Minutes | محضر الاجتماع | The formal record of a meeting, drafted by Deputy and approved by the PM |
| Meeting proposal | اقتراح اجتماع | A meeting anyone on the project suggests, with a purpose, the people needed and a length |
| Health rings | حلقات صحة المشروع | Seven rings on Report's Health page «صحة المشروع», one for each performance domain, each with its reasons. For the project manager and co-manager only (E30) |
| Finish forecast | توقّع موعد الانتهاء | The likely finish date with its spread, against the contract date, with the method in plain words |
| Deputy | النائب | The assistant |

## 6. Deputy

- **Jobs**, in order of importance: coach (think ahead, challenge, prepare the PM for conversations, explain the why); prepare (drafts); watch (promises, deadlines, obligations, silence).
- **Drafting jobs added in Phase 3**, steps 3b to 3e. Each one drafts and a person confirms or approves. Every claim cites its source, and code checks the references, numbers and dates before anyone sees the draft, as in the earlier phases.
  - **Registers kept current.** The first entries come from the confirmed contract, split by what each needs (`docs/spaces-and-registers.md`, "Drafted for the PM, not by the PM"):
    - **code composes** what comes straight from sources, so the registers start even with Deputy off: a stakeholder row for each person on the project, an empty responsibility-matrix row for each confirmed deliverable, a communication item for each reporting or notice duty the contract gives us, and a quality check for each acceptance criterion;
    - **Deputy drafts the judgement**: risks, assumptions, dependencies and benefits, the matrix's letters, the influence and interest of other parties' people, and each message's audience, purpose and channel;
    - **nobody drafts** the stakeholder assessments or the budget (E31). Budget lines and costs are typed in or imported from finance's export (E8). The change log fills from client requests through the scope guard, and the decision log from decisions as they are made. Issues and lessons are entered by the managers, worked out by code (an issue when a risk happens, a lesson from a decision's outcome), or proposed by Deputy from new evidence.

    Afterwards Deputy proposes new entries and changes from check-in notes, task comments, decisions, client requests, signed change requests, acceptances and people joining the project; from step 3d, meetings and the people they bring in; and, from step 3e, approved minutes. Each draft cites its sources, and one that cites nothing its kind needs, or holds a number or date its sources lack, is dropped. It stays a draft until the PM or co-manager confirms or corrects it. The gap checks are certain, so code finds them, as it finds the certain checks of the second opinion: the four the additions name (a deliverable with nobody accountable, two people accountable for one thing, a risk with no owner, an assumption never confirmed) and eight more that the registers make certain, such as a risk with no response or a deliverable with no acceptance criteria (`docs/spaces-and-registers.md` section 7.1).
  - **Minutes.** From the PM's notes or a transcript: a short summary, the decisions made, the commitments made (who, what, to whom, by when), open questions and risks raised, each linked to the note line or the moment in the transcript it came from. The formal minutes are in the meeting's language, and in proper formal Arabic even when the speech was dialect.
  - **Report drafts.** Code composes every figure from project data. Deputy writes the summary, the points and the wording for each audience, citing the figures it relies on. Anything the PM changes by hand is marked as edited.
  - **Custom report descriptions.** Deputy turns the PM's words ("show delays by vendor this quarter") into a query description over the fixed catalogue of measures and dimensions. Code validates it and runs it under the reader's access. Deputy never writes a database query and never states a figure itself.
  - **Requests and decisions**, from the earlier Phase 3 design: checking a client request against the contract, and laying out options and consequences for an open decision, never a recommendation (`docs/living-plans.md` section 12).
- **Never** decides, never speaks as the PM, never sends anything external without approval.
- **Disagrees** when it has grounds, and says why.
- **Authority** is set per project by the PM: *suggest only* (default), *act after approval*, or *act alone on routine internal items* (for example, reminding a team member of a promise due tomorrow). External communication always needs approval at every level. These rules do not change with the additions: register drafts wait for confirmation, and minutes and reports wait for the PM's approval. Booking a meeting is not Deputy's job; the proposer confirms it with one tap.
- **Evidence**: every claim shows its source. Uncertainty is stated plainly ("The contract gives two different dates for this milestone: 3 March in clause 4.2 and 10 March in Annex B.").
- **Where it lives**: a side panel on desktop, a sheet on phone, and inline on the object it concerns. There is no empty chat box as the main interface.
- **Voice**: a capable, discreet deputy. Short sentences. No hype, no exclamation marks, no emoji. The orange stone marks everything Deputy says.
- **Audit**: everything Deputy does or proposes is written to an immutable log with its reasoning, evidence and who approved it.

## 7. Phases and acceptance criteria

Each phase ends with a working, demonstrable, tested product on desktop web, tablet web and phone web, in Arabic and English, light and dark. The gate for every phase: all tests pass; the screen review in `docs/design-system.md` is done with screenshots in `docs/design-review/`; the demo project works end to end; a plain-language report is written in `docs/status.md`. Phase 3 is built in steps, and each step has this gate, plus three checks from the earlier Phase 3 design (`docs/living-plans.md` section 1.3): row-level security tests cover every new table for every role, every new screen passes axe with no violations, and every feature works with Deputy switched off.

### Phase 0. Foundation

- Monorepo, strict TypeScript, CI, design tokens and the core component library (section 6 of the design system).
- Sign-in with Google and Microsoft; a development-only sign-in for local work and tests that cannot be enabled in production.
- Organisations, memberships, organisation and project roles, invitations (internal and guest), tenant isolation in the database with tests.
- App shell: desktop sidebar with Deputy panel and command palette; phone tab bar (Today, Path, Promises, People) with the Deputy button in the centre.
- Arabic and English with full right-to-left layout, light and dark appearance, reduced motion and reduced transparency alternatives.
- A seeded demo organisation with a fictional contract written for the purpose, its parties, people and passages, so every later phase has realistic data.
- The screens in this phase show real seeded data. Screens that belong to later phases do not appear yet.

**Done when** a person can sign in, switch language and appearance, see the demo project's path, parties, people and source passages, invite a guest whose view is limited by role, and the isolation tests prove one organisation cannot read another's rows.

### Phase 1a. Contract to facts

- Upload contract, RFP and proposal (PDF and Word, Arabic and English). Scanned or image-only files are detected and refused with an explanation.
- Each document is split into passages with page, clause number and exact text span.
- Extract scope, deliverables, acceptance criteria, milestones, payment terms, penalties, obligations of both sides, reporting duties, notice periods and approvals.
- Every extracted item shows its source passage side by side; its quoted text is verified to exist word for word in the passage, or the item is rejected.
- Gaps and contradictions are flagged, each pointing at the passages involved.
- A short set of questions only the PM can answer; answers are stored as their own source.
- Review as a stack: confirm, correct or reject each item. Corrections are kept and feed the evaluation set.
- Evaluation: ten or more fictional contracts with hand-written expected extractions; extraction accuracy and citation correctness measured in CI; a regression fails the build.

**Done when** the demo contract and the ten evaluation contracts extract above the agreed thresholds (recorded in `docs/status.md`), every item cites a verified passage, and a PM can review the whole contract on desktop and phone.

### Phase 1b. Facts to plan

- Draft the plan set from confirmed facts and answers. First release: charter, scope statement, schedule, stakeholder register, responsibility matrix, risk register, communication plan. The remaining plans (budget and cash flow, resource plan, quality plan, change-control plan) follow in this phase only if each can be made excellent; otherwise they move to the backlog with a note.
- Each plan is editable as sections, versioned, approvable, and exportable to Word and PDF in both languages.
- Second opinion on each drafted plan: weak points, what usually goes wrong, a suggested fix. The PM accepts, adjusts or dismisses with a reason; the answer is kept.
- Readiness for the current phase: what a strong PM would have ready, and what is still missing.
- Draft the kickoff deck outline and the first client email (drafts only, sent nowhere).

**Done when** the demo contract becomes an approved plan set end to end, each plan has been challenged, exports open correctly in Word and as PDF in Arabic and English, and readiness reflects what is actually done.

### Phase 2. Promises and daily use

Today (PM home), promise map (chains of who waits on whom), What matters now (team home), one-tap confidence check-ins, progress drafted from evidence, workload and focus view, meeting brief, people prompts (private to the PM).

**Done when** a PM can run a week of the demo project from Today alone, a team member can update every promise they own in under a minute, and people prompts are proven private by tests.

### Phase 3. Living plans, in five steps

`docs/living-plans.md` designed Phase 3 in two halves. The owner's additions of 6 December 2026 reshape it into five steps, in the order the additions suggest: the spaces and registers, then reports and the sponsor, then meetings, then minutes last, because minutes depend on the speech evaluation. The old Phase 3b (decisions, scope guard and change requests, reports and minutes from the communication plan, project memory, four Deputy tasks and a Decisions page) is folded into steps 3b to 3e, so nothing is built twice. Its designs in `docs/living-plans.md` sections 8 to 12 are reused where they still fit; each of those sections, and every other part of that note the additions moved, now opens with a line naming the step that builds it and the section that supersedes it. Each step has its own gate, review, journeys and status report. The demo's "today" is 10 March 2027 for every step.

These rules of `docs/living-plans.md` change, and a builder follows the replacement:

| Rule in `docs/living-plans.md` | What replaces it |
|---|---|
| Section 16 leaves out a sponsor approving in the app | From step 3c the sponsor approves, decides and comments on what is addressed to them (E7). Approving a document that leaves the project stays the PM's |
| Section 9.5 rejects minutes from uploaded files, because they would be read as part of the contract | Step 3e accepts an uploaded Teams transcript file (VTT). It is stored as a transcript, never as a source document, so it is never read as part of the contract |
| Section 5 prepares work only when a manager opens the project, rejects a background tick, and accepts that nothing is drafted while nobody opens it | From step 3c, reports on the communication plan's schedule are prepared through the existing job queue: a sweep every 15 minutes queues a job for each report due in the project's own today (E27). Each job runs as the manager who confirmed the rule, under row-level security, so no system user is needed; preparing on open stays as the catch-up (`docs/reports-and-sponsor.md` section 12.9). From step 3e, the fetch of a Teams transcript runs as a job after the meeting, as its organiser. Everything else is still prepared on open |
| Section 2: "Almodeer sends nothing" | Still true of email and chat, which stay in Phase 5. The one thing that goes out because of Almodeer is the Teams invitation Microsoft 365 sends when Almodeer creates the event, after the proposer's confirmation (step 3d). Slot links are sent by the proposer from their own mail |
| Section 2: "Postgres only", no new service | Two outside services are added, each behind an interface with a fake provider for tests and the demo: Microsoft Graph for calendars and Teams (steps 3d and 3e) and a speech service (step 3e). No scheduler and no email service are added |
| Section 16 leaves out a calendar grid and calendar integration until Phase 5 | Microsoft 365 calendar integration moves to step 3d (E3). There is still no calendar grid |
| Section 16: the risk register holds no dates | Step 3b's live risk register gives each risk a review date, and readiness checks it |

#### Step 3a. Contract dates and money (in progress, unchanged)

- The contract's calendar: every confirmed obligation dated by a confirmed rule, with early reminders for notice periods.
- About the contract: the client party, the fee and VAT as the contract states them, and the payment period.
- Delivery and acceptance on milestones owed to a party, including acceptance by the client in the app.
- Payment requests composed by code when a milestone is accepted or a payment event is entered.
- Outgoing documents with approval fingerprints: nothing is copied, exported or marked sent unless the latest approval matches the document exactly.
- What Deputy did: the log of every Deputy job.
- These pages end up inside Plan when step 3b arrives.

**Done when** the eight checks of gate 3a in `docs/living-plans.md` section 1.1 pass on the seeded Qamar patient portal contract. Among them: every confirmed obligation and deliverable has a place, and every date names its source; Payment request 1 is composed for SAR 960,000.00 (20% of the SAR 4,800,000.00 fee, clauses 8.1 and 8.2), approved, exported and marked sent, and falls due on Saturday 24 April 2027, flagged as not a working day; and export, copy and "Mark as sent" are refused unless the latest approval matches the document.

#### Step 3b. Spaces and registers

- **Four spaces.** Today, Plan, Run and Report, with Deputy as the centre button. They are spaces, not stages: all four are always open, and none waits for another to be finished. Each opens on one sentence that answers its question, then at most three things, then "Show more".
- **Today is everyone's home** (E1). The PM lands on Today and most days should not need to leave it. Each role has its own Today; the team's is headed "What matters now". Pages a role cannot use are not shown (E10). The sponsor's own home is step 3c; until then the sponsor sees the four spaces, read-only, showing only what they may see. From this step the data layer keeps every person's confidence from the sponsor (E32, section 3.2): their commitments show dated reasons only, and no check-in or confidence trend reaches them. The per-role pages and phone tabs built in the UX pass are replaced.
- **What each space holds.** Plan: the contract and what was committed, with step 3a's pages; the Schedule (was "Project plan"); the budget; the team and responsibilities; every register; Charter and plans; Documents. Run: work status (done, moving, stuck), how each commitment is going, workload and who needs me, and decisions; meetings join in step 3d. Report: Stages, the project's lifecycle path; the rest of Report arrives in step 3c. A page that belongs to two spaces shows the same records in both (E18). The old 3b's separate Decisions page is not added.
- **Every register** in section 4 of the additions: responsibility matrix (RACI), RAID log, risk register, stakeholder register, issue log, assumption log, dependency log, change log and change requests, decision log, lessons learned, communication plan, schedule and milestones, budget and cost tracking, quality and acceptance checklist, benefits tracker. "Schedule and milestones" is the Schedule page and its milestone timeline, not a new record.
- **Three deferred plans find a home.** Phase 1b moved four plans to the backlog (`docs/plan-set.md` section 2). Budget and cost tracking takes the place of the budget part of the budget and cash flow plan, the quality and acceptance checklist the quality plan, and the change log with change requests the change-control plan. A cash-flow forecast and the resource plan stay in the backlog (section 9).
- **Schedule baseline.** In Charter and plans, the Phase 1b plan called "Schedule" is renamed "Schedule baseline" «خط الأساس للجدول الزمني» (E22), so that "Schedule" names only the page.
- **One record, many views.** A risk exists once; the risk register and the RAID log are two views of it, never two copies. Decisions and change requests keep their own records, because each has its own approval step (`docs/architecture.md`).
- **Filled for the PM, not by the PM.** From the confirmed contract, code composes the stakeholder rows, the matrix's rows, the communication items and the quality checks, and Deputy drafts the risks, assumptions, dependencies, benefits, the matrix's letters and the other parties' influence and interest (section 6). Budget and costs are typed in or imported (E8); the change log fills from client requests and the decision log from decisions; issues and lessons come from the managers, from code and from Deputy's proposals. Registers are then kept current from check-ins, comments, decisions, client requests and acceptances, from meetings once step 3d exists, and from approved minutes once step 3e exists. What is never drafted, and why, is E31. Entries stay drafts until the PM or co-manager confirms or corrects them, and each is internal until marked safe to share outside.
- **Plain view first.** The default view of every register is a short list in plain words ("3 risks need attention"). The full table with every column is one tap away.
- **Checked for gaps.** The four the additions name: a deliverable with nobody accountable, two people accountable for one thing, a risk with no owner, an assumption never confirmed. And eight more the registers make certain: a risk with no response, an issue or dependency with no owner, a risk or dependency with no date, a deliverable with no acceptance criteria, a deliverable accepted with checks not passed, a party no message reaches, a benefit with no owner or measure, and a budget line over its budget (`docs/spaces-and-registers.md` section 7.1). The PM or co-manager fixes it, or dismisses it with a reason that is kept.
- **The live risk register** (UX-51 step 2, planned for Phase 4) moves here: a state the risk's owner sets in one tap, a review date, and links to the tasks it threatens.
- **Budget and cost tracking** (E8). Budget lines and actual costs, typed in or imported from finance's Excel export, by role or by line, never by person. Work done comes from schedule progress, explained in plain words.
- **The Phase 1b plans draw on the registers.** The stakeholder register, responsibility matrix, risk register and communication plan, free text until now, are drawn from the live registers, with a frozen copy kept at each approval.
- **From the old 3b:** the scope guard and change requests (`docs/living-plans.md` section 8); the decision log with options and consequences, the choice and its reason, what happened since and how it turned out (section 10); searchable project memory (section 11), which now also finds register entries.
- **Exports.** Every register exports to Excel, Word and PDF, in Arabic or English, in a clean, standard layout a PMO would accept.
- **Showing the data.** The pattern of section 7 of the additions on Today, every Plan and Run page, and Report → Stages: one sentence that states the answer, one visual that shows why, and the detail below or one tap away. The visuals: Today's ring; the timeline of milestones and phases; the RACI grid with gaps and conflicts marked; the risk map; the stakeholder map; dependency chains with the longest chain to the finish; the work-status bar; workload against capacity; the confidence trend of each commitment; commitment chains; and the lifecycle track with the current stage marked, on Report → Stages, which is Report's home in this step. All come from one shared chart set (E12), and each follows every rule for a visual in `docs/design-system.md` section 14.5.
- **Deputy:** drafting register entries, checking client requests and laying out decision options (section 6).
- **Changes to built work that the design asks for**, made in this step's build and not before:
  - the Delivering stage becomes «التسليم» and the Keeping on course band ends «والتسليم» (E23);
  - the Phase 1b plan "Schedule" becomes "Schedule baseline" «خط الأساس للجدول الزمني» in the interface's plan names (E22);
  - the heading of the risks page becomes «المخاطر والمشكلات»;
  - Deputy moves from the toolbar to the sidebar and the rail;
  - the stage ring's done segments become ink, with an outline on the current one (`docs/design-system.md` section 9);
  - the Schedule timeline's colours follow the table in `docs/design-system.md` section 14.2;
  - the new sub-page row component (`docs/design-system.md` section 9);
  - UX-12's list of at-risk commitments for the sponsor shows dated reasons only, as section 3.2 sets.

**Done when**, on the seeded demo: every role lands on its own Today; Layla Haddad, the PM, reaches the Schedule in one tap from Plan's home; no role is offered a page it cannot use on desktop, tablet or phone; and every space opens with one sentence, at most three things and "Show more". Every register listed above is in Plan in English and Arabic, opens on a plain list, and shows its full table one tap away. A database test proves that a risk is one row seen through both the risk register and the RAID log, and that a change made in one shows in the other. Starting the registers on the demo contract fills the stakeholder rows, the matrix's rows, the communication items and the quality checks by code, with Deputy off; with Deputy on, it also drafts risks, assumptions, dependencies, benefits and the matrix's letters. Every entry names its source, an entry whose number is in none of its sources is dropped with a count on screen, and all stay drafts until Layla or Hana Aziz, the co-manager, confirms them. No budget line, cost, stakeholder assessment, change request or decision is drafted. Row-level security tests prove that no team member, sponsor or guest reads a draft; that Yousef Karim, a team member, reads only the entries they own or are named in, every approved version of the responsibility matrix, and no version of the stakeholder register, risk register or communication plan; and that an observer reads no register entry and no budget line. A test signs in as Omar Saleh, the sponsor, and finds no check-in, no confidence trend, and no at-risk or will-miss mark from a check-in in any response. Each gap check, the four the additions name and the eight the registers add, fires on a fixture that has the gap and stays silent on one that does not, and dismissing one needs a reason, which is kept. A risk's owner changes its state in one tap. Budget lines and costs imported from a finance spreadsheet fixture show budget spent against work done, with no cost tied to a person. The four Phase 1b plans show the live registers and keep a frozen copy at each approval. Every register exports to Excel, Word and PDF in both languages, and the files open correctly. Items 1, 4 and 5 of gate 3b in `docs/living-plans.md` section 1.2 pass (scope guard, decisions, memory), with memory also finding register entries, and reports and minutes once steps 3c and 3e add them; readiness checks decisions logged, changes handled and requests checked (item 6). Report → Stages marks the current stage on the lifecycle track. Every Today, Plan and Run page, and Report → Stages, passes the "cover the text" check. Each visual's title states its answer; touching any part opens the items behind it; no meaning rests on colour alone; no pie chart, 3D chart, needle gauge or decoration appears; a phone shows at most one main visual above the fold, drawn for the phone rather than shrunk; values are labelled on the visual, not in a legend; and numerals follow the person's setting. Each visual also has a text equivalent, runs right to left in Arabic, has designed empty, loading and too-little-data states and a reduced-motion version, and is in the screenshot review. The changes to built work listed above are in the screenshots, in English and Arabic. Every feature works with Deputy switched off.

#### Step 3c. Reports and the sponsor

- **Six ready-made reports:** weekly status, monthly report, steering committee pack, sponsor one-page summary, client progress report, milestone and closure report.
- **Drafted, then owned by the PM.** Code composes every figure from project data, and each figure links to its source. Deputy writes the words (section 6). Anything the PM changes by hand is marked as edited. Nothing is sent before the PM approves it, through step 3a's outgoing documents.
- **Audience-aware.** The same facts are written differently for a client, a sponsor and the team. Internal items (internal risks, margin, team issues) are left out of external reports by default and flagged if the PM adds them.
- **Organisation templates and branding** in Word and PowerPoint, with named fields Almodeer fills; no PDF templates. A PDF uses Almodeer's own layout with the chosen template's branding (E16). Organisation owners and admins upload templates in the Organisation settings sheet, which first appears in this step.
- **Formats:** PDF, Word and PowerPoint, plus a live link (E15) that lives 1 to 90 days, 30 by default (E28). Arabic, English, or both side by side.
- **Scheduling.** Reports are prepared automatically on the dates the communication plan sets, and sent only after the PM approves them. The rules are those of `docs/living-plans.md` section 9.1, widened in `docs/reports-and-sponsor.md` section 12.9. A sweep every 15 minutes queues a job for each report due in the project's own today (E27), and each job runs as the manager who confirmed the rule and under row-level security, so a report is prepared on its date even when nobody opens the project; preparing on open stays as the catch-up.
- **History.** Every sent report is kept as a frozen copy, with what was reported and to whom.
- **Custom reports in words** (E19), saved and reused.
- **The sponsor's home** (E7). In this order: one sentence on status with the likely finish date; milestones done and next; budget spent against work done; the top three risks in plain words; what the PM needs from the sponsor (decisions, approvals, escalations) with a button to act; what changed since they last looked. It works on a phone and needs no training. The sponsor approves, decides and comments, and never edits the project. A sponsor with several projects sees them as a short list, worst first. The sponsor never sees anyone's confidence, people prompts or the private review, enforced at the data layer from step 3b and tested again here for everything the home adds (section 3.2).
- **Live status.** No publishing step and no delay: the sponsor sees the same evidence-based status as the PM, from the written rule (E9, with the hold times of E24), with the time it was last updated. The PM can attach a note, which appears beside it, but cannot change, hide or hold back the status itself (E20).
- **The Today warning.** Before the rule changes what the sponsor sees, for example from on track to at risk, Today warns the PM, naming the day of the change, so a sponsor's call never surprises them.
- **The Report space:** seven health rings, one per performance domain, each with its reasons, for the project manager and co-manager only (E30); the finish forecast as a range, the likely date with its spread against the contract date, with the method in plain words; budget spent against work done, with the forecast to completion; and closure work on Report → Stages, beside the lifecycle track that step 3b put there. From this step Report's home names the current stage in its eyebrow line and links to Stages. These are the first honest versions of the seven domain dials and the forecast, pulled forward from Phase 4. With too little data, each one says so in words and draws nothing misleading; when that is so is set by E25 and E26.
- **The project's confidence trend** on Run → Commitments, for the project manager and co-manager: each week, how many commitments' latest check-in is at risk or will miss, drawn from the check-in history, as counts only and never by person (`docs/reports-and-sponsor.md` section 5.5). Step 3b drew the trend of each commitment.
- **Since you last looked** (UX-39) merges here: what changed since each person's last visit, for the sponsor and for everyone else, going back at most 30 days and 200 lines (E29).
- **One look everywhere.** A chart drawn in a report looks the same as in the app (E12).

**Done when**, on the seeded demo: each of the six ready-made reports drafts from project data, every figure opens its source, and a hand edit shows as edited; Layla approves one and exports it as PDF, Word and PowerPoint in English, Arabic and both side by side, and the files open correctly. An internal risk added to a client progress report is flagged before approval. A Word template fixture and a PowerPoint template fixture fill correctly, the PDF made with the Word fixture chosen is in Almodeer's layout and carries the fixture's logo, and a PDF template is refused with the reason. An external live link shows the approved, frozen version and is refused once it expires, while a signed-in internal reader sees the live view. With the clause 6.2 rule confirmed as in step 3a, a server test moves the pinned date week by week and runs the sweep and the job queue at each step, without anyone opening the project. It finds the 11 March and 25 March 2027 progress reports prepared exactly once each, and opening the project as well prepares nothing more. Neither can be sent before Layla approves it; a report not marked sent by its date shows as late in readiness from the next day, and memory finds sent reports. Report history answers "What did we tell Qamar in March 2027?" with each report sent that month and its recipients. One fixture report drafted for the client and again for the team carries the same figures in different wording. The SVG of a chart in an exported report is the same drawing, from the same data, as the app renders. A custom report asked in words is saved and run again, a request outside the catalogue is refused with an explanation, and the same saved report shows Yousef Karim, a team member, only what they may read. Omar Saleh, the sponsor, opens their home on a phone and sees the six blocks in order; they decide a decision addressed to them with a one-line reason, approve and comment, and cannot edit anything; their status matches Layla's, with the same updated time and Layla's note beside it, and Layla has no way to change, hide or hold it back. "How this status is set" shows the same plain words of the rule on Layla's screen and on Omar's. On a fixture, a softer signal that has held for less than the time the rule states changes neither screen, and once it has held that long both change on the same day. Tests prove that no request made as the sponsor returns a check-in, a confidence level tied to a person, a people prompt or a private review. A fixture moves towards a status change the rule foresees, and Layla's Today names the day of the change before Omar's screen changes. A fixture sponsor with two projects sees them worst first. In Report, each of the seven rings gives its reasons, the finish forecast shows its range against the contract date with its method in plain words, budget against work done shows the forecast to completion, Report → Stages marks the current stage on the lifecycle track with closure work under Closing, and Report's home names the stage in its eyebrow line, linked to Stages; with too little data, each says so in words. The rings show for Layla and Hana and for no other role, and no report or export draws them. On Run → Commitments Layla sees the project's confidence trend, which on the seed draws no line and says in words that there are not enough check-ins yet to show a trend; Yousef and Omar are not shown it. Every new visual meets the same rules as in step 3b's gate. "Since you last looked" lists what changed since the person's last visit, and each line clears once opened.

#### Step 3d. Meetings

- **Anyone on the project except observers can propose a meeting** (E33). The PM is not a secretary. The proposer gives a purpose, the people needed and a length. The purpose is required: a meeting without one cannot be proposed. An observer who is invited answers the times offered, like any invitee.
- **Three best slots** from the free and busy times of the invitees in the proposer's own party (E34; everyone else answers by tapping), working hours, time zones and each country's working week (Sunday to Thursday is common here), with prayer times as a setting. Free and busy times come from Microsoft Graph's getSchedule. Working days, hours, time zones and prayer settings come from Almodeer's own working patterns, not from the mailboxes. getSchedule is chosen over findMeetingTimes because Almodeer ranks the slots itself and getSchedule needs the narrower permission, Calendars.ReadBasic (`docs/research/teams-and-calendars.md` section 1).
- **Invitees pick.** They tap the slots that suit them. When everyone required shares a slot, the proposer confirms with one tap, and Almodeer books it from the proposer's own account with a Teams meeting. If no slot works, it offers the next three and says who is blocking.
- **No invitation nobody approved.** Graph sends the invitations as soon as the event is created, and this cannot be turned off (same file, section 2), so the proposer's confirmation always comes before Almodeer creates the event. The invitation holds the meeting's purpose and nothing else from the project.
- **Without a connected calendar** (E36). A proposer with no connected calendar, such as a client representative whose calendar is not connected, still gets three times, chosen from working patterns and answers only. After agreement they book the time in their own calendar and record it in Almodeer. Almodeer creates no event for them.
- **External invitees** with no shared calendar get a link to pick a slot, with no account needed. The link carries a random token stored only as its hash, expires, and opens only that meeting. The proposer sends it from their own mail.
- **A brief for each attendee** with an account (E35), before the meeting: the purpose, the open commitments between the attendees, and the decisions needed for those who may read decisions, built only from what that attendee may see. An external invitee with no account has no brief; their invitation holds the purpose. The PM's own meeting brief from Phase 2 stays as it is.
- **Behind a calendar interface.** Microsoft 365 first, through Graph (E3); Google Workspace follows in Phase 5 behind the same interface. Everything works end to end against a fake calendar provider in tests and in the demo.
- **The narrowest permissions, for the IT administrator to review:** delegated Calendars.ReadBasic to read free and busy times, and delegated Calendars.ReadWrite to create the event on the proposer's own calendar. Microsoft's permissions reference shows neither needing admin consent, though a tenant's own consent policy may still require it (same file, section 6). The full list for both steps is in `docs/meetings-and-minutes.md`.
- **External dependency.** Live use needs the customer's Microsoft 365 tenant: an app registration there and an administrator to consent, like the owner's accounts for the store gate.

**Done when**, against the fake calendar provider: a meeting proposed without a purpose is refused, and so is a meeting proposed by an observer. Yousef Karim proposes one with a purpose, the people needed and a length, and is offered three slots that respect each invitee's working days and hours, time zone and prayer-time setting in the fixture calendars. The invitees pick; once everyone required shares a slot, Yousef is asked to confirm, and only that tap creates the event with an online meeting on Yousef's calendar: the fake provider records exactly one create call, and none without the tap. When no slot suits everyone, the next three are offered with the names of who is blocking. Khalid Mansour of Qamar, who has no account, picks a slot through the link, which opens nothing else and is refused once it expires; Khalid gets no brief, and the invitation they receive holds only the purpose. Before the meeting, each attendee with an account has their own brief with the purpose, the open commitments between the attendees and the decisions needed, for those who may read decisions, and a client attendee's brief holds nothing internal. Hana Aziz, with no calendar connected, proposes a meeting, is offered three times from working patterns with "No calendars were read", books the agreed time in their own calendar and records it, and the fake provider records no call. The Microsoft 365 adapter sits behind the same calendar interface as the fake provider, and the permissions are listed for the IT administrator; it is tried live once the customer's tenant exists.

#### Step 3e. Minutes

- **The speech evaluation comes first** (`docs/speech-evaluation.md`): the method, the harness, text normalisation and scoring now, with the sanity check on public sets (E4); the results and a recommendation when the customer's audio and the owner's speech accounts exist (E5). Scores cover word accuracy, speaker separation, names and technical terms, and cost.
- **Four ways in:** the PM's notes; an uploaded transcript file (Teams VTT); Teams' own transcript and recording, read through Graph after the meeting (E13); and a one-tap recording on the phone, sent through a swappable speech service. Almodeer trains no speech model of its own. For Levantine or mixed meetings, the Teams recording goes through the service that wins the evaluation (E14). In production no speech service is set up until the evaluation has a result, so until then the phone's Record button stays hidden and Levantine or mixed Teams meetings use Teams' transcript only; tests and the demo use the fake speech service (`docs/meetings-and-minutes.md` sections 10.5 and 11.2).
- **The draft:** a short summary, decisions, commitments (who, what, to whom, by when), open questions and risks, each linked to the moment in the transcript, or the note line, it came from.
- **Formal minutes** in the organisation's template, in Arabic, English or both, exported to Word and PDF; as for reports, the PDF uses Almodeer's own layout (E16). Written in the meeting's language, in proper formal Arabic even when the speech was dialect.
- **The PM approves first.** Nothing becomes a commitment, decision or risk, and nothing is sent to attendees, until the PM has reviewed, corrected and approved the minutes.
- **A per-project glossary** of names, client terms and product names, given to the speech service to improve accuracy.
- **Visible, never hidden** (E13). Our Teams app in the meeting chat is the named presence and posts a notice there, and the organiser can turn the agent off for any meeting by removing it. Nothing is fetched for a meeting until the app's presence is confirmed, and how the organiser's removal is detected on Microsoft 365 is settled at the first test in the customer's tenant (`docs/meetings-and-minutes.md`). A phone recording runs only on an open, visible screen. No consent flow is built (E17).
- **Where audio and transcripts are processed and stored** (E6). Teams keeps a non-channel meeting's recording and transcript in the organiser's OneDrive, by default for 120 days (`docs/research/teams-and-calendars.md` section 5). With the customer's written agreement, Almodeer copies the transcript text into its own database in AWS me-central-1. For Levantine or mixed meetings it also keeps the audio track of the Teams recording, never the video, and a phone recording is stored there from its first chunk. Speech is processed in the Gulf when quality is comparable, and any processing outside it is named in the privacy notice.
- **How long each is kept** (`docs/meetings-and-minutes.md`, retention):
  - transcripts: for the life of the project, as the source of the minutes, read by the PM and co-manager only;
  - an uploaded transcript file: not kept once parsed;
  - audio (a phone recording, or the audio track of a Teams recording): deleted when the minutes are approved, unless the organisation keeps audio; a manager can delete it sooner, and the record of each deletion stays;
  - Teams' own copies: left under the tenant's own expiry in the organiser's OneDrive. Almodeer does not delete them and does not ask for the permission to;
  - the speech service's copies: deleted after each job where the service allows.
- **Permissions added in this step:** delegated OnlineMeetings.ReadWrite to set the Teams meeting's spoken language, recording and transcription options (no admin consent in Microsoft's permissions reference), and delegated OnlineMeetingTranscript.Read.All and OnlineMeetingRecording.Read.All to read the transcript and recording, both needing admin consent (`docs/research/teams-and-calendars.md` section 6).
- **External dependencies.** About two hours of the customer's mock meetings, with every speaker agreeing in writing on a form a lawyer has checked, and the reference transcripts made from them by hand; the owner's pass marks, signed off before any service's result is seen; a lawyer's check that the public sanity-check sets' licences allow a company's evaluation, as the research advises, before the sanity run; the customer's answer on where audio may be processed; the owner's speech service accounts and billing; the customer's written agreement to copy transcript text out of OneDrive into Almodeer (same file, section 5 and open question 8); and in the customer's tenant, admin consent for the two permissions above, a meeting policy that allows transcription and recording, Teams settings that allow Graph access to transcripts and speaker attribution (same file, sections 3 and 6), and custom Teams apps allowed, with organisers able to add Almodeer to meeting chats (same file, open question 11). `docs/speech-evaluation.md` section 2 lists the evaluation's dependencies in full, with what each is needed for.

**Done when**: `docs/speech-evaluation.md` holds the method, the harness and the scoring; once a lawyer has checked their licences, as the research advises (the owner's dependency, before this run), the harness scores the CC0 and CC-BY sanity-check sets end to end through the fake speech service, labelled as not representative; and the recommendation waits only on the customer's audio and the owner's accounts, stated as external dependencies. On the demo, minutes are drafted from Layla's notes, from a Teams VTT fixture in Arabic and English with speaker tags, from a Teams transcript fixture read through the fake provider, and from a short phone recording through a fake speech service, all fixtures written by us and labelled as such. Every decision and commitment in each draft opens the note line or transcript moment it came from, and the project's glossary reaches the speech request. The formal minutes export to Word in an organisation template fixture and to PDF in Almodeer's layout, in Arabic, English and both. Nothing becomes a commitment, decision or risk, and nothing is sent, until Layla approves; then each ticked item is a real record that links back to the minutes. As in the old gate 3b (`docs/living-plans.md` section 1.2, item 3), an action has a due date only when the cited note or transcript moment itself gives a date with a year, and memory finds approved minutes. After approval the audio is deleted unless the organisation's setting keeps it, and a test checks both the stored file and the record of its deletion. When the organiser removes the agent from a meeting, no transcript or recording is fetched for it, and nothing is fetched while the agent's presence is unknown. Row-level security tests prove that only Layla and Hana read transcripts, recordings, the glossary and the notes behind minutes, and Yousef Karim, reading the approved minutes, sees each item's time in the meeting and not the transcript. An uploaded transcript file is gone once parsed. One tap records in the phone's browser, through the fake speech service; in production the Record button stays hidden until a speech service is set up.

#### After step 3e

The New project and Organisation area (UX-42) is built next, before Phase 4.

### Store release gate

Its content is unchanged (section 8). It is scheduled after Phase 3, by the owner's choice of 6 December 2026, and is built when the owner's Apple Developer, Google Play and Expo accounts exist, an external dependency (`docs/status.md`). Phone recording for minutes is built for the browser in step 3e and is offered in production once a speech service is set up; recording with the screen locked needs the native app and comes with this gate.

### Phase 4. Foresight

What remains after step 3c: the rehearsal room (likely failure modes before kickoff); the time machine (change an assumption, see schedule, cost and promises reshape); deeper probabilistic forecasts, building on step 3c's finish forecast, with the method in plain words and the basis stated; the silence radar; the private milestone review. The seven domain dials moved to step 3c as the health rings.

### Phase 5. Closure and scale

The closure pack (handover and acceptance); measuring benefits after go-live, on the benefits tracker built in step 3b; the full portfolio view for the PMO (a sponsor's short list of their own projects arrives in step 3c); integrations with email and chat; Google Workspace calendar, behind the calendar interface of step 3d. Lessons learned are a register from step 3b.

## 8. Platforms

- **One codebase** produces the desktop web app, tablet and phone web layouts, and the iOS and Android apps (see `docs/architecture.md`).
- **Now:** desktop web is the reference for the owner's daily use. Every screen also has a designed phone layout from the same phase; nothing is "desktop only".
- **Store release gate** (scheduled after Phase 3, by the owner's choice of 6 December 2026, when the owner's accounts exist): native iOS and Android builds, true system Liquid Glass on iOS, native tab bar and sheets, offline read, capture and approve, camera scan to source document (digital capture of a page as an image source, shown as an image, never OCR'd into facts), share-in, biometric lock, app-switcher privacy, actionable notifications, widgets. Phone recording for minutes (step 3e) works in the phone's browser before this gate, once a speech service is set up; recording with the screen locked needs the native app, so it arrives here.

## 9. Not in scope now (backlog)

- OCR of scanned documents (owner decision 18).
- Hijri calendar (owner decision 5).
- Integrations with email and chat (Phase 5; owner decision 15). Microsoft 365 calendar and Teams moved to step 3d (E3).
- **Google Workspace calendar** (Phase 5), behind the calendar interface built in step 3d. Its equivalents (a free and busy query, events with a Google Meet, Meet transcripts) are noted in `docs/research/teams-and-calendars.md` section 7.
- Billing and subscriptions (needed before selling outside the first customer).
- **A cash-flow forecast and the resource plan**, two of the four plans Phase 1b moved to the backlog (`docs/plan-set.md` section 2). Step 3b's registers cover the rest of those plans: the budget, quality and change control. The resource plan needs rates and availability per person, and Almodeer keeps no per-person timesheets or costs (E8).
- Read-aloud of the meeting brief (store release gate or later). Recording for minutes is step 3e.
- **Recording consent, a pre-launch item** (E17). Not built, at the owner's direction: no consent prompts, no start-of-meeting announcement and no per-country policy settings. Engineering's note: it should be in place before the first real meeting outside the test group is recorded, because a recording holds people's voices and what they said. What the law asks of such recordings, in each country where meetings are held, is not covered by `docs/research/`, so a lawyer reads it before that first recording, an external dependency on the owner. The data model reserves a recording-notice setting, so the flow can be added without rework. Until then the agent is always a visible, named presence that posts its notice in the meeting chat, the organiser can turn it off for any meeting, and a phone recording runs only on an open screen. What notice the customer's own Teams policies require is asked of the customer (`docs/research/teams-and-calendars.md`, open question 12).
- **A bot that joins meetings as a participant.** Not built. Microsoft's real-time media platform for bots is in developer preview and runs only on Windows Server in Azure, written in C# on .NET, which does not fit our AWS deployment. Recall.ai lists no Middle East region, and its Teams bot joins as an anonymous guest by default. Attendee's licence, the Elastic License 2.0, forbids providing it to third parties as a hosted or managed service that gives access to a substantial set of its features (`docs/research/teams-and-calendars.md` section 4). Revisit only on a real need, such as meetings on platforms other than Teams.
- **Teams Premium features are not relied on.** Almodeer works with the standard Teams transcript and recording. Meeting templates that would enforce recording need a Teams Premium licence for organisers, and Teams' multilingual speech recognition (Teams Premium or a Microsoft Copilot licence) does not list Arabic (`docs/research/teams-and-calendars.md` section 3).

## 10. How we will know it works

We do not score people. We look at the product's own effect, in aggregate and with consent:

- The share of extracted items the PM confirms without correction, and the share of citations that are correct (measured in CI and from corrections).
- The share of second-opinion challenges the PM accepts or adjusts, versus dismisses.
- Whether promises at risk are surfaced earlier than their due date, and by how much.
- Time from contract upload to an approved plan set.
- PMs telling us, in interviews, what they learned.

## 11. Where each addition is designed

One row for each requirement in the owner's additions of 6 December 2026, so that each can be followed from what was asked to the step that builds it and the sections that design it. The numbers follow the additions document: its section, then the requirement in order. P1 and P2 are its opening paragraph, R1 is the reply it asks for before building, and D1 to D3 are its "What to deliver first". "E" numbers are the decisions in section 2.2. Other documents cite these row numbers, so they do not change.

| # | The additions ask for | Built in | Designed in |
|---|---|---|---|
| P1 | Where the additions and the brief disagree, the additions win, and each conflict is reported | Done, 6 December 2026 | This document, section 2.3 |
| P2 | Everything in the main brief still applies: the PM grows, nothing invented, nothing leaves without approval, every fact shows its source, the design standard, Arabic and English, phone first | Every step; phone first is settled by E2 | This document, sections 2.2 (E2, E20), 4 and 7; `docs/design-system.md` |
| R1 | A reply before building (where each addition fits, data-model changes, questions, critique), then wait for the go-ahead | Done, 6 December 2026; the owner's answer delegated the decisions | This document, sections 2.2 and 7 |
| 1.1 | Today: what needs me now (decisions, approvals, commitments at risk, the next meeting) | 3b; the next meeting from 3d | `docs/spaces-and-registers.md` sections 3.1, 3.6 and 4; `docs/design-system.md` section 8.1; `docs/meetings-and-minutes.md` section 3 |
| 1.2 | Plan: contract and commitments, schedule, budget, people and roles, all registers | 3b | `docs/spaces-and-registers.md` sections 3.1, 3.3 and 3.4; `docs/design-system.md` section 8.1 |
| 1.3 | Run: work status, people, meetings, decisions | 3b; meetings from 3d | `docs/spaces-and-registers.md` sections 3.1 and 3.3; `docs/meetings-and-minutes.md` section 3; `docs/design-system.md` section 8.1 |
| 1.4 | Report: reports, the sponsor view, health and forecast | 3b (the space, opening on Stages), 3c (its contents) | `docs/spaces-and-registers.md` section 3.1; `docs/reports-and-sponsor.md` sections 3 and 4; `docs/design-system.md` section 8.1 |
| 1.5 | Deputy stays the centre button | 3b | `docs/design-system.md` sections 8.2 and 8.3; `docs/spaces-and-registers.md` section 3.1. Its place on iOS is open decision 1 in `docs/status.md` |
| 1.6 | Spaces, not stages: all always open, none locked | 3b | `docs/spaces-and-registers.md` sections 2 and 3.7 |
| 1.7 | The lifecycle shown as the path inside Report, with closure work | 3b (the path on Report → Stages), 3c (closure work); closure pack in Phase 5 | `docs/spaces-and-registers.md` sections 3.1 and 12; `docs/reports-and-sponsor.md` section 8; `docs/design-system.md` section 14.4 (lifecycle track) |
| 1.8 | Today stays the home screen | 3b (E1) | `docs/spaces-and-registers.md` sections 3.6, 3.7 and 4; `docs/design-system.md` section 8 |
| 1.9 | "Run" as the plainer word, and the plainest Arabic, reported | Decided: «التنفيذ» (E11); the Delivering stage becomes «التسليم» (E23) | This document, sections 2.2 and 5 |
| 1.10 | Each space opens on one sentence, at most three things, then "show more" | 3b | `docs/spaces-and-registers.md` sections 3.1 and 3.2; `docs/design-system.md` sections 8.1 and 14.1 |
| 1.11 | Propose a structure that tests better before building | Checked: the four spaces kept, with pages in two spaces (E18) | `docs/spaces-and-registers.md` sections 3.4 and 3.7 (the structures rejected) |
| 2.1 | Any project member can propose a meeting | 3d; observers answer but do not propose (E33) | `docs/meetings-and-minutes.md` section 4.2 |
| 2.2 | Purpose, people and length; no meeting without a purpose | 3d | `docs/meetings-and-minutes.md` section 4.1; `docs/architecture.md` section 3.10 |
| 2.3 | Three best slots from calendars, working hours, time zones, each country's working week, prayer times as a setting | 3d; calendars read only for the proposer's own party (E34) | `docs/meetings-and-minutes.md` sections 4.2 and 5; `docs/architecture.md` section 3.10 |
| 2.4 | Invitees tap slots; booked when everyone required accepts; otherwise the next three and who is blocking | 3d | `docs/meetings-and-minutes.md` sections 5.7, 5.8, 6.1 and 6.2 |
| 2.5 | Booked from the proposer's account after one confirmation; no invitation nobody approved | 3d; a proposer with no connected calendar books by hand (E36) | `docs/meetings-and-minutes.md` sections 6.3 and 6.5; `docs/architecture.md` section 4.1 |
| 2.6 | A short brief for each attendee before the meeting | 3d, for attendees with an account (E35) | `docs/meetings-and-minutes.md` section 9 |
| 2.7 | Microsoft 365 first through Graph, behind a calendar interface; narrowest permissions listed for IT | 3d (E3); Google Workspace in Phase 5 | `docs/meetings-and-minutes.md` section 8, with the IT administrator's list in 8.7; `docs/architecture.md` sections 3.10 and 17, with the permissions in 17.4 |
| 2.8 | External invitees pick a slot through a link, with no account | 3d | `docs/meetings-and-minutes.md` section 7; `docs/architecture.md` section 4.1 |
| 3.1 | Summary, decisions, commitments (who, what, to whom, by when), open questions, risks | 3e | `docs/meetings-and-minutes.md` section 12.1 |
| 3.2 | Formal minutes in the organisation's template, Arabic, English or both, Word and PDF | 3e (PDF in Almodeer's layout, E16) | `docs/meetings-and-minutes.md` section 12.6 |
| 3.3 | Every decision and commitment links to its moment in the transcript | 3e | `docs/meetings-and-minutes.md` section 12.3; `docs/architecture.md` section 3.11 |
| 3.4 | A draft the PM approves before commitments are added and minutes sent | 3e | `docs/meetings-and-minutes.md` sections 12.4, 12.5 and 12.7 |
| 3.5 | Gulf and Levantine Arabic mixed with English as the main requirement | 3e | `docs/speech-evaluation.md` sections 1 and 5; `docs/meetings-and-minutes.md` sections 10.4 and 11.2 |
| 3.6 | No speech model of our own; a third-party service behind an interface | 3e | `docs/meetings-and-minutes.md` section 11.1; `docs/architecture.md` section 3.11 |
| 3.7 | A bake-off on two hours of audio we may use, three or more services including Teams, scored and recommended | 3e: method, harness and scoring now; results when audio and accounts exist (E4, E5) | `docs/speech-evaluation.md` sections 2 to 9, with results in 11 |
| 3.8 | A per-project glossary | 3e | `docs/meetings-and-minutes.md` section 11.3; `docs/speech-evaluation.md` sections 7.3 and 7.4; `docs/architecture.md` section 3.11 |
| 3.9 | Written in the meeting's language; formal Arabic for minutes even from dialect | 3e | `docs/meetings-and-minutes.md` section 12.2 |
| 3.10 | An agent that attends and writes the minutes, joining the least intrusive way; Teams options and trade-offs | 3e (E13); a participant bot is not built (section 9) | `docs/meetings-and-minutes.md` sections 10.1, 10.4 and 10.7 |
| 3.11 | One-tap phone recording for meetings in person | 3e in the browser, against the fake speech service; live once the evaluation has a result and a speech service is set up; screen locked at the store gate | `docs/meetings-and-minutes.md` sections 10.5 and 11.2 |
| 3.12 | No consent flow now, open for later, listed as pre-launch | Backlog, pre-launch (E17) | This document, section 9; `docs/meetings-and-minutes.md` section 13.3; `docs/architecture.md` sections 3.11 and 4.1 (the reserved setting) |
| 3.13 | A visible, named participant the organiser can turn off; never hidden | 3e (E13) | `docs/meetings-and-minutes.md` section 10.6 |
| 3.14 | Audio deleted after approval unless kept; where audio and transcripts are processed and stored | 3e (E6) | `docs/meetings-and-minutes.md` sections 13.1 and 13.2; `docs/architecture.md` section 3.11 |
| 4.1 | Every standard project record, in Plan, so no side spreadsheet is needed | 3b | `docs/spaces-and-registers.md` sections 3.3 and 6 |
| 4.2 | Responsibility matrix (RACI) | 3b | `docs/spaces-and-registers.md` section 6.1; `docs/architecture.md` section 3.8 |
| 4.3 | RAID log | 3b | `docs/spaces-and-registers.md` section 6.2; `docs/architecture.md` section 3.8 |
| 4.4 | Risk register | 3b | `docs/spaces-and-registers.md` section 6.2; `docs/architecture.md` section 3.8 |
| 4.5 | Stakeholder register, issue log, assumption log, dependency log | 3b | `docs/spaces-and-registers.md` sections 6.3 and 6.4; `docs/architecture.md` section 3.8 |
| 4.6 | Change log and change requests, decision log, lessons learned | 3b | `docs/spaces-and-registers.md` sections 6.5 to 6.7, 9 and 10, reusing `docs/living-plans.md` sections 8 and 10; `docs/architecture.md` section 3.8 |
| 4.7 | Communication plan, schedule and milestones, budget and cost tracking, quality and acceptance checklist, benefits tracker | 3b | `docs/spaces-and-registers.md` sections 6.8 to 6.12; `docs/architecture.md` section 3.8 |
| 4.8 | One record, many views | 3b | `docs/spaces-and-registers.md` section 5; `docs/architecture.md` section 3.8 |
| 4.9 | Filled for the PM: drafted from the contract, kept current, confirmed by the PM | 3b, with what is never drafted in E31; from meetings and the people they bring in once 3d exists; from approved minutes once 3e exists | `docs/spaces-and-registers.md` sections 6.3, 6.10 and 8; this document, sections 2.2 (E31) and 6 |
| 4.10 | Plain view first, the full table one tap away | 3b | `docs/spaces-and-registers.md` section 6 (each register's plain list and full table); `docs/design-system.md` section 8.1 |
| 4.11 | Checked for gaps | 3b | `docs/spaces-and-registers.md` section 7 |
| 4.12 | Exports to Excel, Word and PDF, Arabic or English, in a layout a PMO accepts | 3b | `docs/spaces-and-registers.md` section 14 |
| 4.13 | Aligned with the PMBOK Guide, in our own words | 3b | `docs/spaces-and-registers.md` section 6; `docs/pmi-alignment.md` sections 2.5 and 3 |
| 5.1 | The sponsor never needs to ask "where are we?" | 3c | `docs/reports-and-sponsor.md` section 11 |
| 5.2 | A separate read-only role with its own home, good on a phone, needing no training | 3c (E7) | `docs/reports-and-sponsor.md` sections 11 and 11.5; `docs/design-system.md` section 14.4 (sponsor home) |
| 5.3 | Status and likely finish, milestones, budget against work done, top three risks, what the PM needs, what changed, in that order | 3c | `docs/reports-and-sponsor.md` section 11.1; `docs/design-system.md` section 14.4 |
| 5.4 | Approve, decide and comment, never edit | 3c | `docs/reports-and-sponsor.md` sections 11.2 and 11.3; `docs/architecture.md` sections 3.9 and 4.1 |
| 5.5 | Several projects as a short list, worst first | 3c | `docs/reports-and-sponsor.md` section 11.4 |
| 5.6 | No team confidence data, people prompts or private review | 3b at the data layer, when the sponsor first sees the spaces (E32); 3c for the home | `docs/reports-and-sponsor.md` section 16; `docs/spaces-and-registers.md` section 16; `docs/architecture.md` section 4.1; this document, section 3.2 |
| 5.7 | Live status with its update time and the PM's note; the PM cannot change, hide or hold it back | 3c (E9, E20, E24) | `docs/reports-and-sponsor.md` section 9, with the note in 9.7; `docs/architecture.md` sections 3.9 and 4.1 |
| 5.8 | Today warns the PM before the sponsor's status changes | 3c | `docs/reports-and-sponsor.md` section 10 |
| 6.1 | Reporting lives in Report and is drafted from project data in minutes | 3c | `docs/reports-and-sponsor.md` sections 4 and 12.1 |
| 6.2 | Six ready-made reports | 3c | `docs/reports-and-sponsor.md` section 12.2 |
| 6.3 | Drafted, then owned by the PM; every figure sourced; hand edits marked | 3c | `docs/reports-and-sponsor.md` sections 12.3 and 12.4; `docs/architecture.md` section 3.9 |
| 6.4 | Audience-aware; confidential items left out of external reports and flagged | 3c | `docs/reports-and-sponsor.md` section 12.5; `docs/spaces-and-registers.md` section 5 (the mark on each entry) |
| 6.5 | Organisation templates and branding | 3c (E16) | `docs/reports-and-sponsor.md` section 12.6; `docs/architecture.md` section 3.9 |
| 6.6 | PDF, Word, PowerPoint and a live link; Arabic, English or both | 3c (E15, E16, E28) | `docs/reports-and-sponsor.md` sections 12.7 and 12.8 |
| 6.7 | Prepared on the communication plan's schedule, sent only after approval | 3c (E27) | `docs/reports-and-sponsor.md` section 12.9 |
| 6.8 | History of every sent report, what and to whom | 3c | `docs/reports-and-sponsor.md` section 12.10; `docs/architecture.md` section 3.9 |
| 6.9 | Custom reports asked in words and saved | 3c (E19) | `docs/reports-and-sponsor.md` section 12.11; `docs/architecture.md` section 3.9 |
| 7.1 | Every page easy to read at a glance: one sentence, one visual, then the detail | 3b for Today, Plan and Run; 3c for Report and the sponsor; 3d and 3e for their pages | `docs/design-system.md` section 14.1; `docs/spaces-and-registers.md` section 12; `docs/reports-and-sponsor.md` section 4; `docs/meetings-and-minutes.md` section 3.1 |
| 7.2 | Today: a small ring that closes as items are handled | 3b | `docs/design-system.md` section 14.4; `docs/spaces-and-registers.md` section 4 |
| 7.3 | Plan: timeline of milestones and phases, vertical on a phone, horizontal on desktop, today marked | 3b | `docs/design-system.md` section 14.4; `docs/spaces-and-registers.md` sections 6.9 and 12 |
| 7.4 | Plan: RACI grid with gaps and conflicts highlighted | 3b | `docs/design-system.md` section 14.4; `docs/spaces-and-registers.md` sections 6.1 and 12 |
| 7.5 | Plan: risk map, 3 by 3 on a phone, 5 by 5 on larger screens | 3b | `docs/design-system.md` sections 14.3 and 14.4; `docs/spaces-and-registers.md` sections 6.2 and 12 |
| 7.6 | Plan: stakeholder map (influence by interest) | 3b | `docs/design-system.md` section 14.4; `docs/spaces-and-registers.md` sections 6.3 and 12 |
| 7.7 | Plan: dependency chains with the longest chain to the finish | 3b | `docs/design-system.md` section 14.4; `docs/spaces-and-registers.md` sections 6.4 and 12 |
| 7.8 | Run: one stacked bar, done, moving, stuck | 3b | `docs/design-system.md` section 14.4; `docs/spaces-and-registers.md` section 12 |
| 7.9 | Run: workload bars per person against capacity | 3b | `docs/design-system.md` section 14.4; `docs/spaces-and-registers.md` section 12 |
| 7.10 | Run: confidence trend per commitment and for the project | 3b for each commitment; 3c for the project | `docs/design-system.md` section 14.4; `docs/spaces-and-registers.md` section 12; `docs/reports-and-sponsor.md` section 5.5 |
| 7.11 | Run: commitment chains | 3b | `docs/design-system.md` section 14.4; `docs/spaces-and-registers.md` section 12 |
| 7.12 | Report: seven rings, one per performance domain | 3c, for the managers only (E30) | `docs/reports-and-sponsor.md` section 5; `docs/design-system.md` section 14.4 |
| 7.13 | Report: forecast range against the contract date | 3c (E25) | `docs/reports-and-sponsor.md` section 6; `docs/design-system.md` section 14.4 |
| 7.14 | Report: budget spent against work done, with the forecast to completion | 3c (E26) | `docs/reports-and-sponsor.md` section 7; `docs/design-system.md` section 14.4 |
| 7.15 | Report: lifecycle track with the current phase marked | 3b, on Report → Stages; closure work 3c | `docs/spaces-and-registers.md` sections 3.1 and 12; `docs/reports-and-sponsor.md` section 8; `docs/design-system.md` section 14.4 |
| 7.16 | Sponsor: status sentence, milestone track, budget against work, top risks on the risk map | 3c | `docs/reports-and-sponsor.md` section 11.1; `docs/design-system.md` section 14.4 |
| 7.17 | Each visual answers one question, and its title is the answer | 3b onwards | `docs/design-system.md` section 14.5 |
| 7.18 | Every part of a visual opens the items behind it | 3b onwards | `docs/design-system.md` section 14.5 |
| 7.19 | Colour never the only signal; semantic colour only where attention is needed | 3b onwards | `docs/design-system.md` sections 14.2 and 14.5 |
| 7.20 | No pie charts, 3D charts, needle gauges or decoration | 3b onwards | `docs/design-system.md` section 14.5 |
| 7.21 | One main visual above the fold on a phone; redrawn for each screen, never shrunk | 3b onwards | `docs/design-system.md` sections 14.3 and 14.5 |
| 7.22 | Values labelled on the visual rather than in a legend | 3b onwards | `docs/design-system.md` section 14.5 |
| 7.23 | Changes animate, with a reduced-motion alternative | 3b onwards; movement from what the reader last saw from 3c | `docs/design-system.md` sections 7 and 14.5 |
| 7.24 | A text equivalent, right to left in Arabic, numerals as the user sets them | 3b onwards | `docs/design-system.md` section 14.5 |
| 7.25 | Designed empty, loading and too-little-data states | 3b onwards | `docs/design-system.md` section 14.5 |
| 7.26 | The same data drawn the same way in reports and in the app | 3b; reports from 3c | `docs/design-system.md` section 14.6; `docs/reports-and-sponsor.md` section 12.7 |
| 7.27 | Native charting where good enough, with one shared visual language | Done differently: one shared chart set of our own (E12) | `docs/design-system.md` sections 14.2 and 14.6 |
| 7.28 | The "cover the text" check on every page | Every step's screen review | `docs/design-system.md` section 12 |
| D1 | Update the PRD, the architecture and the data model for all six additions | 6 December 2026, this version; brought into line on 7 December 2026 | This document; `docs/architecture.md` sections 3.8 to 3.13 and 4.1 |
| D2 | The revised navigation as screens before any feature code | Drawn on 7 December 2026, before step 3b's feature code | `docs/design-review/additions/review.md`; `docs/design-system.md` section 8; `docs/spaces-and-registers.md` section 3 |
| D3 | The order: spaces, registers, reports and the sponsor, meeting proposals, the meeting agent last | Followed: 3b, 3c, 3d, 3e | This document, section 7 |
