# Reports and the sponsor (step 3c)

`docs/prd.md` section 7 sets step 3c and its "Done when". This note designs the build. It covers what the owner's additions ask of the Report space, the sponsor view and the reporting tool, under decisions E7, E8, E9, E12, E15, E16 (as changed on 7 December 2026), E19 and E20, and the later engineering decisions E24 to E30, E32 and E39 (`docs/prd.md` section 2.2). It designs rows 1.4, 1.7, 5.1 to 5.8, 6.1 to 6.9, 7.12 to 7.16 and 7.26 of `docs/prd.md` section 11, and the Report and sponsor parts of row 7.1. Section 19.3 lists what this note decided where the decisions left it open, and the change to E16; `docs/prd.md` section 2.2 and `docs/status.md` record each of them.

Step 3b (`docs/spaces-and-registers.md`) builds the four spaces, the registers, the budget and the decisions. This step fills Report, gives the sponsor their own home, adds the Today warning, and merges "Since you last looked" (UX-39). The tables, functions and privacy rules are in `docs/architecture.md` sections 3.9 and 4.1, and this note follows them (section 19.2). The visuals are those of `docs/design-system.md` section 14.

It reuses, without building again:
- step 3a's outgoing documents: one lifecycle, one approval fingerprint, export and "Mark as sent" (`docs/living-plans.md` section 7);
- the report rules and the communication plan (`docs/living-plans.md` sections 5 and 9), now also prepared by the worker without anyone opening the project (section 12.9);
- step 3b's registers, budget lines and costs, decision log and project memory;
- the UX pass's key date (UX-01, `plan.keyDate`), "Move unfinished work to after today" (UX-40), whose pure date-moving part this step moves into `packages/schedule` (section 6.1), and the scheduling engine in `packages/schedule`.

The first honest versions of the seven domain dials and of the forecast are pulled forward here from Phase 4 (`docs/prd.md` section 2.3, item 6). They are called the health rings and the finish forecast.

## 1. Done when

Checked on the seeded Qamar patient portal, with today pinned to Wednesday 10 March 2027 and Deputy answering from hand-written fixtures. Where a step says so, a server test moves the pinned date.

1. **Reports draft from data.** Each of the six ready-made reports (section 12.2) drafts from the project's data. Every figure opens its source. A figure Hana Aziz, the co-manager, changes by hand shows "Edited by hand", with the value Almodeer computed beside it.
2. **Exports.** Layla Haddad, the project manager, approves the client progress report and exports it as PDF, Word and PowerPoint, each in English, Arabic, and both side by side: nine files. Each opens correctly. A server check reads each file back, PDF and Word with the readers in `packages/documents` and PowerPoint from its slides' XML, and finds every block's text in the right language and direction, with no field left in braces. The SVG of each chart in an exported file is the same drawing, from the same data, as the app renders: a server test compares the SVG `packages/charts` gives the app with the one in the file.
3. **Audience.** Hana adds the internal risk "A late go-live triggers the delay penalty." to a client progress report. It is flagged at once and again in the approval dialog. Layla can approve only by ticking "Include these on purpose", and the approval fingerprint covers that choice. When Layla marks the monthly report sent, the team and observer ticks are refused while it holds budget figures, on screen and by the database. One fixture report drafted for the client and again for the team carries the same figures in different wording.
4. **Templates.** Maha Qasim, the admin, uploads a Word and a PowerPoint template fixture in Organisation settings, and both fill correctly. The PDF made with the Word fixture chosen is in Almodeer's own layout and carries the fixture's logo and colours (section 12.7). A PDF template is refused with the reason.
5. **The live link.** An external live link shows the approved, frozen version, and is refused once it expires. The report's history shows when the link was made and how often it was opened. A signed-in internal reader opens the live view of the same report.
6. **On schedule.** Layla confirms the clause 6.2 rule as in step 3a (every two weeks from Thursday 11 March 2027) with the date pinned to Monday 1 March 2027. A server test then moves the pinned date to 1, 8, 15, 22 and 29 March and 1 April 2027. At each step it runs the worker's report sweep and drains the job queue, as the worker does, without opening the project (section 12.9). It finds the 11 March report prepared at the 8 March step, the 25 March report at the 22 March step and the 8 April report at the 1 April step, each exactly once, and opening the project as well prepares nothing more. None can be marked sent before Layla approves it. Nobody opens the project in the week of 25 March, and that report is never marked sent, so readiness shows it as late from the next day, 26 March. Memory finds the 11 March report once it is marked sent.
7. **History.** Report history answers "What did we tell Qamar in March 2027?" with each report sent to Qamar Health Cluster that month and its recipients.
8. **Custom reports.** A custom report asked in words is saved and run again. `tasks_late` by `party` runs; `risks_open` by `party` is refused with "Open risks cannot be grouped by party."; a request outside the catalogue is refused with an explanation. The same saved report shows Yousef Karim, a team member, only what they may read.
9. **The sponsor's home.** Omar Saleh, the sponsor, opens their home on a phone and sees the six blocks in order (section 11.1). They approve the second developer, with a note or without, decide the escalation with a one-line reason, comment on the status, and cannot edit anything. Their status matches Layla's, with the same "Last changed" time and Layla's note beside it. "How this status is set" shows the same plain words of the rule (section 9.3) on Omar's screen and on Layla's. Layla has no way to change, hide or hold back the status.
10. **No confidence for the sponsor, tested again.** Step 3b keeps other people's check-ins and confidence, people prompts and the private review from the sponsor in row-level security, and tests it there (`docs/spaces-and-registers.md` section 1.2, item 10). This step tests it again for the sponsor's home: `sponsor.test.ts` proves that no request made as Omar, every request the sponsor's home makes included, returns another person's check-in, a confidence level tied to a person, a people prompt or a private review (`docs/architecture.md` section 4.1).
11. **The Today warning.** On a fixture project, Layla's Today warns "From Monday 15 March 2027, Omar Saleh will see At risk unless Clinic list loaded is done." while Omar's screen still shows On track. A server test then moves the pinned date to 15 March and finds Omar's status At risk since that day, and the warning gone. On the seeded project the same test finds Layla warned from 17 March of Off track on 24 March.
12. **Several projects.** A fixture sponsor with two projects sees them as a short list, worst first.
13. **The Report space.** Each of the seven rings gives its reasons. The finish forecast shows its range against the contract date, with its method in plain words. Budget against work done shows the forecast to completion. Report → Stages marks the current stage on the lifecycle track, and Report's home names it in its eyebrow line, linked to Stages. On a fixture project with no data, each says so in words and draws nothing misleading.
14. **Since you last looked** lists what changed since the person last cleared it, from the sources section 13 names. A line clears once opened or with "Mark all as seen", and a visit alone clears nothing.
15. **A softer signal waits for its time.** On the seed, the likely finish after the contract date is first recorded in the seeded snapshot at 09:00 on 10 March 2027 (section 18.1), and needs 10 working days (section 9.4). A server test moves the pinned date one working day at a time and reads the status as Layla and as Omar. Through Tuesday 23 March 2027 both read At risk, and only the managers' "Why" lists the reason, under "Not counting yet". On Wednesday 24 March 2027 both read Off track. The cost reason waits the same way, on the cost fixture of section 18.2, whose forecast at the rate so far is first recorded above the budget at its first read on Wednesday 10 March 2027. When a cost correction on Tuesday 23 March 2027 brings the forecast back within the budget after 9 working days, the status on neither screen ever changes. Left uncorrected, both read On track through 23 March and At risk from Wednesday 24 March 2027.
16. **The project's confidence trend, for the managers only.** On Run → Commitments, Layla and Hana see the project's confidence trend (section 5.5). On the seed it draws no line and reads "Not enough check-ins yet to show a trend: 5 check-ins over 2 weeks." Once Layla records Dana Yassin's answer on UX design and clickable prototype, still at risk, on 10 March 2027, check-ins fall in a third week, and the line is drawn: one point a week, reading 0, 0, 1 and 1. Yousef Karim's and Omar's Run → Commitments show no project trend, the route that returns it refuses them, and `sponsor.test.ts` finds no other person's check-in in any request made as Omar.
17. **The rings, for the managers only.** Report → Health and Report's home draw the seven rings for Layla and Hana and for no other role. Yousef, Omar, Salma, Rami Aoun and an account invited as an observer are not offered Health, their Report home draws no ring, and the route that returns the rings refuses them. What the sponsor sees and the sponsor's home draw none. No report or export holds a ring: a server test composes each of the six reports for each audience it allows, exports each in every format, and finds no ring in any file (section 5.1).
18. **Demo figures worked out again.** Once the branches are merged and step 3b's seed has landed, every demo figure listed in section 18.4 is computed again with the code that ships, and this note, its journeys and its fixtures are corrected wherever a figure differs.
19. **Fictional names checked.** Before their fixtures are committed, "Jabal Sahr clinics booking", "Jabal Sahr Clinics" and "Cost hold fixture" are checked against public listings of companies and healthcare providers, and any that matches a real organisation is renamed (section 18.4).

**For the whole step:**
- Every new screen works in English and Arabic (right to left), in light and dark, on phone, tablet and desktop web. Desktop web is the daily reference (E2). The sponsor's home is designed phone first, and its tablet and desktop layouts are built in the same step.
- Every new screen passes axe with no violations and is in the screenshot matrix.
- Every visual passes the "cover the text" check, has a text equivalent, runs right to left in Arabic, and has designed empty, loading and too-little-data states and a reduced-motion version (`docs/design-system.md` section 14.5).
- Every new visual meets the same rules as in step 3b's gate (`docs/prd.md` section 7, step 3b; `docs/spaces-and-registers.md` section 1.2, item 9): its title states its answer; touching any part opens the items behind it; no meaning rests on colour alone; no pie chart, 3D chart, needle gauge or decoration appears; a phone shows at most one main visual above the fold, drawn for the phone rather than shrunk; values are labelled on the visual, not in a legend; and numerals follow the person's setting.
- Row-level security tests cover every new table for every role.
- Every feature works with Deputy switched off.
- The journeys in section 18.3 pass. The design review is in `docs/design-review/`, and the report is in `docs/status.md`.

A failure in any of these fails the build.

## 2. Rules this step keeps

- **Nothing invented.** Every figure, date and status comes from the project's records: the Schedule and its baseline, check-ins, contract rules, deliveries, payment requests, budget lines and costs, and register entries. With too little data, the screen says what is missing and draws nothing.
- **Code computes, Deputy words.** Code computes every figure, date, status and forecast. Deputy writes only the words around them, and its answers have no number or date fields. Every number and date in its words must appear in the lines it cites (`docs/living-plans.md` section 2).
- **The project manager decides.** Only the project manager approves a report, marks it sent, makes a live link and writes the note beside the status. The co-manager prepares: drafts, edits, composes again and drafts questions for the sponsor. The sponsor decides only what is addressed to them.
- **One status for everyone** (E9, E20). The status is set by the written rule of section 9, the same on the project manager's screen and the sponsor's. No setting, role or step can change, hide or delay it. This is the one exception to "nothing reaches a sponsor without approval"; reports and drafts to the sponsor still need the project manager's approval.
- **A report carries nothing its readers could not read in the app**, unless the project manager includes it on purpose for the report's own audience. Budget figures never reach the team or observers, even on purpose (section 12.5).
- **Thresholds are written where people read them.** The status rule and the forecast use a few thresholds that engineering chose under the owner's delegation: 5 and 10 working days, 20 working days, 5% and a pace of 0.2 (sections 6.3, 7.4 and 9.4). Each appears in the words the reader sees, and section 19.3 records each with its reason. Readiness still has no threshold Almodeer chose.
- **Almodeer sends nothing.** The project manager exports, copies or makes a live link, sends it from their own mail, and marks it sent. *On the pages a report and a closure pack are "Given" «مسلَّم», by the verb of their own button, "Mark as given today" «تأكيد تسليمه اليوم»; a letter or a request is "Sent" «مرسَل».* Email and chat stay in Phase 5 (owner decision 15; E3 overrides it only for Microsoft 365 calendars and Teams).
- **One chart set** (E12). Every chart is drawn by `packages/charts`: in the app through `react-native-svg`, and in exports from the same SVG (`docs/design-system.md` section 14.6). A chart in a report looks the same as in the app.
- **Arabic counts.** Every Arabic sentence with a count takes the plural forms of `packages/i18n`, as Arabic grammar sets them: one, two, few (3 to 10), many (11 to 99) and other (100, and fractions), with larger numbers following their last two digits. A fixed plural is never put after every number. English uses its own one and other. In this note, `{n تقرير}` stands for the count with its noun in the form the count needs. Sentences are worded so that the counted phrase stands on its own, mostly after a colon or as the subject, and a count that can be nought has its own sentence, given with the others. The phrases this note uses:

  | Phrase | One | Two | Few | Many | Other |
  |---|---|---|---|---|---|
  | `{n تقرير}`, reports | تقرير واحد | تقريران | 3 تقارير | 12 تقريرًا | 100 تقرير |
  | `{n حلقة}`, rings (at most 7) | حلقة واحدة | حلقتان | 3 حلقات | – | – |
  | `{n فحص}`, checks in one ring | فحص واحد | فحصان | 3 فحوص | – | – |
  | `{n أمر}`, things waiting | أمر واحد | أمران | 3 أمور | 12 أمرًا | 100 أمر |
  | `{n التزام}`, commitments | التزام واحد | التزامان | 3 التزامات | 12 التزامًا | 100 التزام |
  | `{n يوم}`, calendar days, after «بـ» | يوم واحد | يومين | 3 أيام | 12 يومًا | 100 يوم |
  | `{n يوم عمل}`, working days, after «بـ» or «إلى» | يوم عمل واحد | يومَي عمل | 3 أيام عمل | 12 يوم عمل | 100 يوم عمل؛ 36.5 يوم عمل |
- **Privacy.** The sponsor never reads anyone else's confidence, a people prompt or the private review. Costs carry no person. Nothing ranks or scores people: no ring, report or custom report counts by person. Logs hold no report text, and audit rows hold ids only.
- **No new service.** Postgres, the existing job queue and its worker, and the existing headless Chromium. No scheduler service and no email.

## 3. Where it lives

Routes follow `docs/spaces-and-registers.md` section 3.3 and `docs/design-system.md` section 8.1.

| Where | Route | Who | What |
|---|---|---|---|
| **Report** home «التقارير» | `/report` | Everyone on the project, and the organisation's leaders who see readiness, filtered | The status sentence, one visual, at most three things, "Show more" (section 4) |
| **Report → Reports** «تقارير المشروع» | `/report/reports`; `?view=drafts`, `scheduled`, `sent`, `custom` | Managers: everything, always offered. Others: the sent reports they may read, offered once one has been sent or shared to them (below) | Drafts, Scheduled, Sent (the history) and Custom (section 12) |
| **A report** | `/report/reports/[id]` | As the lists | Blocks, figures and their sources, hand edits, approve, export, live link, mark sent |
| **Report → Health** «صحة المشروع» | `/report/health` | Project manager, co-manager | The seven rings, the finish forecast, budget against work done (sections 5 to 7) |
| **Report → What the sponsor sees** «ما يراه الراعي» | `/report/sponsor` | Project manager, co-manager | The sponsor's home as the sponsor reads it, with a place for the note and with the rule (section 11.6) |
| **Report → Stages** «المراحل» | `/report/stages` | As step 3b | The lifecycle track, readiness and closure work (section 8) |
| **The sponsor's home** | `/sponsor` | Sponsor | The six blocks, or the list of their projects (section 11) |
| **Today** | `/today` | Project manager, co-manager | The Today warning in the slot step 3b reserved; "What the sponsor sees" in the project at a glance (section 10) |
| **Today** | `/today` | Everyone but the sponsor, whose Today is their home | "Since you last looked" beside "Coming up" (section 13) |
| **Live link page** | `/r/[token]` | Anyone holding a live link | The approved, frozen report and nothing else (section 12.8) |
| **Plan → Budget** | `/plan/budget` | Project manager, co-manager | Step 3b's page gains the forecast to completion (section 7) |
| **Plan → Stakeholders → Communication plan** | `/plan/stakeholders?view=communication` | Project manager, co-manager | "Schedule this row" gains the report kind, audience, languages and template (section 12.9) |
| **Run → Commitments** | `/run/commitments` | Project manager, co-manager | The project's confidence trend, which step 3b left to this step (section 5.5), in the menu of All commitments |
| **Organisation settings** «إعدادات المؤسسة» | A sheet in the account menu, with no project needed | Organisation owners and admins | Report templates «قوالب التقارير» and the organisation's logo «شعار المؤسسة» (section 12.6) |

**Navigation.**
- No space is added. Report gains the three sub-pages step 3b names for this step: Reports, Health and What the sponsor sees. A report is an outgoing document, so it is also listed in Plan → Documents under step 3a's Outgoing and Sent; Report → Reports is its home.
- **Reports follows the sub-page rule** of `docs/spaces-and-registers.md` section 3.3: a sub-page is offered only while it holds something the person may read. The managers always have it, because drafts, schedules and custom reports live there. Everyone else is offered it once a report has been sent or shared to them, and keeps it from then, because sent reports stay in their history.
- The sponsor lands on `/sponsor`, which takes the place of their Today (`docs/design-system.md` section 8; `docs/spaces-and-registers.md` section 3.7). Their tab keeps the name Today «اليوم», so the four spaces read the same for every role. Their other spaces stay as step 3b set them, read-only. Their Report gains Reports once a report has been sent to them, holding the reports sent to them. On the seed nothing has been sent to Omar Saleh, so their Report holds Stages only. It opens on its home all the same, as it does once a report was given: the same press leads to the same page (1 January 2027).
- **Organisation settings** is reached from the account menu, so owners and admins with no project role reach it. The sheet first appears in this step, with Report templates and the logo. Step 3d adds the organisation's working week, hours, time zone and prayer-time setting to the same sheet, and step 3e its audio and transcript settings (`docs/meetings-and-minutes.md` section 3). The minutes template is uploaded in Organisation settings → Report templates, beside the report templates (section 12.6; `docs/meetings-and-minutes.md` section 12.6). The sheet moves into the Organisation area when UX-42 builds it. Managers pick a template on the export sheet.

**Rejected:**
- A separate Sponsor space for the managers. The preview is one sub-page of Report, which already answers "what do they see?".
- A page per ready-made report kind. The six differ in blocks, not in how they are prepared, approved or sent.
- Templates as a view of Report → Reports. An organisation's admin often holds no project role, and templates belong to the organisation, not to a project.

## 4. The Report space

Report answers "What do I tell people, and what do they see?" «ماذا أُبلغ الناس، وماذا يرون؟». It opens, as every space does, on one sentence, one visual, at most three things, then "Show more" (`docs/spaces-and-registers.md` section 3.1).

### 4.1 The opening sentence

It replaces step 3b's Report sentence (`docs/spaces-and-registers.md` section 3.2). Code composes it from `app.project_status` and the report lists, leaving out any part the reader may not see. Counts follow section 2's rule for Arabic counts.

| Reader | English | Arabic |
|---|---|---|
| Managers, the project has a sponsor | {sponsor} sees {status}, since {date}. | حالة المشروع كما تظهر لـ{sponsor}: «{status}»، منذ {date}. |
| Managers, no sponsor on the project | The project is {status}, since {date}. | حالة المشروع «{status}» منذ {date}. |
| Managers, second sentence: drafts waiting | {n} reports wait for your approval. | بانتظار اعتمادك: {n تقرير}. |
| Managers, second sentence: nothing waiting | The next report is due on {date}. | موعد استحقاق التقرير التالي {date}. |
| Managers, second sentence: no schedule | No report is scheduled yet. | لم يُجدول أي تقرير بعد. |
| Team member, sponsor | The project is {status}, since {date}. | حالة المشروع «{status}» منذ {date}. |
| Observer | The project is {status}, since {date}. {forecast} | حالة المشروع «{status}» منذ {date}. {forecast} |
| Leaders without a project role | The project is {status}, since {date}. | حالة المشروع «{status}» منذ {date}. |
| Whoever follows from outside | {n} reports have been sent to {party}. | ما أُرسل إلى {party} حتى الآن: {n تقرير}. |
| Whoever follows from outside, none yet | No report has been sent to {party} yet. | لم يُرسَل أي تقرير إلى {party} بعد. |

- **The likely finish in an observer's sentence.** {forecast} is the finish forecast's title of section 6.2, as a sentence: "Likely to finish on {likely} at the pace so far, after the contract date." «يُتوقَّع الانتهاء في {likely} بالوتيرة الحالية، بعد موعد العقد.», or its forms for on and before the contract date. When a case of section 6.3 applies, that case's line for everyone else takes its place. Observers read the finish forecast in the status sentence (section 15), and their visual is the reports timeline (section 4.2), so their sentence carries it.
- **Why the others' sentences do not.** A team member's visual is the finish forecast itself (section 4.2), so the likely finish is its title, and a sentence and the visual below it never repeat each other (`docs/design-system.md` section 14.1). The sponsor reads the likely finish in block 1 of their home (section 11.1). The organisation's leaders without a project role receive the status only: its word, "Since" and "Last changed" (section 9.5, item 6).
- Clients and vendors never see the live status (E7, `docs/prd.md` section 3.2).

**On the demo,** before any report rule is confirmed, Layla reads: "Omar Saleh sees At risk, since 8 March 2027. No report is scheduled yet." An observer reads: "The project is At risk, since 8 March 2027. Likely to finish on 8 December 2027 at the pace so far, after the contract date." «حالة المشروع «معرّض للخطر» منذ 8 مارس 2027. يُتوقَّع الانتهاء في 8 ديسمبر 2027 بالوتيرة الحالية، بعد موعد العقد.»

### 4.2 The visual and the three things

| Reader | Visual | The three things, in order |
|---|---|---|
| Project manager, co-manager | The seven health rings (section 5) | 1. **Reports:** late reports first, then drafts waiting for approval, then the next one due, with the reports timeline (`docs/design-system.md` section 14.4). 2. **Finish forecast:** its title, band and sentence (section 6.2). 3. **Budget against work done:** its sentence and bars (section 7) |
| Team member | The finish forecast | Reports shared with the team, newest first; then readiness items still missing for the current stage |
| Observer | The reports timeline, with the reports shared with observers only, all of them sent | Reports shared with observers, newest first; then readiness items still missing for the current stage |
| Sponsor | How the project stands, from the first day; once a report is sent to them, also the reports timeline, with the reports sent to them only, all of them sent | The reports sent to them, newest first; then readiness items still missing for the current stage |
| Owner, admin, portfolio lead without a project role | None of its own: they read no report, so their Report is Stages alone and opens there, as in step 3b | Readiness items still missing for the current stage, as step 3b set them |
| Client or vendor representative | No home: Report opens on Reports, which holds the reports and the closure packs sent to their party. Until one is sent there is no Report | – |

The sponsor's status, forecast and budget are on their home (section 11), so their Report holds only the reports sent to them and Stages.

**With nothing to report yet.** Before any report rule is confirmed or any report prepared, the managers' Reports card says the next step rather than repeat the sentence above it: "Schedule a report from the communication plan." «جدوِل تقريرًا من خطة التواصل.», with "Open the communication plan" «فتح خطة التواصل», which opens Plan → Stakeholders → Communication plan. It draws no timeline, as there is nothing to draw. "Waiting for approval", in the sentence of section 4.3 and in the timeline's summary, counts the drafts: an approved report waits only to be sent.

**The stage, and where the track lives.** The lifecycle track and closure work live on Report → Stages (section 8). Report's home names the current stage in its eyebrow line, "Report · Management stage 1 of 4 · Starting up" «التقارير · مرحلة الإدارة 1 من 4 · الانطلاق», and the eyebrow links to Stages, as `docs/spaces-and-registers.md` section 3.1 sets. The track itself is drawn on Stages, not on Report's home. For an observer or a client or vendor representative, the reports timeline shows sent reports only: nothing scheduled, waiting or late, which only the managers see.

### 4.3 Show more

"Show more" «عرض المزيد» lists every sub-page the reader may use, each with its own sentence:
- **Reports:** "{sent} sent, {waiting} waiting for approval, {scheduled} scheduled." «المُرسَلة: {sent} · بانتظار الاعتماد: {waiting} · المُجدوَلة: {scheduled}.»
- **Health:** "{n} of 7 rings need attention." «تحتاج إلى انتباه: {n حلقة} من 7.» With none: "No ring needs attention." «لا تحتاج أي حلقة إلى انتباه.»
- **What the sponsor sees:** the sponsor's status sentence (section 11.1).
- **Stages:** step 3b's sentence, "Management stage: {stage}. {ready} of {total} readiness items are ready." (E167)

## 5. Seven health rings

One ring per performance domain, in the fixed order of `docs/pmi-alignment.md` section 2.1: governance «الحوكمة», scope «النطاق», schedule «الجدول الزمني», finance «المالية», stakeholders «أصحاب المصلحة», resources «الموارد» and risk «المخاطر». Together they are the health rings «حلقات صحة المشروع», on the Health page «صحة المشروع». The domains are described in our own words; nothing is quoted from the guide.

### 5.1 How a ring is read

- **One segment per check.** Each check below is one segment. A fine check is ink; one that needs attention is amber; one that is late or over is red; one with no data is a dashed outline (`docs/design-system.md` section 14.4).
- **The words under the ring** give the domain and its state: "All fine" «كلها سليمة», only when every check has data, "Nothing needs attention" «لا شيء بحاجة إلى انتباه» when some have none, or "{n} need attention" «بحاجة إلى انتباه: {n فحص}», with "· {m} without data" «· بلا بيانات: {m فحص}» when some checks have none. Colour is never the only signal.
- **No score.** A ring shows which checks pass, never a number out of 100.
- **Its reasons** are listed under the rings, grouped by domain, in words: "1 contract date already missed: Solution design accepted, due 7 March 2027 (Annex B, M2)." Each reason opens the items behind it.
- **The rings explain; the status rule decides.** No ring feeds the status. The rule of section 9 uses its own, fewer, reasons, so the sponsor's status never rests on a check the sponsor cannot read.
- **The rings stay with the managers** (E30). Some checks count managers-only data: stakeholder engagement, workload by person, and the owners' check-ins on critical-path work, whose reasons name the owner and their answer (section 5.4). The sponsor reads no one else's check-in (E32), and the additions give them no access to team confidence data. So the rings appear on Report → Health, and as the visual of the managers' Report home (section 4.2), for the project manager and co-manager only. They never appear on the sponsor's home, whose six blocks are those of section 11.1, or on What the sponsor sees, which shows that home exactly (section 11.6), and they appear in no report or export (section 12.2). This is decision E30, and `docs/design-system.md` section 14.4 draws it the same way. A sponsor's version of the rings is rejected below.
- Computed on read, from the records named in each check.

### 5.2 The checks

Every source exists by the end of step 3b, or step 3a where named.

| Domain | Check | Amber when | Red when | No data when | Source |
|---|---|---|---|---|---|
| Governance | Decisions past their "decide by" date, including those addressed to the sponsor | – | Any | No decision recorded | Decision log (3b); section 11.2 |
| Governance | Requests decided as changes with no change request sent | Any | – | No request recorded | Change log (3b) |
| Scope | Deliverables with no acceptance criteria | Any | – | No deliverable confirmed | Quality and acceptance checklist (3b) |
| Scope | Quality checks not passed | Any | – | No quality check confirmed | Quality and acceptance checklist (3b) |
| Scope | Client requests past their assessment date | – | Any | No request recorded | Change log (3b) |
| Schedule | Dates the contract sets that have passed, with their work not done (or, for a milestone owed to a party, neither done nor accepted, nor delivered and waiting to be: E168) | – | Any | No task carries a contract deadline | Schedule deadlines and their sources; acceptances (3a) |
| Schedule | Dates the contract sets that the Schedule expects to miss | Any | – | As above | The Schedule with unfinished work moved after today (section 6.1) |
| Schedule | Milestones of the contract ahead that no work leads to yet (section 6.3, E185); a press opens what each waits for | Any | – | As above | The links of the Schedule |
| Schedule | Work on the critical path, said as work that holds go-live «تحدد موعد التشغيل», or the end of the work while no work leads to go-live, that is late, or whose owner says it is at risk or will miss; the two are counted apart, and late work is never counted at risk (`packages/domain/src/trouble.ts`) | At risk | Late | No check-in on critical-path work, and none of it late | Due dates; check-ins; the critical path of the moved Schedule |
| Schedule | The likely finish against the contract date | – | After it | The forecast has too little data (section 6.3) | Section 6 |
| Schedule | Dependencies past their needed-by date | – | Any | No dependency confirmed | Dependency log (3b) |
| Schedule | Our contract duties past their date and not marked done | – | Any | No contract rule confirmed | Contract dates (3a); those under "Earlier" are left out |
| Finance | Budget lines over their budget | Any | – | No budget line | Budget (3b, `line_over_budget`) |
| Finance | The forecast to completion against the budget | – | The forecast at the rate so far is above the budget | The forecast has too little data (section 7.4) | Section 7 |
| Finance | Acceptances whose payment request is not sent | Any | – | Nothing accepted | Payment requests (3a) |
| Finance | Client payments past their due date | – | Any | No payment asked for | Payment requests (3a) |
| Stakeholders | Reports due and not sent | – | Any | No report rule confirmed | Report rules (section 12.9) |
| Stakeholders | Commitments owed to the client that are late, or at risk for any reason, counted apart | At risk | Late | Nothing owed to the client | Commitments (`docs/commitments.md` section 4) |
| Stakeholders | Parties no message in the communication plan reaches | Any | – | No communication item confirmed | Communication plan (3b) |
| Stakeholders | People to manage closely who are less engaged than wanted | Any | – | Engagement not set for anyone to manage closely | Stakeholder register (3b), counts only |
| Resources | People over capacity this week or next | Any | – | No one assigned | Workload (UX-52, UX-63) |
| Resources | Unfinished tasks with no one assigned | Any | – | No task | Schedule |
| Resources | Deliverables with no one, or two people, accountable | Any | – | No responsibility matrix row | Gap checks `no_accountable` and `two_accountable` (3b) |
| Risk | Open risks that lack an owner, a response or a review date, the test the gap checks of `docs/spaces-and-registers.md` read too | Any | – | No risk confirmed | Risk register (3b), including `risk_without_owner` |
| Risk | Risks past their review date | – | Any | As above | Risk register (3b) |
| Risk | Assumptions past their verify-by date, or with none | With none | Past the date | No assumption confirmed | Gap check `assumption_unconfirmed` (3b) |
| Risk | Issues with no owner, or past their review date | No owner | Past its review date | No issue confirmed | Issue log (3b) |

- A risk "needs attention" as step 3b defines it (`docs/spaces-and-registers.md` section 6.2).
- A decision addressed to the sponsor is counted once, by the first governance check. Its reason says so: "Waiting for Omar Saleh since {date}."
- The resources ring counts people over capacity without naming them. Its list opens Run → Tasks → Workload, which the managers already see.
- The stakeholder check counts engagement gaps only, and the managers who see the rings already read the assessments.
- **How the signals of `docs/pmi-alignment.md` section 2.1 are covered.** Each is a check above, with these exceptions:
  - "documents waiting for approval" is counted where its date matters: reports due and not sent (stakeholders) and acceptances whose payment request is not sent (finance). A governance check as well would count one draft twice;
  - "whether the change-control plan exists" needs no check, because step 3b's change log always exists; "followed" is the governance check on requests decided as changes;
  - "buffer remaining before acceptance", "penalties exposed" and "parties gone quiet" are left out, for the reasons in section 19.

### 5.3 Too little data

An area is said to be in order only when something is recorded for each of its checks and none of them needs attention. Where some have no data, nothing can be known of them, so it says how many of its checks are fine, and that nothing is recorded for the others: in that check's own words where it is one ("No change is recorded yet"), and by their number where they are more. The page counts it the same way: "Every area is on track" is for seven whole areas, and "What is recorded is on track" where nothing needs attention and most of them are recorded in part (`healthTitle`, `healthHeadline`, `countAreas`).

A ring whose checks all have no data is drawn as an outline, with "Too little data" «البيانات غير كافية» and what would feed it: "Confirm the risk register to see this." «أكّد سجل المخاطر لترى هذا.» It draws no segment. Only the managers see the rings, so the line can ask for an action.

### 5.4 The demo

On 10 March 2027, before the journeys confirm anything:

The **schedule** ring reads "4 need attention · 2 without data":
- red: 1 contract date already missed, Solution design accepted, due 7 March 2027 (Annex B, M2);
- amber: 5 contract dates expected to be missed. With unfinished work moved after today, Integration complete lands on 30 May 2027 (due 30 April 2027, Annex B, M3); Production environment ready on 30 May 2027 (due 13 May 2027, Annex B, B.5); Release for user acceptance testing on 11 July 2027 (due 15 June 2027, Clause 4.3, or 22 June 2027, Annex B, M4, while the contract gives both); User acceptance testing complete on 29 August 2027 (due 3 August 2027, Annex B, M5); and Go-live on 26 September 2027 (due 31 August 2027, Clause 4.4). Each says "if the rest goes to plan";
- red: 4 pieces of critical-path work late, each with its due date: UX design and clickable prototype, which Dana Yassin said was at risk on 4 March 2027, Write the solution design document, Client review of the design and Solution design accepted;
- red: the likely finish, 8 December 2027, is after the contract date;
- fine: work leads to every contract milestone ahead;
- without data: dependencies, because none is confirmed yet, and our contract duties, because the seed confirms no contract rule.

The **finance** ring reads "1 needs attention": the forecast at the rate so far is above the budget (section 7.5). No line has spent more than its budget so far; nothing is accepted and no payment asked for yet, so both checks are without data.

The other rings, on the seed:
- **governance** reads "Nothing needs attention · 1 without data": no request is recorded, the one seeded decision is decided (`docs/living-plans.md` section 15), and the two questions for Omar are not past their "decide by" dates, 15 and 24 March 2027;
- **scope** reads "Too little data": no request, deliverable or quality check is recorded yet;
- **stakeholders** needs attention for Solution design accepted, which is owed to Qamar Health Cluster and overdue; its other checks have no data until the journeys confirm a report rule, the communication plan and the stakeholder register;
- **resources** reads the Schedule and the workload; its accountability check has no data until the responsibility matrix is confirmed;
- **risk** reads "Too little data" until the risk register is confirmed.

### 5.5 The project's confidence trend

Step 3b left the project's confidence trend to this step (`docs/spaces-and-registers.md` section 19). It needs no status history: it is drawn from the check-in history, which has existed since Phase 2.
- **What it shows:** each week, how many commitments' latest check-in is at risk or will miss, as `docs/design-system.md` section 14.4 draws it. Counts only, never by person. It counts what owners say, whether or not the work is late, so its words name them ("Owners say 4 commitments are at risk or will miss, more than last week."): "at risk" on the page's own line is work that is not late yet. Finished work leaves the count on the day it was done.
- **Where:** Run → Commitments, for the project manager and co-manager only (E39). The additions put this trend in Run, which other roles also open (E10), so the reasons are given here:
  - **Team members** may read every check-in on the project, so the reason is not secrecy. The line is a steering measure: a rise tells the managers to move work or talk to owners. A team member acts on the commitments they own or wait on, and sees each commitment's own trend beside its name (`docs/design-system.md` section 14.4). Shown to the whole team, the project line would turn a few honest answers into a falling line that everyone watches, and in a small team each rise points to whoever said at risk that week. Principle 5, "Honesty is safe", guards against exactly that (`docs/prd.md` section 4).
  - **Client and vendor representatives** read only their own party's check-ins, and **observers** read none, so a count over the whole project would tell them about check-ins they may not read.
- **Too little data:** with check-ins in fewer than three weeks, it draws no line and says "Not enough check-ins yet to show a trend: {c} check-ins over {w} weeks." Here {c} counts the project's check-ins and {w} the weeks that hold at least one. The demo shows this: its five check-ins fall on 17 February and 1 to 4 March 2027, so it reads "5 check-ins over 2 weeks" (`docs/design-system.md` section 14.4).
- **The sponsor never reads it.** It is drawn from check-ins, which the sponsor never reads beyond their own (E32), so it is not on their Run → Commitments (section 1, item 16).

**Rejected:**
- A score out of 100 per domain. It would look more precise than the checks behind it, and invite comparing projects by a number nobody can explain.
- Feeding the rings into the status. Some checks rest on data the sponsor may not read, such as stakeholder assessments.
- A sponsor's version of the rings without the stakeholder and resources checks. A ring with segments missing would read as a different measure from the managers' ring of the same name.

## 6. The finish forecast

Answers "Will we finish on time?" with a range against the contract date. It measures the key date: the milestone whose deadline is the project's finish date (`plan.keyDate`, UX-01). On the demo that is Go-live, due 31 August 2027 under clause 4.4. With no key date, it measures the Schedule's finish against the project's finish date.

### 6.1 The method, in plain words

1. **If the rest goes to plan** «إذا سار باقي العمل وفق الخطة». Code computes the Schedule as "Move unfinished work to after today" would set it (UX-40), in memory and without changing the plan: unstarted late tasks start from today, started tasks keep their done part and the rest starts today, or later where a link puts it, with the length that was left (E180); done tasks stay where they are; and fixed constraints are kept. The key date's finish in that Schedule is the **earliest** date of the range.
2. **The pace so far** «الوتيرة الحالية». Only work free to go ahead counts: tasks that are done, under way, or waiting for nothing unfinished. A task waits for another through a finish-to-start or start-to-start link, the rule of `docs/commitments.md` section 1. For those tasks:
   - work done is each task's percent complete times its duration, in days of work;
   - work planned by today is what the baseline planned to be done by the start of today (`plannedPercentAt` in `packages/schedule`), in the same unit, and never more than the working days since the task was free to go ahead (E180, below);
   - the pace is work done divided by work planned, at most 1.

   Work that waits for something unfinished is left out, because step 1 already counts its delay; counting it twice would push the date out twice for one cause. Tasks added after the baseline have no planned work, so they are left out of the pace.

   **Work that was freed counts from the day it was free (E180, 24 December 2026).** The same cause must not come back in on the day the wait ends. Before, the moment a late piece of work was done, everything the baseline had planned by then for the work after it came into the pace at once with nothing done, though nobody could have begun it: on the demo, finishing the design document made the likely date later, 16 December for 8 December, and marking "Solution design accepted" done moved it to February 2028. So a task's planned days are the lesser of two counts: what the baseline planned for it by today, and the working days it has been free to go ahead, from the working day after the last thing it waited for was done (or began, across a start-to-start link). The delay before that day is step 1's.
   - **The limit holds for work under way and done too,** or beginning a freed task, or finishing one, would bring those days in after all. Work begun before what it waited for was done counts from its own start.
   - **So work done never lowers the pace,** and work that is freed and left alone does, a day at a time, until it owes all that the baseline planned for it.
   - **The days** are those the plan keeps: a task's actual start and actual finish. For a milestone delivered on one day and accepted on a later one (E164), it is the day it came to count as done, the day it was accepted or marked, because nothing after it could go ahead before.
   - **Where no day is recorded** for what a task waited for (it was brought in as done), a task not yet begun owes nothing, however long ago that was: nothing says when it was free, and it is never blamed for that. A task that was already under way when its own record began, with no day of its start, counts as it was planned, as before.
   - **The first date holds to it too.** Before, step 1 could make a date later for a start or a finish as well. A late task under way was lengthened by the days it stood still, and where a link then put it after today it kept those days: a 15-day task became 58 days long from 13 April. A done task that a link carried along took all its days again. Now what is left has the length that was left, wherever the links put it, and done work stays where it was (`docs/plan-and-tasks.md` section 3.5). So nothing recorded today, be it progress, a start or a finish, makes either date later.
   - **What it leaves alone:** a link's lag. As in the rule for waiting, a task is taken to be free when the one before it is done, though the plan may leave some days between the two.
3. **At the pace so far.** The working days left from today to the key date in step 1, divided by the pace and rounded up, give the working days needed. Counted on the project calendar from the working day after today, they give the **likely** date «الموعد المتوقَّع».
4. **The latest date** of the range is the likely date in this first version. Nothing yet measures how much the pace varies, so no later end is drawn. Phase 4 adds one (section 6.5).

The likely date is the one at the pace so far, because nothing yet shows that the pace will change. The earliest date is what the plan needs if the rest of the work goes exactly as planned. When the pace is 1, the two dates are the same.

**The basis is stated** under the method: the baseline and the day it was saved, the Schedule as it is today, progress as recorded on each task, and the project calendar (Sunday to Thursday on the demo, with no holidays entered).

**Where the code lives.** The pure date-moving part of "Move unfinished work to after today" is `moveUnfinishedWork` in `packages/schedule/src/catchUp.ts`, over the engine's own types; it was `planMoveUnfinished` in `apps/server/src/plan/catchUp.ts`, with the parts of `computePlan` (`apps/server/src/plan/snapshot.ts`) it used. The server's UX-40 preview, still `planMoveUnfinished`, hands it the plan and words its result, and `packages/domain/src/forecast.ts` and `status.ts` call it too. `packages/domain` has `@almodeer/schedule` as a dependency. `packages/schedule` depends on nothing, so no cycle is made, and `packages/domain` never imports server code.

### 6.2 What the reader sees

**The sentence**, in the page pattern (`docs/design-system.md` section 14.1):

| Case | English | Arabic |
|---|---|---|
| Range | Likely to finish on {likely} at the pace so far; {earliest} if the rest goes to plan. The contract date is {contract} ({source}). | موعد الانتهاء المتوقَّع {likely} بالوتيرة الحالية، أو {earliest} إذا سار باقي العمل وفق الخطة. وموعد العقد {contract} ({source}). |
| One date (pace 1), before the contract date | Likely to finish on {likely} at the pace so far, {n} days before the contract date, {contract} ({source}). | موعد الانتهاء المتوقَّع {likely} بالوتيرة الحالية، أي قبل موعد العقد {contract} ({source}) بـ{n يوم}. |
| One date (pace 1), on the contract date | Likely to finish on {likely} at the pace so far, the contract date ({source}). | موعد الانتهاء المتوقَّع {likely} بالوتيرة الحالية، وهو موعد العقد ({source}). |
| One date (pace 1), after the contract date | Likely to finish on {likely} at the pace so far, {n} days after the contract date, {contract} ({source}). | موعد الانتهاء المتوقَّع {likely} بالوتيرة الحالية، أي بعد موعد العقد {contract} ({source}) بـ{n يوم}. |

**The visual** is the finish forecast of `docs/design-system.md` section 14.4: the contract date as a reference line labelled with its date and clause, the band from the earliest to the latest date, and the likely date as an ink dot. The part of the band past the contract date is amber; when the likely date is past it, the dot and that part are red, with "Likely to miss the contract date" «يُرجَّح أن يفوت موعد العقد».

**The title.** Wherever the forecast is drawn as a card (Report's home for the managers and for a team member, section 4.2, and Report → Health), its title states the answer in words, as `docs/design-system.md` section 14.5 asks. The band sits beneath the title, and the sentence from the table above sits beneath the band.

| Case | English | Arabic |
|---|---|---|
| Likely after the contract date | Likely to finish on {likely} at the pace so far, after the contract date. | يُتوقَّع الانتهاء في {likely} بالوتيرة الحالية، بعد موعد العقد. |
| Likely on the contract date | Likely to finish on {likely} at the pace so far, the contract date. | يُتوقَّع الانتهاء في {likely} بالوتيرة الحالية، وهو موعد العقد. |
| Likely before the contract date | Likely to finish on {likely} at the pace so far, before the contract date. | يُتوقَّع الانتهاء في {likely} بالوتيرة الحالية، قبل موعد العقد. |

When a case of section 6.3 applies, that case's line stands as the card's title. The same title, as a sentence, follows the status in an observer's Report sentence (section 4.1), with the line for everyone else where section 6.3 gives two.

**The method text**, under "How this forecast is worked out" «كيف يُحسب هذا التوقّع»:

English:
> **At the pace so far: {likely}.** Of the {planned} days of work planned by today, {done} got done. At that pace, the {remaining} working days left take {needed}. (Where as much got done as was planned: "By today {planned} days of work were planned and {done} got done, so the rest is counted as planned.")
> **If the rest goes to plan: {earliest}.** The unfinished work starts from today, and the rest of the plan stays as it is.
> **How the pace is counted** (folded). The pace counts the work that was free to go ahead since the baseline was saved on {baseline date}. Work that waits for something unfinished is left out, and work that no longer waits counts only from the day it could go ahead, because the date to plan already counts the delay before that. The likely finish is the date at the pace so far, because nothing yet shows that the pace will change. Neither date says how likely it is.

Arabic:
> **بالوتيرة الحالية: {likely}.** أُنجز {done} من أصل {planned يوم عمل} كانت مخططة حتى اليوم. وبهذه الوتيرة تحتاج أيام العمل المتبقية، وعددها {remaining}، إلى {needed يوم عمل}. (وحيث أُنجز ما كان مخططًا: «كان المخطط حتى اليوم {planned يوم عمل}، وأُنجز {done}، فيُحسب الباقي كما خُطِّط له.»)
> **إذا سار باقي العمل وفق الخطة: {earliest}.** يبدأ العمل غير المنجز من اليوم، ويبقى باقي الخطة كما هو.
> **كيف تُحسب الوتيرة** (مطوية). تُحسب الوتيرة من العمل الذي كان متاحًا للتنفيذ منذ حفظ خط الأساس في {baseline date}. ويُستثنى منها العمل الذي ينتظر عملًا لم يُنجَز، أما العمل الذي لم يعد ينتظر فلا يُحتسب إلا من اليوم الذي صار فيه متاحًا للتنفيذ، لأن الموعد المحسوب إذا سار باقي العمل وفق الخطة يشمل أصلًا ما سبق ذلك من تأخّر. وموعد الانتهاء المتوقَّع هو الموعد المحسوب بالوتيرة الحالية، إذ لا شيء حتى الآن يدل على أن الوتيرة ستتغير. ولا يبيّن أيٌّ من الموعدين مدى احتماله.

No command is named: a sponsor reads this too, and has none.

### 6.3 Too little data

The forecast never draws a band it cannot support. In each case the sentence says why, in the form "Too early to forecast: {reason}." «من السابق لأوانه التوقّع: {reason}.» A case that needs an action names it only for the managers, who can take it. Everyone else, the sponsor included, reads what is missing.

| Case | What shows, English | Arabic |
|---|---|---|
| No baseline saved, for the managers | The earliest date alone: "The Schedule shows {key} on {date} if the rest goes to plan. Save a baseline to see the pace." No band and no likely dot | «يُظهر الجدول الزمني {key} في {date} إذا سار باقي العمل وفق الخطة. احفظ خط الأساس لتظهر الوتيرة.» |
| No baseline saved, for everyone else | "The Schedule shows {key} on {date} if the rest goes to plan. No baseline is saved yet, so the pace cannot be measured." | «يُظهر الجدول الزمني {key} في {date} إذا سار باقي العمل وفق الخطة. ولم يُحفظ خط الأساس بعد، فلا يمكن قياس الوتيرة.» |
| Fewer than 20 working days since the baseline's first task started, or the baseline planned less than 5% of its work by today | The earliest date alone: "The pace is measured only after four weeks of work, once the baseline has planned 5% of the work by today." | «لا تُقاس الوتيرة قبل مضيّ أربعة أسابيع عمل، وقبل أن يبلغ ما خطّط له خط الأساس حتى اليوم 5% من العمل.» |
| A pace below 0.2 | The earliest date, and "At the pace so far the work would take more than five times as long as planned, so no date is given." No likely dot. The status rule counts this as a likely finish after the contract date (section 9.2) | «بالوتيرة الحالية يستغرق العمل أكثر من خمسة أضعاف المدة المخطط لها، لذا لا يُعطى موعد.» |
| No key date and no project finish date | "There is no contract date to measure against." The dates show without a reference line | «لا يوجد موعد في العقد للمقارنة به.» |
| No work leads to go-live yet (E181), with work on the Schedule | "No work leads to go-live yet", "The contract asks for {contract}. The work ends on {day} if the rest goes to plan." No day is given for go-live, no band and no likely dot. The managers are offered "Choose what go-live waits for" | «لا عمل يوصل إلى التشغيل بعد»، «موعده في العقد {contract}. ينتهي العمل في {day} إذا سار باقيه وفق الخطة.» |
| The same on a plan of milestones alone | The same without the day the work ends, and "Add a task" for the managers | The same |
| No work leads to another milestone of the contract yet (E185) | Beside its name: "No work leads to it yet", with the contract's date and no other. It isn't counted among the dates that are expected in time or late | «لا عمل يوصل إليه بعد» |
| No Schedule, for the managers | The empty state: "Add the Schedule to see when the project will finish." | «أضف الجدول الزمني لترى متى ينتهي المشروع.» |
| No Schedule, for everyone else | "The project has no Schedule yet, so no finish can be forecast." | «لم يُعَدّ للمشروع جدول زمني بعد، فلا يمكن توقّع موعد انتهائه.» |

**A go-live that no work leads to (E181, 31 December 2026).** The Schedule puts a milestone with a deadline and nothing before it on its contract date, whatever happens to the rest. Read as a forecast, that day promised a go-live on time while the work ended two months later, and the project was "On track". So the forecast answers `unlinked` (`isUnlinked` in `packages/domain/src/forecast.ts`), with no date for go-live and, beside it and never in its place, the day the open work ends (`unlinked.workEnds`) and whether there is any work at all (`unlinked.work`).
- **What leads to it** is what the Schedule itself follows: a link to the milestone, straight or through other pieces, from a task with a length or an item in a sprint, and a release or a phase in sprints that delivers it. A link to or from a phase is ignored there, so it doesn't count here, and the page says so where a phase was linked. A chain of milestones alone doesn't count either.
- **It is silent** once go-live is done, or delivered and waiting, and when all the work there was is done. Work that ends after go-live although some work does lead to it, such as training or a warranty, is not this case.
- **Every page says the same**, from `unlinkedWords` and `unlinkedDates` in `packages/i18n/src/finishWords.ts`: Plan, Today, the Schedule read from today, What if, Project health, the portfolio, the sponsor's page and a report. "Make go-live wait for: {the last of the open work}" links it in one press (`useGoLiveWaits` in `apps/app/src/plan/waits.ts`), on Plan, on Today, in What if, and in the panel that has just added the contract's milestones. It is never linked by itself.
- **No work is said to hold go-live** while none leads to it: the Schedule's and the tasks' filter, a task's own panel, who could give in a busy week and What if's list of what else moves leave it out. The Schedule still draws the path to the end of the work, and go-live's own row gives the contract's date alone.
- **A client is never told that our plan isn't linked.** They read the contract's date alone, also where a manager puts the status into a client's report on purpose ("Contract date: 31 August", in place of "Finish"), and the draft of their report tells the manager why the likely day is missing.

**Every other milestone of the contract (E185, 31 December 2026).** What E181 did for go-live holds for each milestone whose date names its place in the contract: with nothing leading to it, it stands on that date in the Schedule whatever the work does, and so it looked on time. `unlinkedAmong` in `packages/domain/src/forecast.ts` finds them by the same rule of what leads to a milestone.
- **It has no expected day anywhere.** In the plan's snapshot the task says `unlinked` and its `expected` is empty; `counts.datesUnlinked` says how many there are. The end of the work never comes from one: it ends nothing.
- **It is counted neither as on time nor as late**, in the Schedule's sentence, in What if and in the forecast's list of dates. Once the contract's date has passed it is late, like any other.
- **It is no reason for the status by itself**, and it doesn't keep the status back. Go-live's own case does (section 9.3).
- **It is said where its day would stand:** the Schedule, its own panel, Plan, the contract's dates, What if, the sponsor's page and the reports of our own side, from `unlinkedItsWords` in `packages/i18n/src/finishWords.ts`. Whoever plans the work can press "Make it wait for: {work}" where one open piece fits, by its name or as the last in the milestone's phase (`fittingWork` in `apps/app/src/plan/lastWork.ts`), or choose; several are one line that opens a list. Nothing is linked by itself.
- **Today has all of them as one thing to do,** go-live among them: the matter `unlinked` in `packages/domain/src/matters.ts`, "3 contract milestones have no work before them yet", for the project manager alone. One opens with its press; several open the same list. "Not this week" puts it off, and a further milestone brings it back. One whose date has passed says how late it is, and brings the matter back. Where somebody has it, it is late work, asked about with the rest, and is counted there alone.
- **Project health counts them** under Schedule (section 5.2, the check `dates_unlinked`), and where none of the others lands late says that the plan can tell once every milestone has work before it.
- **A client reads the contract's date alone,** on their page and in their report, and the draft tells the manager why nothing else is said of it.
- **An honest limit.** Where such a milestone stands after the end of the work, the Schedule's critical path is that milestone alone, as it was before.

### 6.4 The demo

On 10 March 2027, computed with `packages/schedule` on the seed:
- **Earliest:** with unfinished work moved after today, Go-live lands on Sunday 26 September 2027, 26 days after the contract date. Solution design accepted moves to 4 April 2027, and the critical path now runs through UX design and clickable prototype, then Client review of the design.
- **Pace:** the work free to go ahead is Confirm the sponsor and single point of contact, Mobilise the team and tools, Requirements workshops, Write the solution design document, UX design and clickable prototype, Anonymised test data from the client, Write the operations handbook, and Keep the phone booking line running. They have 36.5 days of work done, of the 50 that the baseline (saved on 1 December 2026) planned by today: a pace of 0.73.
- **Likely:** 142 working days are left from 10 March to Go-live on the moved Schedule. At 0.73 they take 195 working days, which gives Wednesday 8 December 2027.

Layla and Omar read: "Likely to finish on 8 December 2027 at the pace so far; 26 September 2027 if the rest goes to plan. The contract date is 31 August 2027 (Clause 4.4)." The dot and the band past 31 August are red. On Layla's Report home and Health page the forecast's card is titled "Likely to finish on 8 December 2027 at the pace so far, after the contract date." «يُتوقَّع الانتهاء في 8 ديسمبر 2027 بالوتيرة الحالية، بعد موعد العقد.»

**A check on the method.** Earned schedule over the whole baseline instead (how far along the baseline the work done would sit, against the working days gone since the baseline's start) gives a pace of 0.424. The 142 working days left then take 335, and the likely Go-live is 21 June 2028. That figure counts the build's delay twice: the build has not started because the design is late, and the moved Schedule already counts that. So the pace uses work free to go ahead only.

### 6.5 What Phase 4 deepens

Phase 4 builds "deeper probabilistic forecasts, building on step 3c's finish forecast, with the method in plain words and the basis stated" (`docs/prd.md` section 7). It adds:
- a spread with known chances, from simulating the remaining work, so the band gains a later end and the sentence can give a chance, in the form of the additions' example "82% likely to finish by 14 March";
- a pace that weighs recent weeks against the whole, from the progress history this step starts to keep in status snapshots;
- the critical path's own pace, beside the pace of all work free to go ahead.

Until then the sentence never gives a percentage.

**Rejected:**
- A single date with no range. It hides that the plan's own date assumes nothing more slips.
- Earned schedule on the whole baseline as the likely date. On the demo it double-counts the build's delay (section 6.4).
- Owners' estimates (UX-14) as the forecast. They are shown on tasks, dated and labelled as the owner's. Mixing them into the forecast would let one person's answer move the sponsor's date.

## 7. Budget spent against work done

Answers "Is spending matching progress?" for the internal cost budget (E8). Step 3b holds the lines and costs, and computes spent and work done (`docs/spaces-and-registers.md` section 6.10). This step adds the forecast to completion and the Report card. `app.budget_summary(project)` returns the totals, so the sponsor never reads a line or a cost entry (`docs/architecture.md` section 3.9).

### 7.1 The figures and their sources

- **Budget:** the sum of the budget lines.
- **Spent:** the costs entered, typed or imported from finance's Excel export. Every cost is on a line, because step 3b's import keeps no row without one.
- **Work done** «قيمة العمل المنجز»: what the budget set aside for the work done so far. Each line earns its budget times the percent complete of the Schedule task it counts, usually a phase, rolled up by duration as the Schedule rolls it up. A line that names no task counts every task no other line counts, and a task inside a line's phase that another line counts is left out of the first line's roll-up, so no work is counted twice (step 3b's rule, `docs/spaces-and-registers.md` section 6.10). Amounts are computed in whole halalas and rounded half up to the smallest unit, as step 3a's payment request is (`docs/living-plans.md` section 6.2).
- **Costs entered up to {date}:** the newest cost date, always shown, because costs arrive later than progress.
- **Never by person.** A line is a phase, a role or a supplier, and a cost entry carries no person (E8).

### 7.2 The forecast to completion

Two figures, each from a stated assumption, as the finish forecast has:
- **If the rest goes as budgeted** «إذا جرى الباقي وفق الميزانية»: spent, plus the budget not yet earned (budget minus work done).
- **If costs carry on as they have so far** «إذا استمرت التكاليف على معدلها الحالي»: spent, plus the budget not yet earned scaled by what each riyal of work has cost so far (spent divided by work done). When spending has bought more work than budgeted, the budget's own rate is used, so the forecast never assumes the rest will cost less than budgeted. This is **the forecast** the visual draws and the status rule reads.

In earned-value terms, these are the estimate at completion with the remaining work at budgeted rates, and with it at the cost performance so far. The interface uses the words above and never the abbreviations (`docs/spaces-and-registers.md` section 19).

### 7.3 What the reader sees

- **The sentence:** "SAR {spent} spent for work worth SAR {earned}. If costs carry on as they have so far, the work will cost SAR {forecast}, against a budget of SAR {budget}." «أُنفق {spent} ريال مقابل عمل قيمته {earned} ريال. وإذا استمرت التكاليف على معدلها الحالي فستبلغ التكلفة {forecast} ريال، والميزانية {budget} ريال.»
- **The visual** is budget against work done (`docs/design-system.md` section 14.4): spent in ink, work done in `ink-muted`, the forecast as a dashed continuation of spending, the budget as the scale. The gap where spending runs ahead of work done is neutral and said in words; it turns amber only while the status rule counts a budget reason (section 9.2). The part of the forecast past the budget is red, with "Likely to go over by SAR {amount} at the pace so far" «يُرجَّح تجاوز الميزانية بمبلغ {amount} ريال بالوتيرة الحالية»: a forecast is not money spent. "Over budget by SAR {amount}" «تجاوز الميزانية بـ{amount} ريال» is said only when what is spent is above the budget. On Plan → Budget, while the forecast is over and no line is, the line that drives it most stands under it: "No line has spent more than its budget so far. {line} has spent SAR {amount} more than its work is worth." On desktop the two measures are lines over time, drawn from status snapshots once there are two on different days; until then desktop draws the two bars.
- **On Plan → Budget,** whose title is step 3b's sentence of what is spent and what the work done is worth, the line under the bars gives the forecast's answer alone, so the two never repeat each other: "If costs carry on as they have so far, the work will cost SAR {forecast}, SAR {amount} over the budget." «إذا استمرت التكاليف على معدلها الحالي فستبلغ التكلفة {forecast} ريال، فتتجاوز الميزانية بمبلغ {amount} ريال.», or "…, within the budget of SAR {budget}." «…، في حدود الميزانية البالغة {budget} ريال.»
- **The detail:** "SAR {as budgeted} if the rest goes as budgeted" «{as budgeted} ريال إذا جرى الباقي وفق الميزانية»; "SAR 1.00 of work has cost SAR {rate}" «كلّف كل ريال من العمل {rate} ريال»; "Costs entered up to {date}" «التكاليف مسجّلة حتى {date}».
- **Amounts** appear exactly as elsewhere in the product (SAR 406,500.00), never shortened.

### 7.4 Too little data

| Case | What shows, English | Arabic |
|---|---|---|
| No budget line, for the managers | The empty state: "Add budget lines, or import them from finance's spreadsheet, to compare spending with work done." | «أضف بنود الميزانية، أو استوردها من جدول الإدارة المالية، لتقارن الإنفاق بالعمل المنجز.» |
| No budget line, for the sponsor | "No budget has been entered yet." | «لم تُدخَل الميزانية بعد.» |
| Lines but no cost | Work done alone: "No costs entered yet." | «لم تُسجَّل أي تكاليف بعد.» |
| Work done below 5% of the budget | Spent, work done and the "as budgeted" figure, with "Too early to say what the work will cost: work done is below 5% of the budget." | «من السابق لأوانه توقّع التكلفة النهائية: قيمة العمل المنجز أقل من 5% من الميزانية.» |

### 7.5 The demo

From step 3b's seeded lines and costs (`docs/spaces-and-registers.md` section 18.1), before journey R5's import:
- budget SAR 3,600,000.00; spent SAR 406,500.00, with costs entered up to 28 February 2027; work done SAR 374,400.00 (Start-up at 100%, SAR 120,000.00; Design at 53%, SAR 254,400.00);
- spent is 11.3% of the budget, and work done 10.4%; SAR 1.00 of work has cost SAR 1.09;
- if the rest goes as budgeted: SAR 3,632,100.00, which is SAR 32,100.00 over the budget;
- at the rate so far: SAR 3,908,653.85, which is SAR 308,653.85 over the budget.

Layla and Omar read: "SAR 406,500.00 spent for work worth SAR 374,400.00. If costs carry on as they have so far, the work will cost SAR 3,908,653.85, against a budget of SAR 3,600,000.00." The forecast past the budget is red, with "Likely to go over by SAR 308,653.85 at the pace so far". Plan → Budget adds "No line has spent more than its budget so far. Design has spent SAR 33,600.00 more than its work is worth."

After journey R5 imports SAR 64,000.00 on Build and integrate, spent is SAR 470,500.00 and the forecast at the rate so far becomes SAR 4,524,038.46.

**Rejected:**
- Earned value and cost performance shown as abbreviations. E8 asks for plain words.
- Planned value on the card. It adds a third figure that needs a lesson to read, and the finish forecast already answers "are we behind?".
- A management reserve. Step 3b's budget has none, and a new kind of line would change Plan → Budget for one figure.

## 8. The lifecycle path and closure work

Stages, moved into Report by step 3b, is redrawn and gains closure work. Report → Stages is the one home of the lifecycle track and of closure work; Report's home names the stage in its eyebrow line and links here (section 4.2).

- **The track** is the lifecycle track of `docs/design-system.md` section 14.4: Starting up «الانطلاق», Planning «التخطيط», Delivering «التسليم» and Closing «الإغلاق», with Keeping on course «الحفاظ على المسار» as a band beneath Planning and Delivering, because monitoring runs alongside them (`docs/pmi-alignment.md` section 2.2).
- **The current stage** is the one the project manager set through `app.set_stage`, as now. Done stages and the current one are ink, and the current stage's name is bold. On the demo it is Starting up.
- **Readiness** for each stage comes from `app.readiness_evidence`, as now, as counts only.
- **Closure work** sits under Closing and is always open, because spaces are not locked by stage:
  1. acceptance evidence for every deliverable (step 3a, checked automatically);
  2. final payments claimed (step 3a, checked automatically);
  3. handover done (the project manager's mark);
  4. lessons written while they are fresh (the project manager's mark), with a link to Run → Decisions → Lessons;
  5. what is still open and must be handed on: open risks, issues and commitments, as counts that open their lists;
  6. **Prepare the closure report**, the milestone and closure report for the whole project (section 12.2).

  The closure pack (handover and acceptance) is Phase 5.
- **Who sees what:** as step 3b. Client and vendor representatives see the four stages alone, without Keeping on course, which is our own work on the project.
- A project always has a stage, so the track always draws. With no readiness visible to the reader, the track shows alone.

**The track meets every rule for a visual** (`docs/prd.md` section 11, rows 7.17 to 7.26; `docs/design-system.md` sections 14.4 and 14.5):
- **Its title answers the question in words**, and adds what the sentence above it does not: the sentence is step 3b's "Management stage: {stage}. {ready} of {total} readiness items are ready.", and the title is "Stage {k} of 4, with {next stage} next" «المرحلة {k} من 4، وتليها مرحلة {next stage}». Under Closing it reads "Stage 4 of 4: closure work {done} of 6 done" «المرحلة 4 من 4: أُنجز من أعمال الإغلاق {done} من 6».
- **Tappable.** Each stage opens its readiness items; each closure item opens its list or mark.
- **Colour is never the only signal.** The current stage is ink, bold and outlined, and named in words; the rest stay neutral. No semantic colour is used.
- **Redrawn for each width:** vertical on a phone, with each stage's readiness count beside it; across on tablet and desktop, names beneath. Never shrunk.
- **Labelled on the visual:** stage names and readiness counts sit at their stages, with no legend.
- **Plain:** a path of four stages and a band, with no decoration. Covering the sentence and the title, the marked stage and its counts still tell the reader where the project is (`docs/prd.md` section 11, row 7.28).
- **Changes move:** when the stage changes, the outline moves to the new stage; with reduced motion it cross-fades.
- **Text equivalent:** "Starting up, current stage, {ready} of {total} ready; Planning, next; Delivering; Closing.", read in the reading direction. In Arabic the track runs right to left.
- **States:** loading shows the four stages as a skeleton; the track always has a stage to mark, so it has no empty state; with no readiness the reader may see, the track shows alone, without counts.
- **The same in a report:** `{{chart.lifecycle}}` draws it with the same code (section 12.6).

## 9. The status rule

The written rule of decision E9. The same rule, the same evidence and the same snapshot serve every screen, so the project manager and the sponsor always see the same status, with the same time.

### 9.1 The statuses

| Status | English | Arabic | Stone |
|---|---|---|---|
| `on_track` | On track | في المسار الصحيح | Neutral ink |
| `at_risk` | At risk | معرّض للخطر | Amber, with its edge |
| `off_track` | Off track | خارج المسار | Red |

The word always shows with its stone (`docs/design-system.md` section 3.2). The project's status words differ on purpose from the confidence levels of a check-in, «في خطر» and «سيتأخر» (`packages/i18n`), so a project's status is never read as one person's answer.

### 9.2 The reasons

| Reason (key) | Status | Counts |
|---|---|---|
| `key_date_missed` | Off track | At once, from the day after the date |
| `spent_over_budget` | Off track | At once, from the day the costs entered pass the budget |
| `likely_after_contract` | Off track | After 10 working days in a row |
| `contract_date_missed` | At risk | At once, from the day after the date |
| `duty_missed` | At risk | At once, from the day after the date |
| `payment_overdue` | At risk | At once, from the day after the due date |
| `cost_forecast_over` | At risk | After 10 working days in a row |
| `owed_work_at_risk` | At risk | After 5 working days in a row |

**The words**, as the managers read them:

| Reason | English | Arabic |
|---|---|---|
| `key_date_missed` | {key} was due on {date} ({source}) and is not done. | كان موعد {key} في {date} ({source})، ولم يُنجَز بعد. |
| `spent_over_budget` | Costs entered, SAR {spent}, are more than the whole budget, SAR {budget}. | تجاوزت التكاليف المسجّلة، وقدرها {spent} ريال، الميزانيةَ كلها، وقدرها {budget} ريال. |
| `likely_after_contract` | The likely finish at the pace so far, {likely}, has been after the contract date, {contract}, since {date}. | يقع موعد الانتهاء المتوقَّع بالوتيرة الحالية، {likely}، بعد موعد العقد، {contract}، منذ {date}. |
| `contract_date_missed`, a milestone owed to a party | {task} was due on {date} ({source}) and is not done or accepted. | كان موعد {task} في {date} ({source})، ولم يُنجَز ولم يُقبَل بعد. |
| `contract_date_missed`, any other task | {task} was due on {date} ({source}) and is not done. | كان موعد {task} في {date} ({source})، ولم يُنجَز بعد. |
| `duty_missed` | {duty} was due on {date} (Clause {clause}) and is not marked done. | كان موعد {duty} في {date} (البند {clause})، ولم يُسجَّل منجزًا. |
| `payment_overdue` | {payment request}, SAR {amount}, was due on {date} and is not marked paid. | كان سداد {payment request}، وقدره {amount} ريال، مستحقًا في {date}، ولم يُسجَّل مدفوعًا. |
| `cost_forecast_over` | Since {date}, the work would cost SAR {forecast} if costs carry on as they have so far, above the budget of SAR {budget}. | منذ {date}، وإذا استمرت التكاليف على معدلها الحالي، تبلغ تكلفة العمل {forecast} ريال، فتتجاوز الميزانية البالغة {budget} ريال. |
| `owed_work_at_risk` | {n} commitments owed to another party or carrying a contract date have their owner's latest answer at risk or will miss: {names, each with its owner}. | آخرُ تقدير للمسؤول «في خطر» أو «سيتأخر»: {n التزام} من الالتزامات المستحقة لطرف آخر أو التي يحدد العقد موعدها ({names}). |

**Where other readers' words differ.** Everyone else who reads the status (the sponsor, team members and observers) reads the same words, except:

| Reason | English | Arabic |
|---|---|---|
| `payment_overdue` | A payment the client owes has been overdue since {date}. | على العميل دفعة فات موعد سدادها منذ {date}. |
| `owed_work_at_risk` | {n} commitments owed to another party or carrying a contract date have been reported at risk for 5 working days or more. | في خطر منذ 5 أيام عمل أو أكثر، بحسب ما أُفيد: {n التزام} من الالتزامات المستحقة لطرف آخر أو التي يحدد العقد موعدها. |
| `spent_over_budget`, for every reader outside `app.budget_summary` (team members, observers) | The costs entered are more than the whole budget. | تجاوزت التكاليف المسجّلة الميزانية كلها. |
| `cost_forecast_over`, for the same readers | Since {date}, the work would cost more than the budget if costs carry on as they have so far. | منذ {date}، وإذا استمرت التكاليف على معدلها الحالي، تتجاوز تكلفة العمل الميزانية. |

The two cost reasons carry their amounts only for readers of `app.budget_summary`, the managers and the sponsor. Every other reader gets the wording above, with no amount, and the server never sends them one (`docs/architecture.md` sections 3.9 and 4.1).

- **A date the contract sets** is a Schedule deadline with a source. While two dates are open as an issue, the earlier one counts, as step 3a's reminder does, and the reason's sentence gives both: "… was due on 15 June 2027 (Clause 4.3) or 22 June 2027 (Annex B, M4) and is not done. The contract gives two dates for it, and the earlier counts until one is kept." A date on a day off is said as the contract gives it, with its working day: "… was due on 15 May 2027 (a Saturday, so by 13 May; Annex B, B.5) and is not done." Whoever may not read that clause is given the working day alone. The key date has its own reason.
- **Done or accepted.** A milestone owed to a party counts as met once its acceptance is recorded, accepted or counted as accepted under clause 7.3, even before the project manager marks it done in the Schedule. So an acceptance changes the status at once, as E9 says. Any other task with a contract date counts as met once it is done.
- **Delivered and waiting (E168).** A milestone delivered and waiting for its party missed no date after the day it was delivered: while it waits, `key_date_missed`, `contract_date_missed` and, for the key date, `likely_after_contract` do not count it, nor does an owner's earlier "at risk" or "will miss" on it. It is not met, so when the client sends it back with defects the reason counts again from the day after its due date. The rule says so in its own words: "A milestone delivered and waiting to be accepted counts for none of these reasons unless it is sent back."
- **Our duties** are step 3a's contract dates owed by us, not under "Earlier", and not yet marked done. A report rule's date is marked done when its report is marked sent.
- **A payment** is overdue when its payment request is sent, its due date has passed, and it is not marked paid (`app.set_outgoing_outcome`).
- **The likely finish** is section 6's. When the forecast has too little data, the earliest date stands in for it; a pace below 0.2 counts as a likely finish after the contract date.
- **The cost forecast** is section 7's "at the rate so far". With too little data, the cost reasons do not apply.
- **Confidence counts only for what is owed or dated.** E9 lets confidence drops change the status once they have held for a set time. The rule counts them only for commitments owed to a party or carrying a contract deadline, so one person's honest answer on internal work never moves the sponsor's status. That keeps principle 5 ("Honesty is safe") for day-to-day work, while what the client and the other parties are owed still counts. A commitment is owed to a party when its task names a party outside the team, such as the client, to whom the contract's milestones are owed, or a vendor (`plan_task.owed_to_party_id`, `docs/architecture.md` section 3.5). Internal work at risk shows in the schedule ring and on Today.
- **The sponsor's words** name no person and no commitment behind a confidence reason. Every other reason names its task, date and source, which the sponsor may read.

### 9.3 The wording shown

Shown on both screens under "How this status is set" «كيف تُحدَّد هذه الحالة». The parts in braces are filled from the project; the demo's values follow in italics.

English:
> **How this status is set**
> The status is set from the project's records by the rule below. Nobody chooses it. The project manager can add a note beside it, but cannot change, hide or delay it. The sponsor and the project manager see the same status.
>
> **Off track**
> - at once, when the contract's finish date for {key} ({date}, {source}) has passed and {key} is not done; *(Go-live, 31 August 2027, Clause 4.4)*
> - at once, when the costs entered are more than the whole budget;
> - after 10 working days in a row in which the likely finish is after that date.
>
> **At risk**
> - at once, when another date the contract sets has passed and its work is not done (for a milestone owed to a party: neither done nor accepted);
> - at once, when a duty the contract gives us has passed without being done;
> - at once, when a payment the client owes is past its due date;
> - after 10 working days in a row in which the cost forecast is above the budget;
> - after 5 working days in a row in which a commitment owed to another party, or carrying a date the contract sets, has its owner's latest answer at risk or will miss.
>
> **On track** when none of these applies. While the project has no Schedule, or no work in it leads to go-live yet, and none of these applies, there is no status yet. A new project has none either while something that must hold for some days is building up. Once a reason has applied, or On track has stood for 10 working days in a row, the project keeps its status until such a reason has held for all its days.
>
> The worst status that applies is shown. A milestone delivered and waiting to be accepted counts for none of these reasons unless it is sent back. A reason that comes from a date counts from the day after it. A reason that must hold for some days stops counting once it has not held for 5 working days in a row. Days are working days on the project's calendar, in {time zone}. *(Riyadh time)*
>
> Rule version {n}, in use since {date}.

Arabic:
> **كيف تُحدَّد هذه الحالة**
> تُحدَّد هذه الحالة من سجلات المشروع وفق القاعدة أدناه، ولا يختارها أحد. لمدير المشروع أن يضيف ملاحظة بجانبها، وليس له أن يغيّرها أو يخفيها أو يؤخّرها. ويرى الراعي ومدير المشروع الحالة نفسها.
>
> **خارج المسار**
> - فورًا، إذا مضى موعد الانتهاء الذي يحدده العقد لـ{key} ({date}، {source}) ولم يُنجَز {key} بعد.
> - فورًا، إذا تجاوزت التكاليف المسجّلة الميزانية كلها.
> - بعد 10 أيام عمل متتالية يقع فيها موعد الانتهاء المتوقَّع بعد ذلك الموعد.
>
> **معرّض للخطر**
> - فورًا، إذا مضى موعد آخر يحدده العقد ولم يُنجَز العمل المرتبط به، أو لم يُنجَز ولم يُقبَل إن كان مَعلَمًا مستحقًا لطرف آخر.
> - فورًا، إذا مضى موعد عملٍ يُلزمنا به العقد دون أن نؤدّيه.
> - فورًا، إذا فات موعد سداد دفعةٍ مستحقة على العميل.
> - بعد 10 أيام عمل متتالية تتجاوز فيها التكلفة المتوقَّعة الميزانية.
> - بعد 5 أيام عمل متتالية يكون فيها آخرُ تقدير للمسؤول عن التزامٍ مستحق لطرف آخر، أو عن التزامٍ يحدد العقد موعده، «في خطر» أو «سيتأخر».
>
> **في المسار الصحيح** إذا لم ينطبق شيء مما سبق. وما دام المشروع بلا جدول زمني، أو لا عمل في جدوله يوصل إلى التشغيل بعد، ولم ينطبق شيء مما سبق، فلا حالة له بعد. وكذلك المشروع الجديد ما دام سببٌ يجب أن يستمر عددًا من الأيام لم يكمل أيامه بعد. ومتى انطبق سبب، أو بقيت الحالة «في المسار الصحيح» 10 أيام عمل متتالية، احتفظ المشروع بحالته إلى أن يكمل سببٌ كهذا أيامه كلها.
>
> تُعرض أسوأ حالة منطبقة. ولا يُحتسب في هذه الأسباب مَعلَمٌ سُلِّم وهو بانتظار القبول، ما لم يُعَد بملاحظات. والسبب الذي يستند إلى تاريخ يُحتسب من اليوم التالي له. والسبب الذي يجب أن يستمر عددًا من الأيام يتوقف احتسابه متى زال 5 أيام عمل متتالية. والأيام هي أيام العمل في تقويم المشروع، بتوقيت {time zone}.
>
> النسخة {n} من القاعدة، المعمول بها منذ {date}.

The time zone is the project's, the one `todayIn` already uses.

**No status yet.** The rule starts at "On track" and looks for what counts against it, so where the plan can't say when the project finishes, finding nothing is no ground for that word. `projectStatus` in `packages/domain/src/status.ts` keeps it back for every reader alike, and `noStatus` says why: the Schedule has no task (`no_schedule`), no work leads to go-live (`unlinked`, section 6.3, E181), or something builds up against a project that has never had a status (`building`, E185, below). A reason that counts without go-live's date, such as a date missed or a payment overdue, keeps its status and shows. A likely finish after the contract that had begun to count clears as any reason does, after 5 working days.
- **What counts, and after how long, is as it was.** The snapshot goes on holding the rule's own status, as it does for a finished project, and only what is shown is kept back.
- **It is no event.** A project whose stored "On track" reads "no status yet" from now on gets no line in "Since you last looked", no entry in what changed and no message to anyone, and none once the work is linked. The days already stored keep the word and the dates they had.

**The first status (E185, 31 December 2026).** The days that a reason must hold (section 9.4) keep one edit of the plan from changing a status that people were told. A project that was never told one has nothing to protect. So while a reason builds up, it says "No status yet", with what the reason is, and each day on which it would bring a status: "Go-live lands 61 days after its contract date. If that stays so, the status is Off track from 14 January 2027."
- **When a project has had a status** (`FirstStatus.from`): a reason has counted at some time, or "On track" has stood for 10 working days with nothing building up. A shorter "On track" protects nothing: a plan is typed in piece by piece, and is on time until its last piece. From that day on, E24 holds as it always did.
- **When the days are full,** the reason counts, on the day it would have counted before. **When it goes away sooner,** the project is on track at once, and if it comes back its days begin again. A reason that counts at once, such as a contract date that has passed, sets the status at once.
- **The status is "since" the day it is first shown.** An edit back and forth in the first days gives no line in "Since you last looked" and no notice.
- **Who reads the reason:** the managers with its days so far and, behind the confidence reason, the names; the sponsor what it is and the day it would count, with no person's name and without the days so far (`StatusView.first`, whose reasons have `held` empty for the sponsor). This is the one case in which the sponsor is told of a reason that doesn't count yet, and `apps/server/test/first-status.test.ts` and `sponsor-home.test.ts` hold it there. The team and observers read "Something may count against it, but it hasn’t lasted long enough yet. If it lasts, it sets the project’s first status." The leaders read "No status yet" alone. A report says it to its own audience in the same way, on its page, its PDF, its Word file and its slides, and a client's says nothing of it.
- **It is counted apart.** All my projects, the portfolio's numbers and the archive check never count a project without a status as on track, and the portfolio's own line says how many have none, never that no project needs attention.
- **On the day it came in.** A project in its first days that read "On track" while something was building up reads "No status yet" from its first reading on. The days already recorded keep their word, and the day the reason began is kept, so it counts when it would have. Everyone who reads the status is told once that the rule changed, as with any new version, and nothing else.

### 9.4 How long a reason holds

- **At once.** A reason from a dated record counts from the day after its date, whatever day it is first computed. "Since" is that day, so a status computed late is still dated correctly.
- **Held for days.** The confidence reason is counted per day from the check-in history, so it is dated exactly. The forecast and cost reasons rest on figures that change with every edit, so they count from the first snapshot that recorded them (section 9.5); a reason recorded on two snapshots is taken to have held on the days between. The first day is day 1, and the reason applies from the working day after the last day it needs.
- **Clearing.** A reason that applied at once clears at once when its record changes: the task is done or accepted, the duty marked done, the payment marked paid. A reason that had to hold stops counting once it has not held for 5 working days in a row, so the status does not flicker when a figure crosses a line and back.
- **The thresholds** (5 and 10 working days) are the rule's version 1, chosen by engineering under the owner's delegation and recorded as E24 (section 19.3). A change to the rule is a new version, shown with its date. Version 2 is the rule for sprints and flow (`docs/delivery-and-agile.md` section 17.3). Versions 3 and 4, of 31 December 2026, are the same two with the first status of section 9.3 (E185). A status is always shown with the version that set it, and an archived project keeps the version of its last day (`statusRuleFor`).

### 9.5 How it is computed and recorded

As `docs/architecture.md` section 3.9 sets it:
1. **Evidence.** `app.status_evidence(project, day)`, a definer function, returns the evidence to the project manager and co-manager only, the same for both: contract dates kept and missed, acceptances, payment requests and their outcomes, our duties, the Schedule and its baseline (tasks, links, calendar and progress, with no people), budget totals, and confidence as counts per day of commitments owed or dated that are at risk or will miss, never by person. The server reads it as a manager of the project for every reader (item 4), so the status is the same whoever reads it, and its budget totals reach no one else even at the database. Its output stays on the server.
2. **The rule** lives in `packages/domain/src/status.ts`. It takes the evidence, the day and the latest snapshots, and returns the status, its "since" day, its reasons, the reasons still building up, and the forecast. It runs the forecast of section 6 with `packages/schedule`, including `moveUnfinishedWork` (section 6.1).
3. **Recording.** The server records a change through `app.record_status`, which recomputes the evidence fingerprint from `app.status_evidence`, refuses a snapshot computed from other evidence, and only appends. A snapshot is added only when the status, the finish, the reasons or the rule's version change; its reasons include those still building up, each with the day it was first recorded. The app role cannot insert, update or delete a snapshot.
4. **When.** Before every read of the status, for any reader, the sponsor included, the server runs the rule and records any change. It does the same after every change to the evidence made through the server. So the project manager cannot hold the status back by not opening the project. The write belongs to the server, made inside whichever reader's request came first, acting as the project manager, or the co-manager where there is none, since only the managers read the evidence and record a snapshot: the snapshot records no author and nothing that reader chose.
5. **"Last changed"** is when the status, its finish or its reasons last changed: the time of the latest snapshot, unless that one only records a new version of the rule and reads the same as the one before it. Because the rule runs before every read, what is shown is always current. Two people reading the same snapshot see the same time. The answer names the project's own today beside it, and every page counts its days from that day, never from the day of the change.
6. **Reading.** `app.project_status(project)` returns the latest snapshot, its reasons and the newest note to those `app.sees_readiness` admits, except the organisation's leaders without a project role, who receive the status only (section 9.6). The reasons still building up go to the managers only, but for those that keep a project's first status back, which the sponsor reads too (section 9.3). It carries no per-person confidence. The project manager's screen adds the names behind the confidence reason, on the server, from the check-ins the project manager already reads.

**What the database guarantees, and what the server guarantees.** The database guarantees that snapshots are only appended, only through `app.record_status`, and only on the evidence as it stands at that moment. It cannot tell a status the rule computed from another status on the same evidence, because the rule runs in TypeScript. That part is the server's guarantee: the server always computes the status with `status.ts`, and no route accepts a status, a reason or a finish from the app. `apps/server/test/status.test.ts` proves that no route's input accepts one and that a request carrying one changes nothing. So nobody can change the status through the product, the project manager included; only code running on our own servers could record another one, as with every rule the server enforces.

**An honest limit.** The forecast and cost reasons count from the first snapshot that recorded them. No status history exists before step 3c ships, so a real project's first snapshot is recorded the first time anyone reads its status after the step ships, and the demo's is the seeded snapshot of 09:00 on 10 March 2027 (section 18.1).

### 9.6 How the rule is shown

- **Beside the status,** on the sponsor's home, Today, Report and What the sponsor sees: the word and its stone, "Since {date}" «منذ {date}», and "Why" «لماذا». Where nothing counts against the project, Today says "Nothing counts against it today" «لا يُحتسب عليه شيء اليوم». "Last changed {date}, {time}" «آخر تغيير في {date}، {time}» stands on the portfolio's page of a project, beside the day it was worked out: the day a finish date or a reason last changed is not the day the status did. Under the reasons themselves, for whoever reads them, where the status's own day is already said, the line is "The dates and reasons behind it last changed {date}, {time}" «آخر تغيير في المواعيد والأسباب التي تستند إليها: {date}، {time}».
- **"Why"** lists the reasons that count, in the reader's words of section 9.2. For the managers it also lists, in a second group headed "Not counting yet" «لم تُحتسب بعد», the reasons that hold but have not held long enough, each with the day it counts from and how far it is: "Counts from {date} if it still holds: 3 of 10 working days so far." «يُحتسب من {date} إذا استمر، ومضت منه 3 أيام عمل من أصل 10.» While they keep the first status back they are not in this group: they stand under "Why" as the reason that there is no status yet, for the managers and the sponsor alike.
- **"How this status is set"** opens the wording of section 9.3, the same for every reader.
- The organisation's leaders without a project role see the status only: its word and stone, and "Since" (`docs/prd.md` section 3.2). Their Today says that the project's own people read the reasons, offers a message to the project manager, and sets the contract's date for go-live beside it. "How this status is set" «كيف تُحدَّد هذه الحالة» opens the rule alone, without the milestone's name: they are given no reason and no forecast.

### 9.7 The project manager's note

- Only the project manager writes it: 1 to 500 characters, in `status_note`, append-only.
- The newest shows beside the status for everyone who reads the status in full: the managers, team members, the sponsor and observers. It sits beside the status on tablet and desktop, and beneath it on a phone. The organisation's leaders without a project role see the status alone, without the note.
- **The box says who will read it:** "The co-manager, the team, the sponsor and observers on this project can read this." «يقرأ هذه الملاحظة المدير المشارك والفريق والراعي والمراقبون في هذا المشروع.» A report for the sponsor or the team that holds the status block carries the note too, once approved. A client's report never does, even where a manager adds the status to it: whoever wrote the note was told that the people on the project read it.
- It shows its author, its date and the status it was written under: "Layla Haddad, 10 March 2027, written when the status was At risk." «ليلى حداد، 10 مارس 2027، كُتبت والحالة «معرّض للخطر».» When the status has changed since, the note says so, so an old explanation never sits silently beside a new status.
- Earlier notes are one tap away, in order.
- Deputy never drafts the note. It is the project manager's own word to the sponsor.

### 9.8 The demo

On 10 March 2027:
- **At risk since Monday 8 March 2027.** Solution design accepted was due on 7 March 2027 (Annex B, M2) and is not done or accepted.
- **Last changed 10 March 2027, 09:00**, the time of the seeded first snapshot (section 18.1), on every screen until the status, the finish or the reasons change.
- **Not counting yet**, for the managers: the likely finish, 8 December 2027, is after 31 August 2027, and the cost forecast, SAR 3,908,653.85, is above the budget of SAR 3,600,000.00. Both are first recorded in the seeded snapshot on 10 March and count from Wednesday 24 March 2027 if they still hold.
- The confidence reason does not apply. On the seed only Qamar Health Cluster is owed commitments, and no commitment owed to it or carrying a contract date has an owner saying at risk; Dana's "at risk" on UX design and clickable prototype is internal work.
- Nothing worsens Omar's status in the next five working days, so Today shows no warning on 10 March. From 17 March, Layla's Today warns of Off track on 24 March (section 10).

**Rejected:**
- Computing the status in each reader's own session. The sponsor cannot read other people's check-ins, so the two screens would disagree.
- A status the project manager publishes. E9 and E20 rule it out.
- A status from the rings. Their checks include data the sponsor may not read.
- Counting every at-risk check-in. One honest answer on an internal task would move the sponsor's status, which would teach people not to be honest.
- Computing the status in SQL inside `app.record_status`, so the database could check it. The rule needs the scheduling engine and the forecast, which are TypeScript; a second copy in SQL would drift from the first.
- Recording only from a background job, never inside a reader's request. "Last changed" would then lag behind what the reader sees.

### 9.9 A finished project (E144, 20 December 2026; E164, 23 December 2026)

Once the key date's milestone is done, nothing is left to forecast. The forecast's case is `finished`, and every date it gives (earliest, likely, latest, the snapshot's finish) is the day the milestone was done: the day it was delivered, where a delivery is recorded and the client didn't send it back; where none is, its actual finish from Phase 4's progress history (`plan_task.actual_finish_on`). The day the client accepted is its own, later day: the sentence that tells the finish in full says it beside it, for those who read acceptances, the managers and the sponsor ("Accepted on 3 November 2026."), and it is never counted as our lateness (E164). A planned date is never shown as the day something was done; a milestone done with no day recorded reads "{key} is done; the day it was done is not recorded." «{key}: أُنجز، ولم يُسجَّل يوم إنجازه.» The server reads that day beside the evidence, as it reads names: it moves no reason, and the database's fingerprint is unchanged.

- **The reasons.** The key date's own reason has counted the lateness while the milestone was open, and clears once it is done, as before. The likely finish's reason does not count for a finished project: its finish is a fact, not a likely date. Every other reason (a payment overdue, a duty missed, the budget) counts as before.
- **The word.** The rule's status is unchanged and recorded as it is. With nothing counting, a finished project reads "Finished" «انتهى», with the neutral stone, never "On track". A reason that still counts keeps its word (At risk, Off track) beside the finish. `shownStatus` in `packages/domain/src/status.ts` is the one place this is chosen; "Since" is not shown beside "Finished", whose day is in the sentence.
- **The words**, the same for every reader, in calendar days against the contract date:

| Case | English | Arabic |
|---|---|---|
| After | Finished on {done}, {n days} after its contract date, {contract}. | انتهى في {done}، بعد موعد العقد {contract} بـ{n يوم}. |
| Before | Finished on {done}, {n days} before its contract date, {contract}. | انتهى في {done}، قبل موعد العقد {contract} بـ{n يوم}. |
| On | Finished on {done}, its contract date. | انتهى في {done}، وهو موعد العقد. |
| No contract date | Finished on {done}. | انتهى في {done}. |
| The forecast card's title | Finished on {done}, after (before) its contract date. | انتهى في {done}، بعد (قبل) موعد العقد. |
| After any of the first four, for the managers and the sponsor, when the client accepted on another day | Accepted on {accepted}. | وقُبل في {accepted}. |

- **Before it is accepted (E168).** While the key date's milestone is delivered and waits for its party, the project is not finished, and no page gives a finish still to come: the finish says "Delivered on 10 March 2027, waiting for the client.", with the days after its contract date where it was late. The forecast's figures stay as they are underneath, and come back if the client sends it back. A report that goes to the client says "waiting to be accepted".
- **Where it shows.** The sponsor's home (block 1's sentence is the finish alone; block 2 draws a milestone done on the day it was done), Report's home ("What the sponsor sees" and the status line), Today's "What the sponsor sees: Finished on …" and its milestone track's title, Plan's Schedule sentence, the sponsor's list of projects, the reports' status block (no forecast chart for a finished project), and the portfolio's rows, project page and export. On the demo, Qamar lab results app reads "Finished on 28 October 2026, 28 days after its contract date, 30 September 2026. Accepted on 3 November 2026." where it read "On track" with a likely 30 April 2026.

## 10. The Today warning

Before the rule changes what the sponsor sees, Today warns the project manager, so a sponsor's call never surprises them.

- **How it is foreseen.** Each time Today opens, the server runs the rule for each of the next five working days, with the records as they are now and only the day moving. The first day on which the status would get worse is the warning. Five working days matches step 3a's default reminder. Nothing is recorded.
- **Who sees it:** the project manager and the co-manager, in the card slot step 3b reserved above the next step (`docs/spaces-and-registers.md` section 4). While it shows, it counts as one item in their Today ring, handled when its cause is gone.
- **Dates, not hours.** The rule works in whole days in the project's time zone, so the warning names the day the change takes effect. E9's example, "Tomorrow at 9:00 the sponsor will see At risk unless 7.1 is accepted", reads in this design as "From tomorrow, {date}, {sponsor} will see At risk unless {task} is done or accepted."
- **A change for the better** shows as a plain line under the status, with no warning colour: "From {date}, {sponsor} will see {status}." «اعتبارًا من {date}، ستظهر لـ{sponsor} الحالة «{status}».»

**The wording:** "From {date}, {sponsor} will see {status} unless {condition}." «اعتبارًا من {date}، ستظهر لـ{sponsor} الحالة «{status}» ما لم {condition}.» The Arabic names the sponsor after «لـ», so the verb agrees with «الحالة» and the line reads correctly whoever holds the role. Several conditions are joined with "and" «و». In Arabic every condition follows «ما لم», so its verb is in the jussive, and so is each verb joined to it by «و» or «أو»; the table gives the forms.

| Reason | Condition, English | Condition, Arabic |
|---|---|---|
| `key_date_missed` | {key} is done | يُنجَزْ {key} |
| `contract_date_missed`, a milestone owed to a party | {task} is done or accepted | يُنجَزْ {task} أو يُقبَلْ |
| `contract_date_missed`, any other task | {task} is done | يُنجَزْ {task} |
| `duty_missed` | {duty} is marked done | يُسجَّلْ {duty} منجزًا |
| `payment_overdue` | {payment request} is marked paid | يُسجَّلْ {payment request} مدفوعًا |
| `likely_after_contract` | the likely finish comes back to {contract} or earlier | يَعُدْ موعد الانتهاء المتوقَّع إلى {contract} أو قبله |
| `cost_forecast_over` | the cost forecast comes back within the budget | تَعُدِ التكلفة المتوقَّعة إلى حدود الميزانية |
| `owed_work_at_risk` | {names} update their answer, or the work is done | يُحدَّثْ تقدير {names}، أو يُنجَزِ العمل |

`spent_over_budget` cannot be foreseen: it follows a cost being entered.

**Two buttons:** "See why" «لماذا» opens the reasons, and "Add a note for {sponsor}" «إضافة ملاحظة لـ{sponsor}» opens the note (project manager only).

**The project at a glance** on Today gains one line for the managers: "What the sponsor sees: {status}, since {date}." «ما يراه الراعي: «{status}» منذ {date}.» It opens Report → What the sponsor sees.

**On the demo:** on 17 March 2027 Layla reads "From Wednesday 24 March 2027, Omar Saleh will see Off track unless the likely finish comes back to 31 August 2027 or earlier." The cost reason starts to count the same day, but it adds only an At risk reason, so the warning names the change to Off track. On the Jabal Sahr fixture (section 18.2), Clinic list loaded is not owed to any party, so its condition is "is done".

## 11. The sponsor's home

The sponsor never needs to ask "where are we?". The home is read-only, works on a phone and needs no training: plain words, no abbreviations, and every number with its meaning beside it.

The strings in this section are the ones `packages/i18n` uses for the sponsor's home. `docs/design-system.md` section 14.4 sets its layout.

### 11.1 The six blocks, in this order

| # | Block | What it shows | Visual |
|---|---|---|---|
| 1 | **Status** «الحالة» | The status word and stone, then the sentence with the likely finish (section 6.2), then "Since", "Last changed" and "Why", and "How this status is set". The project manager's note beside it. While something waits for the sponsor, a line under the status, "{name} needs {n} things from you" «ما ينتظره منك مدير المشروع، {name}: {n أمر}», jumps to block 5 | The status stone |
| 2 | **Milestones done and next** «ما أُنجز من المعالم وما يليها» | The last two milestones done, each with its date; the next two open, each with its due date and source and its expected date on the moved Schedule (section 6.1), said "if the rest goes to plan"; one that a release delivers also has the release's forecast, said "at the pace so far". "Late" «فات موعده» on one past its date; "Expected after its due date" «متوقَّع بعد الاستحقاق» on one the Schedule expects to miss. While the contract gives two dates for one, both are said | The timeline with milestones only, the one main visual above the fold on a phone |
| 3 | **Budget spent against work done** «المصروف من الميزانية مقابل العمل المنجز» | Section 7.3's sentence and detail, from `app.budget_summary` | Budget against work done |
| 4 | **The top risks** «أهم المخاطر» | The three confirmed open risks at most that matter most: those that need attention first, then by folded cell (high and high first), then likelihood, then impact, then register order. Each in plain words: "{risk}", then "Likelihood: {likelihood}; impact: {impact}. {Owner} owns it; review by {date}." with "No owner yet" or "No response yet" when so. The rating words are the risk register's own, which read as values, so each follows its label in both languages | The risk map, each of them numbered in its cell: 3 by 3 on a phone, 5 by 5 on larger screens |
| 5 | **What {name} needs from you** «ما يحتاجه منك مدير المشروع، {name}» | Decisions addressed to the sponsor, earliest "decide by" date first: to decide, to approve, or escalated. Each row opens with a caption naming what is asked, "Decide" «قرار», "Approve" «موافقة» or "Escalated to you" «تولّي الأمر», then " · " and its "decide by" date as "Needed by {date}" «مطلوب بحلول {date}». Below the caption are the question and why, then its button (section 11.2). The first row's button is the screen's one primary action. Past its date: "Was needed by {date}" «كان مطلوبًا بحلول {date}» in place of "Needed by {date}", in red text, because a date passed with the question still open is late (`docs/design-system.md` sections 3.3, 14.2 and 14.4) | None |
| 6 | **Since you last looked** «منذ آخر زيارة لك» | What changed since their last visit (section 13), with the marks above moving from where they were then | None |

**Block 2's track** reads what the sponsor is told, never the Schedule's planned dates: a done milestone "Done 21 Jan" «أُنجز 21 يناير», an open one its expected date with what it rests on and its due date, then "Late" «فات موعده» on one past its date, or "Expected after its due date" «متوقَّع بعد الاستحقاق» with its amber stone on one the moved Schedule expects late. One of the contract's that no work leads to yet says "No work leads to it yet" in the place of an expected date (section 6.3). The dates come from `milestoneDates` and their words from `finishWords.ts` (`docs/architecture.md` section 3.19).

**Block 2's title** states the answer in words, as `docs/design-system.md` section 14.5 asks, about the open milestone that matters most: the earliest one past its due date; failing that, the earliest one the moved Schedule expects after its due date; failing that, the next one. {expected} is its date on the moved Schedule (section 6.1) with what it rests on: "4 April 2027 if the rest goes to plan" «4 أبريل 2027 إذا سار باقي العمل وفق الخطة». The Arabic agrees with «مَعلَم», as the rest of the block does.

| Case | English | Arabic |
|---|---|---|
| A milestone is past its due date | {milestone} is late, now expected on {expected}. | «{milestone}» فات موعده، ويُتوقَّع إنجازه في {expected}. |
| None late, one expected after its due date | {milestone} is expected on {expected}, after its due date, {due}. | يُتوقَّع إنجاز «{milestone}» في {expected}، بعد الاستحقاق في {due}. |
| The contract gives two dates for it | {milestone} is expected on {expected}. It is due {first} or {second}; the contract gives two dates. | يُتوقَّع إنجاز «{milestone}» في {expected}. الاستحقاق {first} أو {second}؛ وفي العقد موعدان. |
| Neither, and the next milestone has a due date | {milestone} is next, expected on {expected}, by its due date, {due}. | المَعلَم التالي «{milestone}»، ويُتوقَّع إنجازه في {expected}، والاستحقاق {due}. |
| Neither, and the next milestone has no due date | {milestone} is next, expected on {expected}. | المَعلَم التالي «{milestone}»، ويُتوقَّع إنجازه في {expected}. |
| There is no date to expect it on | {milestone} is late. / {milestone} is next, due {due}. | «{milestone}» فات موعده. / المَعلَم التالي «{milestone}»، والاستحقاق {due}. |

With no milestone left open, or none in the Schedule, the block's line in the table of empty states below stands as its title.

**On the demo** on 10 March 2027:
- block 1 reads "At risk. Likely to finish on 8 December 2027 at the pace so far; 26 September 2027 if the rest goes to plan. The contract date is 31 August 2027 (Clause 4.4).";
- block 2 is titled "Solution design accepted is late, now expected on 4 April 2027 if the rest goes to plan." and shows Project kick-off, done, 21 January 2027; Solution design accepted, due 7 March 2027 (Annex B, M2), "Late", expected 4 April 2027; and Integration complete, due 30 April 2027 (Annex B, M3), expected 30 May 2027, "Expected after its due date";
- block 4 reads "No risk confirmed yet." with its explanatory line (below) until step 3b's journeys confirm the risks. Then it shows "The testing release is planned for the wrong one of its two dates.", "Scope disputes because Annex A is missing." and "The production environment is late because hosting is not approved.";
- block 5 shows the two seeded decisions (section 18.1), captioned "Approve · Needed by Monday 15 March 2027" «موافقة · مطلوب بحلول الاثنين 15 مارس 2027» and "Escalated to you · Needed by Wednesday 24 March 2027" «مُصعَّد إليك · مطلوب بحلول الأربعاء 24 مارس 2027».

The Arabic heading of block 5, and the line under the status, put the role before the name, so the words agree with «مدير المشروع» and read correctly whoever holds the role.

A milestone is «مَعلَم», plural «معالم», as on the Schedule (`packages/i18n`) and Plan's timeline (`docs/spaces-and-registers.md` section 12), so block 2 and its words take the masculine. «مرحلة» is never used for a milestone in this note: it names a stage of the lifecycle on Report → Stages «المراحل» (section 8). The singular carries its vowel, «مَعلَم», so it is not read as «معلِّم», a teacher.

**When a block has nothing to show.** Each block keeps its heading and says so in words, and its visual is not drawn, so nothing misleading appears:

| Block | Case | English | Arabic |
|---|---|---|---|
| 1, Status | No note written | The note is absent: no box and no stand-in text | – |
| 1, Status | The forecast has too little data | The status sentence ends with the forecast's line for everyone else (section 6.3) | – |
| 2, Milestones | No milestone done yet | No milestone is done yet. | لم يُنجَز أي مَعلَم بعد. |
| 2, Milestones | No milestone left open | Every milestone is done. | أُنجزت المعالم كلها. |
| 2, Milestones | The Schedule has no milestone | The Schedule has no milestones yet. Milestones show here once the project manager adds them. | لا يتضمن الجدول الزمني معالم بعد. وستظهر هنا بعد أن يضيفها مدير المشروع. |
| 3, Budget | No budget line, or no cost | The lines of section 7.4 for the sponsor | – |
| 4, Risks | No risk confirmed | No risk confirmed yet. Risks show here once the project manager confirms them in the risk register. | لم يُؤكَّد أي خطر بعد. وستظهر المخاطر هنا بعد أن يؤكّدها مدير المشروع في سجل المخاطر. |
| 4, Risks | Confirmed risks, none open | No risk is open. Closed risks stay in the risk register in Plan. | لا يوجد خطر مفتوح. وتبقى المخاطر المغلقة في سجل المخاطر ضمن «الخطة». |
| 4, Risks | One or two open | Those there are, with no empty rows | – |
| 5, What the project manager needs | Nothing addressed to the sponsor | Nothing is waiting for you. The line under the status is absent. | لا شيء ينتظرك. |
| 6, Since you last looked | The first visit, or nothing new | The lines of section 13 | – |

### 11.2 Approve, decide and comment

What the project manager needs is a `decision` addressed to the sponsor, with what is asked (`docs/architecture.md` section 3.9). The project manager asks; the co-manager can prepare the question as a draft. Each answer goes through `app.decide_decision`, which lets the person addressed decide, and needs a one-line reason, as every decision does.

Each row of block 5 has one button, as `docs/design-system.md` section 14.4 draws it: "Approve" «موافقة» for an approval, and "Decide" «اتّخذ القرار» for a decision or an escalation. It opens a sheet with the choices:

| Asked | Choices in the sheet | What it records |
|---|---|---|
| Decide «قرار» | The decision's options, each with its consequences, from step 3b's decision page, read-only except for choosing: "Choose this option" «اختر هذا الخيار» | The choice and reason, decided by the sponsor |
| Approve «موافقة» | "Approve" «موافقة» and "Decline" «رفض» | Approved, with a note where the sponsor adds one, or declined, with the reason |
| Escalate «تصعيد» | "I will take this on" «سأتولّى ذلك» and "Back to the project, with my guidance" «يعود إلى المشروع مع توجيهي» | Which, with the reason as the guidance |

- The first column names each kind as the project manager asks it. The caption on the sponsor's row says it from the sponsor's side, so an escalation reads "Escalated to you" «تولّي الأمر» (section 11.1).
- An approval changes nothing in the project by itself. The project manager then makes the change, with the approval linked as its reason. It never replaces the project manager's own approval of a document that leaves the project.
- **Comments** «تعليق» go on the status snapshot, a risk, a decision or a report, in one `comment` table. A comment is read and written only by members of our organisation whose project role is project manager, co-manager, team member or sponsor, and only while they can read its subject (`docs/architecture.md` section 4.1). A client or vendor representative and an observer read no comment, whatever they can read of the subject, and no comment ever appears on a live link page or in an export.
- **The box says exactly who can read it**, composed by code for the subject:
  - on the status: "The project manager, the co-manager, the team and the sponsor can read this." «يقرأ هذا التعليق مدير المشروع والمدير المشارك والفريق والراعي.»;
  - on a risk: "The project manager, the co-manager, the sponsor and the team members this risk names can read this." «يقرأ هذا التعليق مدير المشروع والمدير المشارك والراعي وأعضاء الفريق المذكورون في هذا الخطر.»;
  - on a decision: "The project manager, the co-manager and the people on our side this decision involves can read this." «يقرأ هذا التعليق مدير المشروع والمدير المشارك ومن يعنيهم هذا القرار من جانبنا.»;
  - on a report: "The project manager, the co-manager and {roles} can read this." «يقرأ هذا التعليق مدير المشروع والمدير المشارك و{roles}.» Here {roles} names only the team and the sponsor, where the report is shared with them. Observers and other parties are never named, even when the report is shared with them, because they read no comment. With neither role shared, the line reads "Only the project manager and the co-manager can read this." «لا يقرأ هذا التعليق إلا مدير المشروع والمدير المشارك.»
- The project manager replies in the same thread.
- Answers and comments reach the managers on Today and in "Since you last looked". Nothing is sent by email or notification.

### 11.3 Never editing

The sponsor has no edit control anywhere. Row-level security gives the sponsor no insert, update or delete on project records, and the server's procedures refuse them, so a direct call fails as the screen does. Their only writes are the answers of section 11.2, their comments and their own `last_seen`. Opening their home can also make the server append a status snapshot, as any reader's visit can (section 9.5); that row is the rule's, records no author, and holds nothing the sponsor chose.

### 11.4 Several projects

A sponsor of two or more projects opens on Today over all of them (`docs/one-today.md`): what needs them on any project first, then where each project is heading, worst first (`docs/design-system.md` section 14.4): Off track, then At risk, then On track; then the nearest contract finish date; then the name.

As built since 24 December 2026, the projects stand on one calendar («مشروعاك», "Your two projects"): each row is led by the project's name, with its status word and stone, its likely finish and its contract date, and whether something changed there since the last visit. A project has no colour of its own (`docs/design-system.md` section 3.5). The list as first designed gave each row the project's name, its status word and stone with "since", "Likely {date}, at the pace so far · contract {date}" «المتوقَّع {date} بالوتيرة الحالية · العقد {date}» (with no pace measured, "If the rest goes to plan, {date}" «إذا سار باقي العمل وفق الخطة: {date}», which is not called likely; with no date to give, "Too early to say when it will finish" «من السابق لأوانه تحديد موعد الانتهاء»; once finished, the day alone), "{n} things need you" «ما ينتظرك: {n أمر}» when any, and "Last changed". A row opens that project's six blocks. A sponsor of one project opens on its blocks directly.

### 11.5 Phone first

- **Phone (below 600):** one column in the order of section 11.1. The status, its note and the milestone track are above the fold. Buttons are at least 44 by 44.
- **Tablet:** the status and note across the top, then two columns.
- **Desktop:** the status and note across the top; the milestone track at full width; budget and risks side by side; then what the project manager needs and what changed.
- Screen readers and keyboard focus follow the order of section 11.1 on every width. Each visual uses the drawing its width calls for (`docs/design-system.md` section 14.3).

### 11.6 The managers' preview

Report → What the sponsor sees shows the project manager and co-manager the sponsor's home, from the same functions, with the buttons inert and labelled "This is Omar Saleh's view." «هذا ما يظهر لعمر صالح.» It also holds the note box (project manager only) and "How this status is set". Like the sponsor's home, it draws no health rings (E30).

Its sixth block uses the manager's own `last_seen`, never the sponsor's, and says so: "Since you last looked, by your own visits. {name}'s list is not shown here." «منذ آخر زيارة لك، بحسب زياراتك أنت. لا تظهر هنا قائمة {name}.»

## 12. Reports

Reporting lives in Report, and a report is drafted from project data in minutes.

### 12.1 What a report is

A report is an `outgoing` document of kind `report` with its `report` row (`docs/architecture.md` section 3.9):
- **the report kind** (section 12.2); **the audience**: client, sponsor or team; **the period**; **the languages**: English, Arabic or both; **the template**; the communication item and date that scheduled it, if any;
- **its figures**, one `report_figure` row each (section 12.3);
- **its words**: Deputy's, or the managers' own.

**Languages.** `outgoing.language` is a single locale today. This step's migration widens it to accept `both` (a new type with the values `en`, `ar` and `both`), and the `report` row's languages must equal it. Minutes reuse the widened column in step 3e.

It follows step 3a's lifecycle: draft, approved, sent, or cancelled (`docs/living-plans.md` section 7). The managers edit drafts; only the project manager approves, reopens, cancels and marks sent. Export, copy, the live link and "Mark as sent" are refused unless the latest approval's fingerprint matches the document.

**What the fingerprint covers.** Step 3a's fingerprint is the SHA-256 of `outgoing.content`. So everything that must be approved is written into that content: the words, every figure's shown value and its edited mark, the list of entries included on purpose (section 12.5) and the languages. `report_figure` is an index of where each figure came from, and `app.approve_outgoing` refuses a report whose content's figures differ from its figure rows (`docs/architecture.md` section 3.9). A report and its figures change only while it is a draft; once sent it never changes.

### 12.2 The six ready-made reports

| Report | Arabic | Default audience | Period | What it contains |
|---|---|---|---|---|
| **Weekly status** | تقرير الحالة الأسبوعي | Team; sponsor allowed | Since the last one given; the first, the seven days up to its end | Summary; status and finish forecast; milestones; work finished this week and due next week; the top risks and open issues; decisions and changes this week; what the project manager needs (sponsor audience only); coming up next week |
| **Monthly report** | التقرير الشهري | Sponsor; team allowed | Since the last one given; the first, from the first of the month | Summary; status and finish forecast; milestones; budget against work done (never for a team audience); the top risks; open issues; decisions and changes this month; payments; coming up next month; what changed since the last monthly report |
| **Steering committee pack** | ملف اللجنة التوجيهية | The client when the rule it was scheduled from names a client party as its audience party; otherwise the sponsor | Since the last one given; the first, from the first of the month | Slides: title; summary; status and finish forecast; the milestone track; budget against work done; top risks on the risk map; decisions for the committee (open decisions the project manager ticks for the pack); change requests and their state; payments; coming up |
| **Sponsor one-page summary** | ملخّص الراعي في صفحة واحدة | Sponsor only | The day its facts are of | The six blocks of the sponsor's home as they stand, on one A4 page. A list that does not fit is cut with "and {n} more in Almodeer". Block 6 becomes "What changed since the last summary sent" |
| **Client progress report** | تقرير التقدّم للعميل | Client only | Since the last one given; the first, from the project's start | The five sections of `docs/living-plans.md` section 9.2 (heading; milestones done and the next two owed to the client, with their due dates; what we owe you; what we need from you; decisions and changes with that party); the top risks, from entries marked safe to share outside only; deliveries and acceptances; payment requests sent to them; that party's contract dates coming up |
| **Milestone and closure report** | تقرير المَعلَم والإغلاق | For a milestone owed to a party: that party, as a client audience. Otherwise, and for closure: the sponsor | One milestone, or the whole project, from the project's start | **For a milestone:** its deliverables; its baseline date, contract date and source; the day it was done; its acceptance evidence (accepted by whom and when, or counted as accepted under clause 7.3); the payment request it released and its state; open follow-ups. **For closure:** every milestone owed to a party with its acceptance evidence; final payments claimed; handover; what is still open and handed on; confirmed lessons; the benefits tracker's entries; the final budget figures |

- **The days that a report covers end on the day its facts are of,** and never after its own: one prepared on 10 March for 25 March covers the days up to 10 March, and still says that it is for 25 March. While it is a draft, its end goes on with its facts each time it is brought up to date, up to its own day; once it is given, it stays. The next one of its kind, for the same audience and the same party, begins on the day after, so nothing falls between two reports and nothing is told twice, and "since the last one" counts from that day too. Until its readers were given one, a draft keeps the days it covered since it was made; a draft that waits while another is given begins again after that one. What a manager chose for the first or the last day stays as they chose it. A milestone's report and the closure report hold everything that is known of theirs, whenever it was, so they alone begin at the project's start every time (2 January 2027).
- Each report holds only the blocks its audience allows, as section 12.3 sets; the contents above are what each report offers.
- **The steering committee pack's audience** comes from the rule's audience party (`due_rule`'s audience party, which the manager confirms in the rule sheet). A pack the client's people receive is written for the client, so its status, forecast and budget blocks are left out unless included on purpose. On the demo, B.3's row is addressed to "Sponsors on both sides", so the journeys confirm its rule with Qamar Health Cluster as the audience party (section 12.9).
- **The client progress report's risks** come from entries marked safe to share outside. With none, the section is not in the report, heading and all, because an empty one would tell the client that something is held back; only the manager's draft says "No risk is marked safe to share outside, so this section is not in the report." «لا خطر معلَّمًا آمنًا للمشاركة خارجيًا، ولذلك لا يرد هذا القسم في التقرير.» Open issues and benefits follow the same rule, in a client's and in the team's report. A manager can add an internal entry, which is flagged (section 12.5).
- **The rings are in no report or export.** They count managers-only data (section 5.1), and every report audience is someone other than the managers. No report block, template field or export draws them: `{{chart.…}}` offers no rings (section 12.6). The health rings appear on Report → Health and on Report's home for the managers, and nowhere else (E30).

**One press makes the client's report.** "Report to Qamar Health Cluster" «تقرير إلى Qamar Health Cluster», on Reports and, wider than a phone, on the project manager's Today beside "How the project stands", makes the client progress report from today's facts and opens it as its reader will see it. Nothing is asked first:
- its days run from the day after the last one that client was given, its language is that of the last one, or the reader's for the first, and its parts are the kind's own;
- a draft that already waits for that client is brought up to today and opened, with every change that its managers made kept, and one that was approved today is opened as it is, saying so to whoever pressed, with the way to reopen it beside it: "It was approved today. Something changed since?" «اعتُمد هذا التقرير اليوم. هل تغيّر شيء بعد ذلك؟»;
- one that was approved on an earlier day and opened again stays that day's report, since its reader may have it already: the press makes the next one, and the link to the earlier one still shows what was given;
- with several clients the press asks which one, and with none it isn't offered;
- "Prepare it now" «إعداده الآن» beside a report that the communication plan owes makes the report of that day, in one press as well: the one that its rule would prepare (section 12.9), for the same readers and in the same language, so the rule makes no other. Where the day has one by then, that one is opened. A milestone report asks first which milestone it is about.

**A draft is set up on its own page,** in a card beside the sheet: the client, where the project has several, the period, the parts and the language. Each has its answer already, and a change writes the draft again at once. Where Deputy's new words came between two changes, the second is taken all the same; only what a colleague changed meanwhile is shown first. The period ends today at the latest. A report that a rule asks for keeps its company, and so does one that was approved before: a paper approved for one client is never another's.

The project manager or co-manager creates any other from Reports → "Another report" «تقرير آخر», or from a communication plan row (section 12.9). The milestone report is also offered on a milestone's task sheet once its acceptance is recorded, and the closure report on Stages.

### 12.3 Blocks, figures and sources

Code composes each report from blocks. Each block's lines are numbered E1… for Deputy, as in `docs/living-plans.md` section 9.2, and each figure in them is a `report_figure` row.

What each audience gets by default. "Yes": in by default. "Flagged": left out by default, and flagged if a manager adds it (section 12.5). "Safe only": entries marked safe to share outside are in; others are flagged if added. "Never": not offered for that audience.

| Block | Figures from | Client | Sponsor | Team |
|---|---|---|---|---|
| Heading | The project, the report, the period, who prepared it | Yes | Yes | Yes |
| Status and finish forecast | The status snapshot and its forecast (sections 6 and 9), in the sponsor's words | Flagged | Yes | Yes |
| Milestones | The Schedule, deadlines and their sources: the day each was done and its due dates; for our own side, that no work leads to it yet (section 6.3) | Yes | Yes | Yes |
| Expected dates of milestones | The moved Schedule (section 6.1) | Flagged | Yes | Yes |
| Work finished and due | The Schedule and commitments | Flagged | Yes | Yes |
| Budget against work done | `app.budget_summary` | Flagged | Yes | Never (`docs/prd.md` section 3.2) |
| Top risks, open issues | Register entries (3b) | Safe only | Yes | Safe only |
| Decisions | Decision log | Yes for decisions from minutes of meetings with that party; others flagged | Yes | Flagged |
| Change requests | Change log | Yes for those sent to that party; others never | Yes | Never (`docs/prd.md` section 3.2) |
| What we owe you; what we need from you | Commitments and contract dates (3a) | Yes, for their own party | Yes | Yes |
| Deliveries and acceptances | Step 3a | Yes, for their own party | Yes | Yes |
| Payments | Step 3a | Yes, for their own party | Yes | Flagged |
| Coming up | Contract dates and the Schedule | Yes, for their own party's dates and ours owed to them, less what the two lists of what each side owes already hold | Yes | Yes |
| What the project manager needs | Decisions addressed to the sponsor | Never | Yes | Never |
| What changed | Status snapshots, the Schedule's history, sent documents | Never | Yes | Yes |
| Benefits (closure) | Each benefit's latest value and what its values show (`docs/closure-and-portfolio.md` section 5.10) | Safe only | Yes | Never |

- **Milestones for a client** show the day each one was done and the due date of each open one, both dates while the contract gives two. In its drawing only the mark of a done milestone is filled, for every reader: one whose day has passed without it stays open. The Schedule's planned date is in no report: a plan nobody has moved is not when anything will happen, and a done milestone reads its done day (`doneDays`), or "done." with no date when none is recorded. A date the Schedule only expects, after moving unfinished work, is a forecast; given to the client beside a contract deadline, it would read as an admission of delay. So expected dates are a separate entry, flagged if added, and the milestone track drawn for a client shows done and due dates only. Our own readers and the sponsor get both, the expected one said "if the rest goes to plan" (`docs/architecture.md` section 3.19). A client's work that waits for earlier work says so, never that it is late. What we owe the client is never called late in their report: it has its date and the day it was delivered or done, and once its day has passed with neither, "Not done yet." «لم يُنجَز بعد.» (27 December 2026): a report that is silent on a passed day misleads whoever reads it. How late it is and when it is now expected are not in the report; the manager reads the second beside the draft.
- **Each date of an open milestone is given once in a report.** On its paper a milestone has one row among the dates (31 December 2026): the contract's day at its start, what became of it beside its name, and at its end where the contract says it, for a client, or, for our own side, the earliest day it can come if the rest goes to plan. The status then names it alone: "Solution design accepted is past its date in the contract and is not done or accepted." «فات موعد Solution design accepted في العقد، ولم يُنجَز ولم يُقبَل بعد.» A milestone that Milestones doesn't reach keeps its due date beside the day it now comes, and without Milestones both the status and the earliest dates give it themselves. A report composed before this keeps the lines it had.
- **Each duty of the contract that repeats stands once** under Coming up, at its next date. A client reads there when their next report comes, "Next progress report: 25 March 2027 (Clause 6.2)." «تقرير التقدّم التالي: 25 مارس 2027 (البند 6.2).», in words of the report's own language (27 December 2026). The one they are reading is the last whose day has come or is at most three days off, and is owed no more; an earlier one that nobody marked as given is still under what we owe them.
- **What a client owes that waits for our part** comes last under what we need from them and says that nothing is needed yet: "Client review of the design: nothing to do yet, our part comes first. First agreed for 28 February 2027." «لا يلزم شيء بعد، فما علينا يأتي أولًا.» Where it waits for their own earlier work, that is named.
- **What each side owes** stops two periods ahead and says how much comes after that: "1 more after 11 May." «التزام واحد آخر بعد 11 مايو.» under what we need from them, and "2 more commitments of ours are due after 11 May." «التزامان آخران علينا بعد 11 مايو.» among the dates, where ours stand. The count is of the plan's open commitments, as the client's own pages count them. In a client's report "due" is a date the contract gives; a date of our saved plan is "28 February 2027, as first agreed", as on their page (`docs/commitments.md`).
- **What the manager reads beside a client's draft** (`apps/server/src/reports/draftNotes.ts`): that a milestone or a piece of work in it now comes after its due date, or that the contract gives two dates for it, then "This note is not in the report." «هذه الملاحظة ليست في التقرير.» The notes are worked out each time the draft is read and are kept nowhere in it. And where work of ours has passed its day and the opening, as it stands on the paper, names neither it nor the day, a card beside them says so (`unsaidInOpening`): the manager changes the words, or leaves them as they are, before the report is approved. Words that hold points alone stand under the records' own first sentence, which says a passed day itself, so nothing is asked then (31 December 2026).
- **A report speaks from the day it was composed.** Its content keeps that day (`composedOn`), and its words, its "Late" and its drawings are laid out for it whenever it is read: a chart's day mark carries the date, never "Today".
- **Every figure opens its source.** A figure keeps its source: the measure and the records it counted (`docs/architecture.md` section 3.9). Tapping it opens those records where the reader may see them: the task, the snapshot and its reasons, the budget summary, the risk, the payment request.
- **Quotes** from the contract never sit in a report's content. Clause numbers do, as in step 3a.
- **Charts** in a report are drawn by the shared chart code from the report's own figures, so a chart and the numbers beside it always agree.
- **"Compose again"** «إعادة التجميع», while the report is a draft, brings every computed value up to date and keeps each hand edit. An edited figure whose computed value has changed shows "Now computed: {value}" «القيمة المحسوبة الآن: {value}». Deputy's words then offer "Draft again", because the lines they cited changed. The items and releases of the sprints are taken again with their blocks, so approval checks what the report shows now: one no longer shared with the client is refused (`notForAudience`), one deleted since is refused by name (`unknownItem`), and once the work no longer runs in sprints the report holds none.
- **A saved custom report** can be added to a draft as a block, from "Add to this report" «إضافة إلى هذا التقرير»: "Add the custom report “{name}”" «إضافة التقرير المخصّص «{name}»». It is run under the access of whoever composes the report, and again with every "Compose again"; a live view runs it under the reader's access. Its figures become report figures with their sources (its catalogue measure, the saved report and the group counted), so a hand edit, the approval's fingerprint and the budget rules hold for them as for any figure, and each opens the saved report. Its rows follow the audience rules like any block: each measure follows the block whose records it counts (tasks and commitments the work block, milestones the milestones block, risks and issues the risks block, decisions, change requests and client requests, deliveries, payments and the budget their own blocks, documents sent the change requests block). A count cannot leave out what its audience may not read, so a measure whose block is "Safe only" or offered for that party's minutes is flagged, and one whose block is "Yes, for their own party" or "for those sent to that party" is never offered; the confidence count is in no report. The block is flagged when any of its saved reports is, and in its files each saved report is a table under its measures' names, filling `{{custom}}`.

### 12.4 Hand edits

- **A figure** the managers change keeps both values. It shows "Edited by hand" «عُدِّل يدويًا», with the computed value and who edited it, in the app and in the history copy.
- **A rounded amount** on the paper opens as the exact figure it stands for, and is changed there: "SAR 3.6 million" opens SAR 3,600,000.
- **One fact, one value.** A figure changed by hand changes wherever the report gives the same fact of the same record (`sameFact` in `apps/server/src/reports/content.ts`), also in a part added later, and goes back to the records in all of them.
- **A date the contract gives is never edited by hand** (`contractDates`, 27 December 2026). The report would name the clause beside a day the clause doesn't give, and the headline, the lists and the drawing would give two days for one date. The panel says that the contract gives it and leads there; once it is put right in the contract, "Bring its figures up to today" brings it into the draft. One changed before this rule is shown without its clause and can go back.
- **The status is never edited by hand.** The status block's figures, the status, its "since" day, the likely finish, the finish if the rest goes to plan and the contract date, are the rule's (section 9), so no route takes a hand edit of them and the database refuses one (`report_figure_computed_only`). The report's page offers no edit beside them. "Compose again" is the only way they change, so no report, file or live link states a status the rule did not give.
- **Words** Deputy drafted carry "Drafted by Deputy" «صاغه النائب» until a manager edits them; then they carry "Edited by {name}" «عُدِّل · {name}». A paragraph a manager adds carries "Added by {name}" «أُضيف · {name}». A block a manager removes stays in the history copy, marked "Removed by {name}" «حُذف · {name}». The Arabic names the person after a passive verb, so no verb takes a gender from them.
- **Exports to our own side** (team, sponsor) say what was changed by hand, with what was computed, and name in one sentence at the end where the figures come from; the sponsor's one page has no room for the second, which a figure opens in the app. Exports to a client carry neither, because the client cannot open our sources. The history copy keeps both.
- **A report read in the app outside our organisation** reads as its files do. A client's or vendor's representative, and anyone reading a report written for a client, gets each figure as sent with no computed value beside it, no editor's name, no source and no mark of who drafted or edited the words.

### 12.5 Audience rules

The same facts are written differently for a client, a sponsor and the team, and each audience gets only what section 12.3 allows.

- **Confidential items, in the additions' words.** Internal risks and team issues are register entries not marked safe to share outside; they are "Safe only" or "Flagged" in section 12.3. Almodeer holds no margin: step 3b's budget holds no fee and no margin (`docs/spaces-and-registers.md` section 6.10). The nearest figure, the internal cost budget, is left out of every client report by default and flagged if added.
- **Never, for any audience:** anyone's confidence by person, a people prompt, anything of the private review. These cannot be added at all.
- **Flagged if added.** A manager can add a flagged block or entry. It is flagged at once with the reason for its audience:
  - client: "Internal: not marked safe to share outside." «داخلي: لم يُعلَّم آمنًا للمشاركة خارجيًا.»;
  - team: "Not for the whole team: in the register, a team member reads only the entries they own or are named in." «ليس للفريق كله: لا يقرأ عضو الفريق في السجل إلا البنود التي هو مسؤول عنها أو مذكور فيها.»
- **What is said before it is approved.** A card beside the draft names what its reader isn't told, such as a day of ours that the Schedule moved past the contract's, and what goes with it by default, such as a risk marked safe to share outside, with "Leave it out" beside it.
- **Approving.** Each flagged item is marked beside the sheet, and the report can't be approved until the project manager has said that it goes or left it out. The choice is recorded in the content's list of entries included on purpose, so the approval fingerprint covers it and `app.approve_outgoing` accepts it (`docs/architecture.md` section 4.1).
- **What has changed since it was approved.** Until an approved report is given, its page says which of its facts are no longer so, each with what the paper says and how it is now: "Integration complete: the paper says 30 April, and today it would say 6 May." Only the project's facts count, never the days that pass or anybody's words. "Take it over" opens the report again and brings it up to today in one step, and it is approved anew; "Keep 30 April" leaves the paper as it is, and nothing is said again until another fact changes.
- **Approving a report again while its link is out.** The dialog names the link before the press, by the company it was made for and the day it was made, with two answers side by side: "Shows this version from then on" and "Stops opening". Nothing is approved until one of them is given, also by a direct call (`linksOpen`); what is chosen happens in the same transaction as the approval. A report opened again says over its notes what its reader sees meanwhile, with "Stop the link" beside it (section 12.8).
- **Who reads it in the app.** When the project manager marks a report sent, they tick who in the app may read it (section 12.9). A role can be ticked only when the report holds nothing withheld from that role, apart from what was included on purpose for the report's own audience:
  - **the team** is refused while the report holds budget figures, register entries not marked safe to share outside, decisions, payments, change requests, or what the project manager needs from the sponsor;
  - **observers** are refused while it holds budget figures, register entries not marked safe to share outside, change requests, or what the project manager needs from the sponsor;
  - **the sponsor** reads everything a report can hold.

  A saved custom report the report holds counts for what its measures count: risks or issues as register entries not marked safe to share outside, decisions, payments, change requests, client requests and documents sent as change requests, and amounts as budget figures.

  **Budget figures** here are any amount of money the report holds: the budget block, a figure of the budget summary or a budget measure, a payment's amount, and the amounts the status's cost reasons name in a report for the sponsor (section 9.2). Change requests are the managers' (`docs/architecture.md` section 4.1), and reach the sponsor only in a report for them.

  A refused tick is greyed out with its reason, such as "Holds budget figures, which the team does not see." «يتضمن أرقام الميزانية، ولا يطّلع عليها الفريق.» or "Holds change requests, which the team does not see." «يتضمن طلبات التغيير، ولا يطّلع عليها الفريق.» `app.mark_outgoing_sent` refuses the same ticks, so a direct call fails as the screen does, and `reports.test.ts` proves it. Budget figures never reach the team or observers, even on purpose (`docs/prd.md` section 3.2).
- **The status in a report** is in the sponsor's words (section 12.3). The two cost reasons name their amounts only in a report for the sponsor, and only when whoever composes it reads the budget; a report for the team or a client keeps them in the words every other reader gets (section 9.2), with no amount in its content. A payment overdue is named by its day alone, as the sponsor reads it. So a report for the sponsor whose status names the costs or the budget is never shared with the team or observers, and a live view a team member opens names no amount.
- **Words for the audience.** Deputy is told the audience. For a client it writes about what we deliver and what we need from them; for the sponsor, about decisions and exposure; for the team, about the work. The figures stay the same.

### 12.6 Organisation templates

An organisation can upload its own report templates and branding (E16, `docs/prd.md` section 3.1). Owners and admins upload them in Organisation settings → Report templates (section 3); the organisation's project managers and co-managers pick one on the export sheet.

**Accepted:** Word (`.docx`) and PowerPoint (`.pptx`, `.potx`), checked by their content, not their name. A `.potx` is filled into a `.pptx`.

**Refused, with the reason shown:**
- a PDF: "PDF templates cannot be filled reliably. Upload the Word or PowerPoint file the PDF was made from. PDFs are then printed in Almodeer's own layout, with your logo, your template's colours and its header and footer." «لا يمكن تعبئة قوالب PDF بصورة موثوقة. ارفع ملف Word أو PowerPoint الذي صُنع منه. وتُطبع ملفات PDF عندئذٍ بالتنسيق المعتمد في التطبيق، مع شعار مؤسستك وألوان قالبك وترويسته وتذييله.»
- a file with macros, an encrypted file, or a file over 10 MB;
- a file with no named field, or with a name not in the list below. The refusal lists each unknown name: "{{project.margin}} is not a field Almodeer fills.";
- a list, table or chart field that is not alone in its paragraph or text box, with the page or slide where it sits.

**The organisation's logo** is uploaded in the same sheet: PNG or JPEG, checked by content, at most 1 MB, and between 64 and 2,000 pixels on its longer side. It is stored like every other file, in S3-compatible storage in me-central-1 (`docs/architecture.md` section 2), with its key, SHA-256 and type on the organisation's row. Only owners and admins change it; the organisation's members read it. It fills `{{org.logo}}` and stands at the head of every paper that leaves, beside the organisation's name: Almodeer's own layouts in every format, the live link page, and the sheet the manager reads and approves, so that what is approved is what is sent (`apps/server/src/delivery/letterhead.ts` gives it to all of them). A draft shows the logo as it is now; approving writes it into the content. A new logo leaves approved reports unchanged: an approved report's content names the logo file it used, and replaced logo files are kept, so an export of it uses the same logo.

**Named fields.** A field is its name in double braces, typed as text anywhere in the template, and it is found even when its characters carry different formatting. A name ending in `.en` or `.ar` fills in that language only; a template that holds both is offered for "both side by side", and any other for one language.

| Field | Fills with |
|---|---|
| `{{org.name}}`, `{{org.logo}}` | The organisation's name; its logo |
| `{{project.name}}`, `{{project.code}}`, `{{project.client}}`, `{{project.manager}}`, `{{project.sponsor}}` | The project's name, code, client party, project manager and sponsor |
| `{{report.title}}`, `{{report.kind}}`, `{{report.period}}`, `{{report.date}}`, `{{report.audience}}`, `{{report.prepared_by}}`, `{{report.approved_by}}`, `{{report.approved_on}}` | The report's own details |
| `{{status.word}}`, `{{status.since}}`, `{{status.sentence}}`, `{{status.updated}}`, `{{status.note}}` | The status, its day, its sentence with the likely finish, its time, the project manager's note |
| `{{forecast.likely}}`, `{{forecast.earliest}}`, `{{forecast.contract_date}}`, `{{forecast.method}}` | The finish forecast's dates and its method text |
| `{{budget.total}}`, `{{budget.spent}}`, `{{budget.work_done}}`, `{{budget.forecast}}`, `{{budget.as_budgeted}}`, `{{budget.costs_to}}` | The budget figures of section 7 |
| `{{milestone.name}}`, `{{milestone.deliverables}}`, `{{milestone.baseline_date}}`, `{{milestone.contract_date}}`, `{{milestone.source}}`, `{{milestone.done_on}}`, `{{milestone.acceptance}}`, `{{milestone.payment}}` | The milestone report's own details (section 12.2) |
| `{{summary}}` | The report's summary |
| `{{points}}` | Its points, as a list |
| `{{milestones.done}}`, `{{milestones.next}}`, `{{milestones.expected}}`, `{{work.done}}`, `{{work.next}}`, `{{risks.top}}`, `{{issues.open}}`, `{{decisions}}`, `{{changes}}`, `{{we_owe}}`, `{{you_owe}}`, `{{deliveries}}`, `{{acceptances}}`, `{{payments}}`, `{{final_payments}}`, `{{coming_up}}`, `{{needs_from_sponsor}}`, `{{changed_since}}`, `{{follow_ups}}`, `{{handover}}`, `{{still_open}}`, `{{lessons}}`, `{{benefits}}`, `{{custom}}` | The block of that name, as a table or list; `{{custom}}` is each saved custom report the report holds, as a table |
| `{{chart.forecast}}`, `{{chart.budget}}`, `{{chart.milestones}}`, `{{chart.risk_map}}`, `{{chart.lifecycle}}`, `{{chart.work}}` | That visual, as a picture |

- **A field whose block the audience leaves out** is removed with its paragraph in Word, or its text box in PowerPoint. A slide whose fields are all left out is dropped. No braces are ever left in a file.
- A table too long for its slide continues on a copy of the same slide, titled "(continued)" «(تتمة)».
- **Branding** is the template's own: its fonts, colours, headers and footers. Charts keep the product's colour roles (`docs/design-system.md` section 14.2), so red always means late or over.
- **Replacing or removing a template** stops it being offered, and whatever is scheduled or drafted with it moves in the same moment: the rows of the communication plan and the draft reports have the one that took its place, or Almodeer's own layout when it was removed. The export sheet of such a draft starts from the one in its place. A report approved or sent keeps the template it was approved with; reopened, it has the one in its place now.
- Without an organisation template, Almodeer's own plain templates are used. They hold the same fields, and show the organisation's logo when one is uploaded.
- **Minutes templates, from step 3e.** The same sheet takes Word templates used for minutes, with the same checks and refusals. For those templates the fields Almodeer fills are the minutes fields of `docs/meetings-and-minutes.md` section 12.6 (`{{meeting.…}}` and `{{minutes.…}}`), with `{{org.…}}` and `{{project.name}}`, `{{project.code}}` and `{{project.client}}` from the table above; a report field in a minutes template, or a minutes field in a report template, is refused as unknown.

### 12.7 Formats

PDF, Word and PowerPoint, in Arabic, English or both side by side, as the additions ask; the live link is the fourth format (section 12.8). How each uses an organisation template follows E16.

- **Whoever it was given to takes its PDF from its page,** in the language they read it in: the same file that its live link gives, so a client who signs in has no less than one who only has the link. Nobody else can ask for it (`reportDelivery.givenLink`).
- **One arrangement for all of them (31 December 2026).** A report's paper is composed once, in code, from its blocks: what it opens with, its parts in order, its dates in one column in the order of time, with a line across at the report's own day, and what is said in passing (`ReportPaper` in `packages/domain/src/reportPaper.ts`, `apps/server/src/reports/onPaper.ts`). The page in the app and the live link (`apps/app/src/reports/paper`), PDF, Word and slides (`apps/server/src/exports/paper`) are drawn from it, so none of them can say something the others don't; outside the app it carries neither a record's id nor what a figure opens (`outsidePaper`). It is stored with what is approved; a report approved before there was one keeps every word it was approved with, on the same sheet. The sponsor's page is one page in PDF and in Word: what gives way to that, and in which order, is decided in `apps/server/src/reports/measure.ts`, and what is left out is counted on the page. A day that the app worked out is called the earliest in every one of them; "expected" is said only of a day its owner gave. A decision asked of the sponsor says the day it was asked, once it was: "asked 9 March" «منذ 9 مارس».
- **PDF** is printed by the headless Chromium already used for plans, which shapes Arabic correctly. It is tagged, with real headings and with tables whose heads belong to their columns, and it carries the letters it uses, of Inter and IBM Plex Sans Arabic. When an organisation template is chosen, the PDF carries that template's branding:
  - the organisation's logo;
  - the template's accent colour, read from its theme, for headings when it reaches 4.5:1 against white, and otherwise for rules only;
  - the plain text of a Word template's first header and footer, with its named fields filled.

  The fonts are the two Almodeer ships, because a PDF embeds only those. The download panel says so when a template is chosen: "The PDF keeps Almodeer's own layout, with your logo and this one's colours, header and footer. The Word file uses all of it." «يبقى ملف PDF بتصميم التطبيق، مع شعار المؤسسة وألوان هذا التصميم وترويسته وتذييله. ويُستخدم التصميم كاملًا في ملف Word.» This is E16 as changed on 7 December 2026: E16 first said PDFs are produced from the filled Word layout, and converting a Word file to PDF needs a document-rendering engine that is not in the stack (section 19.3).
- **Word** with no organisation template is the same sheet, written with the `docx` library: real heading styles, each before its table and none in it, so that Word lists the parts, and with both languages side by side on one line over the two; a head, a name and a description of its columns for every table, the head repeated on each page; and the letters embedded. A program's own lines are a little higher than the browser's, so the one page is measured for Word by itself.
- **PowerPoint** with no organisation template is written by our own code over the package's XML, using `fflate` as the Excel writer in `packages/documents` does, so no new library is needed. What the paper opens with stands large on the first slide, and its parts follow in the paper's own order, as many to a slide as it holds; the line of dates has a slide of its own. Slides are called no page: the sponsor's are "For {name}, sponsor" «إلى {name}، الراعي», where the paper is "One page for {name}, sponsor". A slide with three things to say or fewer, each row, what stands under it and how many more there are counted, says them twice as large, a step less where a name would take a third line or the rest no room, and starts them where the first slide's headline starts. A part too long for one goes on, between two rows and under its heads again, on a slide titled "(continued)" «(تتمة)». Every slide has a title, which PowerPoint lists it by. Its letters are Arial, which every program that opens slides has in both alphabets, because there is no sure way to send letters with a file of slides. An Arabic table's columns stand in the file as they are seen, from the left, because only PowerPoint itself turns a table round.
- **Word and PowerPoint templates** are filled by the same code (section 12.6).
- **Charts** go into Word and PowerPoint as SVG with a PNG fallback rendered by the same Chromium at twice the size, or as a PNG alone at three times the size where they hold Arabic, and into PDFs as SVG (`docs/design-system.md` section 14.6). Each picture's alternative text is the visual's text equivalent.
- **Direction.** Each paragraph and cell takes its direction from its own text, as the plan export does, so an English name in an Arabic report reads correctly.
- **Both side by side.** Word and PDF use A4 landscape in two columns, English on the left and Arabic on the right, row beside row, with one language's half of a part read through before the other's. A slide holds the two languages in two columns, each read through in turn. Each column's chart is drawn in its own language, with the drawing its width calls for (`docs/design-system.md` section 14.3).
- **Download links** are signed for five minutes and checked again when used, as in step 3a.
- **A paper that was given is the paper that was given (E184, 31 December 2026).** The first file made of an approval, in one format, one language and one template, is kept (`report_file`, migration 0210) and is given again from then on, byte for byte, whatever changed since: the organisation's name, that of whoever approved it, or the way the app sets a page. A client's PDF is one file, whether our manager downloads it or the client takes it from the link; for any other audience the link's PDF is a file of its own, because ours names who prepared it. Each is kept under the approval it was printed from: where the next version is approved while a link's PDF is being printed, whoever asked gets the one they asked for, and none of it is kept (migration 0212). The files of an approval that another one replaced leave storage, and so do a cancelled report's. What stands in a closure pack or in the copy of a project is the same kept file, and deleting the project takes the files with it. A report approved before the migration has its file kept from the next time it is downloaded.
- **The paper says that it replaces another.** A report that was opened and approved again says it under its period, on the page, the link and in every file: "Corrected on 10 March 2027. This version replaces the one of 3 March." «نسخة مصحّحة في 10 مارس 2027، تحلّ محل نسخة 3 مارس.» It says so only where somebody may have read the earlier one, because a file was made of it or a link opened on it, and only where it said something else. It doesn't list what changed: the manager writes that, if they wish, in the report's own words. In an organisation's template the sentence stands with `{{report.period}}`.

**Rejected:**
- Printing a PDF from the filled Word file. Converting a Word file to PDF needs a document-rendering engine, which is not in the stack, and `docs/research/` holds no comparison of one on Arabic shaping, licence and running inside our hosting. Building that layout ourselves would be a word processor. Section 19.3 records the change to E16.
- Accepting a template's fonts in the PDF. Fonts not shipped with Almodeer cannot be embedded, and a substitute would change the layout without saying so.

### 12.8 The live link

The fourth format (E15).
- **For readers outside the organisation:** the project manager makes a link for an approved or sent report, choosing when it expires: 1 to 90 days, 30 by default. The link carries a random token of 32 bytes, shown once and stored only as its SHA-256 (`report_link`), bound to the report's latest approval, for the company and the audience it was made for (E186). `app.report_by_link(token)` serves that approved version and nothing else, until the link expires or is stopped. The page says "Approved by {name} on {date}. This is the approved version, and it does not change." «الاعتماد: {name}، في {date}. هذه هي النسخة المعتمدة، ولا تتغير.» It needs no account and opens nothing else in the project. The project manager can revoke a link at any time.
- **The same link shows the newly approved paper (E186, 31 December 2026).** Until then a link served one approval, and opened nothing from the moment the report was opened again, though the client had been given a paper that was approved. Now:
  - while the report is open again, the link shows the version approved before, and never the draft;
  - once it is approved again, the link shows the new version, if its manager said so at that approval, and the paper itself says that it replaces the earlier one (section 12.7). An entry included on purpose the first time and left out of the second approval isn't in the link's answer either;
  - a link never opens a draft, a cancelled report, a report whose content no longer matches its approval, one for another company or audience, a link past its last day, or one that was stopped;
  - a link that already opened nothing when this came, because its report had been approved anew, stays shut.

  Links to a closure pack, and a change request or payment request that was sent, stay bound to the very paper: what was sent there is answered or signed.
- **A random token with an expiry.** E15 records the external link as an expiring link made from a random token stored only as its hash. Only the server can check a token against its stored hash, so nobody can make a valid link without the server, and the project manager can revoke one link at any time.
- **Recorded.** Making and revoking a link, and every open of it by a link holder, are recorded. `report_link` gains how many times it was opened and when first and last, written by `app.report_by_link`, and each event adds an audit row with ids only, never the reader's address; that of an opening says which approval it showed. The report's history shows "Link made by {name} on {date}, expires {date}; opened {n} times, last on {date}." «الرابط من إنشاء {name} في {date}، وينتهي في {date}؛ مرات الفتح: {n}، آخرها في {date}.» Before the first open it ends "not opened yet" «لم يُفتح بعد». A link made for a report that is approved but not yet marked sent still shows in history (section 12.10).
- **For signed-in readers inside the organisation** who may read the report, the managers, team members and the sponsor: "Live view" «العرض الحي» recomposes the same report from today's data, under the reader's own access, with the banner "Live: this is today's data, not what was sent on {date}." «عرض حي: هذه بيانات اليوم، لا ما أُرسل في {date}.» The live view shows the code's blocks only, because Deputy's words belong to the sent version. Observers read the frozen copy: a view recomposed under their access would hold almost nothing, because they read no Schedule, register or budget.
- **An expired, revoked or unknown token** shows "This link has expired or is no longer available. Ask {organisation} for a new one." «انتهت صلاحية هذا الرابط أو لم يعد متاحًا. اطلب رابطًا جديدًا من {organisation}.» and nothing else.
- Guests signed in to the app read reports sent to their party through Sent, frozen, as in step 3a, and as their files read (section 12.4). Only our organisation's members get the live view.

### 12.9 Prepared on schedule

Reports are prepared automatically on the dates the communication plan sets, and sent only after approval.
- **Scheduling a row.** "Schedule this row" (`docs/living-plans.md` section 9.1) also fills the report kind (a written report to the client becomes a client progress report; a steering committee row becomes a steering committee pack), the audience party, the languages and the template. The rule is confirmed as in step 3a.
- **The sweep.** The worker sweeps the report rules when it starts and then every 15 minutes:
  1. `app.report_rules_to_sweep()`, a definer function of the same kind as `app.claim_job`, returns ids only: each active report rule, its project and organisation, the manager who confirmed it, and the rule's version, for rules whose confirming manager still manages the project;
  2. for each rule, the worker opens a transaction as that manager, as a job does, and works out the rule's dates with `packages/domain`, exactly as the opening step does, against the project's own today, `todayIn(time_zone, ALMODEER_TODAY)`;
  3. for each date whose reminder has started and that has no report and no queued job yet, it queues one `prepare_report` job, with `run_after` set to now, `requested_by` set to that manager, and the rule's version and the date in its payload.

  Confirming or changing a rule runs steps 2 and 3 for that rule at once.
- **Preparing.** The job runs as that manager. It does nothing if the rule has stopped or its version is no longer the one in its payload. Otherwise it composes the report and queues `draft_report` when the project has Deputy on. The unique key on rule and date, which one that was put away doesn't hold, means each date is prepared once, whoever or whatever runs it, "Prepare it now" included.
- **Put away.** A day whose report was cancelled isn't prepared again by itself, and Reports doesn't say that it will be. "Prepare it now" makes another, which is that day's own again.
- **Given early.** A report marked sent before its day marks the day done, and the next day that is owed is the one after it. What happens between the two is the next report's to tell, since this one ended on the day its facts were of (section 12.2).
- **Why a sweep, not a job queued for a later date.** `app.claim_job` compares `run_after` with the database's clock, while each project's today follows its own time zone and, in tests and the demo, the pinned date. A job queued for a future day would never come due while the date is pinned, and once the real date passed the pinned one it would come due on the wrong day. The sweep compares dates in the project's own today and queues only work that is due now, so the queue's clock never decides a report's date. The worker already holds the pinned date (`apps/server/src/worker.ts`), and the server test of section 1, item 6, calls the sweep and drains the queue at each step.
- **Catch-up.** Preparing on open stays as the catch-up for a date the sweep could not reach. When the manager who confirmed a rule has left the project, the sweep skips the rule, and Today asks the project manager to confirm it again. A report that can't be prepared on opening keeps back nothing else that is prepared there: it is logged and tried again on the next opening (`docs/living-plans.md` section 5).
- **Approving and sending.** A prepared report is a draft under "Prepared for you" on Today and in Reports → Drafts. Nothing leaves until the project manager approves it, exports, copies or makes a link, sends it from their own mail, and marks it sent. Marking sent records the date, the recipients picked from the project's people and the stakeholder register, frozen as names and parties, and who in the app may read it: the party addressed, and the team, the sponsor or observers when ticked and allowed (section 12.5; `docs/living-plans.md` section 7). It also marks the rule's date done.
- **Whom it is proposed as given to.** Whoever holds most of that party's open work on the project. Where nobody holds any, the one who represents them, or the only person known there; for the sponsor's own reports, the sponsor. Where the records don't say, nobody is ticked, and a person says who has it. A closure pack follows the same rule (1 January 2027).
- **Late.** A report not marked sent by its date is late from the next day: red on the reports timeline, counted in the stakeholders ring and in readiness (section 17).
- **Made by hand.** A report that a manager makes answers the day a rule had set for one of its kind, for the same readers, when it covers that day. While it waits, it stands on that day, and nothing else is prepared for it. Marked sent, it marks each such day done, and a report that the rule had prepared for one of them still waits but is no longer late.
- **The demo's rules** are created in the journeys, as in `docs/living-plans.md` section 4.6: clause 6.2's written progress report every two weeks from Thursday 11 March 2027, a client progress report to Qamar Health Cluster; and B.3's steering committee report monthly from Wednesday 31 March 2027, a steering committee pack with Qamar Health Cluster as its audience party, because the committee includes the client's sponsor. Each carries the two rhythms notice.

### 12.10 History

Every sent report is kept as a frozen copy, with what was reported and to whom.
- **Reports → Sent** lists every sent outgoing document the reader may read, newest first: reports, and under "Other documents" step 3a's and 3b's payment requests and change requests. Each row shows the date sent, the kind, the audience or party, the recipients, and who marked it sent. Each opens its frozen copy, exactly as approved, with its live links and their opens (section 12.8).
- **Shared by link, not marked sent.** An approved report with a live link that was opened, but never marked sent, is listed too, marked "Shared by link, not marked sent" «شوركت برابط ولم تُسجَّل مرسَلة», so a disclosure by link is never missing from history. The managers see a reminder to mark it sent.
- **Filters:** party, month, kind and recipient.
- **A question in words** goes through the custom report parser (section 12.11) with the `documents_sent` measure. "What did we tell Qamar in March 2027?" becomes documents sent, to the party Qamar Health Cluster, in March 2027, listed with recipients, and the reports shared with that party by link that month. Without Deputy, the filters give the same answer.
- **Memory** finds sent reports: a report marked sent joins project memory, readable as the report is shared (`docs/spaces-and-registers.md` section 11).
- Readers see only what they may read: a client representative, the documents sent to their party.

### 12.11 Custom reports in words

The project manager asks in words, such as "show delays by vendor this quarter", and saves the result as a reusable report (E19).

**How it works.**
1. The words go to Deputy's `custom_report_query` task, or, with Deputy off, the person fills the same fields in a form.
2. The answer is a query description: up to three measures, up to two dimensions, up to five filters, a period and a sort, from the fixed catalogue in `packages/domain/src/reportCatalogue.ts`. A question that names no period is read for this year, which the description shows and the form can change; a period no calendar can place, such as "lately", is refused as a period with no date.
3. **Code validates it** against the catalogue: every name must exist; every measure must accept every dimension and every filter in the description, as the table below sets; a time dimension needs every measure to have a date; and a measure that needs a baseline is refused when none is saved.
4. The server runs it by putting together fixed, parameterised query parts for each measure, under the reader's own row-level security. It is never a free-form database query.
5. The result is a table and one chart from the shared set: bars over time for a time dimension, sorted bars for one other dimension, a table alone for two dimensions. Every figure opens the rows behind it. An empty result reads "Nothing to show for this period." «لا شيء يُعرض لهذه المدة.»
6. **Save** «احفظ» keeps the name, the words as typed, the description and the catalogue version (`saved_report`). Saved reports are listed under Reports → Custom. Everyone on our side of the project (managers, team members, sponsors) can open them, and each sees the result under their own access. Only the project manager and co-manager create and save them.

**Refused, with an explanation from code** under "This report cannot be made" «لا يمكن إعداد هذا التقرير», never in Deputy's words:

| Refusal | English | Arabic |
|---|---|---|
| Anything by person (principle 5 and E8) | Almodeer does not report on individual people. | لا يُعِدّ التطبيق تقارير عن أفراد بأعينهم. |
| Anything not held (hours, overtime, salaries, margins) | Almodeer holds no {thing}. | لا يحتفظ التطبيق بـ{thing}. |
| Free-text search | Use search to find words in the project. | استخدم البحث للعثور على كلمات في المشروع. |
| A period with no date | Say which period, such as "this quarter" or "March 2027". | حدّد المدة، مثل «هذا الربع» أو «مارس 2027». |
| A measure and a dimension or filter that do not go together | {measure} cannot be grouped by {dimension}. | لا يمكن تجميع {measure} حسب {dimension}. |
| Lateness with no baseline | No baseline is saved, so lateness cannot be measured. | لم يُحفظ خط الأساس، فلا يمكن قياس التأخّر. |

**The catalogue, version 1: measures**

| Measure | What it counts | Its date, for week, month, quarter and the period | Readers |
|---|---|---|---|
| `tasks` | Tasks that are not summaries | The task's finish on the Schedule | Those who read the Schedule |
| `tasks_overdue`, named "Late tasks" «المهام التي فات موعدها» (version 3) | Tasks past their due date and not done: the count the Schedule and every other page call late (`isLate` in `packages/domain/src/trouble.ts`). It needs no baseline | The due date | Same |
| `tasks_late`, named "Tasks that finish late" «المهام التي تنتهي بعد موعدها» | Tasks that finished after their due date or are expected to: the contract's deadline, the earlier while it gives two, else the finish in the saved baseline. A done task's finish is the day it was done, and one with no day recorded is not measured; an unfinished task's is its finish with unfinished work moved after today (section 6.1). It is wider than late, so its name says that they finish late, and a report that counts it adds what that holds: "What finishes late is what finished after its date, and what is expected to."; the key is the one saved reports and recorded answers hold. Needs a baseline | The due date | Same |
| `working_days_late`, named "Days late at the finish" «أيام التأخّر عند الإنجاز» | For the tasks of `tasks_late`, the calendar days from the due date to that finish, summed: the number the status and Health give. The key is the one saved reports hold | The due date | Same |
| `milestones_due` | Milestones with a contract deadline | The deadline | Same |
| `milestones_overdue`, named "Late milestones" «المعالم التي فات موعدها» (version 3) | Milestones past their due date and not done | The due date | Same |
| `milestones_missed`, named "Milestones that finish late" «المعالم التي تنتهي بعد موعدها» | Of `milestones_due`, the ones that finished after the deadline or are expected to, by the same finish as `tasks_late` | The deadline | Same |
| `work_done_days` | Days of work done: percent complete times duration | None | Same |
| `commitments` | Commitments | The due date | Those who read commitments |
| `commitments_overdue`, named "Late commitments" | Unfinished commitments past their due date | The due date | Same |
| `commitments_at_risk` | Unfinished commitments that are not late and have a reason to be at risk (`docs/commitments.md` section 4) | The due date | Not the sponsor |
| `risks_open` | Confirmed risks not closed | The day it was confirmed | As the risk register |
| `risks_attention` | Open risks that need attention | The day it was confirmed | Same |
| `risks_past_review` | Open risks past their review date | The review date | Same |
| `issues_open` | Confirmed issues not closed | The day it was confirmed | As the issue log |
| `decisions` | Decisions decided | The day it was decided | As the decision log |
| `decisions_overdue` | Open decisions past their "decide by" date | The "decide by" date | Same |
| `change_requests` | Change requests | The day it was created | Managers |
| `client_requests` | Client requests checked by the scope guard | The day it was received | Managers |
| `deliveries` | Deliveries recorded | The day it was delivered | Managers |
| `amount_requested` | Payment requests sent, in SAR | The day it was sent | Managers |
| `amount_paid` | Payment requests marked paid, in SAR | The day it was paid | Managers |
| `amount_overdue` | Payment requests sent, unpaid and past their due date, in SAR | The due date | Managers |
| `budget` | Budget lines, in SAR | None | Managers; the sponsor reads the total only, with no dimension |
| `spent` | Costs entered, in SAR | The cost date | Same |
| `work_done_value` | Work done by the budget, in SAR | None | Same |
| `documents_sent` | Outgoing documents marked sent, listed with recipients, and reports shared by link (section 12.10) | The day it was sent, or first opened by link | As each document is shared |

**Dimensions**

| Dimension | Groups by |
|---|---|
| `week`, `month`, `quarter` | The measure's date, as the table above gives it |
| `party` | For tasks and commitments, the party of each owner: a task with owners from two parties counts once for each, and our organisation counts as one party. For milestones, the party it is owed to, or our organisation when owed to none. For deliveries and documents, the party they went to |
| `phase` | The top-level summary task a task sits under |
| `budget_line` | The budget line |
| `state` | The item's state, with the values of its own state field (`docs/architecture.md` sections 3.6.1 to 3.8) |
| `attention` | Needs attention or not, as step 3b defines it |
| `document_kind` | The kind of outgoing document, and for a report its report kind |

**Filters.** Every dimension except the three time ones is also a filter, with the values it groups by, on the measures that accept it. `party_kind` (our organisation, client, vendor) is a filter on every measure that accepts `party`. The period filters by the measure's date.

**Which measure accepts which dimension and filter.** "Yes" means accepted; "–" means refused with the explanation above.

| Measure | Time | `party`, `party_kind` | `phase` | `budget_line` | `state` | `attention` | `document_kind` |
|---|---|---|---|---|---|---|---|
| `tasks` | Yes | Yes | Yes | – | Yes | – | – |
| `tasks_overdue`, `tasks_late`, `working_days_late` | Yes | Yes | Yes | – | Yes | – | – |
| `milestones_due`, `milestones_overdue`, `milestones_missed` | Yes | Yes | Yes | – | Yes | – | – |
| `work_done_days` | – | Yes | Yes | – | – | – | – |
| `commitments` | Yes | Yes | Yes | – | Yes | – | – |
| `commitments_overdue`, `commitments_at_risk` | Yes | Yes | Yes | – | – | – | – |
| `risks_open`, `issues_open` | Yes | – | – | – | – | Yes | – |
| `risks_attention`, `risks_past_review` | Yes | – | – | – | – | – | – |
| `decisions`, `decisions_overdue` | Yes | – | – | – | – | – | – |
| `change_requests`, `client_requests` | Yes | – | – | – | Yes | – | – |
| `deliveries` | Yes | Yes | – | – | Yes | – | – |
| `amount_requested`, `amount_paid`, `amount_overdue` | Yes | – | – | – | – | – | – |
| `budget`, `work_done_value` | – | – | – | Yes | – | – | – |
| `spent` | Yes | – | – | Yes | – | – | – |
| `documents_sent` | Yes | Yes | – | – | – | – | Yes |

**Periods:** this or last week, month, quarter or year; a named month, quarter or year ("March 2027", "Q1 2027"); or from and to dates in the form. A named month or year counts only when it is written in the request.

**On the demo:** "show delays by vendor this quarter" becomes `tasks_late` and `working_days_late` by `party`, filtered by `party_kind` vendor, for Q1 2027. No task a vendor owns is due in that quarter, so it reads "Nothing to show for this period." Asked for this year, it reads "Bayan Hosting: 1 task finishes late, by 17 days.": Production environment ready, due 13 May 2027 (Annex B, B.5), expected 30 May 2027. Layla saves "Open risks by attention" (`risks_open` by `attention`). Yousef opens it and sees only the risks they own or are named in: "The production environment is late because hosting is not approved." is counted, and "Scope disputes because Annex A is missing." is not. "Open risks by party" is refused: "Open risks cannot be grouped by party." "Show each person's overtime" is refused: "Almodeer does not report on individual people, and holds no overtime."

## 13. Since you last looked

UX-39 merges here: what changed since each person's last visit, for the sponsor and for everyone else.

- **Where:** a calm block on Today beside "Coming up", so the two read as one list; block 6 of the sponsor's home; and, under a visual's title, a line saying what moved since the reader last opened that space (`docs/design-system.md` section 14.5).
- **What it lists:** only what concerns this person and only what they may read. The server composes it under their own access (`docs/architecture.md` section 4.1).

**The lines, and where each comes from:**

| Line | Source | Who gets it |
|---|---|---|
| A comment on a task they own or manage; a reply to a comment of theirs | `task_comment`; `comment` | Managers; team members, on their own tasks; the sponsor, for replies to their comments |
| What its owner says now of a commitment they wait on, in the word given: sure, likely, at risk or that it will miss its date. An answer given since takes the place of the one before | `commitment_checkin` | Managers and team members; never the sponsor |
| A task's dates, duration, links or deadline changed, with who changed it; a milestone marked done | The plan's audit rows, through `app.changes_since` (below) | Managers: every task. Team members: their tasks and those they wait on. The sponsor: milestones done and contract deadlines changed. Client and vendor representatives: their side's commitments whose date changed |
| Their own work has other days because other work was given new ones, or a link between tasks was changed: "Prepare the training materials now starts on 26 July, because User acceptance testing moved." (E183) | `task_move`, through `app.my_moves`; the day itself from the plan | Our own people who do the work: team members and managers. Never the sponsor, a client or a vendor |
| An item newly overdue | Due dates: due after the day of the last look and before today, and not done | Managers; team members, their own items; the sponsor, milestones only |
| The baseline saved again | `plan_baseline` | Managers; the sponsor |
| The status changed, or the likely finish moved | `status_snapshot` | Everyone who reads the status; the organisation's leaders without a project role read the status word only |
| The project manager's note | `status_note` | Those who read the note (section 9.7) |
| A risk added or closed, or its likelihood or impact changed | The register's audit rows, through `app.changes_since` | Managers; the sponsor; team members, for risks they own or are named in |
| A question addressed to them | `decision` (addressed to, raised on) | The sponsor, for questions to them |
| A decision made, the sponsor's answers among them: what was decided, by whom and why | `decision` (chosen option, reason, decided by and at) | Whoever may read the decision, by the table's own rule: the managers every one; team members and the sponsor those that name them; no one else |
| A report prepared | `outgoing` drafts | Managers |
| A document or report sent or shared to them | `outgoing`, through `app.shared_outgoing` | Each reader, as it is shared with them |
| Costs entered or budget lines changed, as totals | The budget's audit rows, summed through `app.changes_since` | Managers; the sponsor |
| A delivery waiting for their answer | `app.my_party_acceptances` (step 3a) | Client representatives |

- **`app.changes_since(project, since)`** is a definer function over the audit trail, the same kind as `app.task_history` (`packages/db/migrations/0004_plan.sql`). It returns ids, field names, dates and, where the subject's own history already shows it, the name of who made the change. It returns a line only when the reader may read its subject under that subject's own rule: a task as `app.task_history` admits, and for a guest only their side's commitments; a register entry under the register's policy; budget changes only as totals, and only to readers of `app.budget_summary`. So it returns nothing the same reader's history views do not already show. Nothing else in the feature reads `audit_event`.
- **Work that moved (E183).** When a manager gives work new days in the Schedule or in a task, shifts several tasks, moves unfinished work to after today, or makes, changes or takes away a link, `app.keep_moves` keeps the days that the work after it had, only of work that somebody of ours does who can read it here. The list reads the plan as it is and compares: **one line for all of a person's work that moved**, with the day each piece has now, and nothing of work that was put back. It says when the work starts, when it is due where it is under way, or a milestone's day, and nothing of a day that has gone. Each piece has a sentence of its own; of more than three, three are named and the rest counted. A day of this year is said without the year. One piece opens its task, and several the reader's own tasks. The task that moved them is named, unless several did or a link; who moved it never is. A team member who waits for that task isn't told of its days as well. What is kept goes after thirty days, as far back as the list goes. A link that is made, changed or taken away by itself, on a page or from a conversation, goes through one place that compares the plan before and after it (`relinking`, `apps/server/src/plan/movedWith.ts`). Days that move by a holiday, an import or a What if that is applied aren't told.
- The sponsor's lines never include another person's check-in, a people prompt, workload by person or the private review. Their reading rules already keep these out, and the server composes the lines under those rules.
- **Each line** says what changed, who changed it where the record names its author, and when. It opens its item. An item newly overdue says the day it became late, "Late since 8 March 2027"; the reader's own that earlier work holds up says "It cannot start until earlier work is done" in its place.

**When a line clears.**
- `last_seen` holds, per person, project and space, `seen_at` and the ids of the lines opened since. The list's window is the newest 200 lines newer than `seen_at`, opened or not; the list holds those of them not among the opened ids, newest first.
- Opening a line adds its id, and the line leaves the list. The window keeps its place, so opening a line never lets an earlier one in.
- `seen_at` moves only when every line of the window is opened: when the person opens the last line, or taps "Mark all as seen" «اطّلعتُ على الكل». It then moves to the time of the window's newest line, not to the time of the visit, so a change made during the visit still shows next time, and the opened ids are emptied. A visit alone never clears a line.
- **Bounds.** The list goes back at most 30 days; older lines drop off, with "Older changes are not listed." «التغييرات الأقدم لا تظهر هنا.» at its end. It holds at most 200 lines, newest first. Beyond that it says "{n} earlier changes are not listed, and clear with the rest." «تغييرات أقدم لا تظهر هنا: {n}. وتُمحى مع الباقي.»: those lines are older than every line of the window, so once the window is cleared, `seen_at` has passed them too. Only the window's ids are kept as opened, so they never pass 200, and every line the list shows can be opened or marked seen until it is empty.
- Only its owner reads or writes `last_seen`.
- **Calm:** no count of activity per person, no badge on the block and no colour. A long list shows the newest 10, then "Show more".
- **The first visit** reads "Nothing yet. From now on, this lists what changes between your visits." «لا شيء بعد. من الآن فصاعدًا تظهر هنا التغييرات بين زياراتك.» and creates the person's `last_seen` row with `seen_at` set to that moment.
- **Nothing new** since the last visit reads "Nothing has changed since your last visit." «لم يتغيّر شيء منذ زيارتك الأخيرة.»

## 14. What Deputy does

This step adds one Deputy task and widens `draft_report` from `docs/living-plans.md` section 12.

| Task | Input | Output | Checked by code | Without Deputy |
|---|---|---|---|---|
| `draft_report` | The report's lines E…, in the language being written, with flagged items left out unless the project manager included them; the report kind, audience, period and language | `ReportWordsOutput`: a summary and up to four points, each citing E lines; for a steering committee pack, one line per slide, each citing E lines | References exist. Every number and date appears in the lines cited, after Eastern Arabic digits and Arabic month names are normalised. "Accepted", "late", "on track", "at risk" and "off track" only when a cited line says so. No first person, no signature, never as the project manager. No judging words. A part that fails is dropped. For "both", each language is a separate run, checked on its own | The code's blocks; the managers add a summary |
| `custom_report_query` | The request, fenced as data; the catalogue's names in both languages, with the table of which measure accepts which dimension and filter; the project's parties and phases by id; today's date | `ReportQueryOutput`: a query description (section 12.11), or a refusal with its kind (`person`, `not_held`, `free_text`, `no_period`) and the words of the request it refers to | The description validates against the catalogue. A named month or year appears in the request. The quoted words appear in the request. The explanation shown comes from code, not from the answer | The form with the same fields |

**Common to both:**
- The output schemas are named as `docs/architecture.md` section 5.5 settles them, in `packages/ai`, validated with Zod.
- Answers have no number or date fields of their own. Numbers and dates come from code.
- Each runs as a job, as the person who asked, and records usage and outcome only, never the text sent or received. `draft_report` runs as the manager who confirmed the rule when a `prepare_report` job asks for it.
- What a manager writes is never replaced by a run asked for before it. `draft_report` keeps how each language's words stood when it was asked for, and leaves alone those changed since, as a closure pack's letter does (`docs/closure-and-portfolio.md`). A language of which no part could be kept keeps the words it had; where that is so and nothing else was written, the run counts as failed (`nothing_kept`). While Deputy is at work a manager can still write the words, or approve the report as it reads (`docs/architecture.md` section 4.2).
- Each writes its row to What Deputy did (`docs/living-plans.md` section 12.1): "Drafted the words of a report" «صاغ نص تقرير», "Turned a question into a custom report" «حوّل سؤالًا إلى تقرير مخصّص», with the checked answer as shown and citations as ids.
- In end-to-end tests the answers come from hand-written fixtures, labelled as such wherever they appear.
- Deputy never writes the project manager's note, never answers for the sponsor, and never decides what goes to which audience.

## 15. Who sees what

This follows `docs/prd.md` section 3.2 and `docs/architecture.md` section 4.1.

| | Project manager | Co-manager | Team member | Sponsor | Client representative | Vendor representative | Observer | Owner, admin, portfolio lead without a project role |
|---|---|---|---|---|---|---|---|---|
| Status, "since", "updated", reasons, the rule | All, with the names behind confidence | All, same | Read, in the sponsor's words | Read, in the sponsor's words | Only inside an approved report sent to them | Same | Read, in the sponsor's words | The status only: word, "since" and "updated" |
| The project manager's note | Writes | Reads | Reads | Reads | Only inside an approved report | Same | Reads | – |
| The Today warning | Yes | Yes | – | – | – | – | – | – |
| Health rings | All | All | – | – | – | – | – | – |
| The project's confidence trend (E39) | All | All | – | – | – | – | – | – |
| Finish forecast | All | All | Read, as the visual of their Report home | In the status sentence, on their home | Only inside an approved report | Same | In the status sentence, on their Report home | – |
| Budget against work done, forecast to completion | All | All | Never | Totals | Never | Never | Never | Never |
| Lifecycle path, readiness, closure work | All | All | As step 3b | As step 3b | The track only | The track only | As step 3b | As step 3b |
| The sponsor's home | Preview, from Report | Preview, from Report | – | Their own | – | – | – | – |
| Decisions addressed to the sponsor | Asks | Prepares | – | Answers those addressed to them | – | – | – | – |
| Comments | Read and reply | Read and reply | On subjects they read | Write and read, on subjects they read | Never | Never | Never | Never |
| Report drafts | All; approves, sends, makes links | Drafts and edits | Never | Never | Never | Never | Never | Never |
| Sent reports and history | All | All | Shared with the team | Shared with them | Sent to their party | Sent to their party | Shared with observers | Never |
| Live view | Yes | Yes | Reports they may read | Reports they may read | No: the frozen copy | No: the frozen copy | No: the frozen copy | – |
| Report templates and the logo | Pick at export | Pick at export | – | – | – | – | – | Owners and admins upload, in Organisation settings |
| Custom reports | Create, save, run | Create, save, run | Run, under their access | Run, under their access | – | – | – | – |
| Since you last looked | Their own | Their own | Their own | Their own | Their own | Their own | Their own | Their own, status changes only |
| What Deputy did | All | All | Their own | Their own | – | – | – | – |

All of this is enforced by row-level security and tested for every role.
- Of the live status, the organisation's leaders without a project role see its word and stone, "Since" and "Last changed" only, as `docs/prd.md` section 3.2 says ("Status only"); on Report → Stages they read the lifecycle track and readiness, as step 3b sets (`docs/spaces-and-registers.md` section 3.6), and in Plan the project's details, with the contract date, and its team list, as everyone who can see the project does (`docs/prd.md` section 3.2). The rings, which count partly from managers-only data, stay with the managers; the portfolio's counts and health come in Phase 5, as step 3b says.
- Observers read the status in the sponsor's words, with the note and the likely finish in its sentence on their Report home (section 4.1), and the reports the project manager shares with observers when marking them sent, as section 12.5 allows. Like the leaders, they also read the project's details and its team list, and the lifecycle track and readiness; an observer who is an organisation guest reads neither the status nor readiness (`docs/prd.md` sections 3.1 and 3.2).

## 16. Privacy

- **The sponsor never reads anyone else's confidence** (E32). From step 3b, `commitment_checkin`'s read policy leaves out the sponsor, except for check-ins on commitments they own themselves, and the sponsor reads no one else's confidence, no people prompt and nothing of the private review, as `docs/architecture.md` section 4.1 sets. Step 3b enforces this in row-level security and tests it (`docs/spaces-and-registers.md` section 1.2, item 10); this step changes nothing in that policy and tests it again for the sponsor's home. About commitments, the sponsor sees dated reasons only: overdue, lands late on the Schedule, or behind on its dated progress, never a mark from an owner's check-in. The status reaches them through `app.project_status`, which holds confidence only as counts across the project, and the budget through `app.budget_summary`, as totals. `people_prompt` and the private review stay readable by their owner only. `sponsor.test.ts` signs in as Omar, reads every table and calls every function the sponsor can reach, and fails if any result holds another person's check-in, a confidence level tied to a person, a people prompt, a private review, or any task, entry or person id under a confidence reason. It also checks that `app.project_status` gives Omar exactly what it gives Layla, apart from the reasons still building up, which only the managers receive (`docs/architecture.md` section 4.1).
- **One status, which no screen can change.** The app role cannot write `status_snapshot`. `app.record_status` only appends, and refuses a snapshot whose evidence fingerprint does not match the evidence now. The status itself is the server's guarantee, not the database's: the server always computes it with `status.ts` and no route accepts a status, a reason or a finish (section 9.5). `reports.test.ts` proves no role can write or change a snapshot directly, and that the note is the project manager's alone and append-only; `apps/server/test/status.test.ts` proves no route accepts a status.
- **Snapshots name no person.** Their reasons hold the rule's keys, counts and the ids of dates, tasks and payment requests, never a person or a confidence level. The confidence reason holds a count only, never the tasks behind it.
- **Reports.** Flagged items leave a report unless included on purpose, and the approval records that choice. A report can be shared in the app only with roles that may read everything in it, and budget figures never reach the team or observers. Quotes never sit in a report's content. Exports to a client carry no sources. Report history is append-only, and a sent report never changes.
- **Live links** store only the token's hash, serve only the frozen approved version while it matches its fingerprint, expire, and can be revoked. A link holder has no session and reaches nothing else. Their opens are counted with ids only, never their address.
- **Comments** are read only by our organisation's managers, team members and sponsors who can read the subject, never by a client or vendor representative, an observer or a link holder.
- **Costs and custom reports.** Costs carry no person: step 3b's lines and costs have no person column. The catalogue has no person dimension, so no custom report counts by person. Saved reports run under the reader's access, and results are not shared between readers.
- **"Since you last looked"** is composed under the reader's own access. It reads the audit trail only through `app.changes_since`, which returns no more than each subject's own history shows that reader. `last_seen` is its owner's alone.
- **Deputy** sees a report's lines without flagged items, unless the project manager included them. Its jobs log usage and outcome, never text.
- **Audit rows** hold ids only, and logs hold no report text.

## 17. Readiness

Readiness keeps `app.readiness_evidence`, counts only. This step makes one more key automatic, as `docs/spaces-and-registers.md` section 17 planned, with the definition of `docs/living-plans.md` section 14. Its report rules and their marks come from `app.report_rule_dates`, which gives everyone who sees readiness the same rules, marks and calendar, and nothing of the status evidence.

| Key | Stage | Ready when | Otherwise |
|---|---|---|---|
| Reports going out on schedule (`reportsOnTime`) | Executing | A report rule exists, every report due since its rule was confirmed has been sent, and the latest was sent by its date | How many are unsent, or the latest went late, or no rule yet |

- A report counts as late from the day after its date, whether or not it was prepared, so a missed week still shows.
- **Still marked by the manager:** commitments tracked, early warning, handover and lessons. Closure work on Stages shows the last two beside the two automatic closing keys (section 8).
- There is still no threshold Almodeer chose in readiness. The status rule's thresholds are not readiness.

## 18. Demo data and journeys

### 18.1 The seed

Step 3c's seed additions are fictional, written by us, and labelled as demo data in the seed's comments.

1. **Two decisions addressed to Omar Saleh**, asked by Layla Haddad on Tuesday 9 March 2027:
   - **Approve:** "Add a second developer to the integration with the hospital information system for eight weeks." Why: "The integration now needs 40 working days, against 35 in the baseline." (the seed's own estimates, `packages/db/seed/plan.ts`). Decide by Monday 15 March 2027.
   - **Escalate:** "Ask Qamar for the interface specification of the hospital information system." Why: "Section 5 of the solution design, the integration design, waits for it." (Yousef Karim's comment on Write the solution design document in the seed). Decide by Wednesday 24 March 2027.
2. **The first status snapshot, at 09:00 on Wednesday 10 March 2027**, Riyadh time, the pinned today. The seed runs the rule of section 9 (`packages/domain/src/status.ts`) on the seeded records at that moment, as the server would on the first read, and records the result through `app.record_status`, so its evidence fingerprint matches. It is the rule's own snapshot, not an invented history: At risk since Monday 8 March 2027, with the likely finish and the cost forecast first recorded as building up on 10 March (section 9.8). Every screen and journey shows "Last changed 10 March 2027, 09:00" until the status, the finish or the reasons change. No earlier snapshot is seeded. "Last changed" reads the project's day the snapshot was computed for and the time of day it was computed at, and the database orders snapshots by when they were computed, by the real clock. So the seed records the snapshot for 10 March 2027 at 09:00 Riyadh time on the latest real day not after the moment it runs, and a snapshot recorded later always comes after it (`apps/server/src/status/seed.ts`).
3. **Nothing else.** Step 3b's budget lines and costs give the budget figures (section 7.5). No note and no `last_seen` row is seeded. Report rules, reports, templates and the logo are created in the journeys.

### 18.2 Fixtures

All hand-written, and labelled as such.

- **`draft_report`** (`apps/e2e/fixtures/demo-reports.ts`). For the 11 March client progress report, in English: "Project kick-off was completed on 21 January 2027. Solution design accepted was due on 7 March 2027 and is not yet accepted.", with its Arabic counterpart, each citing the milestone lines. One answer for each report kind, and one Arabic point with a date not in its lines, which the check drops ("Kept 3, dropped 1").
- **`custom_report_query`** (same file): the requests of section 12.11 ("show delays by vendor this quarter", the same for this year, "Open risks by attention", "Open risks by party", "Show each person's overtime"), and "What did we tell Qamar in March 2027?" as `documents_sent` to Qamar Health Cluster in March 2027.
- **Templates and the logo** (`apps/e2e/fixtures/templates/`):
  - `sarab-logo.png`, a plain wordmark drawn by us, 600 by 200 pixels;
  - `sarab-report.docx`, using `{{org.logo}}`, `{{project.name}}`, `{{report.title}}`, `{{report.period}}`, `{{status.sentence}}`, `{{summary}}`, `{{milestones.next}}`, `{{risks.top}}` and `{{chart.forecast}}`, with one field typed in two formats, which must still be found, and a header reading "Sarab Systems: {{report.title}}";
  - `sarab-steering.pptx`, with a title slide (`{{project.name}}`, `{{report.date}}`) and slides for `{{chart.milestones}}`, `{{risks.top}}`, `{{decisions}}` and `{{budget.forecast}}`;
  - `sarab-report.pdf`, refused;
  - `sarab-unknown.docx`, holding `{{project.margin}}`, refused with that name.
- **Jabal Sahr clinics booking** (`apps/e2e/fixtures/second-project.ts`), a fictional second project for the sponsor journeys. No route creates a project in this phase, so its shell (the project, its parties, people and members) is written by the database's owner, as the seed writes the demo's, and its Schedule is made through the API as Layla would make it:
  - code JSB, for a fictional client, Jabal Sahr Clinics, from 1 February 2027 to 30 June 2027; Layla Haddad project manager, Omar Saleh sponsor; no baseline and no budget;
  - task "Load the clinic list", 10 days from Monday 1 March 2027 to Sunday 14 March 2027, 70% done, owner Layla;
  - milestone "Clinic list loaded", deadline Sunday 14 March 2027, source "Clause 3.2", owed to no party;
  - task "Open booking to patients", 20 days, after the milestone;
  - milestone "Booking live", deadline Wednesday 30 June 2027, source "Clause 3.4", the key date.

  On 10 March 2027 it is On track, and the rule foresees At risk from Monday 15 March 2027.
- **An empty project** (same file), with no Schedule, registers, budget or rules, for the too-little-data states.
- **The cost fixture** (`apps/server/test/fixtures/cost-hold.ts`), a fictional project created by `apps/server/test/status.test.ts` for the cost reason's 10 working days (section 1, item 15), so that no other reason applies:
  - code CHK, project "Cost hold fixture", no client party; Layla Haddad project manager, Omar Saleh sponsor; no baseline;
  - task "Build the booking pages", 60 days from Sunday 7 February 2027, 20% done, with no contract deadline;
  - milestone "Pages live" after it, deadline Thursday 30 December 2027, source "Clause 2.1", owed to no party, the key date;
  - one budget line of SAR 100,000.00 counting that task, and one cost of SAR 30,000.00 dated 28 February 2027.

  Work done is SAR 20,000.00, so SAR 1.00 of work has cost SAR 1.50, and the forecast at the rate so far is SAR 150,000.00, above the budget. The correction of item 15 changes the cost to SAR 20,000.00, which brings the forecast to SAR 100,000.00, within the budget. With no baseline, the earliest date stands in for the likely finish (section 9.2), and it falls well before the key date, so the cost reason is the only one that builds up.

### 18.3 Journeys and tests

End-to-end journeys are numbered C1 to C12, apart from step 3b's S and R journeys. Like step 3b's, they start after the reading fixture has run. Unless a journey says otherwise, no acceptance is recorded, so Solution design accepted is still late; journey J2 records Salma's acceptance, which clears that reason. They are in these files of `apps/e2e/tests/`, each run by the Playwright project named (`apps/e2e/playwright.config.ts`):

| File | Journeys | Project |
|---|---|---|
| `reports.spec.ts` | C1, C3, and the accessibility of Reports, a report and its approval dialog | `reports`, on a fresh database, before any acceptance |
| `report-files.spec.ts` | C2, C4, C5, and the accessibility of Organisation settings, the live link page and the export, live link and Mark as sent sheets | `reports`, after `reports.spec.ts`: C5 marks Solution design accepted done |
| `report-history.spec.ts` | C6 | `journeys`, after journey J2 has sent Payment request 1 |
| `custom-reports.spec.ts` | C7, with its screens' accessibility | `journeys`, before journey J2 |
| `sponsor.spec.ts` | C8 to C11, with their screens' accessibility | `sponsor`, on a fresh database |
| `since.spec.ts` | C12, with its screens' accessibility | `journeys`, last |

C2 and C4 read each downloaded file back with the server's own check (`apps/server/scripts/read-back-report.ts`, through `apps/server/src/exports/readBack.ts`). The moves of the clock no screen makes, a person's last look and a live link's age, are written through the database (`apps/e2e/tests/database-clock.ts`); everything else goes through the app's screens and routes.

| Journey | What it proves |
|---|---|
| C1, six reports | After step 3b's journey helpers confirm the registers, Layla creates each of the six reports. Each drafts with the fixture's words. They open three figures' sources: a milestone opens its task, the status opens its reasons, the budget opens the budget summary. Hana edits one figure, which shows "Edited by hand" with the computed value. The monthly report holds no rings, and the client progress report shows no expected date |
| C2, exports | Layla approves the client progress report and exports nine files: PDF, Word and PowerPoint, each in English, Arabic and both. A server check reads each back and finds every block's text, in the right direction, and no field left in braces |
| C3, audience | Hana adds "A late go-live triggers the delay penalty." to a client progress report. It is flagged. Layla's approval dialog lists it, and approving needs "Include these on purpose". "Scope disputes because Annex A is missing.", marked safe to share outside in journey R10, is not flagged. Layla approves the monthly report, which holds the budget, and marks it sent to Omar: the team and observer ticks are greyed out with "Holds budget figures, which the team does not see." and its observer counterpart, and a direct call to share it with the team is refused |
| C4, templates | Maha Qasim, the admin, opens Organisation settings from the account menu, with no project role, and uploads the logo and the Word and PowerPoint fixtures, which are checked and list their fields; the PDF and the unknown-field file are refused with their reasons. Layla exports the monthly report with the Word template and the steering committee pack, for its client audience, with the PowerPoint template. Every field the audience allows is filled; the `{{budget.forecast}}` slide, left out for the client, is dropped; no braces are left. The PDF of the monthly report carries the logo and the template's header text |
| C5, live link | Layla makes a 7-day link for the sent client progress report. A browser with no session opens it and sees the frozen version, and the report's history counts one open. Layla then marks a task done; the link still shows the frozen figure. With the clock moved 8 days, the link is refused. Hana, signed in, opens the live view and sees the new figure under the live banner |
| C6, history | The 11 March client progress report is sent on 10 March 2027 to Salma Rahman and Khalid Mansour, and a weekly status to the team. "What did we tell Qamar in March 2027?" lists the progress report with both recipients, and Payment request 1 under Other documents once step 3a's journey has sent it. The weekly status is not listed |
| C7, custom reports | Layla asks "show delays by vendor this quarter" and reads "Nothing to show for this period."; asked for this year, it shows Bayan Hosting, 1 task late by 25 working days, as a table and sorted bars. They save "Open risks by attention"; Yousef opens it and sees only the risks they own or are named in. "Open risks by party" and "Show each person's overtime" are refused with their explanations |
| C8, the sponsor's home | Layla first writes the note "Qamar has the solution design for review. We expect their acceptance next week." Omar, on a 390-wide phone, then sees the six blocks in order. Their status reads At risk since 8 March 2027, with "Last changed 10 March 2027, 09:00", the same as on Layla's Today and Report, and Layla's note beside it. "How this status is set" holds the same words as on Layla's screen. Block 4 reads "No risk confirmed yet." with its explanatory line. Omar approves the second developer and decides the escalation with "I will take this on", each with a one-line reason, and comments on the status. No edit control exists, and direct calls to change a task, a risk or a budget line are refused. Omar's Report holds Stages only and opens there, with no Reports sub-page, because nothing has been sent to them yet (section 3), and none of Omar's screens draws a ring. Layla's screens offer no control to change, hide or delay the status. Salma, signed in, reads no comment |
| C9, the warning | On Jabal Sahr clinics booking, Layla's Today reads "From Monday 15 March 2027, Omar Saleh will see At risk unless Clinic list loaded is done.", and it counts in their ring. Omar sees On track |
| C10, two projects | Omar's home lists Qamar patient portal (At risk) first and Jabal Sahr clinics booking (On track) second, though Jabal Sahr comes first by name |
| C11, Report and Health | Layla's Report reads "Omar Saleh sees At risk, since 8 March 2027.", with "Report · Management stage 1 of 4 · Starting up" in its eyebrow, which opens Stages. The rings give their reasons: the schedule ring as in section 5.4, except that our contract duties now have data from journey J1 and none is overdue. The forecast shows 26 September to 8 December 2027 against 31 August 2027, with its method. The budget shows SAR 3,908,653.85 against SAR 3,600,000.00. Stages marks Starting up. On the empty project, each says what is missing in words and draws nothing; Omar reads the forecast's missing-data line without an action in it. On Run → Commitments, Layla reads "Not enough check-ins yet to show a trend: 5 check-ins over 2 weeks.", records Dana Yassin's answer, still at risk, and the trend is drawn; Yousef's and Omar's Run → Commitments show no project trend, and neither is offered Health or sees a ring on Report's home |
| C12, since you last looked | Omar's first visit reads "Nothing yet." Layla then shares a weekly status with Omar, asks a new question of them, and writes a note. Omar's Report now offers Reports, holding that weekly status. Omar's next visit lists three lines; leaving and coming back still lists all three; opening one clears it, and "Mark all as seen" clears the rest. Yousef's Today shows Layla's new comment on their task, which clears when opened |

**Server and database tests:**
- `apps/server/test/reports.test.ts`: each of the six reports for each audience it allows, every figure with its source, the flags and the approval, Deputy's words checked, and the live view; `apps/server/test/report-files.test.ts`: C2 to C5 through the routes, on hand-written approved reports whose words and figures are known exactly; `apps/server/src/delivery/document.test.ts`: a report's frozen content as its files and live link page read it, each language holding only the points drafted in it.
- `apps/server/test/custom-reports.test.ts`: custom reports and the history question; `apps/server/test/since.test.ts`: "Since you last looked" for each role; `apps/server/test/sponsor-ask.test.ts`: asking the sponsor; `apps/server/test/sponsor-home.test.ts` and `sponsor-reads.test.ts`: no confidence of anyone else in anything the sponsor's pages read.
- `apps/server/test/reports-schedule.test.ts`: item 6 of section 1, with the sweep and the job queue run at each pinned date. It also checks that a rule whose confirming manager has left is skipped and shown on Today.
- `apps/server/test/status.test.ts`: on the seed, At risk since 8 March 2027, updated at 09:00 on 10 March 2027; the Off track warning from 17 March 2027; item 15 of section 1, with the status read as Layla and as Omar on each working day from 10 to 24 March 2027, the two always the same, on the seed and on the cost fixture with and without its correction; on the seed, Off track since 24 March 2027, and the cost reason applying the same day. Recording Salma's acceptance of Solution design accepted clears its reason at once. On Jabal Sahr, At risk since 15 March 2027, and the warning gone. Days missed are dated correctly when nobody opened the project in between. No route's input accepts a status, a reason or a finish. The trend's route answers Layla Haddad and Hana Aziz and refuses Yousef Karim, Omar Saleh, Salma Rahman and an observer; the rings' route answers Layla and Hana and refuses Omar, Yousef, Salma, Rami Aoun and an observer; and no report composed for any audience it allows, and no export of one in any format, holds a ring (section 1, items 16 and 17; `docs/architecture.md` section 4.1).
- `packages/schedule/src/catchUp.test.ts`: `moveUnfinishedWork` on the seed gives the dates of section 5.4; `apps/server/src/plan/catchUp.test.ts`: the UX-40 preview gives the same dates through it.
- `packages/domain/src/status.test.ts`, `forecast.test.ts`, `budgetForecast.test.ts`, `confidenceTrend.test.ts`, `rings.test.ts` and `reportCatalogue.test.ts`, and `packages/i18n/src/reportingWords.test.ts` for their words: every reason, holding and clearing, every too-little-data case, the demo's figures, the trend's points, and every accepted and refused pair of the catalogue.
- `packages/db/test/sponsor.test.ts` and `reports.test.ts`: section 16, including the refused sharing ticks, comments for Salma and an observer, and `app.changes_since` returning nothing a reader's history views do not show.

### 18.4 Checked at build time

The demo's figures in this note are worked out from the seed as it stands on the branches today, and from step 3b's seeded budget lines and costs as `docs/spaces-and-registers.md` section 18.1 designs them. Before the step 3c gate, once the branches are merged and step 3b's seed has landed, each is computed again with the code that ships, and this note, its journeys and its fixtures are corrected wherever a figure differs (section 1, item 18):
- the moved Schedule's dates of section 5.4, Go-live on 26 September 2027 among them;
- the forecast of section 6.4: 36.5 of 50 days of work, a pace of 0.73, 142 working days left, 195 needed and the likely finish of 8 December 2027; and the check on the method: a pace of 0.424, 335 working days and 21 June 2028;
- the budget figures of section 7.5: work done SAR 374,400.00, SAR 3,632,100.00 as budgeted, SAR 3,908,653.85 at the rate so far, and SAR 4,524,038.46 after journey R5;
- the rings' readings of section 5.4;
- the status, its reasons, the days they count from and the warning (sections 9.8 and 10; section 1, items 11 and 15);
- the custom report of section 12.11: Bayan Hosting, 1 task late by 25 working days;
- the confidence trend of section 1, item 16: 5 check-ins over 2 weeks, then the points 0, 0, 1 and 1;
- the cost fixture's amounts and Jabal Sahr's dates (section 18.2).

The tests of section 18.3 hold these figures, so one that no longer holds fails a test instead of passing unnoticed.

**Computed so far.** The domain code of this step computes these figures from the seed's own TypeScript, read without a database (`packages/domain/src/test/seedProject.ts`), and its tests pin them: the moved Schedule's dates; the forecast and the check on the method; the budget figures, R5's included; the schedule, finance, governance, scope, stakeholders and risk rings, and the resources ring's checks other than people over capacity; the status, its reasons, the days they count from and the warning, on the seed, on Jabal Sahr and on the cost fixture; the custom report's late task; and the trend. Each matches this note. The custom report's figure is checked again through the server's route on the seeded database (`apps/server/test/custom-reports.test.ts`), and still matches. Four still need the database, the server or the journeys: "Last changed 10 March 2027, 09:00", the seeded snapshot's time; the two decisions addressed to Omar Saleh, which the database track seeds; people over capacity, which the server's workload counts; and the rings once the journeys confirm the registers and contract rules (journey C11).

**Computed by the server and the journeys.** `apps/server/test/status.test.ts` reads these from the database through the server's routes, and each matches this note: "Last changed 10 March 2027, 09:00"; the seven rings of section 5.4 on 10 March 2027, with the five contract dates expected to be missed on the dates given there, and two people over capacity this week or next, which the server's workload counts; At risk since 8 March 2027, Off track from 24 March 2027 and the warning from 17 March 2027; Jabal Sahr On track on 10 March 2027 and At risk from 15 March 2027; the cost fixture with and without its correction; and the trend's points 0, 0, 1 and 1 once Dana Yassin's answer is recorded. `apps/server/test/sponsor-home.test.ts` finds the two decisions addressed to Omar Saleh on the sponsor's home. Journey C11 reads the rings once journey J1 has confirmed the contract rules: the schedule ring reads "4 need attention · 1 without data", our duties having data and none overdue, and the finish forecast, the method's pace of 0.73 and the budget's SAR 3,908,653.85 against SAR 3,600,000.00 are as above.

**Names.** "Jabal Sahr clinics booking", "Jabal Sahr Clinics" and "Cost hold fixture" are names written by us. Before their fixtures are committed, each is checked against public listings of companies and healthcare providers, and renamed if it matches a real organisation (section 1, item 19).

## 19. What is left out, and why

| Left out | Why |
|---|---|
| A finish date with its chance, and a later end to the range | Phase 4's simulation; this step has no measure of how much the pace varies (section 6.5) |
| "Buffer remaining before acceptance" as a check | Judging how much buffer is enough needs a threshold no source sets. The finish forecast shows the working days between the likely finish and the contract date, and the schedule ring counts the contract dates the Schedule expects to miss, which is buffer gone. Phase 4's chances deepen it |
| "Documents waiting for approval" as a governance check | Counted where its date matters, in the stakeholders and finance rings (section 5.2); a third count would show one draft twice |
| Penalty exposure in the finance ring | The amount depends on how clause 9.1 is read (a week or part of a week, and from which date) and on which milestone it applies to, which no confirmed fact settles |
| "Parties gone quiet" in the stakeholders ring | It needs a measure of silence, which is Phase 4's silence radar |
| Rings for the organisation's leaders, on the sponsor's home or What the sponsor sees, and in reports or exports | Some checks count managers-only data (E30; section 5.1). Leaders and the sponsor see the status, and the sponsor's home has the six blocks of section 11.1; the portfolio's health comes in Phase 5 |
| A management reserve | Step 3b's budget has none (section 7.5) |
| Sending reports by email, or sending on a schedule | Email is Phase 5 (owner decision 15). Reports are prepared on schedule and sent by the project manager |
| Reports addressed to a vendor | The report audiences are client, sponsor and team (`docs/architecture.md` section 3.9). A vendor receives documents through step 3a's other kinds |
| PDF templates | Decision E16 |
| A PDF in an organisation's own Word layout | Converting a Word file to PDF needs a document-rendering engine, which is not in the stack, and no research note compares one (E16, section 12.7). Revisited only with such a note |
| The client's sponsor seeing the live view | Decision E7: they get approved reports |
| Timesheets and costs by person | Decision E8 |
| A person dimension in custom reports | Principle 5 and E8 |
| Free-form database queries | Decision E19 |
| Scheduling custom reports | Saved reports run when opened; a schedule would need sending, which is Phase 5 |
| A status history before step 3c | It would be invented. The demo's first snapshot is the rule's own, at 09:00 on 10 March 2027 (sections 9.5 and 18.1) |
| Push notifications when the status changes | Notifications need the store apps; the Today warning covers the project manager |
| The sponsor editing anything | They approve, decide and comment, and never edit |
| Comments on milestones | `comment` covers the status, register entries, decisions and reports. The sponsor comments on a milestone through the status |
| The portfolio view | Phase 5. A sponsor's short list of their own projects is here |
| The closure pack | Phase 5. Closure work and the closure report are here |
| Answering or approving offline | Both need the server. The offline copy shows what was last read |

### 19.1 Honest limits, for `docs/status.md`

- The forecast's two dates rest on stated assumptions, not on chances. Things can go worse than the pace so far.
- The pace counts all work free to go ahead, critical or not.
- Work done is as honest as the progress the team records. Costs are entered up to the newest cost date, while work done runs to today.
- The forecast and cost reasons count from the first snapshot that recorded them; nothing before step 3c ships is known. On the demo that is the seeded snapshot of 09:00 on 10 March 2027.
- The status follows the records: a milestone marked done early, or a baseline saved again, moves it. Both reach the sponsor in "Since you last looked".
- The status is guaranteed by the server, not the database: the database proves a snapshot matches its evidence, but not which rule turned the evidence into a status (section 9.5).
- A PDF uses Almodeer's layout with the organisation's branding, never the organisation's own Word layout (section 12.7).
- The demo calendar holds no holidays, so the expected Eid al-Fitr period around 10 March 2027 counts as working days, as `docs/living-plans.md` section 16 notes.

### 19.2 What other documents need to match

Each of these carries the points of this note it touches:
- `docs/architecture.md` sections 3.9 and 4.1: the tables, functions and privacy rules this note follows;
- `docs/prd.md` section 2.2 (E16 as changed on 7 December 2026, E24 to E30, E32 and E39) and section 7 (step 3c's "Done when", which section 1 follows);
- `docs/status.md`: the decisions of section 19.3 and the honest limits of section 19.1;
- `docs/spaces-and-registers.md`: the project's confidence trend on Run → Commitments, left to this step; the eyebrow that links Report's home to Stages; and Report → Reports offered to the sponsor only once a report has been sent to them, so that on the seed the sponsor sees Stages only (section 3);
- `docs/design-system.md` section 14.4: block 2's heading «ما أُنجز من المعالم وما يليها», block 5's heading «ما يحتاجه منك مدير المشروع، {name}», block 5's dates, "Needed by {date}" and, once that date has passed, "Was needed by {date}" in red text, and the health rings drawn only for the managers, on Report → Health and Report's home;
- `docs/meetings-and-minutes.md`: the minutes template uploaded in Organisation settings → Report templates (section 12.6);
- the navigation mockup (`docs/design-review/additions/navigation/mockup.html`): block 2 of the sponsor's home headed «ما أُنجز من المعالم وما يليها», titled as section 11.1 words it, with «متأخر» and «متوقَّع بعد موعده» in that block; the forecast's card on Report's home titled as section 6.2 words it; and each row of block 5 captioned with what is asked and "Needed by {date}" «مطلوب بحلول {date}», as section 11.1 sets.

### 19.3 Engineering decisions, recorded in `docs/prd.md` section 2.2 and `docs/status.md`

Made by engineering under the owner's delegation of 6 December 2026, like those already in `docs/prd.md` section 2.2, and recorded there on 7 December 2026 under the numbers in the last column. The numbers are exactly those this note uses.

| Decision | What | Why | Recorded as |
|---|---|---|---|
| PDF output, a change to E16 | Word (`.docx`) and PowerPoint (`.pptx`, `.potx`) files use the organisation's uploaded template with its named fields. A PDF uses Almodeer's own layout, carrying the template's branding: its logo and colours, with the plain text of a Word template's header and footer (section 12.7). PDF templates are still not accepted. This replaces "PDFs are produced from the filled Word layout" | Converting a Word file to PDF needs a document-rendering engine, which is not in the stack | E16, changed on 7 December 2026 |
| Status rule, 5 working days | The confidence reason must hold 5 working days; any reason that had to hold stops counting once absent 5 working days; the Today warning looks 5 working days ahead | Matches step 3a's default reminder (`docs/living-plans.md` section 9.1), so the project manager gets the notice a contract date gets, and one week smooths a single answer | E24 |
| Status rule, 10 working days | The forecast and cost reasons must hold 10 working days | These figures move with every plan edit; two working weeks keep one edit from changing the sponsor's status, and still fall inside one monthly steering cycle | E24 |
| Status rule, the first status | "On track" must stand 10 working days with nothing building up before it is protected; until then a reason that builds up means "No status yet" | As long as the figures' own hold: whatever would have counted in that time has had the time to | E185 |
| Forecast, 20 working days and 5% | No pace is measured before 20 working days since the baseline's first task started and before the baseline has planned 5% of its work by today | A pace from fewer days, or from a sliver of the plan, is the ratio of a handful of tasks | E25 |
| Forecast, a pace of 0.2 | Below it no likely date is given, and the status rule counts the likely finish as after the contract date | The date would lie more than five times the plan away, too far to be useful, and it is certainly after the contract date | E25 |
| Cost forecast, 5% | No forecast at the rate so far until work done reaches 5% of the budget | The rate of the first few riyals of work says little about the rest | E26 |
| Report preparation by sweep | The worker sweeps report rules when it starts and then every 15 minutes, and queues only work due in each project's own today | Keeps the queue's clock from deciding a report's date, under real and pinned dates alike (section 12.9) | E27 |
| Live link, 1 to 90 days, 30 by default | The range of a link's life, chosen for each link | Long enough for a monthly cycle and a reminder; short enough that old links lapse | E28 |
| Since you last looked, 30 days and 200 lines | The bounds of the list | Keeps the list and its stored ids small, and says when it stops | E29 |
| The project's confidence trend, for the managers only | Drawn on Run → Commitments for the project manager and co-manager. Team members, client and vendor representatives, observers and the sponsor are not shown it (section 5.5) | The additions put the trend in Run, which other roles open. Team members may read every check-in, so the reason is not secrecy: shown to everyone, a few honest answers would become a falling line the whole team watches, each rise traceable in a small team to whoever said at risk, which principle 5 guards against; a team member sees the trend of each commitment instead. Client and vendor representatives read only their own party's check-ins and observers none, so a count over the whole project would tell them about check-ins they may not read. The sponsor reads no one else's check-in (E32) | E39 |
