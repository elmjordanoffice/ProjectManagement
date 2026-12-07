# Almodeer: product requirements

Version 1, 5 December 2026. Owner decisions are recorded in section 2; anything decided by engineering is marked as such and listed in `docs/status.md`.

## 1. The product in one paragraph

Almodeer is the one tool a project manager needs from the day they are handed a contract to the day the project closes. The unit of work is a **promise**: who owes what to whom, by when, how confident they are, and where it came from. The PM uploads the contract; Almodeer reads it, points at the exact clause behind every fact, asks only what it cannot know, and drafts the plan set, then challenges that plan like a second opinion. A discreet assistant called **Deputy** prepares drafts, watches promises and deadlines, and mostly coaches. It gives options, consequences and reasons. It never decides, never speaks for the PM, and nothing leaves the product without approval. The test for every feature: does the PM come out of it more capable, or more dependent? We build only the first kind.

## 2. Owner decisions (5 December 2026)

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
| 15 | Integrations | Not now. |
| 16 | Repository | Engineering's choice: this repository, as a monorepo next to `brand/`. |
| 17 | Timeline | **Keep working until done**, phase by phase. |
| 18 | Documents | **No OCR.** Uploads are digital PDF and Word files with a text layer. |

Consequences of these decisions:

- Because the owner uses the desktop web app now, **each phase is designed and finished on desktop web first**, with phone and tablet layouts built in the same phase from the same components. Capabilities that need a native app (camera scan, share-in, widgets, lock-screen status, biometric lock, haptics, push actions) are built when the app goes to the stores, as a dedicated phase gate (section 8). This reverses the brief's "phone first" order, at the owner's direction.
- Because there is no OCR, scanned documents are detected and refused with a plain explanation, never guessed at.

## 3. Who uses it

### 3.1 Roles

Roles exist at two levels. A person can hold one organisation role and a different role on each project.

**Organisation roles**

| Role | Who | Can |
|---|---|---|
| Owner | Whoever created the organisation | Everything an admin can, plus billing and deleting the organisation |
| Admin | PMO administrators | Manage members, roles, sign-in policy, data region, templates |
| Portfolio lead | PMO head | See every project's health, readiness and decisions; cannot see private items (section 3.3) |
| Member | Employees | Create projects (if allowed by admins), join projects they are invited to |
| Guest | People from client, vendor or partner organisations | Only the projects they are invited to, only through a project role |

**Project roles**

| Role | Typical person | Sees | Does |
|---|---|---|---|
| Project manager | The PM | Everything on the project, including their own private items | Owns plans, approves every external draft, sets Deputy's authority, invites people |
| Co-manager | A deputy PM or PMO analyst | Everything except the PM's private items | Edits plans and promises; cannot approve external communication unless the PM delegates it |
| Team member | Internal staff | Their own promises, promises that involve them, plans (read), documents shared with the team | Update their own promises and confidence, comment, propose changes |
| Sponsor | Internal executive | Health, path, decisions waiting on them, reports sent to them | Decide and approve what is addressed to them |
| Client representative | Guest | Promises between their organisation and ours, documents and reports shared with them, approvals asked of them | Confirm promises, accept deliverables, answer requests |
| Vendor representative | Guest | Promises between their organisation and ours, documents shared with them | Confirm and update their promises |
| Observer | Auditor, PMO reviewer | Read-only view of what the PM shares with observers | Nothing |

Responsibilities follow from roles and from the project's responsibility matrix (a plan document). The product shows each person what they are responsible for on their home screen; it never shows a ranking.

### 3.2 Who sees what, at a glance

| Item | PM | Co-manager | Team | Sponsor | Client / vendor | Observer | Portfolio lead |
|---|---|---|---|---|---|---|---|
| Source documents and passages | All | All | Shared to team | Shared to sponsor | Shared to them | Shared | Metadata only |
| Promises | All | All | Theirs and involving them | Involving them | Between their party and ours | Shared | Counts and health only |
| Plan documents | All | All | Approved versions | Approved versions | Shared versions | Shared | Approval state |
| Risks, issues | All | All | Assigned to them | High-level | Never | Shared | Health only |
| Decisions | All | All | Involving them | Involving them | Shared with them | Shared | Open count |
| Deputy actions (audit log) | All | All | Their own | Their own | Never | Never | Never |
| People prompts | **PM only** | Never | Never | Never | Never | Never | Never |
| Private review | **PM only** | Never | Never | Never | Never | Never | Never |

### 3.3 Private items

People prompts and the private milestone review belong to the PM who holds them. No other role sees them, including admins, portfolio leads and owners. This is enforced by the database, not only by the interface, and is tested. Section 9 of `docs/architecture.md` states exactly what that guarantee covers.

### 3.4 Buying

- **An organisation** (a PMO) signs up, sets sign-in rules and invites people. Projects belong to the organisation.
- **An individual PM** signs up alone and gets a personal organisation. If their employer later adopts Almodeer, the PM can move projects into the company organisation with the admin's consent. Nothing moves without both sides agreeing.

## 4. Principles

When two conflict, the earlier one wins.

1. **Nothing invented.** Every extracted fact, date, amount and obligation links to its source passage. Unclear sources are flagged and asked about. No guessed numbers.
2. **The PM decides.** Nothing reaches a client, sponsor or vendor without explicit approval. Deputy never makes a project decision and never speaks as the PM.
3. **The PM grows.** Every suggestion carries its reasoning in at most two sentences, with options and consequences instead of verdicts.
4. **No data entry for its own sake.** If it can be inferred or drafted, people only confirm.
5. **Honesty is safe.** Lowering confidence on a promise is treated as help. No ranking, scoring or shaming of people.
6. **Calm.** Colour, sound and notifications appear only when a person needs to act.
7. **One next step.** Every screen makes the most useful next action obvious.

## 5. Vocabulary

Use these words in the product, in both languages. No PMI process numbers or jargon in the interface.

| English | Arabic | Meaning |
|---|---|---|
| Commitment | التزام | Something one person or party owes another, with a date and a source. This document calls it a promise; the interface says commitment (owner request, 6 December 2026) |
| Owner (of a commitment) | المسؤول | Who owes it |
| Waiting on it | المنتظِر | Who receives it |
| Confidence | الثقة | The owner's own estimate that it will land on time: sure, likely, at risk, will miss |
| Source | المصدر | The passage, meeting or message a fact came from |
| Project plan | خطة المشروع | The schedule: tasks, milestones, links and dates. The manager's home |
| Tasks | المهام | Who does what: my tasks, all tasks, the board, the workload. A team member's home |
| Overview | نظرة عامة | The project at a glance and the next step (was "Today") |
| Documents | المستندات | The contract and other files, and Deputy's reading (was "Sources") |
| Commitments | الالتزامات | Who owes what to whom (was "Promises" as a page name) |
| Team | الفريق | The people and parties on the project (was "People") |
| Stages | المراحل | The project's lifecycle and where it is now (was "Path") |
| Readiness | الجاهزية | What a strong PM would have ready at this point |
| Second opinion | رأي ثانٍ | Deputy's challenge of a drafted plan |
| Deputy | النائب | The assistant |

**Arabic glossary (UX-28, UX-29, UX-07, UX-71).** One Arabic word for each idea, on every page. `packages/i18n/src/glossary.test.ts` turns down the words in the last column, so a new string cannot bring a second name back.

| English | Arabic | Not |
|---|---|---|
| Fact | معلومة (معلومات) | حقيقة، حقائق |
| Issue (found in reading) | مسألة (مسائل) | |
| Check-in (an owner's own estimate) | تقدير (التقديرات); "لا تقدير بعد" | تحديث |
| Progress update (Deputy's draft from comments) | تحديث التقدم | |
| Meeting brief | إحاطة (إحاطات الاجتماعات) | ملخص, which reads as minutes. "محضر الاجتماع" is kept for the Phase 3 minutes |
| Second-opinion point | ملاحظة (ملاحظات) | نقطة، نقاط (kept only for the kickoff deck's talking points) |
| Milestone | معلَم (معالم) | معلم without its vowel, مرحلة رئيسية |
| Draft | مسودة (مسودات) | مسوّدة |
| Slack | الفائض الزمني | فسحة، هامش |
| Buffer | هامش | |
| Due (the agreed date) | الاستحقاق {date}; planned: المخطط {date} | مستحقة في {date} |
| Past its date | فات موعده; "فات موعده منذ 3 أيام" | تجاوز موعد استحقاقه، تجاوز موعده بـ3 أيام |
| Owed by (a contract obligation) | الملتزم به, on the review card and in the brief alike | على: |
| Our side of a contract, where a general word is needed | مزوّد الخدمة, or better, our organisation's name | المورّد, which is kept for a vendor |
| The client, named | العميل (Qamar Health Cluster) | |
| Plans, beside the Documents page | الخطط | الوثائق |
| Management stage | مرحلة الإدارة | |

Buttons and labels are verbal nouns ("إضافة مهمة", "قراءة العقد"), never commands; the same test checks this. Lines about a person put the name first or use the passive ("اعتُمدت في 6 ديسمبر 2026 · Layla Haddad", "بلا حساب بعد"), so no line guesses anyone's gender. The rest of the Arabic style is in [design-system.md](design-system.md).

## 6. Deputy

- **Jobs**, in order of importance: coach (think ahead, challenge, prepare the PM for conversations, explain the why); prepare (drafts); watch (promises, deadlines, obligations, silence).
- **Never** decides, never speaks as the PM, never sends anything external without approval.
- **Disagrees** when it has grounds, and says why.
- **Authority** is set per project by the PM: *suggest only* (default), *act after approval*, or *act alone on routine internal items* (for example, reminding a team member of a promise due tomorrow). External communication always needs approval at every level.
- **Evidence**: every claim shows its source. Uncertainty is stated plainly ("The contract gives two different dates for this milestone: 3 March in clause 4.2 and 10 March in Annex B.").
- **Where it lives**: a side panel on desktop, a sheet on phone, and inline on the object it concerns. There is no empty chat box as the main interface.
- **Voice**: a capable, discreet deputy. Short sentences. No hype, no exclamation marks, no emoji. The orange stone marks everything Deputy says.
- **Audit**: everything Deputy does or proposes is written to an immutable log with its reasoning, evidence and who approved it.

## 7. Phases and acceptance criteria

Each phase ends with a working, demonstrable, tested product on desktop web, tablet web and phone web, in Arabic and English, light and dark. The gate for every phase: all tests pass; the screen review in `docs/design-system.md` is done with screenshots in `docs/design-review/`; the demo project works end to end; a plain-language report is written in `docs/status.md`.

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

### Phase 3. Living plans

Obligation calendar with early notice reminders; scope guard (request classed as in scope or a change, clause shown, change request drafted); communication plan that drafts reports and minutes on schedule for approval; decision log with options, reasoning and later outcome; searchable project memory; accepted milestone prepares payment paperwork.

### Phase 4. Foresight

Seven domain dials with reasons; rehearsal room (likely failure modes before kickoff); time machine (change an assumption, see schedule, cost and promises reshape); probabilistic forecasts with the method in plain words and the basis stated; silence radar; private milestone review.

### Phase 5. Closure and scale

Handover and acceptance pack, lessons learned, benefits tracking after go-live, portfolio view for the PMO, integrations with email, calendar and chat.

## 8. Platforms

- **One codebase** produces the desktop web app, tablet and phone web layouts, and the iOS and Android apps (see `docs/architecture.md`).
- **Now:** desktop web is the reference for the owner's daily use. Every screen also has a designed phone layout from the same phase; nothing is "desktop only".
- **Store release gate** (scheduled after Phase 2, when the daily-use loop exists on phone): native iOS and Android builds, true system Liquid Glass on iOS, native tab bar and sheets, offline read, capture and approve, camera scan to source document (digital capture of a page as an image source, shown as an image, never OCR'd into facts), share-in, biometric lock, app-switcher privacy, actionable notifications, widgets.

## 9. Not in scope now (backlog)

- OCR of scanned documents (owner decision 18).
- Hijri calendar (owner decision 5).
- Integrations with email, calendar and chat (Phase 5; owner decision 15).
- Billing and subscriptions (needed before selling outside the first customer).
- Voice capture and read-aloud (store release gate or later).

## 10. How we will know it works

We do not score people. We look at the product's own effect, in aggregate and with consent:

- The share of extracted items the PM confirms without correction, and the share of citations that are correct (measured in CI and from corrections).
- The share of second-opinion challenges the PM accepts or adjusts, versus dismisses.
- Whether promises at risk are surfaced earlier than their due date, and by how much.
- Time from contract upload to an approved plan set.
- PMs telling us, in interviews, what they learned.
