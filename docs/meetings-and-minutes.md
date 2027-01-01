# Meetings and minutes (steps 3d and 3e)

`docs/prd.md` section 7 gives steps 3d and 3e their bullets and their "Done when". This note designs the build. The owner's additions ask for two things:

1. **Meetings anyone can propose** (requirements 2.1 to 2.8 in `docs/prd.md` section 11): a purpose, the people needed and a length; three good times from calendars, working hours, time zones, each country's working week and prayer times; invitees pick; Almodeer books from the proposer's own account after one confirmation; a link for people with no account; a short brief for each attendee.
2. **A meeting agent that drafts minutes** (requirements 3.1 to 3.14): a summary, decisions, commitments, open questions and risks, each linked to the moment it was said; formal minutes in the organisation's template, in Arabic, English or both; nothing becomes a record or reaches anyone until the project manager approves.

They are built as two steps, each with its own gate, review, journeys and status report.

- **3d, Meetings:** proposals, slot finding, answers, booking, the slot link, attendee briefs, and the calendar interface with a fake provider and a Microsoft 365 adapter.
- **3e, Minutes:** the speech evaluation (`docs/speech-evaluation.md`), the four ways in, the speech interface and the glossary, drafting, approval, formal minutes, and retention.

Why this order: minutes need meetings to hang on, and their speech service waits on the evaluation. Shipping 3d first puts booking, the step with the most visible consequence (an invitation in other people's calendars), in front of the owner before anything is recorded.

The decisions this note follows are E3, E4 (as changed on 7 December 2026), E5, E6, E13, E14, E16 (as changed on 7 December 2026), E17, E20, E21, E33 to E36, E38 and E40 in `docs/prd.md` section 2. Minutes from the project manager's notes were designed in `docs/living-plans.md` sections 9.4 and 9.5. They are reused here and widened to transcripts. Where the two notes differ on minutes, this note applies.

## 0. What changed on 1 January 2027

This note was written on 6 December 2026, before the app's new look and before it was made ready for any host. The owner asked for the whole of it on 1 January 2027: the app is to hold the integrations, and whoever runs it connects any account they want. Where a later section says otherwise, this one holds.

1. **The pages follow the new look** (`docs/ui/house-style.md`, and the pages built since). Section 3.1's sentences, drawings and sizes are history: what each page must answer stays, how it looks is drawn anew. Each page leads with one large true thing, and everything else is quieter.
2. **Whoever hosts Almodeer registers it once with Microsoft and once with Google**, and puts the two ids and secrets into its settings. After that **each person connects their own account** under "Connected accounts", and disconnects it there. Any work account can be connected, from any organisation that allows it (decision E188). The steps are in `docs/connect-microsoft.md` and `docs/connect-google.md`.
3. **Google Calendar and Google Meet are in this step**, behind the same interface (E188). Section 8.5's calls are the adapter.
4. **Almodeer sends email when a person presses Send, and at no other time** (E189): the invitation to join, the times for somebody without an account, approved minutes, and an approved report or closure pack. It goes out through any mail server that speaks SMTP, named in the settings, in the person's name with their address to reply to. Without a mail server every one of them is a link or a text to copy, as today. Nothing is sent by a schedule, and nobody gets notices by email.
5. **No Teams app of our own** (E190). Teams itself tells everyone when its transcription starts. Almodeer reads only what Teams or Meet kept, only for a meeting whose organiser left "Minutes from the transcript" on, and the invitation says so in one line. Open item 2, and every rule about the agent's presence in the chat, fall away.
6. **Recording in Almodeer is off until an administrator switches it on** (E191), and whoever starts one says first that everybody present was told. There is one speech service to begin with, Azure AI Speech, behind the interface of section 11.1, set up in the settings. The evaluation of `docs/speech-evaluation.md` waits for the customer's audio, and nothing here says that one service is the best.
7. **Why a time was offered is one short line**, "Everyone whose calendar was read is free", and the rest of section 5.6's lines fold under it.
8. **Order.** Meetings, connected accounts and email; then minutes from notes and from a transcript; then a transcript read from Teams or Meet; recording last.

**Open items.** These stay open, and this note decides none of them. Each is listed here once, with who answers it and when; the sections that depend on one point back to this list. Until each is answered, everything runs end to end against fakes and fixtures, in tests and in the demo, and the server refuses those fakes in production (section 2).

| # | Open item | Who answers, and when | Until then |
|---|---|---|---|
| 1 | **The customer's Microsoft 365 answers:** an app registration in their tenant; whether an administrator consents to the two permissions marked Yes (section 8.7); delegated or application access; the Teams settings and meeting policies of section 8.7; private or channel meetings; the spoken-language setting; whether custom Teams apps are allowed in meeting chats; whether transcripts may be copied out of OneDrive into Almodeer, and for how long; where their Microsoft 365 data is stored; and what recording notice Teams shows and what notice their policies require Almodeer to show. These are the open questions in `docs/research/teams-and-calendars.md`, "Open questions for the product owner", among them 8, 11 and 12 | The customer, through the owner, before the first tenant test. What can only be seen in the tenant is tried at that test (section 8.9) | The fake calendar provider, and the stub of section 1.1, item 9 |
| 2 | **Our Teams app's packaging and presence detection:** how the app is packaged and allowed in a tenant, how it posts its notice in a meeting chat, and which delegated call and permission read whether it is still installed in a meeting chat. The research does not cover them (section 10.6) | Engineering, in a research note in `docs/research/` before the first tenant test; then tried live at that test (section 8.9, item 4) | The adapter reports the agent's presence as `unknown`, so nothing is fetched from Teams live, and live meetings use an uploaded transcript file |
| 3 | **The 3e permission upgrade on an existing connection:** asking for the 3e permissions on a calendar connection made in step 3d, and which permissions the new refresh token then carries. The research does not describe either (section 8.6) | Engineering, at the first tenant test (section 8.9, item 5) | The fake provider |
| 4 | **The prayer-time calculation method and library:** for each country the customer names, the method its official body uses and the cities to offer with their coordinates, each with its official source; and the library that computes the times | Engineering: a research note in `docs/research/` before step 3d is built; then a licence check when the library is added in step 3d, recorded in `docs/architecture.md` section 2 (section 5.3) | Prayer windows from a fixture written by us, with the method `fixture` |
| 5 | **The audio extraction tool**, which takes the audio track out of a Teams recording and converts audio to mono, and its licence | Engineering, in a short research note before step 3e is built, with the decision recorded in `docs/architecture.md` section 2 (section 10.4) | A fake behind an interface in `packages/speech` that passes its input through |
| 6 | **The licences of CAMeL Tools, `pyannote.metrics` and `uv`**, which `docs/research/` does not give | Engineering, a licence check when each is added to the scorer in step 3e, recorded in `docs/architecture.md` section 2 (`docs/speech-evaluation.md` section 9.6) | The scorer's hand-worked fixtures |
| 7 | **The speech evaluation's external dependencies:** the owner's accounts with each candidate vendor, with budget caps; about two hours of the customer's own mock meetings, every speaker agreeing in writing, held as Teams meetings in the customer's tenant so that Teams' own transcript is scored before anything is recommended; and a lawyer's check that the public sanity-check sets' licences allow a company's evaluation, as the research advises. The full list is `docs/speech-evaluation.md` section 2 | The owner and the customer: the lawyer's check before step 3e's sanity run, the rest before the deciding run | The sanity-check sets are not downloaded, and no speech service is set up in production (section 11.2) |
| 8 | **A lawyer's reading** of what the law asks of meeting recordings where meetings are held, for the pre-launch recording-consent item (`docs/prd.md` section 9) | The owner, before the first real meeting outside the test group is recorded (section 13.3) | No consent flow is built (E17) |

## 1. Done when

Both gates are checked on the seeded Qamar patient portal project. Today is pinned to Wednesday 10 March 2027 (`ALMODEER_TODAY=2027-03-10`). The calendar and speech providers are the fakes of sections 8.3 and 11.1, and Deputy answers from hand-written fixtures. The demo data is in section 16.

### 1.1 Gate 3d: meetings

1. **No meeting without a purpose.** The Propose button stays disabled until a purpose is typed. A direct call without a purpose is refused by the database's check on `meeting_proposal.purpose`, and a server test proves it. A proposal from an observer is refused too.
2. **Three slots, explained.** Yousef Karim proposes a 45-minute meeting with a purpose, four required people and one optional person, between Sunday 14 and Thursday 18 March 2027. Almodeer offers exactly the three times of section 16.1, each with the reason lines of section 16.1, composed by code. They respect each invitee's working days and hours, time zone and prayer-time setting, and the busy times in the fixture calendars.
3. **Invitees pick.** Layla Haddad and Salma Rahman answer in the app. Khalid Mansour, who has no account, answers through their link.
4. **Who is blocking.** No time in the first round suits everyone required. The next three are offered, and Yousef sees the names of who could not make each earlier time, in the words of section 16.1. Salma sees only the new times.
5. **One tap books.** Once everyone required shares a time, Yousef is asked to confirm. Only that tap creates the event with a Teams meeting on Yousef's calendar. The fake provider records exactly one create call, none before the tap, and still one after a retry with the same idempotency key. The invitation holds the purpose and no other project data (section 6.3).
6. **The link opens one proposal only.** Khalid's link shows the purpose, the length, the proposer's name and the current offers, and records Khalid's answers. It opens nothing else. It is refused once it expires or is revoked. A token cannot read or answer for another invitee or another proposal. Requests beyond the rate limit are refused.
7. **A brief for each attendee.** Before the meeting, each attendee with an account has their own brief: the purpose, the open commitments between the attendees, and, for those who may read decisions, the decisions needed. Salma's brief holds exactly the lines of section 16.3, journey M6, and nothing internal: a test checks that every line in it is one Salma can already read through their own queries.
8. **Working patterns stay private.** No route returns another person's working pattern, time zone, city or prayer setting. Slot finding reads them only as yes-or-no answers per offered time (section 5.1), and a test in `packages/db/test/meetings.test.ts` proves it for a client and a vendor proposer.
9. **Behind one interface.** The fake provider and the Microsoft 365 adapter pass the same contract tests for the calendar interface (section 8.1). The adapter's tests run against a stub that answers with the request and response shapes in `docs/research/teams-and-calendars.md` sections 1 and 2. The IT administrator's list is in section 8.7. The adapter is tried live once the customer's tenant exists, with the checks of section 8.9.
10. **Works without a calendar.** A proposer with no connected calendar still gets three times, chosen from working patterns and answers only, and books the agreed time in their own calendar. The fake provider records no call.
11. **Demo lines worked out again.** Once the branches are merged and step 3b's seed has landed, the expected lines of each attendee's brief on the demo (journey M6 and item 7) are worked out again from that seed with the commitment filters that ship, and the journeys and this note are corrected wherever a line differs (section 16.3).

### 1.2 Gate 3e: minutes

1. **The evaluation is ready to run.** `docs/speech-evaluation.md` holds the method, the harness and the scoring. The scorer's tests and an end-to-end harness run on the synthetic fixtures pass in continuous integration. Once a lawyer has checked their licences (open item 7), the CC0 and CC-BY sanity-check samples have been scored end to end through the fake service, labelled as not representative, and the result is stored in `packages/speech/eval/results/sanity-fake.md` with the manifest's hash (`docs/speech-evaluation.md` section 10). The recommendation waits only on the customer's audio, recorded as Teams meetings in their tenant so that Teams' own transcript is scored on it, and the owner's accounts, stated as external dependencies (`docs/speech-evaluation.md` section 3.5).
2. **Four ways in.** On the demo, minutes are drafted from Layla's notes, from the uploaded Teams VTT fixture, from the Teams transcript fixture read through the fake provider, from the Teams recording fixture sent through the fake speech service, and from a phone recording sent through the fake speech service. Every transcript route carries the same scripted meeting and produces the expected minutes of section 16.2.
3. **Every item opens its source.** Each decision and commitment opens the note line or transcript moment it came from.
4. **The glossary reaches the speech request.** The fake speech service's log holds the project's glossary terms in the request it received.
5. **Formal minutes.** The approved minutes export to Word in the organisation's template fixture and to PDF in Almodeer's layout, carrying the template fixture's branding as section 12.6 sets, in Arabic, English and both. A server check reads each file back (the PDF's text through `packages/documents`), finds every heading and item in order with the right direction, and finds no field left in braces. The approved Arabic is formal: it raises no dialect flag (section 12.2), even where the speech was Gulf dialect.
6. **Nothing before approval.** Nothing becomes a decision, commitment or risk, and nothing is marked sent, until Layla approves. Then each ticked item is a real record that links back to the minutes.
7. **Due dates only from full dates.** A commitment has a due date from code only when its cited note line or moment holds exactly one date with its year. Otherwise the manager sets one before it can be ticked (section 12.4).
8. **Memory finds approved minutes**, in Arabic and English, whatever the hamza or the article.
9. **Audio goes after approval.** After approval the audio is deleted unless the organisation keeps it. A test checks both the stored file and the record of its deletion.
10. **The organiser can turn the agent off.** For a meeting where the organiser removed the agent, no transcript or recording is fetched: the fake provider's log shows no call for it. Nothing is fetched while the agent's presence is unknown.
11. **One tap records** in the phone's browser.
12. **Transcripts stay with the managers.** Row-level security tests prove that only the managers, here the project manager and the co-manager, read transcripts, recordings, the glossary and the notes behind minutes. Salma Rahman, an attendee reading the approved minutes sent to Qamar Health Cluster, sees each item's time in the meeting and not the transcript. Yousef Karim, an attendee on our side who receives the approved minutes as an attendee, reads none of them either. An uploaded transcript file is gone once parsed.
13. **Minutes reach those who attended, and others only as a report would** (E38). Approving the 10 March minutes, addressed to Qamar Health Cluster, needs "Include these on purpose" for their risk item, and the approval fingerprint covers the list of those present. When Layla marks them sent with the attendees' share, Yousef Karim, who attended, reads them. The team's tick is refused because they hold a decision and a risk, and the observers' tick because they hold a risk, so a team member who did not attend reads them neither on screen nor by a direct call. Reading them gives Yousef no record made from them beyond what each record's own rules allow (section 12.7; `minutes.test.ts`).
14. **Demo figures worked out again.** Once the branches are merged and step 3b's seed has landed, the figures that the transcript and the expected minutes of section 16.2 take from the seed are worked out again from that seed, and the fixtures, journeys and this note are corrected wherever one differs (section 16.3).
15. **Fictional names checked.** Before their fixtures are committed, the names written for this step's fixtures are checked against public listings of companies, and any that matches a real organisation is renamed.

### 1.3 For both gates

- Every new screen works in English and Arabic (right to left), in light and dark, on phone, tablet and desktop web. Desktop web is the reference.
- Every new page follows the page pattern of `docs/design-system.md` section 14.1: one sentence, then one visual where a picture answers faster than words, then the detail. Section 3.1 gives each page its sentence and its visual, or the reason it has none. Every visual passes the "cover the text" check, has a text equivalent, runs right to left in Arabic, has designed empty, loading and too-little-data states, or the reason section 3.1 gives for needing none, and has a reduced-motion version (`docs/design-system.md` sections 12 and 14.5).
- Every new screen passes axe with no violations and is in the screenshot matrix.
- RLS tests cover every new table for every role, and every new table joins the two-organisation test.
- The journeys in section 16.3 pass.
- Every feature works with Deputy switched off, and with no calendar or speech service connected.
- The design review is in `docs/design-review/`, and the report is in `docs/status.md`.

A failure in any of these fails the build.

## 2. Rules these steps keep

- **Nothing invented.** Offered times come from calendars, working patterns and answers. A due date comes only from a full date in the cited source. Every item in a draft cites the note line or transcript moment it came from. When a source is missing, the screen says so.
- **No invitation nobody approved.** Graph sends invitations as soon as an event is created, and this cannot be turned off (`docs/research/teams-and-calendars.md` section 2). So the proposer's confirmation is stored before Almodeer asks the provider to create anything, and nothing else in these steps writes to a calendar.
- **Almodeer sends nothing else.** Integrations with email and chat stay in Phase 5 (E3). The proposer sends the slot link from their own mail. The project manager exports the minutes and marks them sent, as for every outgoing document since step 3a.
- **Anyone proposes; the project manager approves.** Everyone on the project except observers can propose a meeting (E33, `docs/prd.md` section 3.1). Only the project manager approves minutes.
- **Visible, never hidden** (E13). Capture happens only through Teams' own transcript and recording, with our Teams app in the meeting chat as the named presence, or through a recording the manager starts on screen. Nothing records in the background. No claim is made about a notice Teams shows: the research does not cover it, so it is asked of the customer with any notice their policies require (open item 1; `docs/research/teams-and-calendars.md`, open questions 11 and 12).
- **Deputy drafts; code checks.** Deputy's answers have no number or date fields. Every reference must exist, and every number and date in its words must appear in what it cites. Deputy never books, decides or approves.
- **Privacy.**
  - Calendar tokens are decrypted only on the server, for their owner (`docs/architecture.md` section 4.1).
  - Free and busy times are used to rank times and are never shown as a calendar. Subjects are ignored even when Graph returns them.
  - Working patterns are personal: a prayer setting can tell others about a person's religion. No one but its owner reads a person's pattern, and slot finding gets only yes-or-no answers per offered time (section 5.1).
  - Recordings, transcripts, the glossary and the notes behind minutes are read by the managers only: the project manager and anyone with the manager role on the project (section 15).
  - Logs hold ids, sizes and timings only: no transcript text, no audio, no meeting purpose.
- **Fakes never reach production.** The server refuses the fake calendar provider, the fake speech service, the fixture prayer times and the Deputy fixture provider in production, as it already refuses `ALMODEER_TODAY`.

## 3. Where it lives

| Where | Who | What | Step |
|---|---|---|---|
| **Run → Meetings** «الاجتماعات» (`/run/meetings`) | Everyone on the project except observers sees the meetings they proposed or are invited to; observers see those they are invited to; managers see all | Views: Coming up; Being arranged; Past. "Propose a meeting" | 3d |
| **Proposal page** (`/run/meetings/proposal/[id]`) | Proposer, invitees, managers | The purpose, the current three times with their reasons, answers, the slot links, Book it | 3d |
| **Meeting page** (`/run/meetings/[id]`) | Attendees, managers | Time, place or Teams link, attendees and their responses, "Your brief" «إحاطتك للاجتماع»; from 3e the Minutes block | 3d, 3e |
| **Slot link page** (`/meet/[token]`) | The link holder, with no account | One proposal's purpose, length, proposer's name and current offers | 3d |
| **Today** | Each role | "Next meeting" with "Your brief"; "Pick times for {purpose}"; "Book {purpose}"; from 3e, on the organiser's next-meeting card, the reminder to start transcription (section 10.4), and for managers "Minutes to approve" and "{n} recordings waiting for minutes" | 3d, 3e |
| **Command palette** | Everyone except observers | "Propose a meeting" | 3d |
| **Account menu** | Each person | "Connect your Outlook calendar"; "Your working hours" | 3d |
| **Organisation settings** sheet, in the account menu | Organisation owners and admins | The sheet first appears in step 3c, with report templates and the logo (`docs/reports-and-sponsor.md` section 3). Step 3d adds the organisation's working week, hours, time zone and prayer-time setting; step 3e whether audio is kept, how long transcripts are kept, the Arabic locale used for Teams, and the reserved recording-notice setting (read-only) | 3d, 3e (the sheet itself from 3c) |
| **Organisation settings → Report templates** | Organisation owners and admins upload; managers pick on the export sheet | From 3e, minutes templates, in the same place as the report templates, as `docs/reports-and-sponsor.md` section 12.6 sets out | 3e |
| **Run → Meetings → Glossary** «مسرد المصطلحات» | Managers | The project's glossary | 3e |
| **Plan → Documents → Outgoing**, and the document page | As in step 3a | Minutes, as an outgoing document of kind `minutes` | 3e |
| **Teams meeting chat** | Everyone in the meeting | Our Teams app, named Almodeer, with its notice | 3e |

**Navigation.** Meetings is the fourth sub-page of Run, after Tasks, Commitments and Decisions, as `docs/spaces-and-registers.md` section 3.3 places it. Its views are Coming up «القادمة», Being arranged «قيد الترتيب» and Past «السابقة», and from 3e the managers also have Glossary «مسرد المصطلحات». On phone it is reached from Run. The meeting brief of Phase 2 stays where it is (`/today/brief/[id]`). The Organisation settings sheet, which step 3c adds, moves into the Organisation area with its templates when that area is built after step 3e (UX-42).

**An observer's Run.** An observer has no Run before step 3d. From their first invitation to a meeting they are offered Run with Meetings alone, holding the meetings and proposals they are invited to, and they keep it while they can read any meeting they were invited to, past ones included, so it is added once and does not come and go with each invitation. On web and Android Run appears at once. On iOS it appears the next time the tabs are built, when they next sign in or open the project, so the tabs are never rebuilt under them; until then their invitations reach them from Today (`docs/spaces-and-registers.md` sections 3.6 and 3.7; `docs/design-system.md` section 8.3).

### 3.1 Each page's sentence and visual

Each page follows `docs/design-system.md` section 14.1. Section 14.1 lets a form or a document go without a visual, and the table says which pages do and why.

| Page | The sentence | The visual |
|---|---|---|
| Meetings | "Meetings in the next two weeks: {n}. Being arranged: {m}." «الاجتماعات خلال الأسبوعين القادمين: {n}. قيد الترتيب: {m}.» | The two-week strip, below |
| Proposal page | By state. Collecting: "Answers still to come in round {r}: {n}." «الإجابات المنتظرة في الجولة {r}: {n}.» Agreed: "Everyone needed can make {day} {date}, {time}." «الموعد المناسب لجميع الحضور المطلوبين: {day} {date}، الساعة {time}.» Booked: "Booked for {day} {date}, {time}." «موعد الاجتماع المحجوز: {day} {date}، الساعة {time}.» No slot: the sentence of section 5.8. Cancelled: "This proposal was cancelled." «أُلغي هذا الاقتراح.» | For the proposer and the managers, the answer grid, below. Invitees see their offers with answer buttons, a form, so no visual |
| Meeting page | "{day} {date}, {start} to {end} ({zone}), {place}." «{day} {date}، من {start} إلى {end} ({zone})، {place}.» | None: a record of time, place and people, with the brief as text |
| Minutes review | "Drafted from {source}: decisions {d}, commitments {c}, open questions {q}, risks {r}. Ticked to become records: {t}." «مسودة من {source}: القرارات {d}، والالتزامات {c}، والمسائل المعلّقة {q}، والمخاطر {r}. البنود المحددة لتصبح سجلات: {t}.» | For minutes from a transcript, the meeting strip, below. Minutes from notes have none, because note lines carry no time |
| Slot link page | The purpose as the title, then "Proposed by {name}. {length} minutes." «اقترحه {name}. المدة: {length دقيقة}.» | None: a form |
| Glossary | "Terms in this project's glossary: {n}." «مصطلحات مسرد المشروع: {n}.» | None: a list of words |
| Proposal sheet | None: a sheet over the page | None: a form |

**The two-week strip** (Meetings: when am I meeting, and how full are the next two weeks?)
- **Desktop:** fourteen day columns from today, with the hours of the organisation's working day as rows (08:00 to 16:00 in the demo), widened to fit any meeting outside them. Each meeting is a block at its time and length, with its time and purpose in `caption` at 500, cut with an ellipsis.
- **Tablet:** seven columns, with a segmented control above to switch between the two weeks, each labelled by its dates ("10–16 Mar", "17–23 Mar").
- **Phone:** no grid. A list by day: each day with a meeting is a heading, and each meeting a 44-high row with its time and purpose.
- **Marks.** Blocks are `ink` for meetings the reader attends and `ink-muted` for the others a manager sees. Non-working days are `fill` columns. Today is the 1.5 `link` line at the current time, labelled "Today". Proposals being arranged have no time yet, so they are counted in the sentence and listed under Being arranged, not drawn. No semantic colour is used.
- **Size and input.** A block is at least 44 high on touch and 36 with a pointer, however short the meeting.
- **Keyboard.** The strip is one tab stop. The arrow keys move between meetings in time order, and Enter opens the meeting.
- **Text equivalent.** Each meeting with its day, time and purpose, which is also the phone's list.
- **States.** Loading shows the empty columns as a skeleton. With nothing in two weeks and nothing being arranged, the columns stay empty under "No meetings in the next two weeks." «لا اجتماعات خلال الأسبوعين القادمين.» with "Propose a meeting". There is no too-little-data state: one meeting is already the answer.

**The answer grid** (Proposal page: who can make which time?)
- Invitees as rows, required people first in the order they were added, then optional ones marked "(optional)"; the round's offers as columns, numbered as offered.
- Each cell holds a word in `caption` at 500 on `fill`: "Suits" «يناسب», "Doesn't suit" «لا يناسب», or "No answer" «لم يُجب بعد». A column that suits everyone required gets a 1.5 `ink` outline, so it is found by shape as well as by word.
- Cells are 44 on touch and 36 with a pointer.
- Phone: one card per offer, listing who it suits, who it does not suit, and who has not answered.
- Text equivalent: the phone's lists. Before any answer, every cell says "No answer"; there is no separate empty state. Loading shows the grid's outline as a skeleton.

**The meeting strip** (Minutes review: what was agreed, and when in the meeting?)
- The meeting's length as one axis, from 00:00 to its end in minutes and seconds. Each item is a mark at its first cited moment: a decision is a diamond, a commitment a dot, an open question a ring, a risk a square. Ticked items are `ink`, unticked ones `ink-muted`, and the selected item has the 2 `link` outline.
- The axis is time inside the meeting, not the calendar, so it has no today mark.
- Desktop and tablet: horizontal. Phone: vertical, time running down, each mark beside its item's first words.
- Text equivalent: the item list, each with "From {mm:ss}". Loading shows the axis alone. A draft with no items shows the axis with "No items were drafted."

**For all three visuals:**
- **Right to left.** In Arabic, time and order run right to left: the strip's days run leftwards from today, the answer grid's names sit on the right with the first offer beside them, and the meeting strip's 00:00 is at its right end. The phone's vertical layouts run top to bottom in both languages. Times inside labels stay left to right (`docs/design-system.md` sections 11 and 14.5).
- **Too little data.** None of the three has a too-little-data state, and none needs one: one meeting, one answer or one drafted item is already the answer to its question, and each says in words when it has nothing.
- **Changes and reduced motion.** A block, cell or mark that changes while the page is open moves to its new place or value as `docs/design-system.md` section 14.5 sets. Under reduced motion it appears in place with the 150 ms cross-fade of that document's section 7.
- **Cover the text.** With the words covered, the strip's blocks still show how full the two weeks are, the answer grid's outlined column still shows the time that suits everyone needed, or by its absence that none does yet, and the meeting strip's shapes still show what was agreed and where in the meeting.

**Rejected:**
- A month calendar. Most squares would be empty, and people act on the next meeting and on proposals, not on squares.
- Putting proposals under Today only. A proposal lasts days, and the proposer needs one place to follow it.

## 4. Proposing a meeting (3d)

### 4.1 The proposal sheet

"Propose a meeting" «اقتراح اجتماع» opens a sheet. Each field is one line, in this order:

| Field | Rules |
|---|---|
| **Purpose** «الغرض» | Required, 1 to 500 characters after trimming. The database's check refuses an empty or longer purpose (`docs/architecture.md` section 3.10). Until it is filled, Propose stays disabled and the field says "Say what the meeting is for" «يلزم ذكر الغرض من الاجتماع». |
| **People needed** | Picked from the people on the project the proposer can see, including people recorded on the project without an account. Each is **Required** (the default) or **Optional**. "Someone not on the project" adds a name and an email. Anyone without an account answers through their own link (section 7). The proposer is always required. |
| **Length** | Quick choices 15, 30, 45, 60 and 90 minutes, or a number typed with the number keyboard (UX-54), from 15 to 240 minutes. |
| **Between** | The earliest and latest day, with the date picker of UX-54 (calendar, Today, Tomorrow, Next Sunday, +1 week). The earliest day defaults to the next working day and cannot be today or earlier. The latest day defaults to ten working days after it and can be at most 60 days after it, because Graph's getSchedule takes periods under 62 days (`docs/research/teams-and-calendars.md` section 1). |
| **Where** | A Teams meeting (the default when the proposer has a connected Microsoft calendar) or in person, with a place. |
| **Spoken language** (from 3e) | Arabic and English, mixed (the default); Arabic, Gulf; Arabic, Levantine; or English. The hint says: "Choose mixed when English terms or sentences come up often. Choose one language only when the meeting is held almost wholly in it." Mixed is the default because the brief's main case is Arabic mixed with English (`docs/prd.md` section 11, requirement 3.5). Section 10.4 says what it changes. |

The main button is "Propose" «اقتراح». The sheet then shows the first three times as soon as the `find_slots` job finishes, with "Finding times…" while it runs.

### 4.2 Who can propose, and whom they can invite

- **Proposers:** the project manager, co-manager, team members, the sponsor, and client and vendor representatives. Observers cannot propose meetings (E33, `docs/prd.md` section 3.1). An observer who is invited answers the times offered, as any invitee does (`docs/architecture.md` section 4.1).
- **Invitees:** only people the proposer can see on the project (`docs/architecture.md` section 4.1). A client representative sees their own party's people and ours, so they can invite those and no one from another guest party.
- **The proposer's party decides whose calendars are read.** Free and busy times are asked only for invitees in the proposer's own party, whose mailboxes sit in the same Microsoft 365 organisation as the proposer's. Everyone else answers by tapping. This is our rule, so a proposer never asks one organisation's server about another organisation's people.

### 4.3 Status of a proposal

`collecting` while answers come in; `agreed` once every required invitee has said one time suits them; `booked` once the event exists; `no_slot` when no candidate time is left in the window; `cancelled` when the proposer or a manager cancels it. Cancelling sends nothing and revokes every slot link of the proposal.

## 5. Finding three times (3d)

### 5.1 What is read

The `find_slots` job runs as the proposer when the proposal is created and whenever a new round is needed (`docs/architecture.md` section 3.10).

- **Free and busy times** come from the calendar interface (section 8). The Microsoft 365 adapter calls getSchedule as the proposer (`/me/calendar/getSchedule`) for the invitees of the proposer's party, at most 20 addresses per call, over the proposal's window (`docs/research/teams-and-calendars.md` section 1). From each busy block it keeps only the status, start and end. Graph's status codes are free or working elsewhere, tentative, busy and out of office (same section). The working hours getSchedule also returns for other people are dropped (section 5.2).
- **Working patterns are never handed to the job.** A pattern can hold a prayer setting, which can tell others about a person's religion, so no one but its owner reads a person's own pattern. The job lists the candidate starts of section 5.4 and calls `app.invitee_availability(proposal, starts, prayer_windows)`, a definer function:
  - For each invitee and each start it returns one yes-or-no answer: whether the candidate lies wholly inside the invitee's working days and hours, in their own time zone, and, when their prayer setting is avoid, clear of their prayer windows. It never returns a pattern, a time zone, a city or a prayer setting.
  - Only the proposal's proposer may call it, and `find_slots` runs as them. It refuses a start that is not on the proposal's 15-minute grid, that lies outside its window, or that is paired with another length.
  - `prayer_windows` holds the windows the server computed for every city and method the setting offers, for each day of the window (section 5.3). The function picks each invitee's own windows inside the database, so the server never learns whose city or method is whose.
  - No API route returns its answers. The job uses them to drop and rank candidates, and the reasons it writes never say why someone is outside their working hours (section 5.6).
- **The plan's calendar** gives the project's holidays. The demo enters none (`docs/living-plans.md` section 16).

Graph returns times in UTC unless asked otherwise (same research section). Almodeer keeps every time in UTC and converts with the time zone database only to compare with a person's working hours and to display.

**The test.** `packages/db/test/meetings.test.ts` proposes as Salma Rahman (client representative) and as Rami Aoun (vendor representative). No route returns Layla Haddad's pattern, time zone, city or prayer setting, `app.invitee_availability` returns only yes-or-no answers, and it refuses starts outside the proposal's window or grid and calls from anyone but the proposer.

### 5.2 Working patterns

A working pattern holds a time zone, working days, working hours, and the prayer setting (`working_pattern`, `docs/architecture.md` section 3.10). Each invitee's pattern is the first that exists of:

1. **Their own**, set under "Your working hours". Read and written by its user only.
2. **Their party's**, set by the project manager or co-manager for a party on the project, such as the client's organisation.
3. **The organisation's**, set by organisation owners and admins. It is created with the project's working days from the plan's calendar (Sunday to Thursday in the demo, `project.working_weekdays`) and the project's time zone.

**Each country's working week** is held this way: a party or person in a country whose week differs sets its own days. Sunday to Thursday is common here, so it is the organisation's default when the plan's calendar says so.

**Time zones.** A person's time zone is the one in the pattern that applies to them: their own, else their party's, else the organisation's, which carries the project's time zone.

**Outlook's working hours.** getSchedule also returns each person's working hours from Outlook (`docs/research/teams-and-calendars.md` section 1). Microsoft's own defaults for mailboxes not set up are Monday to Friday, 8am to 5pm (same file, on findMeetingTimes). So Almodeer's pattern decides, and the adapter drops the working hours it is given for other people. A person sees their own Outlook hours only under "Your working hours", read through their own calendar connection, and only where they differ: "Outlook says Monday to Friday, 08:00 to 17:00. Almodeer uses Sunday to Thursday, 08:00 to 16:00, from Sarab Systems." They can adopt Outlook's hours and time zone as their own in one tap.

### 5.3 Prayer times as a setting

Each pattern has a prayer setting: **off**, or **avoid**, with three values.

| Value | Rules |
|---|---|
| Calculation method | Picked from the methods the setting offers, with each country's default preselected. The methods and defaults come from the research note below, each with its official source cited beside it in `packages/calendar/src/prayer/methods.ts`. |
| City | Picked from the city list of the same note, with each city's coordinates. Times are computed for that city. |
| Minutes kept free | `prayer_buffer_minutes`, required when the setting is avoid: how long after each computed prayer time no meeting may run. The demo organisation uses 20 minutes. |

- **A research note comes first** (open item 4). `docs/research/` has no note on prayer times yet. The setting offers only the methods and cities that note lists.
- **Computed locally.** The five daily times are computed on our server for the city and the day, with no call to an outside service. Whatever library open item 4 chooses must allow commercial use, compute offline, offer every method the note lists, and have its own published tests.
- **Where the code lives.** The library's adapter is in `packages/calendar/src/prayer/`: it turns a city, a method and a day into the five times. The windows (each time plus the minutes kept free) and the overlap test are pure functions in `packages/domain/src/prayer.ts`, tested on their own.
- **How it is used.** A time that overlaps any prayer window of a required invitee whose setting is avoid is never offered. For an optional invitee it only lowers the time's rank (section 5.5).
- **In tests and the demo,** prayer windows come from a fixture written by us and labelled as not computed, and the demo patterns record the method `fixture` (section 16.1). So the expected times depend on neither the library nor the note. The library's adapter is tested against its own published reference values.

### 5.4 Candidate times

1. **The grid.** Candidate starts every 15 minutes, on the quarter hour, inside the window. A candidate is the start plus the meeting's length.
2. **Hard rules.** A candidate is dropped when any of these is true for any required invitee:
   - `app.invitee_availability` answers no for them: it is not wholly inside their working days and hours, in their own time zone, or it overlaps one of their prayer windows (setting avoid);
   - their calendar shows busy or out of office for any part of it;
   - it falls on a holiday in the plan's calendar;
   - it starts before the earliest day or ends after the latest day;
   - it overlaps a time offered in an earlier round that this invitee said does not suit them.
3. **No buffers.** A candidate may start the minute another booking ends.

### 5.5 Ranking

Candidates that pass are compared on these keys, in order. The first key that differs decides.

1. **Fewer required invitees with a tentative booking** in that time.
2. **More optional invitees free**: their calendar is free, and `app.invitee_availability` answers yes for them. An optional invitee with no calendar counts as free on that answer alone.
3. **Earlier start.**

Three are picked for a round:
- the best candidate;
- then the best candidate on a different day;
- then the best on a third day.

When fewer than three days have candidates, a second time on the same day is allowed if it starts at least two hours after the other one ends. When fewer than three candidates exist, fewer are offered, and the page says "Only {n} times fit in this window" with "Look further ahead".

The offers of a round are shown in rank order, numbered 1 to 3. Each round stores its offers in `slot_offer` with their position and reason.

### 5.6 Why each time was chosen

The reason is composed by code from the facts that ranked the time, never by Deputy. It is at most five short lines, stored in `slot_offer` and shown under each time to the proposer and the managers. Invitees see the time only. Calendar facts name only people whose calendars were read, who are in the proposer's own party (section 4.2).

Above the offers, a fixed caption says: "Every time offered is inside the working hours set for everyone needed." «كل الأوقات المقترحة ضمن ساعات العمل المحددة لجميع الحضور المطلوبين.» Working hours here include the days, the hours and any prayer windows, which are never named apart.

| Line | When | English | Arabic |
|---|---|---|---|
| a | Always | Everyone needed whose calendar was read is free. | جميع الحضور المطلوبين الذين قُرئت تقويماتهم متاحون. |
| b | Some required people have no calendar read | {names}: no calendar read; their answers are awaited. | {names}: التقويم غير مقروء، ويُنتظر الرد. |
| c | There are optional people | "Every optional person can attend." When one cannot: "{name} (optional) is busy." or "{name} (optional): outside the working hours set." When several cannot: "{names} (optional) cannot attend." | «جميع المدعوين اختياريًا متاحون.» أو «لدى {name} (حضور اختياري) ارتباط آخر في هذا الوقت.» أو «{name} (حضور اختياري): الوقت خارج ساعات العمل المحددة.» أو «يتعذّر الحضور على: {names} (حضور اختياري).» |
| d | A required person has a tentative booking | {name} has a tentative booking at this time. | لدى {name} موعد غير مؤكد في هذا الوقت. |
| e | Always, about the time's own day | "The earliest time on {day} that fits." When earlier candidates on that day rank lower: "Earlier times on {day} rank lower: {fact}.", where the fact is the ranking key on which the nearest earlier candidate lost: "{name} has a tentative booking then", "{name} (optional) is busy then" or "they are outside the working hours set for {name} (optional)" | «أبكر وقت مناسب يوم {day}.» أو «الأوقات الأبكر يوم {day} أقل ترتيبًا، لأن لدى {name} موعدًا غير مؤكد فيها.» أو «الأوقات الأبكر يوم {day} أقل ترتيبًا، لأن لدى {name} (حضور اختياري) ارتباطًا آخر فيها.» أو «الأوقات الأبكر يوم {day} أقل ترتيبًا، لأنها خارج ساعات العمل المحددة لـ{name} (حضور اختياري).» |

Lines b, c and d each name at most two people and then "and {n} more" «و{n شخص} غيرهم», so a reason is never more than five lines. The count takes the Arabic plural forms of `packages/i18n` («وشخص واحد غيرهم»، «وشخصان غيرهم»، «و3 أشخاص غيرهم»، «و12 شخصًا غيرهم»), as every Arabic count in this note does (`docs/reports-and-sponsor.md` section 2).

### 5.7 Rounds of three, and who is blocking

- **When a round ends.** A round ends when every required invitee has answered every offer and no offer suits all of them, or when the proposer taps "Offer three more times".
- **The next round** runs `find_slots` again over the same window with the hard rule on refused times (section 5.4), so a time close to one someone refused is not offered again.
- **Who is blocking.** The proposer and the managers see, above the new times, "None of these times suited everyone needed." «لم يناسب أيٌّ من هذه الأوقات جميعَ الحضور المطلوبين.» Then one sentence for each earlier offer, in the order offered, naming the required invitees who answered "does not suit", in the order they were added to the proposal: "{names} could not make {day} {date}, {time}." «تعذّر على {names} حضور موعد {day} {date}، الساعة {time}.» The demo's text is in section 16.1. Invitees see only "New times to pick from" «أوقات جديدة للاختيار».
- **Optional invitees** never block. Their answers are shown to the proposer.

### 5.8 When nothing fits

When no candidate is left in the window, the proposal becomes `no_slot`. The proposer and the managers see "No time between {earliest} and {latest} suits everyone needed." «لا يوجد وقت بين {earliest} و{latest} يناسب جميع الحضور المطلوبين.» Under it, for each required invitee, how many candidate times they ruled out and why, in three kinds only: busy or out of office (people whose calendars were read), outside their working hours, or answered "does not suit". Outside working hours is never broken down further. Names come first for whoever ruled out the most. Three actions follow:
- "Look further ahead", which moves the latest day ten working days later, up to the 60-day limit of section 4.1;
- "Make it shorter";
- "Make someone optional".

Busy times are named only as "busy". Subjects, places and titles of other people's bookings are never read into Almodeer.

## 6. Answering and booking (3d)

### 6.1 Answering

Each invitee with an account sees "Pick times for {purpose}" on Today and on the proposal page. Each time has **Suits me** «يناسبني» and **Doesn't suit me** «لا يناسبني». Answers save as they are tapped, one per offer and invitee (`slot_answer`). The proposer's own answer is "suits" for every offered time, because their calendar was read, and they can change it.

An invitee sees their own answers and the proposal's state ("Waiting for 2 answers", "Agreed"). The proposer and the managers see every answer.

### 6.2 Agreement

When every required invitee has said one offer suits them, the proposal becomes `agreed`. When several offers suit everyone required, the best-ranked one is agreed, and the proposer can pick another of them before booking. Answers that arrive after agreement are shown but change nothing.

### 6.3 The one confirmation

The proposer sees "Book {purpose}" on Today and on the proposal page. It opens a confirmation:

> **Book Thursday 18 March 2027, 08:00 to 08:45 (Riyadh)?**
> Almodeer creates this meeting in your Outlook calendar with a Teams link. Outlook sends the invitation to 4 people as soon as it is created: Layla Haddad, Salma Rahman, Khalid Mansour and Sami Odeh (optional). The invitation holds the purpose and nothing else from the project.
> [Book it] [Not yet]

- **A fresh check first.** Before the confirmation shows, Almodeer reads free and busy again for that time. If a calendar now shows busy, the sheet says so ("Layla Haddad's calendar now shows busy at this time") and offers "Book anyway" and "Offer three more times".
- **The tap.** "Book it" «حجز» is the main dark button (UX-54). It calls `app.confirm_booking`, which only the proposer may call. It stores the confirmation and the booking's idempotency key first, then queues `book_meeting` as the proposer (`docs/architecture.md` sections 3.10 and 4.1).
- **The create call.** The job asks the calendar interface to create the event, sending the idempotency key as Graph's `transactionId`, which Graph uses to avoid creating the same event twice when a client retries (`docs/research/teams-and-calendars.md` section 2). A retry after a timeout reuses the key.
- **The invitation's content.** Subject: the purpose. Body: the purpose and "Proposed by {name} through Almodeer", in the proposer's interface language. Nothing else from the project goes in, not even its name, because an invitation goes out on the proposer's confirmation alone and holds only the meeting's purpose (`docs/prd.md` section 4, principle 2, and section 3.2).
- **When it fails,** the booking is `failed` with its error code (section 8.2), and the proposer sees why in one sentence with "Try again".

### 6.4 After booking

- A `meeting` row is created from the booking, with its attendees, the Teams join link (`onlineMeeting.joinUrl`; Microsoft says `onlineMeetingUrl` will be deprecated, same research section) and the event id. Slot links of the proposal stop working.
- **Responses** (accepted, tentative, declined and the others Graph reports, section 2 of the research file) are read back from the organiser's event when the organiser opens Today or the meeting, at most once every 15 minutes. Others see the last values read, with "as of {time}". This follows the rule that work is prepared on open (`docs/living-plans.md` section 5).
- **Changes made in Outlook.** Moving or cancelling a booked meeting is done in Outlook, which sends its own updates. Almodeer reads the new time or the cancellation on the organiser's next open and shows "Moved in Outlook" or "Cancelled in Outlook". Invitees may propose a new time in Outlook, because `allowNewTimeProposals` is true by default (same research section). Almodeer shows the time Outlook holds.
- **In person.** The event is created with its place and no online meeting.

### 6.5 Without a connected calendar

Everything except the provider calls still works:
- times are chosen from working patterns and answers only, and the sheet says "No calendars were read";
- after agreement, "Book it in your calendar" shows the agreed time, the purpose, and the addresses of the invitees the proposer may see, to copy into their own calendar;
- "I've booked it" records the meeting by hand, with no booking row.

This is also the path for a guest proposer, such as a client representative, whose calendar is not connected.

## 7. People without an account: the slot link (3d)

| Rule | How |
|---|---|
| One invitee, one proposal | Each invitee without an account gets their own link, whether they are recorded on the project or were added by name and email. The link is a random token with an expiry: 32 random bytes from the server's secure random generator, written in URL-safe base64. Only its SHA-256 is stored (`external_slot_link`), so the token cannot be guessed and is never kept. |
| Made after the proposer confirms | The link is made only when the proposer confirms the proposal with "Propose", with the people needed listed (section 4.1). Almodeer never sends it: the proposer sends it from their own mail (E20, `docs/prd.md` section 2.2). |
| Shown once | The token is shown once, to the proposer: "This link is for Khalid Mansour, to send from your own mail. It will not be shown again." «هذا الرابط مخصص لخالد منصور، ويُرسل من بريدك الخاص. لن يظهر الرابط مرة أخرى.» "Copy invitation text" copies the purpose and the link in both languages. |
| What it opens | `app.slot_link_view(token)` returns only that invitee's view: purpose, length, the proposer's name and the current round's offers. `app.answer_slot_link(token, offer, answer)` records an answer for that invitee only (`docs/architecture.md` section 4.1). |
| Expiry | At the earliest of: the end of the proposal's latest day in the project's time zone; the proposal being booked or cancelled; 14 days after the link was made. |
| Revocation | The proposer and the managers can stop a link, and "Make a new link" stops the old one. |
| Rate limits | From one client address: at most 30 link requests a minute, and after 10 unknown tokens in an hour, no link requests for the next hour. Per link: at most 20 answers a day. |
| Nothing else | The page has no navigation, no sign-in prompt, no cookies and no analytics. It is served with no referrer and marked not to be indexed. |
| Refused | An expired, revoked or unknown token shows only "This link no longer works. Ask the person who sent it for a new one." «لم يعد هذا الرابط صالحًا. يمكن طلب رابط جديد ممن أرسله.» It names no one. |

**The page.** It shows the purpose as the title, the length, "Proposed by Yousef Karim", and each time in the project's time zone with the zone named, and also in the browser's time zone when that differs. Each time has the same two answers as in the app. A language switch shows English or Arabic. When the round changes, the same link shows the new times.

## 8. The calendar interface (3d, widened in 3e)

`packages/calendar` holds the interface, the fake provider and the Microsoft 365 adapter (`docs/architecture.md` section 1). The provider is an environment setting.

### 8.1 Operations

| Operation | Step | Microsoft 365 adapter (`docs/research/teams-and-calendars.md`) | Fake provider |
|---|---|---|---|
| `freeBusy(addresses, from, to)` | 3d | `POST /me/calendar/getSchedule`, at most 20 addresses per call, periods under 62 days; returns each busy block's status, start and end (section 1). The working hours in Graph's answer are passed on only for the caller's own address (section 5.2) | Reads the fixture calendars |
| `createEvent(event, idempotencyKey)` | 3d | First checks that the calendar's `allowedOnlineMeetingProviders` includes Teams. Then `POST /me/events` with `isOnlineMeeting: true`, `onlineMeetingProvider: "teamsForBusiness"` and `transactionId`; returns the event id and `onlineMeeting.joinUrl`. In person: no online meeting (section 2) | Records the call; a repeated idempotency key returns the first result |
| `readEvent(eventId)` | 3d | `GET /me/events/{id}`: start, end, whether cancelled, and each attendee's `status.response` (section 2) | Reads the fixture |
| `findOnlineMeeting(joinUrl)` | 3e | `GET /me/onlineMeetings?$filter=JoinWebUrl eq '{joinUrl}'` (section 2) | Reads the fixture |
| `setMeetingOptions(meetingId, options)` | 3e | `PATCH /me/onlineMeetings/{id}` with `allowTranscription`, and for Levantine or mixed meetings `allowRecording` and `recordAutomatically`, and `meetingSpokenLanguageTag`; the last does not apply to meetings in progress (section 2) | Records the call |
| `listTranscripts`, `getTranscript` | 3e | `…/onlineMeetings/{meetingId}/transcripts`, then `/metadataContent` (speaker and text per cue, with a language per cue in Microsoft's examples only) or `/content` (`text/vtt` with `<v Speaker>` tags) (section 3) | Returns the fixture transcript |
| `listRecordings`, `getRecording` | 3e | `…/onlineMeetings/{meetingId}/recordings/{id}/content` (`video/mp4`), matched to its transcript by `contentCorrelationId` (section 3) | Returns the recording fixture: a short audio file generated by the test |
| `agentPresence(meetingId)` | 3e | Returns `unknown` until the research of section 10.6 is done and tried live; then `present` or `removed` from the delegated check that note describes | Set by the fixture: `present`, `removed` or `unknown` |

There is no operation that creates an event without inviting, and none that deletes or edits other people's events. The server calls `createEvent` only from `book_meeting`, after the stored confirmation.

### 8.2 Error cases

| Code | When | What the person sees | Retried |
|---|---|---|---|
| `not_connected` | No calendar connection, or the token was revoked or can no longer be refreshed | "Connect your Outlook calendar again." | After reconnecting |
| `consent_needed` | The tenant requires an administrator's approval for a permission | "Your IT administrator needs to approve Almodeer for this." with a link to the list in section 8.7 | No |
| `teams_not_allowed` | The calendar's allowed online meeting providers do not include Teams | "Your Outlook calendar does not offer Teams meetings. Ask your IT administrator, or book it in person." | No |
| `too_many_entries` | getSchedule's error 5006, more than 1000 entries in a slot (research section 1) | Nothing: the period is split in two and asked again | Automatically |
| `throttled` | The provider answers that too many requests were made | "Outlook is busy. Almodeer will try again." | Automatically, after the wait the answer names, or else after one minute, doubling up to 30 minutes. How Graph signals this is not in the research: the handling follows general HTTP practice and is checked in the first tenant test (section 8.9) |
| `transcripts_disabled` | 403 `GraphAccessToTranscriptsDisabled` (research section 3) | "Your organisation's Teams settings block access to transcripts." | No |
| `speaker_attribution_off` | 403 `SpeakerAttributionNotAllowed` for `text/vtt` (research section 3) | The unattributed format is fetched instead, and speakers are matched by hand (section 10.8). That format is untested (same section) | Automatically, once |
| `meeting_expired` | The online meeting has expired: 60 days after its start or end unless updated (research section 2) | "Teams no longer offers this meeting's transcript." | No |
| `not_found` | The event, meeting or transcript no longer exists | "This meeting is no longer in Outlook." | No |
| `provider_error` | Anything else | "Outlook did not answer. Try again." with an error number | By hand |

Each code is stored on the booking or the transcript, with no provider message text.

### 8.3 The fake provider

- It holds fixture calendars in memory: for each address, busy blocks with their status, working hours and a time zone. Fixture times are written in local time with the zone's name and converted to UTC when loaded, and the fake answers in UTC, as Graph does.
- It records every call with its arguments, so tests can count create calls and see which transcripts were asked for.
- It also holds fixture transcripts, recordings and the agent's presence per meeting for step 3e.
- It is refused in production.

### 8.4 The Microsoft 365 adapter

It makes the calls of section 8.1 with the delegated token of the person the job runs as. It never sends a subject, a body or an attendee list to getSchedule, and it ignores subjects in what comes back. It uses findMeetingTimes for nothing: that call defaults to a Monday to Friday week, knows nothing of prayer times, may change its results over time, and needs a broader permission (`docs/research/teams-and-calendars.md` section 1). It never uses the standalone onlineMeetings create call, because transcripts and recordings cannot be fetched for meetings created that way unless they are tied to a calendar event (same file, section 2).

### 8.5 Google Workspace, in Phase 5

The same interface takes a Google adapter later: `freebusy.query` for free and busy times, an event with `conferenceData.createRequest` for a Google Meet, and the Meet REST API for transcripts and recordings, whose transcript entries are available for 30 days after the conference ends (`docs/research/teams-and-calendars.md` section 7). Google's equivalent of the invitation rule is `sendUpdates`, so the confirmation stays before the create call there too.

### 8.6 Connecting a calendar

"Connect your Outlook calendar" asks Microsoft for the delegated permissions of section 8.7 marked 3d, with the person signed in. The 3e permissions are asked the first time that person books a Teams meeting with "Minutes from Teams' transcript" on (section 10.4). If an administrator's approval is needed, the meeting is booked with the switch off, and the sheet says: "Your IT administrator needs to approve Almodeer before Teams transcripts can be read. This meeting is booked without minutes from Teams' transcript." Asking for more permissions on an existing connection, and which permissions the new refresh token then carries, are not described in the research, so both stay open until the first tenant test (open item 3; section 8.9). The refresh token is encrypted by the server with a key from the secret store and kept in `calendar_connection`, one per person and provider. It is decrypted only in memory on the server, inside a request or job running as its owner, and never reaches the app (`docs/architecture.md` section 4.1). "Disconnect" removes the token and records when.

### 8.7 For the IT administrator

**What Almodeer asks for, with the proposer signed in (delegated).** From `docs/research/teams-and-calendars.md` section 6, which cites Microsoft's permissions reference for each line.

| Permission | Type | Step | Why | Admin consent |
|---|---|---|---|---|
| Calendars.ReadBasic | Delegated | 3d | Read colleagues' free and busy times with getSchedule to propose three times | No. A tenant's user-consent policy may still require an administrator's approval |
| Calendars.ReadWrite | Delegated | 3d | Create the meeting with a Teams link on the proposer's own calendar after they confirm, and read that event back for responses and changes | No |
| OnlineMeetings.ReadWrite | Delegated | 3e | Find the Teams meeting behind the event, and set its spoken language, transcription, recording and automatic recording | No |
| OnlineMeetingTranscript.Read.All | Delegated | 3e | Read the transcript of meetings the signed-in person organised or was invited to | **Yes** |
| OnlineMeetingRecording.Read.All | Delegated | 3e | Download the recording, which only the organiser can do with delegated access. Needed only for Levantine or mixed meetings (section 10.4) | **Yes** |

**Settings in the tenant.**

| Setting | Step | Why |
|---|---|---|
| Outlook set up for online meetings, with Teams among the calendar's allowed online meeting providers | 3d | The event route assumes an administrator has set this up (research section 2) |
| Teams meeting policy: Transcription on | 3e | Lets organisers transcribe. On by default for new policies (research section 3) |
| Teams meeting policy: AutoRecording Enabled | 3e | Lets organisers use "Record and transcribe automatically". Almodeer sets it only for Levantine or mixed meetings, to get the recording. Whether Graph honours `recordAutomatically` when this policy is disabled is unconfirmed (research section 3) |
| Copilot not turned off for project meetings | 3e | Transcription is unavailable when Copilot is turned off for the meeting (research section 3) |
| Teams setting: Graph API access to transcripts on | 3e | When off, every transcript request fails (research section 3) |
| Teams setting: Speaker attribution on | 3e | When off, the attributed transcript format fails (research section 3) |
| Custom Teams apps allowed, and organisers able to add Almodeer to meeting chats | 3e | Our Teams app is the visible presence in the meeting (section 10.6; research open question 11). Whether an administrator must act first for a custom app is unconfirmed (research, "Summary for the product owner") |

**Our Teams app** (open item 2): the research note's findings add rows to the two tables above before the first tenant test.

**Not asked for.**
- Calendars.Read.Shared, which findMeetingTimes needs and which reads more than we need.
- Calendars.Read, which Graph lists for change-notification subscriptions on events. Almodeer reads responses by opening the event instead (section 6.4).
- Calls.JoinGroupCall.All and Calls.AccessMedia.All, which only a Microsoft media bot would need (section 10.7).

**The alternative, for a customer who prefers a background service with no stored user tokens:** application permissions with an application access policy granted to named organisers, Exchange RBAC for Applications to limit calendar access to some mailboxes, or resource-specific consent per meeting chat. Each needs administrator consent or an administrator's step, and some details are unconfirmed in the research. The full table is in `docs/research/teams-and-calendars.md` section 6. Almodeer builds the delegated route; switching routes is a change of adapter configuration and of the jobs' identity, decided with the customer.

**Licences.** The research assumes each person has an Exchange Online mailbox but gives no source for it, and found no licence statement on the getSchedule pages; the plans that include basic transcription are not listed on the pages read (research sections 1 and 3). Which plans the tenant holds is part of open item 1. Teams Premium is not relied on (`docs/prd.md` section 9).

### 8.8 External dependency

Live use needs the customer's Microsoft 365 tenant and their answers (open item 1): an app registration, an administrator's consent to the two permissions marked Yes, the settings above, and their agreement to copy transcripts into Almodeer with the retention period they choose. Until the tenant exists, the adapter is proved against the stub of section 1.1, item 9, and the gate runs on the fake provider.

### 8.9 The first tenant test

What the research leaves unconfirmed is tried once, in the customer's tenant, before live use. Each result goes into `docs/status.md`, and into this note where it changes a rule.

1. Graph accepts the two Arabic values of `meetingSpokenLanguageTag` (research section 2).
2. With `allowTranscription` set, whether anyone must still start transcription in Teams. The auto-recording page says its setting "doesn't apply to transcripts" (research section 3).
3. For a Levantine or mixed meeting, whether `recordAutomatically` starts the recording, including with the AutoRecording policy disabled (research section 3).
4. Our Teams app, once its research note exists (open item 2): an organiser adds it to a meeting chat, its notice appears, and its presence reads `present`, then `removed` after the organiser removes it.
5. Adding the 3e permissions to an existing calendar connection, and the permissions the new refresh token carries (open item 3; section 8.6).
6. A throttled answer and the wait it names (section 8.2).
7. Whether `metadataContent` gives each cue its own language or the meeting's (section 10.4).
8. How long after the meeting's end the transcript is listed, to check the fetch schedule of section 10.4.
9. With speaker attribution off, the unattributed transcript format (section 8.2).

## 9. A brief for each attendee (3d)

Each attendee with an account has **Your brief** «إحاطتك للاجتماع» on the meeting page, and on Today on the meeting day. It is composed on read, under that attendee's own access, and is not stored (`docs/architecture.md` section 3.10).

| Section | What it holds |
|---|---|
| **Purpose** «الغرض» | The proposal's purpose |
| **What you're waiting for** «التزامات الآخرين تجاهك» | Open commitments owned by another attendee that the reader waits on. For our side: the reader is among the people waiting on it, by the rule of `docs/commitments.md` section 1 (the assignees of the unfinished tasks linked after it finish-to-start or start-to-start, else the project manager). For a client or vendor representative: `app.my_party_commitments` gives it the relation `owed` or `waits_on` |
| **What you owe them** «التزاماتك تجاههم» | Open commitments the reader owns on which another attendee waits, by the same rule. For a guest: the relation `owes`, with another attendee among those waiting |
| **Decisions needed** «قرارات مطلوبة» | Open decisions the reader may read whose people involved include another attendee. A client or vendor representative's brief has no such section, because they read decisions only inside documents sent to them (`docs/prd.md` section 3.2) |

- **Reuse.** `packages/domain/src/attendeeBrief.ts` composes it with the commitment filters of the Phase 2 meeting brief (`packages/domain/src/meetingBrief.ts`) and the same limit of eight lines per section (`BRIEF_SECTION_LIMIT`), seen from the reader instead of the project manager.
- **Nothing internal reaches a guest.** A client or vendor representative's brief is built only from what their own queries return, such as `app.my_party_commitments`. It never holds a register entry, a confidence level, a contract date or a finding.
- **No Deputy.** The brief is composed by code. The project manager's own Phase 2 meeting brief, with its difficult topic, stays as it is; the meeting page offers managers "Prepare for this meeting", which opens it for the meeting's party and day.
- **An invitee with no account** has no brief (`docs/prd.md` section 3.2). Their invitation holds the purpose.

## 10. Capturing what was said (3e)

### 10.1 Four ways in, in order

The order is the order of intrusiveness: each route records no more than the one before it needs.

| Route | Use it when | Almodeer gets | Needs |
|---|---|---|---|
| 1. **Notes** | Always | The manager's note lines | Nothing |
| 2. **Upload a transcript file** | A Teams meeting whose transcript a manager downloaded, or where Teams access is not set up | Timed lines with speaker names | A `.vtt` file from Teams |
| 3. **Teams' transcript and recording** | A Teams meeting booked through Almodeer, with the agent on | Timed lines with speaker names; for Levantine or mixed meetings, also the audio | The tenant's permissions and settings (section 8.7) |
| 4. **Phone recording** | A meeting in a room | Audio, then the speech service's timed lines with speaker labels | A speech service set up (section 11.2) |

A set of minutes is made from one source: notes or one transcript (`minutes.made_from`). Changing the source drafts again.

### 10.2 Notes

As in `docs/living-plans.md` section 9.4: a notes field that saves as the manager types, on the meeting page's Minutes block and on the Phase 2 meeting brief. The notes stay with the managers. Lines are numbered N1… for Deputy.

### 10.3 Uploading a transcript file

- **Who:** the project manager or co-manager, from the meeting page.
- **What is accepted:** a WebVTT file of up to 10 MB. Teams' `.docx` transcripts are refused, because Microsoft deprecated that format on 31 May 2023 (`docs/research/teams-and-calendars.md` section 3).
- **Parsing:** each cue's start, end and text, and the speaker from its `<v Name>` tag. A cue without a voice tag gets the speaker "Unknown". Other tags are stripped.
- **Language:** each line is tagged Arabic, English or mixed from the script of its words.
- **Stored as a transcript,** source `vtt_upload`, never as a source document. So it is never read as part of the contract, which was the reason `docs/living-plans.md` section 9.5 rejected minutes from uploaded files. The file itself is not kept once parsed.

### 10.4 Teams' own transcript and recording

1. **At booking.** From step 3e, the booking confirmation for a Teams meeting has a switch, **Minutes from Teams' transcript** «المحضر من نص Teams», on by default. When on, the sheet adds: "After the meeting Almodeer reads Teams' transcript for the minutes, which {project manager} reviews first. Start transcription in Teams when the meeting begins, if it has not started." For a Levantine or mixed meeting it also says: "Almodeer asks Teams to record this meeting, so the speech service can transcribe its audio." When off, Almodeer sets nothing and fetches nothing for that meeting (`meeting.agent_enabled` is false). The first time an organiser books with the switch on, Almodeer asks for the 3e permissions (section 8.6).
2. **After the create call,** with the switch on, `book_meeting` finds the Teams meeting from its join link and sets:
   - `allowTranscription` to true, for every such meeting;
   - `allowRecording` and `recordAutomatically` to true, only for Levantine or mixed meetings, whose recording goes through the speech service (E14);
   - `meetingSpokenLanguageTag` from the meeting's spoken language. English maps to English. Every Arabic choice, mixed included, maps to the Arabic locale the organisation picks in its settings (`organisation.teams_arabic_locale`), Arabic (Saudi Arabia) or Arabic (United Arab Emirates), because Teams lists only those two Arabic locales, no Levantine one, and no page read describes a mixed Arabic and English mode (`docs/research/teams-and-calendars.md` section 3). The demo organisation picks Arabic (Saudi Arabia). Whether Graph accepts the Arabic tags is tried in the first tenant test (same file, section 2; section 8.9).
3. **Someone may still need to start transcription.** The auto-recording page says its setting "doesn't apply to transcripts"; transcription is unavailable if Copilot is turned off for the meeting; and guests and people from another organisation cannot start it (research section 3). So Almodeer cannot count on transcription starting by itself. The meeting page, the booking confirmation and the organiser's next-meeting card on Today say: "Start transcription in Teams when the meeting begins, if it has not started." «يلزم تشغيل التفريغ النصي في Teams عند بدء الاجتماع إن لم يبدأ تلقائيًا.» The first tenant test checks what happens (section 8.9, items 2 and 3).
4. **After the meeting.** `book_meeting` also queues `fetch_meeting_record`, as the organiser, to run 10 minutes after the scheduled end, because generation "may occur several minutes after the call ends" (research section 3). When nothing is there yet, the job tries again every 30 minutes for six hours, then once a day for three days, then stops. This schedule is our own choice, and the first tenant test measures how long a transcript takes to appear (section 8.9, item 8). The stop says: "No Teams transcript was found. Draft the minutes from your notes." For a Levantine or mixed meeting with a recording, it adds: "Or draft them from the recording's transcript." A manager can retry while the meeting has not expired.
5. **Before each fetch,** the job checks `meeting.agent_enabled` and the agent's presence (section 10.6). Unless the switch is on and the presence is `present`, it fetches nothing.
6. **The transcript** is read from `/metadataContent` when available, for the speaker and text of each cue, otherwise from the attributed `text/vtt`. Each line's language is tagged from the script of its words, as for an uploaded file (section 10.3), because the research shows a language per cue only in Microsoft's examples. The transcript is copied into `transcript_segment`, with the customer's agreement (`docs/research/teams-and-calendars.md`, open question 8), because Teams keeps a non-channel meeting's transcript in the organiser's OneDrive, where by default it expires after 120 days (research section 5). The job writes through a definer function that accepts only a meeting the caller organised, with the agent on, and stores rows that only the managers can read. The organiser keeps their own copy in OneDrive.
7. **The recording,** for meetings whose spoken language is Levantine or mixed (E14): the organiser's job also downloads the recording, which only the organiser can do with delegated access (research section 3). The audio tool below takes out the audio track, only the audio is stored (never the video) in a `recording` row with source `teams`, and `transcribe` is queued through the speech service. The manager then sees both transcripts and picks which to draft from. Until the evaluation recommends otherwise, the speech service's transcript is the default pick for these meetings.

**The audio tool.** Taking the audio track out of an MP4, and converting audio to mono for Azure's batch speaker separation (section 10.5), needs a tool that is not in the stack, and `docs/research/` has no note on one (open item 5). The research note compares candidates on licence and on running as a separate process on our servers in AWS me-central-1. Until a decision records the choice, the tool sits behind an interface in `packages/speech`, with a fake that passes its input through, which the tests and the demo use.

**Rejected: Graph change notifications** for "transcript ready". They need a lifecycle notification address once a subscription runs longer than an hour, a renewal at least every three days, and a subscription made before transcription starts (research section 3). Minutes are not urgent, and polling a few times after the meeting fits the job queue we already have.

### 10.5 Phone recording

- **One tap.** "Record" «تسجيل» on the meeting page, and "Record a meeting" on Today for managers. "Record a meeting" with no meeting yet asks only for the purpose, which stays required, and creates the meeting on the spot; attendees can be added after.
- **Who:** the project manager or co-manager, because only they read recordings (section 15).
- **While recording:** a large timer, a red dot with the word "Recording" «جارٍ التسجيل» (colour is never the only signal), Pause and Stop. The browser's microphone permission prompt appears the first time.
- **Upload as it goes.** Audio is uploaded in chunks every 10 seconds to storage in AWS me-central-1. Each chunk has its own upload link, signed for five minutes and asked for just before the chunk is sent, so a long recording never holds an expired link. A chunk that fails is kept in memory and sent again with a fresh link, so a dropped connection loses little.
- **The screen stays on.** The page says "Keep this screen on. Recording stops if the phone locks." Recording with the screen locked needs the native app, so it arrives with the store release gate (`docs/prd.md` section 8).
- **Limits.** At most four hours, because Azure's batch transcription with speaker separation takes files of at most 240 minutes (`docs/research/speech-groundwork.md` section 1.1). The server converts the audio to mono with the audio tool of section 10.4 before sending it, because Azure's batch speaker separation takes mono audio only (same section).
- **Stop** saves the `recording` row (source `phone`) and queues `transcribe` with the project's glossary.
- **No speech service, no button.** In production the Record button is hidden until a speech service is set up, so no audio is collected that cannot be processed.

### 10.6 Visible, never hidden

- **The named presence.** Our Teams app, named Almodeer, is added to the meeting chat by the organiser. After booking, the meeting page and the confirmation show "Add Almodeer to the meeting chat in Teams", which opens Teams. When added, it posts one notice in the chat:
  - "Almodeer has been added to this meeting's chat for {project}. After the meeting, the transcript Teams produces is read to draft the minutes, which {project manager} reviews before anyone receives them. The organiser can remove Almodeer from this chat to stop this for this meeting."
  - «أُضيف تطبيق Almodeer إلى محادثة هذا الاجتماع لمشروع {project}. بعد انتهاء الاجتماع يُقرأ النص الذي يفرّغه Teams لإعداد مسودة المحضر، ويراجعها {project manager} قبل أن تصل إلى أي أحد. ويمكن لمنظّم الاجتماع إزالة التطبيق من هذه المحادثة لإيقاف ذلك في هذا الاجتماع.»
- **No claim about a Teams notice.** Nothing in `docs/research/` says what Teams itself shows when recording or transcription starts, so this note claims nothing about it. The visible presence Almodeer relies on is our Teams app's notice in the meeting chat, above. Whatever Teams shows, and any notice the customer's policies require, is asked of the customer (open item 1; E13; `docs/research/teams-and-calendars.md`, open questions 11 and 12).
- **Turning it off.** The organiser removes the app from the meeting chat, or turns the switch off on the meeting page; a manager can also turn it off in Almodeer. Either sets `meeting.agent_enabled` to false or makes the presence check fail, and the fetch job then fetches nothing.

**What the research covers, and what it does not.**
- It covers resource-specific consent: our Teams app must be installed in the meeting chat, a meeting organiser or presenter consents, and only scheduled private chat meetings are covered (research section 3, route 3). Whether a tenant administrator must also act first, for example to allow a custom app, is unconfirmed (research, "Summary for the product owner"; open question 11).
- It does not cover how a Teams app is packaged and allowed in a tenant, how the app posts its notice in a meeting chat (for example as a bot), or which delegated call and permission read whether the app is still installed in a meeting chat.

So those three questions stay open until a research note answers them before the first tenant test (open item 2), and its findings add rows to the IT administrator's tables (section 8.7).

**How removal is seen.** `agentPresence` returns `present`, `removed` or `unknown`.
- Step 3e builds the delegated route (route 1): before each fetch, the job checks, as the organiser, that our app is still in the meeting chat, with the call the research note names.
- Resource-specific consent (route 3) would make removal take away Almodeer's access at Microsoft's end, but its transcript and recording permissions are app-only (research section 3). It stays the alternative of section 8.7, for a customer who prefers it.
- Until the note is written and the check is tried live, the Microsoft 365 adapter returns `unknown`, which counts as removed. So no Teams transcript or recording is fetched live yet, and live meetings use the uploaded transcript file (route 2) meanwhile. The fake provider's fixtures cover `present`, `removed` and `unknown`.

**Never hidden.** Almodeer has no way to record a meeting without Teams' own controls, and the phone recording runs only on an open, visible screen.

### 10.7 Why no bot now

A bot that joins as a participant is not built (`docs/prd.md` section 9), for these reasons from `docs/research/teams-and-calendars.md` section 4:
- Microsoft's real-time media platform for bots is in developer preview. Production bots must run on Windows Server in Azure and be written in C# on .NET, because "C++ and Node.js APIs don't support access to real-time media". That does not fit our AWS deployment.
- Recall.ai lists no Middle East region, and by default its Teams bot joins as an anonymous guest and cannot join meetings that allow only signed-in users.
- Attendee's licence, the Elastic License 2.0, forbids providing it to third parties as a hosted or managed service that gives access to a substantial set of its features.

Teams' own transcript and recording need no bot, run inside the customer's tenant, and are controlled in Teams itself. Revisit only on a real need, such as meetings on another platform.

### 10.8 Matching speakers to people

Every transcript line keeps its speaker label as given (`transcript_segment`). Before drafting:
- a label that equals the display name of exactly one attendee, or of one person on the project, is matched to them;
- a label that equals a glossary form of a person's name (section 11.3) is matched the same way;
- any other label, such as the speech service's "Speaker 2", is shown with its first three lines for the manager to match: "Speaker 2 is…" with the attendees listed first, or "Someone else".

Drafting waits until every label is matched or marked "Someone else". Matching is never done from voices.

## 11. Speech services and the glossary (3e)

### 11.1 The speech interface

`packages/speech` holds one call, as `docs/architecture.md` section 1 sets out:

```ts
transcribe(audio, { expectedLanguages, glossary }) → Segment[]
// Segment: starts and ends (ms), speaker label as given, language, text
```

| Part | Rules |
|---|---|
| Adapters | One per service. The service and its region are environment settings. |
| Long audio | An adapter splits audio longer than its service accepts into parts within the limit, and shifts each part's times back. Google's batch takes at most one hour, or 20 minutes with word timestamps (`docs/research/speech-groundwork.md` section 1.3). The service does not link speaker labels across parts, so the manager matches speakers per part. |
| After each job | The adapter deletes the job at the service where the service allows it: Azure batch results by a delete call (otherwise their time to live, 6 hours to 31 days), Speechmatics batch jobs before their 7 days (same file, sections 1.1 and 1.6). |
| Errors | `not_configured`, `unsupported_language`, `too_long`, `quota`, `service_error`. Each is stored on the transcript with no service message text. |
| The fake | Returns the hand-written transcript the test names, whatever audio it is sent, labelled "hand-written test transcript". It records every request, glossary included. In the evaluation harness it has a mode that returns each clip's own reference with fixed edits (`docs/speech-evaluation.md` section 9.3). It is refused in production. |
| The harness | The evaluation harness and scorer live in the same package (`docs/speech-evaluation.md` section 9). |

### 11.2 Which service

- **The evaluation chooses** (`docs/speech-evaluation.md`). Its candidates are Azure AI Speech, Teams' own transcript, Speechmatics, ElevenLabs and Google Cloud Speech-to-Text (E5).
- **Until it has a result,** no speech service is set up in production: the phone route is hidden (section 10.5), and Levantine or mixed Teams meetings use Teams' transcript only, with the screen saying the recording could not be transcribed.
- **Training off first.** No customer audio is sent to a service until training on it is switched off and confirmed in writing (E6; `docs/speech-evaluation.md` section 8).
- **Gulf first.** When quality is comparable, the service that processes in the Gulf is preferred, and any processing outside it is named in the privacy notice (E6).

### 11.3 The project's glossary

- **What:** names of people and organisations, product names and the client's terms, each with its Arabic and English forms and its kind (`glossary_term`: `person`, `organisation`, `product`, `term`).
- **Filled by code first** from the people on the project, the parties, and the project's name and code. The managers add terms and the Arabic or English forms the records lack. The demo's glossary is in section 16.2.
- **Where it goes:**
  - to the speech service, in the form each accepts (below);
  - to Deputy, so names are spelled as the project spells them;
  - to the evaluation, whose lenient scoring accepts any listed form (`docs/speech-evaluation.md` section 6).

  It is not sent to Teams, whose custom vocabulary the research did not find described (`docs/research/speech-groundwork.md` section 1.2).
- **Limits per service,** from `docs/research/speech-groundwork.md` section 1:

| Service | Form | Limit |
|---|---|---|
| Azure AI Speech | Phrase list | Real-time, fast and LLM Speech only, not batch. A hard limit of 200 phrases and 3,200 characters in multilingual refinement. Among Arabic locales, listed only for `ar-SA` |
| Google Cloud Speech-to-Text | Speech adaptation phrases | 1,000 phrases per request; boost values are ignored |
| ElevenLabs | Keyterms | 1,000 keyterms of up to 50 characters each, in batch |
| Speechmatics | Custom dictionary, with `sounds_like` | 1,000 entries recommended, 20,000 at most; entries over six words are dropped |

- **Over the limit,** terms are sent by kind (people, organisations, products, terms), alphabetically within a kind, and the rest are left out. The transcript records a fingerprint of what was sent and how many were left out (`transcript`).

## 12. Drafting the minutes (3e)

### 12.1 What a draft holds

| Part | What | On approval | Ticked by default |
|---|---|---|---|
| **Summary** | Two or three sentences | Part of the minutes only | Not ticked: it becomes no record |
| **Decisions** | What was decided, and the reason when it was said | Always recorded: a decision in the log, as in `docs/living-plans.md` section 9.5. A decision the manager does not want recorded is removed from the draft | Not ticked: decisions are always recorded |
| **Commitments** «الالتزامات» | Who, what, to whom, by when | When ticked, a Schedule task, so it appears on Run → Commitments (`docs/architecture.md` section 3.5) | Yes, when it has an owner and a due date |
| **Open questions** | The question, and who will answer it | When ticked, an open decision on Run → Decisions, linked to the minutes | No |
| **Risks** | The risk as said, and who raised it | When ticked, a risk in the register, with origin `minutes` | No |

Each item cites the note lines or transcript moments it came from (`minutes_item`; moments as `record_link` rows to segments).

### 12.2 Languages and formal Arabic

- The minutes are written in the meeting's language: Arabic, English or both (`minutes.languages`). "Both" means each item in both languages, side by side.
- Arabic minutes are in formal Arabic even when the speech was dialect, as the brief asks. A Gulf line such as «أنا أتابعها معهم وأرسلها لكم قبل 14 March 2027» becomes «سلمى رحمن: إرسال مواصفات واجهات نظام معلومات المستشفى إلى سراب للأنظمة.» with its due date, not a quotation.
- **The dialect check.** A short list of common dialect words, kept by us in `packages/domain/src/minutesChecks.ts` («الحين»، «وايد»، «زين»، «مو»، «أبغى»، «وش»، «بدّي»، «هلّق»، «شو»), is checked in Arabic item text. An item that contains one is flagged for the manager, not dropped, because some of these words are also names.
  - Matching is by whole word, after `foldText` and with the word boundaries of `packages/domain/src/textFold.ts`, never by substring.
  - A listed word also matches with one prefix, و، ف، ب or ل, or with two, و or ف followed by ب or ل. ل before a word that starts with ال gives لل, as in «للحين».
  - Unit cases in `minutesChecks.test.ts`: «مواصفات»، «تخزين» and «زينة» are not flagged; «للحين»، «ومو» and «وزين» are.
- When the manager edits one language of an item, the other shows "Written before your edit" with "Write it again", which asks Deputy for that item only and checks it the same way. Without Deputy, the manager writes it.

### 12.3 Linking each item to its moment

Each item shows "From 01:02" for each moment it cites, or "From note line 4". Tapping it opens the transcript at that moment with the two lines before and after, for the managers. While the audio still exists, the moment can be played from there. In approved minutes, readers other than the managers see the time in the meeting, never the transcript.

### 12.4 Review and correction

The draft is an outgoing document of kind `minutes` (`docs/architecture.md` section 3.11), on the meeting page and in Plan → Documents → Outgoing.
- The project manager and co-manager edit any item's text, owner, owed-to and due date, add an item ("Add from this moment" on any transcript line creates an item citing it), remove an item, and tick or untick it.
- An item a manager changes is marked "Edited by hand" and loses Deputy's reasoning, as in the plans.
- **A commitment needs a due date before it can be ticked.** When code found no full date in its sources (section 14, check 7), the tick stays disabled with "Set a due date to make this a commitment." The manager picks one with the date picker of UX-54, and the item then shows "Due date set by {name}". Code never guesses it.
- A ticked risk needs its likelihood and impact chosen from the register's words (`docs/spaces-and-registers.md`, risk register). Deputy does not rate risks from a meeting.
- **Who attended.** A manager records who attended (`meeting_attendee.attended`, `docs/architecture.md` section 3.11). The attendees matched to speakers (section 10.8) are offered as a start; for minutes from notes, the meeting's attendees are. The list is written into the minutes' content by person, so the project manager confirms it by approving, and it decides who receives the minutes as an attendee (section 12.7).
- The co-manager drafts and edits; only the project manager approves.

### 12.5 Approving

**A risk in minutes for a party outside.** When the minutes are addressed to a party outside the organisation (section 12.7), each risk item, ticked or not, counts as an internal entry for that party, even when that party's people attended the meeting: a ticked one becomes an internal register entry on approval, and an unticked one is a risk said in the meeting that nobody has marked safe to share outside. So the draft flags each with "Internal: not marked safe to share outside." «داخلي: لم يُعلَّم آمنًا للمشاركة خارجيًا.», the approval dialog lists it, and the project manager approves only by ticking "Include these on purpose" «أدرِجها عن قصد», or removes the item first. The choice is written into the minutes' content, so the approval fingerprint covers it and `app.approve_outgoing`'s check on internal entries accepts it, as for a report (`docs/reports-and-sponsor.md` section 12.5; `docs/architecture.md` section 4.1). The register entry made from a ticked risk stays internal.

The project manager approves through `app.approve_outgoing`, which stores the fingerprint of the exact content (step 3a), the list of those present included (section 12.4). In the same transaction (`docs/architecture.md` section 3.11):
- **each decision** joins the log, decided on the meeting day, with the attendees as the people involved, and its reason or "Recorded in the minutes of {date}";
- **each ticked commitment** becomes a Schedule task named for it, assigned to its owner, owed to the party it is owed to when that party is outside our team, with its due date as the task's deadline, planned from the approval day to the due date, and the note "From the minutes of {date}". A due date before the approval day gives a one-day task on the due date, which is overdue at once;
- **each ticked open question** becomes an open decision with the question, raised on the meeting day, involving its owner;
- **each ticked risk** becomes a confirmed register entry of kind risk, origin `minutes`, internal by default. Its owner is the person who raised it when they are on our side, and otherwise the project manager; the person who raised it is among the people it names;
- each record links back to its item with `record_link`;
- unless the organisation keeps audio, a `delete_recording` job is queued as the approving project manager (section 13.1).

Approved minutes are frozen, as every approved outgoing document is. Memory then finds them (`docs/spaces-and-registers.md` section 11).

### 12.6 Formal minutes: template, Word and PDF

- **Template.** Organisation owners and admins upload a Word template for minutes in Organisation settings → Report templates, the same place as the report templates, which step 3c adds (`docs/reports-and-sponsor.md` sections 3 and 12.6), until the Organisation area exists (UX-42). It is a `report_template` used for `minutes`, of type `docx`; PDF templates are refused (E16). The upload checks, the refusals and the field syntax are those of `docs/reports-and-sponsor.md` section 12.6, which lists these fields for templates used for minutes. The minutes fields are:

| Field | Filled with |
|---|---|
| `{{org.name}}`, `{{org.logo}}` | The organisation's name; its logo |
| `{{project.name}}`, `{{project.code}}`, `{{project.client}}` | The project's name, code and client party |
| `{{meeting.purpose}}` | The meeting's purpose |
| `{{meeting.date}}`, `{{meeting.time}}`, `{{meeting.place}}` | The meeting's day; its time and time zone; the place or "Microsoft Teams" |
| `{{meeting.attendees}}`, `{{meeting.absent}}` | Those who attended; those invited who did not |
| `{{minutes.summary}}` | The summary |
| `{{minutes.decisions}}` | Numbered decisions with their reasons |
| `{{minutes.commitments}}` | A table: who, what, to whom, by when |
| `{{minutes.questions}}`, `{{minutes.risks}}` | Numbered lists |
| `{{minutes.prepared_by}}`, `{{minutes.approved_by}}`, `{{minutes.approved_on}}` | Names and the approval date |

- **Languages.** As for reports, a field name ending in `.en` or `.ar` fills in that language only. A template that holds both is offered for "both side by side"; any other is offered for one language, and "both" then uses Almodeer's layout.
- **Without a template,** Almodeer's own layout is used, as for step 3a's documents.
- **Arabic headings** in Almodeer's layout: «محضر اجتماع»، «الحضور»، «الملخص»، «القرارات»، «الالتزامات»، «مسائل معلّقة»، «المخاطر»، «إعداد:»، «اعتماد:». The commitments table's columns are «المسؤول»، «الالتزام»، «المنتظِر»، «الموعد».
- **Word.** With a template, it is filled by the same code as report templates (`docs/reports-and-sponsor.md` section 12.7). Without one, the `docx` library writes Almodeer's layout with right-to-left paragraphs (`docs/architecture.md` section 8).
- **PDF.** Always Almodeer's own layout, printed by headless Chromium with IBM Plex Sans Arabic embedded. When a template is picked, the PDF carries its branding as a report's PDF does: its logo and colours, with the plain text of its header and footer (E16 as changed on 7 December 2026; `docs/reports-and-sponsor.md` section 12.7). Converting the filled Word file to PDF would need a document-rendering engine, which is not in the stack. When a template is picked, the export sheet says: "The PDF uses Almodeer's layout with your logo, colours, header and footer. The Word file uses your template."
- **Both** prints the two languages side by side, English on the left and Arabic on the right. Download links are signed for five minutes.

### 12.7 Sending

Almodeer emails nothing until Phase 5. The project manager exports or copies the minutes, sends them from their own mail, and marks them sent with the names and parties they went to, which are frozen (`outgoing.recipients`), as for any outgoing document (step 3a).
- **One document for every party.** A meeting with attendees from the client and from a vendor gives one set of minutes, addressed to one party (`to_party_id`) and to the others (`outgoing.also_to_party_ids`, `docs/architecture.md` section 3.11).
- The guests of each party addressed read them through `app.shared_outgoing`, and `app.approve_outgoing`'s check on internal entries applies to every party addressed, so a risk item reaches them only when the project manager included it on purpose (section 12.5).
- **Who else reads them in the app** (E38). When marking them sent, the project manager ticks who else in the app may read them:
  - **the attendees** «الحضور»: the people the approved minutes list as present (section 12.4) may receive the minutes of a meeting they attended, whatever their role, because they were there. This tick is never refused. A team member, the sponsor or an observer who attended reads them through it. A client or vendor representative who attended reads them as their party does, only when the minutes are addressed to that party, so the external-safe check of section 12.5 always applies to them.

  Everyone else on the project follows the rule for reports (`docs/reports-and-sponsor.md` section 12.5): a role can be ticked only when the minutes hold nothing withheld from it.
  - **the team** is refused while the minutes hold a decision, an open question ticked to become an open decision, or a risk, ticked or not. A team member reads only the decisions that involve them and the register entries they own or are named in (`docs/prd.md` section 3.2), and the team's tick reaches every team member on the project, those who did not attend included. The refused tick shows "Holds decisions, which a team member reads only when involved in them." «يتضمن قرارات، ولا يطّلع عضو الفريق إلا على القرارات التي تعنيه.» or "Holds risks, which a team member reads only when they own them or are named in them." «يتضمن مخاطر، ولا يطّلع عضو الفريق إلا على المخاطر التي هو مسؤول عنها أو مذكور فيها.»;
  - **observers** are refused while the minutes hold a risk, ticked or not, because observers read no confirmed register entry (`docs/architecture.md` section 4.1);
  - **the sponsor** may be ticked, as in step 3a.

  A refused tick is greyed out with its reason. `app.mark_outgoing_sent` enforces the attendees' share and the refusals for those who did not attend, so a direct call fails as the screen does, and `app.shared_outgoing` serves the attendees' share only to a project member whose linked person the content lists as present (`docs/architecture.md` sections 3.11 and 4.1; `minutes.test.ts`).
- **Reading the minutes grants nothing else.** The decisions, register entries and Schedule tasks made from the minutes keep their own rules. An attendee on our side who reads a risk in the minutes reads the register entry made from it only when they own it or are named in it; a team member reads a decision that involves them (every decision from minutes involves the attendees, section 12.5) and a task assigned to them. The reverse holds too: a record made from the minutes links back to its item, and the link shows only to a reader this section lets read the minutes, who finds the item's time in the meeting there (`docs/architecture.md` section 4.1). No record keeps that time itself. So a team member who did not attend, and is assigned a task from minutes the team may not read, sees the task with its note "From the minutes of {date}", and neither the minutes nor the time in the meeting. Minutes that hold none of what the team is refused for, such as a summary with commitments, can be shared with the whole team.

## 13. Retention, and where data is processed and stored (3e)

### 13.1 Retention

| What | Kept | Then |
|---|---|---|
| Audio (phone, and the audio track of a Teams recording) | Until the minutes are approved, unless the organisation keeps audio (`organisation.audio_retention`: `delete_after_approval`, the default, or `keep`) | Deleted by `delete_recording`. The `recording` row stays as the record of the deletion, with when and why (`minutes_approved` or `manager`), and its storage key is cleared. A manager can delete a recording at any time |
| Transcripts | As the source of the minutes, for the life of the project, unless the customer's agreement to copy Teams transcripts sets a shorter period (`docs/research/teams-and-calendars.md`, open question 8), which organisation owners and admins then set (`organisation.transcript_retention_days`; empty means the life of the project) | Readable by the managers only. A daily `delete_transcript` job deletes the segments of transcripts older than the period, and the `record_link` rows that point to them. The `transcript` row stays as the record of the deletion. Approved minutes keep each item's time in the meeting, frozen with them; tapping it then says "The transcript was deleted on {date}." |
| Notes behind minutes | As in `docs/living-plans.md` section 9.4 | Managers only |
| Approved minutes | For the life of the project, frozen | Read as section 15 says |
| Teams' own copies | In the organiser's OneDrive under the tenant's own expiry: 120 days by default, set by administrators from 1 to 99,999 days or never; expired files go to the recycle bin and are deleted after 93 days by default (`docs/research/teams-and-calendars.md` section 5) | Almodeer cannot delete them and does not ask for the permission to (E40) |
| The speech service's copies | As short as the service allows (section 11.1) | Deleted after each job where the service's API allows |
| An uploaded transcript file | Not kept once parsed | — |

Managers see "{n} recordings waiting for minutes" «تسجيلات بانتظار المحضر: {n}» on Today, so audio does not sit unapproved without anyone noticing.

### 13.2 Where each route's data is processed and stored

| | Notes | Uploaded transcript file | Teams' transcript | Teams' recording (Levantine or mixed) | Phone recording |
|---|---|---|---|---|---|
| **Audio captured by** | — | Teams, in the customer's tenant | Teams | Teams | The phone's browser |
| **Audio stored** | — | Teams: the organiser's OneDrive, or the channel's SharePoint site for a channel meeting (`docs/research/teams-and-calendars.md` section 5) | Teams: the organiser's OneDrive | Teams: the organiser's OneDrive. Ours: the audio track in AWS me-central-1 until approval | AWS me-central-1 from the first chunk, until approval |
| **Speech processed by** | — | Teams, in the customer's tenant | Teams, in the customer's tenant | The chosen speech service, in its region | The chosen speech service, in its region |
| **Transcript stored** | — | Our database, AWS me-central-1 | Our database, AWS me-central-1, copied with the customer's agreement | Our database, AWS me-central-1 | Our database, AWS me-central-1 |
| **Minutes drafted** | Deputy, through Anthropic, the processor the privacy notice already names, where the privacy notice says (`docs/architecture.md` section 9) | Same | Same | Same | Same |
| **Minutes stored** | Our database, AWS me-central-1 | Same | Same | Same | Same |

- **The tenant's data location** for OneDrive depends on the customer's Microsoft 365 data residency, which the research did not check (`docs/research/teams-and-calendars.md` section 5).
- **Where each candidate speech service processes,** from `docs/research/speech-groundwork.md` section 1:

| Service | Where it processes |
|---|---|
| Azure AI Speech | The region of the resource we create; UAE North and Qatar Central offer real-time and batch only |
| Teams' own transcript | Inside the customer's tenant (its residency unconfirmed) |
| Speechmatics | Batch in EU1, US1 or AU1; no Middle East region |
| ElevenLabs | Stored in the US as standard; EU, India and Singapore storage for Enterprise customers; no Middle East location. Processing "may nevertheless occur outside of the selected location" |
| Google Cloud Speech-to-Text | The `us` or `eu` multi-region; no Middle East region |

Our storage is AWS me-central-1 throughout (E6, `docs/architecture.md` section 10). The privacy notice names the speech service chosen and where it processes.

### 13.3 Consent: not built, and where it plugs in

No consent flow is built, at the owner's direction (E17). It is a pre-launch item in `docs/prd.md` section 9: it should be in place before the first real meeting outside the test group is recorded, because a recording holds people's voices and what they said, and what the law asks of such recordings is read by a lawyer first (open item 8).

The data model is ready for it:
- `organisation.recording_notice` exists now with one allowed value, `none`, written by organisation owners and admins only, and shown read-only in the organisation settings.
- Each `recording` stores the notice setting in force when it was captured.

When the flow is built, it plugs in at these points, with no change to the tables above:
1. the phone's Record button, before recording starts;
2. the booking confirmation, for the text the invitation carries when Teams will record;
3. our Teams app's notice in the meeting chat;
4. the meeting page, which shows the notice in force for each recording.

Until then the agent is always a visible, named presence through our Teams app's notice in the meeting chat, and the organiser can turn it off for any meeting. This note claims nothing about a notice Teams itself shows. That, and what notice the customer's policies require, are asked of the customer (open item 1; `docs/research/teams-and-calendars.md`, open questions 11 and 12).

## 14. What Deputy does

Step 3d adds no Deputy task. Times, reasons and attendee briefs are composed by code, and booking is the proposer's act, never Deputy's (`docs/prd.md` section 6).

Step 3e widens `draft_minutes`, which `docs/living-plans.md` section 12 designed for notes and which `assistant_action`'s task check already lists.

| Task | Input | Output | Checked by code | Without Deputy |
|---|---|---|---|---|
| `draft_minutes` | Either the notes, numbered N1… by line, or the transcript, numbered S1… by segment, each with its speaker (a person T… once matched), its time and its language; the people, T…, attendees first; the parties, P…; the meeting day and purpose; the languages wanted; the glossary | A summary; decisions with reasons; commitments with owner and owed-to; open questions with an owner; risks with who raised them. Each item cites N or S references. No number or date fields | See below | The manager fills in the same fields, with "Add from this moment" on each line |

**The answer's schema** (`packages/ai`, validated with Zod):

```ts
type Ref = `N${number}` | `S${number}`;
type Text = { ar?: string; en?: string };       // the languages asked for
type DraftMinutes = {
  summary: { text: Text; cites: Ref[] };
  decisions: { text: Text; reason?: Text; cites: Ref[] }[];
  commitments: { owner: `T${number}`; owedTo: `T${number}` | `P${number}` | 'team'; what: Text; cites: Ref[] }[];
  questions: { text: Text; owner?: `T${number}`; cites: Ref[] }[];
  risks: { text: Text; raisedBy?: `T${number}`; cites: Ref[] }[];
};
```

**Checks by code:**
1. Every reference exists, and every item cites at least one.
2. Every person and party referenced exists on the project.
3. A commitment's owner speaks in, or is named in, at least one of its cited moments or note lines, by any of their names and glossary forms.
4. Every number and date in an item's words, in each language, appears as a value in what it cites. Values are compared, not strings: the reader in `packages/domain` reads Western and Arabic-Indic digits, and dates with English or Arabic month names.
5. No first person in either language, and no judging words, as in the earlier tasks.
6. The summary has at most three sentences.
7. The due date is taken by code, never by Deputy: only when the cited moments or note lines hold exactly one date and that date includes its year. "Next Thursday" or «الخميس الجاي» gives none.
8. Arabic item text is checked for dialect words (section 12.2), which flag an item and do not drop it.

A part that fails checks 1 to 6 is dropped, and the screen says how many were dropped.

**Long transcripts.** When a transcript does not fit the task's input budget, it is sent in consecutive parts. Each part is drafted and checked on its own, code merges the items in order, each keeping its citations, and the summary is drafted last from the merged items.

**Common to all Deputy tasks,** as in `docs/living-plans.md` section 12:
- the job runs as the person who asked;
- it records usage and outcome only, never the text sent or received;
- in end-to-end tests the answers come from hand-written fixtures, labelled `hand-written-e2e-fixture` wherever they appear.

**What Deputy did** shows "Drafted minutes from notes" or "Drafted minutes from a transcript", with "Kept 6, dropped 0" and what became of the draft.

## 15. Who sees what

| | Project manager | Co-manager | Team member | Sponsor | Client representative | Vendor representative | Observer | Owner, admin, portfolio lead without a project role | Link holder, no account |
|---|---|---|---|---|---|---|---|---|---|
| Proposals and meetings | All | All | Those they proposed or are invited to | Same | Same | Same | Those they are invited to | – | Their one proposal's purpose, length, proposer's name and current offers |
| Each invitee's answers, and who is blocking | All | All | Their own answers; all answers on proposals they made | Same | Same | Same | Their own answers | – | Their own answers |
| The reason for each offered time | All | All | On proposals they made | Same | Same | Same | – | – | – |
| Slot links | All on the project | All on the project | For proposals they made | Same | Same | Same | – | – | – |
| Attendee brief | Their own | Their own | Their own | Their own | Their own | Their own | Their own | – | – |
| Meeting brief (Phase 2) | All | All | – | – | – | – | – | – | – |
| Calendar connection | Their own | Their own | Their own | Their own | Their own | Their own | Their own | Their own | – |
| A person's own working pattern | Their own | Their own | Their own | Their own | Their own | Their own | Their own | Their own | – |
| Whether an offered time fits an invitee's pattern (`app.invitee_availability`) | Only inside `find_slots` for their own proposals, never shown | Same | Same | Same | Same | Same | – | – | – |
| Notes behind minutes | All | All | – | – | – | – | – | – | – |
| Recordings and transcripts | All, until deleted | All, until deleted | – | – | – | – | – | – | – |
| Glossary | All | All | – | – | – | – | – | – | – |
| Minutes, draft | All; approves | Drafts and edits | – | – | – | – | – | – | – |
| Minutes, approved (E38) | All | All | As an attendee, when the attendees' share is ticked; others only when shared with the team, which is refused while the minutes hold a decision, an open question ticked to become an open decision, or a risk (section 12.7) | As an attendee, or when shared with them | Sent to their party; a risk only when the project manager included it on purpose (section 12.5) | Same | As an attendee; others only when shared with observers, which is refused while the minutes hold a risk (section 12.7) | – | – |
| Records made from minutes | By each record's own rules | Same | Same | Same | Same | Same | Same | Same | – |
| The agent switch for a meeting | Turns off | Turns off | The organiser of their own meeting | Same | Same | Same | – | – | – |
| Organisation settings | Reads templates | Reads templates | – | – | – | – | – | Owners and admins write | – |
| What Deputy did | All | All | Their own | Their own | – | – | – | – | – |

All of this is enforced by row-level security, column grants or definer functions, and tested for every role (`docs/architecture.md` section 4.1; `packages/db/test/meetings.test.ts` and `minutes.test.ts`).
- **Free and busy times** are never stored or shown as a calendar. They exist only inside the `find_slots` job and in the reasons it writes.
- **Party patterns** are written by the project manager and co-manager; the organisation's pattern by organisation owners and admins.
- **Working patterns** are read only by their owners. Slot finding sees yes-or-no answers per offered time, and the reasons never say why someone is outside their working hours (section 5.1).
- **Recordings and transcripts are for the managers only,** as `docs/prd.md` section 3.2 and `docs/architecture.md` sections 3.11 and 4.1 set: the project manager and anyone with the manager role on the project, which here means the co-manager. The same holds for the notes behind minutes. Everyone else, attendees included, sees at most each item's time in the meeting and the approved minutes they may read (section 12.7), never the transcript. A recording or transcript is never shared with a client or vendor party, or with anyone else.

## 16. Demo data and journeys

Everything below is fictional, written by us for the demo and the tests, and labelled as such wherever it appears. Names, parties, dates and amounts come from `packages/db/seed/*.ts` and `docs/living-plans.md` section 4.6.

### 16.1 Step 3d

**Working patterns** (seed):

| Pattern | Time zone | Days | Hours | Prayer setting |
|---|---|---|---|---|
| Sarab Systems (the organisation) | Asia/Riyadh | Sunday to Thursday | 08:00 to 16:00 | Avoid; method `fixture`; city Riyadh; 20 minutes |
| Qamar Health Cluster (party) | Asia/Riyadh | Sunday to Thursday | 08:00 to 15:00 | Avoid; method `fixture`; city Riyadh; 20 minutes |
| Bayan Hosting (party) | Asia/Riyadh | Sunday to Thursday | 09:00 to 17:00 | Off |

No person has their own pattern in the seed. The method `fixture` takes its windows from the fixture below and is refused in production.

**Fixture prayer times**, written by us and not computed, for every day from 9 to 18 March 2027: 12:05 and 15:30, Riyadh time. With 20 minutes kept free, the windows are 12:05 to 12:25 and 15:30 to 15:50.

**Fixture calendars** in the fake provider, Riyadh time. Only Sarab Systems' people have calendars read, because the proposer is from Sarab Systems (section 4.2). Sami Odeh has no account, but their mailbox is in Sarab Systems' organisation, so getSchedule reads it.

| Person | Busy | Tentative | Out of office |
|---|---|---|---|
| Yousef Karim | Tue 9 Mar 08:00–11:00; Sun 14 Mar 09:00–11:00; Mon 15 Mar 13:00–16:00; Tue 16 Mar 08:00–10:00 | — | — |
| Layla Haddad | Wed 10 Mar 08:00–10:00; Sun 14 Mar 11:00–12:00 and 13:00–14:00; Mon 15 Mar 08:00–10:30 | Mon 15 Mar 10:30–11:00 | Wed 17 Mar, all day |
| Sami Odeh | Sun 14 Mar 08:00–09:30; Tue 16 Mar 10:00–12:00 | — | — |

The 9 and 10 March blocks serve the seeded meetings of section 16.2.

**The proposal** (made in journey M2):
- Proposer: Yousef Karim.
- Purpose: "Agree how Qamar supplies the interface specification of the hospital information system" «الاتفاق على كيفية تقديم تجمع قمر الصحي لمواصفات واجهات نظام معلومات المستشفى».
- Required, in this order: Yousef Karim, Layla Haddad, Salma Rahman, and Khalid Mansour (procurement manager at Qamar Health Cluster, recorded on the project without an account, khalid@qamar-health.example). Optional: Sami Odeh (integration engineer at Sarab Systems, recorded on the project without an account).
- Khalid and Sami answer through their own links. Khalid's pattern is Qamar Health Cluster's, because they belong to that party; Sami's is Sarab Systems'.
- 45 minutes, a Teams meeting, between Sunday 14 and Thursday 18 March 2027.

**Expected first round.** Above the offers: "Every time offered is inside the working hours set for everyone needed."

| Position | Time | Reason lines |
|---|---|---|
| 1 | Sunday 14 March 2027, 14:00–14:45 | Everyone needed whose calendar was read is free. Salma Rahman and Khalid Mansour: no calendar read; their answers are awaited. Every optional person can attend. Earlier times on Sunday rank lower: Sami Odeh (optional) is busy then. |
| 2 | Monday 15 March 2027, 11:00–11:45 | The first three lines of position 1, then: Earlier times on Monday rank lower: Layla Haddad has a tentative booking then. |
| 3 | Tuesday 16 March 2027, 12:30–13:15 | The first three lines of position 1, then: Earlier times on Tuesday rank lower: Sami Odeh (optional) is busy then. |

For the builder, not shown on screen:
- Sunday's earlier times that fit are 08:00 and 08:15, when Sami Odeh is busy.
- Monday's are 10:30 and 10:45, which overlap Layla Haddad's tentative booking.
- On Tuesday, 11:30 to 12:15 overlap the 12:05 prayer window, and the nearest earlier time that fits, 11:15, falls in Sami Odeh's busy 10:00 to 12:00.
- Thursday 18 March 08:00 ties with these on the first two ranking keys and comes fourth on the third.
- Wednesday 17 March has no candidate, because Layla Haddad is out of office.

**Answers in round 1:** Layla: 1 and 2 suit, 3 does not. Salma: 3 suits, 1 and 2 do not. Khalid, through their link: 2 suits, 1 and 3 do not. Sami does not answer. Yousef's own answer is "suits" for all three (section 6.1). No time suits all required people, and every required person has answered every offer, so the round ends.

**Who is blocking,** above the second round, for Yousef and the managers:
- "None of these times suited everyone needed. Salma Rahman and Khalid Mansour could not make Sunday 14 March, 14:00. Salma Rahman could not make Monday 15 March, 11:00. Layla Haddad and Khalid Mansour could not make Tuesday 16 March, 12:30."
- «لم يناسب أيٌّ من هذه الأوقات جميعَ الحضور المطلوبين. تعذّر على سلمى رحمن وخالد منصور حضور موعد الأحد 14 مارس، الساعة 14:00. تعذّر على سلمى رحمن حضور موعد الاثنين 15 مارس، الساعة 11:00. تعذّر على ليلى حداد وخالد منصور حضور موعد الثلاثاء 16 مارس، الساعة 12:30.»

**Expected second round:**

| Position | Time | Reason lines |
|---|---|---|
| 1 | Tuesday 16 March 2027, 13:15–14:00 | The first three lines of round 1, position 1, then: Earlier times on Tuesday rank lower: Sami Odeh (optional) is busy then. |
| 2 | Thursday 18 March 2027, 08:00–08:45 | The first three lines of round 1, position 1, then: The earliest time on Thursday that fits. |
| 3 | Sunday 14 March 2027, 08:00–08:45 | Everyone needed whose calendar was read is free. Salma Rahman and Khalid Mansour: no calendar read; their answers are awaited. Sami Odeh (optional) is busy. The earliest time on Sunday that fits. |

For the builder, not shown on screen:
- Monday 15 March has no candidate left: every time that fits overlaps the refused 11:00 offer.
- Sunday's remaining candidates are 08:00 and 08:15, when Sami Odeh is busy; 14:15 overlaps the refused 14:00 offer.
- Tuesday's remaining candidates are 10:00 to 11:15, when Sami Odeh is busy, and 13:15 to 14:15; 12:45 and 13:00 overlap the refused 12:30 offer.
- Tuesday 13:15 and Thursday 08:00 both have Sami Odeh free, and Tuesday starts earlier.

**Answers in round 2:** Layla: 2 and 3 suit, 1 does not. Salma: 1 and 2 suit, 3 does not. Khalid: 2 suits, 1 and 3 do not. Agreed: Thursday 18 March 2027, 08:00–08:45. After Yousef taps "Book it", the fake provider holds one event with a Teams link and four invitees: Layla Haddad, Salma Rahman, Khalid Mansour and Sami Odeh (optional).

### 16.2 Step 3e

**A meeting held today** (seed): "Follow-up on the solution design" «متابعة وثيقة تصميم الحل», Wednesday 10 March 2027, 10:00–10:30 Riyadh time, a Teams meeting organised by Layla Haddad. Attendees: Layla Haddad, Yousef Karim, Salma Rahman and Hana Aziz. Spoken language: Arabic and English, mixed, so its Teams recording also goes through the speech service (E14). The agent is on and its presence is `present`. The journeys use this one scripted meeting for every transcript route, so one set of expected minutes checks them all.

**A second meeting** (seed) for journey N7: "Hosting approval check" «التحقق من موافقة الاستضافة», Tuesday 9 March 2027, 11:00–11:30, a Teams meeting organised by Layla Haddad. Attendees: Layla Haddad, Yousef Karim and Rami Aoun. Spoken language: English. The agent is on and its presence is `removed`.

**Their seed rows,** written directly by the seed, not by `find_slots`, so both meetings look booked through Almodeer:
- `calendar_connection` rows for Yousef Karim and Layla Haddad, provider `fake`, each holding a fixture token encrypted with the test key;
- for each meeting, a `meeting_proposal` by Layla Haddad, made on Thursday 4 March 2027, with the meeting's purpose, length and spoken language, online, its window only the meeting's day, status `booked`;
- its invitees, all required and answering in the app;
- one round with one `slot_offer` at the meeting's time. The 10 March offer's reason lines: "Everyone needed whose calendar was read is free." "Salma Rahman: no calendar read; their answers are awaited." "The earliest time on Wednesday that fits." The 9 March offer's: "Everyone needed whose calendar was read is free." "Rami Aoun: no calendar read; their answers are awaited." "The earliest time on Tuesday that fits." The fixture calendars above make each true;
- a `slot_answer` "suits" from every invitee;
- a `booking` in state `created`, confirmed by Layla Haddad on Thursday 4 March 2027, with a fixed idempotency key, the fake event id and a fake join link;
- the `meeting` and its `meeting_attendee` rows, with `agent_enabled` true;
- the fake provider's presence fixture for each meeting, and for each a queued `fetch_meeting_record` job as Layla Haddad.

**The glossary** (seed):

| Kind | English | Arabic |
|---|---|---|
| person | Layla Haddad | ليلى حداد |
| person | Yousef Karim | يوسف كريم |
| person | Hana Aziz | هناء عزيز |
| person | Salma Rahman | سلمى رحمن |
| person | Khalid Mansour | خالد منصور |
| person | Sami Odeh | سامي عودة |
| organisation | Sarab Systems | سراب للأنظمة |
| organisation | Qamar Health Cluster | تجمع قمر الصحي |
| organisation | Bayan Hosting | بيان للاستضافة |
| product | Qamar patient portal (QPP) | بوابة قمر للمرضى |
| term | hospital information system (HIS) | نظام معلومات المستشفى |
| term | interface specification | مواصفات الواجهات |
| term | Annex A | الملحق (أ) |
| term | solution design | تصميم الحل |

**The transcript,** written by us. It is mixed Gulf Arabic and English, as such a meeting might sound. File `apps/e2e/fixtures/meetings/design-follow-up.vtt`, whose first line after the header is the note `NOTE Fictional transcript written by the Almodeer team for tests. Not a real meeting.`

```
WEBVTT

NOTE Fictional transcript written by the Almodeer team for tests. Not a real meeting.

00:00:05.000 --> 00:00:12.000
<v Layla Haddad>Good morning everyone. صباح الخير. Today we follow up on the solution design document, سلّمناه اليوم 10 March 2027.</v>

00:00:12.500 --> 00:00:21.000
<v Salma Rahman>صباح النور. وصلنا الـ document، والفريق عندنا بدأ يقرأ. بس نبي نرتب الـ review مرة وحدة بدل ما كل واحد يرسل comments لحاله.</v>

00:00:21.500 --> 00:00:30.000
<v Layla Haddad>That fits what we agreed: one review workshop. فترة المراجعة تخلص 24 March 2027, so the workshop should be before that.</v>

00:00:30.500 --> 00:00:38.000
<v Salma Rahman>زين، خلونا نسويها يوم الأحد 21 March 2027 عندنا في المكتب.</v>

00:00:38.500 --> 00:00:44.000
<v Layla Haddad>Agreed. الأحد 21 March في مكتب قمر. Hana, please note it.</v>

00:00:44.500 --> 00:00:53.000
<v Yousef Karim>عندي نقطة على section 5، الـ integration design. للحين ناقصنا الـ interface specification حق نظام المستشفى، و Annex A مو موجود في العقد.</v>

00:00:53.500 --> 00:01:02.000
<v Salma Rahman>صح، الـ specification عند الـ vendor حق الـ HIS. أنا أتابعها معهم وأرسلها لكم قبل 14 March 2027 إن شاء الله.</v>

00:01:02.500 --> 00:01:12.000
<v Yousef Karim>ممتاز. بس لازم أقول إن الـ integration task صار 40 يوم بدل 35، وإذا تأخرت الـ spec بعد، الـ milestone حق Integration complete يوم 30 April ممكن يتأخر.</v>

00:01:12.500 --> 00:01:19.000
<v Layla Haddad>Noted as a risk. Yousef, can you send Salma the agenda for the workshop by next Thursday?</v>

00:01:19.500 --> 00:01:24.000
<v Yousef Karim>أكيد، أرسلها لسلمى الخميس الجاي.</v>

00:01:24.500 --> 00:01:33.000
<v Hana Aziz>سؤال أخير عن الـ hosting: تجمع قمر وافق كتابيًا على Bayan Hosting ولا للحين؟ لأن البند 11.2 يبي موافقة مكتوبة.</v>

00:01:33.500 --> 00:01:41.000
<v Salma Rahman>للحين ما وصلني شي من الـ legal. بسألهم وأرد عليكم.</v>

00:01:41.500 --> 00:01:47.000
<v Layla Haddad>Thank you all. I'll share the minutes after I review them. مع السلامة.</v>

00:01:47.500 --> 00:01:50.000
<v Salma Rahman>الله يسلمك، مع السلامة.</v>
```

The cues are S1 to S14 in order. Every figure in it matches the seed: the design document delivered on 10 March 2027 and its review ending on 24 March 2027 (`docs/living-plans.md` section 1.1), the one review workshop decided on 24 February 2027 (same file, section 15), integration at 40 days against a baseline of 35 and Integration complete due on 30 April 2027 (`packages/db/seed/plan.ts`), the missing Annex A and clause 11.2 on the hosting subcontractor (`packages/db/seed/contract.ts`).

**The same transcript in the other routes:**
- **Teams fixture** (`apps/e2e/fixtures/meetings/design-follow-up.teams.json`): the same fourteen cues in Graph's `metadataContent` shape (speaker name, spoken text, spoken language). `spokenLanguage` is `ar-sa`, the meeting's language, on every cue, because the research shows a language per cue only in Microsoft's examples. Each line's language is tagged from its script (section 10.4).
- **Teams recording fixture:** the fake provider returns a short audio file generated by the test, with no speech. The fake audio tool passes it through, and the fake speech service returns the fake speech fixture.
- **Fake speech fixture** (`apps/e2e/fixtures/meetings/design-follow-up.speech.json`): the same text and times, with the labels "Speaker 1" (Layla Haddad), "Speaker 2" (Salma Rahman), "Speaker 3" (Yousef Karim) and "Speaker 4" (Hana Aziz), and each segment's language tagged from its script.

**The Deputy fixture** (`apps/e2e/fixtures/deputy/draft-minutes-design-follow-up.json`, labelled `hand-written-e2e-fixture`) answers with the expected minutes below.

**Expected minutes,** English and Arabic:

| Item | English | Arabic | Cites | By code |
|---|---|---|---|---|
| Summary | The meeting followed up the solution design document delivered on 10 March 2027. One review workshop will be held on 21 March 2027, before the review period ends on 24 March 2027. Section 5 of the design waits on the interface specification of the hospital information system. | تابع الاجتماع وثيقة تصميم الحل التي سُلّمت في 10 مارس 2027، واتُّفق على عقد ورشة مراجعة واحدة في 21 مارس 2027 قبل انتهاء فترة المراجعة في 24 مارس 2027. ولا يزال القسم 5 من التصميم ينتظر مواصفات واجهات نظام معلومات المستشفى. | S1, S3, S4, S6 | — |
| Decision 1 | Hold one review workshop for the solution design on Sunday 21 March 2027 at Qamar Health Cluster's offices. Reason: all comments are gathered in one sitting before the review period ends on 24 March 2027. | عقد ورشة مراجعة واحدة لوثيقة تصميم الحل يوم الأحد 21 مارس 2027 في مكاتب تجمع قمر الصحي. السبب: جمع الملاحظات كلها في جلسة واحدة قبل انتهاء فترة المراجعة في 24 مارس 2027. | S2, S3, S4, S5 | — |
| Commitment 1 | Salma Rahman: send the interface specification of the hospital information system to Sarab Systems. | سلمى رحمن: إرسال مواصفات واجهات نظام معلومات المستشفى إلى سراب للأنظمة. | S6, S7 | Due 14 March 2027 |
| Commitment 2 | Yousef Karim: send the agenda for the review workshop to Salma Rahman (Qamar Health Cluster). | يوسف كريم: إرسال جدول أعمال ورشة المراجعة إلى سلمى رحمن (تجمع قمر الصحي). | S9, S10 | No due date: «الخميس الجاي» and "next Thursday" give no date with a year. Layla sets one in N5 |
| Open question 1 | Has Qamar Health Cluster approved Bayan Hosting in writing, as clause 11.2 requires? Awaiting an answer from Salma Rahman. | هل وافق تجمع قمر الصحي كتابيًا على بيان للاستضافة كما يشترط البند 11.2؟ يُنتظر الرد من سلمى رحمن. | S11, S12 | — |
| Risk 1 | If the interface specification is delayed further, Integration complete, due on 30 April, may slip; the integration task has grown from 35 to 40 days. Raised by Yousef Karim. | قد يتأخر مَعلَم اكتمال التكامل المحدد في 30 أبريل إذا تأخرت المواصفات أكثر، إذ زادت مدة مهمة التكامل من 35 إلى 40 يومًا. ورد على لسان يوسف كريم. | S8 | — |

**Those present.** The four speakers are matched to the four attendees, so the minutes list Layla Haddad, Yousef Karim, Salma Rahman and Hana Aziz as present (section 12.4). Approved and marked sent to Qamar Health Cluster with the attendees' share, they reach Yousef Karim as an attendee and Salma Rahman through their party. No team member who did not attend receives them, because they hold a decision and a risk (section 12.7).

**Expected records after approval** (journey N5: Layla sets Thursday 18 March 2027 as commitment 2's due date, ticks both commitments, the open question and the risk, rates the risk "possible" and "major", and includes it on purpose for Qamar Health Cluster, because Yousef raised it with Salma present):
- a decided decision, decided on 10 March 2027, involving the four attendees, with the reason above;
- a task "Send the interface specification of the hospital information system to Sarab Systems", assigned to Salma Rahman, planned from 10 to 14 March 2027, deadline 14 March 2027, note "From the minutes of 10 March 2027";
- a task "Send the agenda for the review workshop to Salma Rahman", assigned to Yousef Karim, owed to Qamar Health Cluster, planned from 10 to 18 March 2027, deadline 18 March 2027, the same note, and "Due date set by Layla Haddad" on its item;
- an open decision with the hosting question, involving Salma Rahman;
- a risk with origin `minutes`, internal, owned by Yousef Karim, who raised it and is on our side, and naming them;
- each linked back to its item.

**The minutes template fixtures**, written by us, with Sarab Systems' name in the header, uploaded by Maha Qasim, the admin:
- `apps/e2e/fixtures/templates/sarab-minutes.docx`: every field of section 12.6 without a language suffix, offered for one language;
- `apps/e2e/fixtures/templates/sarab-minutes-both.docx`: every field in its `.en` and `.ar` forms, offered for both side by side.

**The phone audio fixture:** the test browser's fake microphone plays a short tone file generated by the test. It holds no speech; the fake speech service returns the transcript the test names.

**Running jobs in tests.** The job queue claims a job when its `run_after` has passed by the database's real clock, while today is pinned to 10 March 2027. So the journeys run a seeded job through a test helper on the owner connection, which sets that job's `run_after` to `now()` and runs the worker once. A server test checks the fetch schedule of section 10.4 the same way, with the fake provider returning no transcript: each requeued `run_after` is 30 minutes after the last run for six hours, then a day later three times, and then the job stops with "No Teams transcript was found".

### 16.3 Journeys

**Step 3d** (`apps/e2e/tests/meetings.spec.ts`, run in order with `test.describe.configure({ mode: 'serial' })`, because M6 reads the meeting M4 books):

| Journey | What it proves |
|---|---|
| M1, purpose required | Yousef opens "Propose a meeting"; Propose stays disabled until a purpose is typed. A direct call without a purpose is refused. A test account joins as an observer through Layla's invitation to `observer@example.test`, as in `docs/spaces-and-registers.md` journey S2. It is not offered "Propose a meeting", and has no Run before it is invited; a direct call from it is refused. |
| M2, three times | Yousef makes the proposal of section 16.1 and sees the caption, the three times and the reason lines of the first round. They copy Khalid's and Sami's links, each shown once. |
| M3, rounds and who is blocking | Layla and Salma answer in the app, Khalid through their link; Sami does not answer. The second round appears. Yousef sees the who-is-blocking text of section 16.1; Salma sees only "New times to pick from". |
| M4, one tap books | Everyone required picks Thursday 18 March 08:00. Before the tap the fake provider has no create call. Yousef taps "Book it": exactly one create call, with a Teams link and four invitees, whose body holds the purpose and "Proposed by Yousef Karim through Almodeer" and not the project's name. A forced retry with the same key leaves one event. Layla's Today shows the meeting as their next meeting. |
| M5, the link | Khalid's link shows the purpose, the length, Yousef's name and the current times, and nothing else; every other route is refused for the link holder. Sami's token cannot answer for Khalid. After booking, after revocation, and after the expiry date, the link shows only "This link no longer works". Requests beyond the rate limit are refused. |
| M6, attendee briefs | On the meeting M4 booked (attendees Yousef, Layla, Salma, Khalid and Sami). Salma's brief: "What you're waiting for" holds exactly Solution design accepted, Integration complete, Release for user acceptance testing, Go-live, Hand over and close the project, and Write the solution design document; "What you owe them" holds exactly Client review of the design; there is no "Decisions needed". Every line is one Salma's own queries return, and none is a register entry, a confidence level or a contract date. Layla's brief: "What you're waiting for" holds exactly Client review of the design, Migrate data and rehearse go-live, and Hypercare support; "What you owe them" holds exactly Solution design accepted, Go-live, and Hand over and close the project; "Decisions needed" holds exactly the open decisions whose people involved include another attendee, checked against the database. Lines are ordered as the Phase 2 brief orders them. What a decision line says is covered by `attendeeBrief.test.ts`. |
| M7, privacy for 3d | Omar Saleh, Rami Aoun and the observer of M1, not invited, see no proposal, and the observer still has no Run; Noura Al-Faisal, a portfolio lead with no project role, sees none. Hana Aziz sees every answer and reason. No API response holds a token, another person's calendar data, or another person's working pattern, time zone, city or prayer setting. |
| M8, without a calendar | Hana, with no calendar connected, proposes a meeting and invites the observer of M1. The sheet says "No calendars were read". The observer is now offered Run with Meetings alone, finds the proposal there and on Today, answers the times offered, and is still not offered "Propose a meeting". After agreement Hana books it in their own calendar and taps "I've booked it". The fake provider records no call. |

M6's expected lines are worked out from the seed as it stands on the branches today. Before the step 3d gate, once the branches are merged and step 3b's seed has landed, they are worked out again from that seed with the commitment filters that ship, and M6 and section 1.1, item 7, are corrected wherever they differ. The same holds for the figures the transcript of section 16.2 takes from the seed.

**Step 3e** (`apps/e2e/tests/minutes.spec.ts`, run in order):

| Journey | What it proves |
|---|---|
| N1, minutes from notes | `docs/living-plans.md` journey J6, moved to the meeting page: Layla types notes, drafts, approves; the action whose note gives 14 March 2027 has that due date. |
| N2, uploaded transcript | Layla uploads the VTT fixture on the 10 March meeting. Every speaker is matched by name. The draft equals the expected minutes, and each item opens its moment. The uploaded file is not kept. |
| N3, Teams' transcript and recording | The helper runs the 10 March meeting's fetch job. The fake provider returns the Teams fixture and the recording fixture; `transcribe` runs through the fake speech service. Layla sees both transcripts, the speech service's picked by default. They match Speakers 1 to 4 on it, draft, and the draft equals the expected minutes. They switch to Teams' transcript, which drafts again, and that draft equals the expected minutes too. |
| N4, phone recording | On a phone-sized screen, Hana taps Record on the 10 March meeting, then Stop. The fake speech service's log holds the glossary terms. Hana matches Speakers 1 to 4. The draft equals the expected minutes. |
| N5, review, approve, records | Commitment 2's tick is disabled until Layla sets its due date. Layla sets Thursday 18 March 2027, ticks the open question and the risk, and rates the risk. The minutes are addressed to Qamar Health Cluster, so Risk 1 shows "Internal: not marked safe to share outside.", the approval dialog lists it, and Layla approves by ticking "Include these on purpose". The records of section 16.2 exist and link back. They export Word with `sarab-minutes.docx` in Arabic and in English and with `sarab-minutes-both.docx` side by side, and PDF in all three, with the export sheet's PDF sentence and, with `sarab-minutes.docx` chosen, the fixture's header text in the PDF; the server check of section 1.2, item 5, passes for every file, and the approved Arabic raises no dialect flag. They mark the minutes sent to Qamar Health Cluster with the attendees' share, which lists the four people present. The team's tick is greyed out with "Holds decisions, which a team member reads only when involved in them." and the risk line, the observers' tick is greyed out too, and a direct call that ticks the team is refused. Salma reads the minutes under Sent, sees each item's time, and gets no transcript. Yousef, who attended, reads the minutes under Sent, and reads Decision 1, Risk 1 and their own task, each by its own rules, and gets no transcript. A test account that joins as a team member through Layla's invitation to `team@example.test`, and did not attend, finds the minutes neither under Sent nor by a direct call. Memory finds them with «المواصفات», «مواصفات» and "interface specification". |
| N6, retention | After N5's approval, the audio of N3's Teams recording and of N4's phone recording is gone from storage, and each recording row shows it was deleted on approval. Maha then sets the organisation to keep audio. Hana records on the 9 March meeting, Layla writes one note line there and approves minutes from notes, and that recording's audio stays. |
| N7, agent off | The helper runs the 9 March meeting's fetch job, whose presence is `removed`: the fake provider's log shows no transcript or recording call. Then the test sets that meeting's presence to `present`, Layla turns "Minutes from Teams' transcript" off on its meeting page, and the helper runs a fresh fetch job: still no call. With the switch back on and the presence `unknown`, a third fetch job makes no call either. |
| N8, privacy for 3e | Hana reads transcripts and drafts but sees no Approve. Yousef, Omar, Salma and Rami get nothing from direct calls for transcripts, recordings, the glossary or notes. |

## 17. What is left out, and why

| Left out | Why |
|---|---|
| A bot that joins meetings as a participant | Section 10.7 |
| Live captions during the meeting | Not asked for. Minutes come after the meeting, and live streaming narrows the services (`docs/research/speech-groundwork.md` section 4, question 9) |
| A consent flow | Not built, at the owner's direction (E17). Section 13.3 says where it plugs in |
| Google Workspace calendar | Phase 5, behind the same interface (section 8.5) |
| Email from Almodeer | Phase 5. The only message in these steps is the invitation Outlook sends after the proposer's tap |
| Graph change notifications | Section 10.4 |
| Moving or cancelling a booked meeting from Almodeer | Done in Outlook, which sends its own updates; Almodeer reflects them |
| Recurring meetings and room booking | Not asked for |
| Channel meetings | Almodeer books calendar meetings. Some Graph routes do not cover channel meetings, and one Microsoft page says channel meetings are supported only in beta (`docs/research/teams-and-calendars.md` section 3) |
| Teams Premium features | Not relied on (`docs/prd.md` section 9) |
| Recording with the phone's screen locked | Needs the native app, at the store release gate |
| Telling speakers apart by voice in Almodeer | Speaker labels come from Teams or the speech service and are matched by hand |
| Deleting a single transcript on request | Comes with the consent work, before launch |
| Deleting Teams' own copies | At approval Almodeer deletes the audio it holds, unless the organisation keeps audio. Teams' own recording and transcript stay in the organiser's OneDrive until the tenant's expiry, 120 days by default (`docs/research/teams-and-calendars.md` section 5), because deleting them would need a wider permission than Almodeer asks for (E40; section 13.1) |

**Honest limits, for `docs/status.md`:**
- Free and busy times are read only for people in the proposer's own party. Everyone else answers by tapping.
- Outlook's working hours may still be Microsoft's Monday to Friday default. Almodeer's own pattern decides.
- Public holidays are only those in the plan's calendar. The demo has none, and 10 March 2027 falls in the expected Eid al-Fitr period (`docs/living-plans.md` section 16).
- Prayer windows in the demo are fixture values, not computed times. Live prayer times wait on open item 4.
- Teams transcribes only Arabic (Saudi Arabia) and Arabic (United Arab Emirates), with no Levantine locale and no documented mixed mode (`docs/research/teams-and-calendars.md` section 3). Whether Graph accepts those locales as the meeting's spoken language is tried in the first tenant test.
- Someone may still need to start transcription in Teams in each meeting. Almodeer reminds the organiser, and the first tenant test checks.
- Our Teams app's packaging, its notice and the check that it is still in a meeting chat wait on open item 2. Until that check is tried live, the Microsoft 365 adapter reports the agent's presence as unknown, so no Teams transcript or recording is fetched live, and live meetings use an uploaded transcript file.
- Teams recordings cannot be transcribed live until the audio tool is chosen (open item 5).
- Only the organiser can download a recording with delegated access.
- Teams offers a meeting's transcript only until the online meeting expires, 60 days after its start or end unless updated.
- With speaker attribution switched off in the tenant, speakers are matched by hand, and that transcript format is untested.
- Throttled calls are retried by general HTTP practice, which the research does not describe for Graph.
- A PDF never keeps an organisation's own Word layout: it uses Almodeer's layout with the template's branding, because converting a Word file to PDF needs a document-rendering engine that is not in the stack (E16).
- The audio of minutes that are never approved stays until a manager deletes it; Today keeps it in view.
- Approval deletes only Almodeer's own audio. Teams' recording and transcript of the meeting stay in the organiser's OneDrive under the tenant's expiry, 120 days by default, and Almodeer cannot delete them (E40).
- Speech quality for Gulf and Levantine Arabic mixed with English is unknown until the evaluation runs on the customer's audio.

## 18. Changes to other documents

No change to another document is still owed by this note. Every change it asked of other documents has been made, the last of them in `docs/prd.md` section 3.2, whose bullet "Recordings and transcripts" now opens the approved minutes from a record only for a reader who may read them (E38; section 12.7).
