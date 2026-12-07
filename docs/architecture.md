# Almodeer: architecture

Version 1, 5 December 2026. Facts about third-party tools were checked against their current documentation on this date; each such fact says so.

## 1. Shape of the system

```
apps/app        One Expo (React Native) app: desktop and phone web now, iOS and Android later
apps/server     One Node service: HTTP API, sign-in, file handling, and the background worker
packages/domain Pure TypeScript: the rules of promises, confidence, readiness, the path, health
packages/db     PostgreSQL schema, migrations, row-level security policies, seed data
packages/ai     The AI layer behind one interface; Claude adapter; prompts; output schemas
packages/documents  PDF and Word parsing into passages; citation verification
packages/eval   Fictional contracts, expected extractions, the scorer
packages/i18n   Every string in English and Arabic, shared by the app, emails and exports
packages/tokens Design tokens generated from the brand, shared by the app and exports
```

Dependencies point inward only: `domain` depends on nothing; `db`, `ai` and `documents` depend on `domain`; `server` composes them; `app` talks to `server` through a typed client and imports `domain`, `i18n` and `tokens` for shared rules and strings. The domain never imports a framework, a database driver or an AI SDK.

## 2. Stack, and why

| Concern | Choice | Why |
|---|---|---|
| Language | TypeScript 5, `strict` everywhere | One language from database to screen; the domain is shared by server and app |
| Package manager | pnpm workspaces | Fast, strict about undeclared dependencies |
| App | Expo with Expo Router | The owner asked for one app. Expo produces web, iOS and Android from one codebase, with native navigation, gestures and sheets on phones, and cloud builds for the stores without a Mac (see section 2.1) |
| API | Hono with tRPC | Small, fast, runs anywhere; tRPC gives end-to-end types to the app with no generated client |
| Validation | Zod | One schema for API input, AI output and forms |
| Database | PostgreSQL 16, Drizzle ORM, drizzle-kit migrations | Typed queries, plain SQL when needed, row-level security for tenant isolation |
| Background jobs | Our own `job` table in PostgreSQL, claimed with a lease (`app.claim_job`, `app.finish_job`; section 14) | Durable, retryable, resumable jobs without another service to run. pg-boss was planned; a small table did the job with fewer moving parts |
| Files | S3-compatible object storage; local disk driver in development | Signed, expiring links; encryption at rest; works on any cloud |
| Sign-in | Better Auth: Google and Microsoft providers, organisations | Works on web and Expo; sessions in our own database (see section 2.1) |
| AI | Claude through the official Anthropic TypeScript SDK, behind `packages/ai` | Owner decision 13. Provider and model are environment settings |
| Documents | pdf.js for PDF text with page positions; direct OOXML reading for Word | Exact text spans and clause numbers, including Word's automatic numbering |
| Exports | `docx` for Word; HTML rendered by headless Chromium for PDF | Correct Arabic shaping and right-to-left layout in both formats |
| Tests | Vitest, Playwright, Maestro (native, at the store gate) | Unit, integration against real PostgreSQL, end-to-end, and screenshot comparison |

### 2.1 Platform facts checked on 5 December 2026

The full list, with sources, is in `docs/status.md` → "Verified platform facts". The plan depends on three of them, and all three hold:

- **System Liquid Glass through Expo on iOS 26 and later.** Expo SDK 58 provides `expo-glass-effect`, stable native tabs with the system glass tab bar, glass native headers, the system bottom sheet, and SwiftUI glass morphing through Expo UI.
- **Web output.** Expo Router builds a single-page web app (`web.output: "single"`, set explicitly), which our server hosts. We do not use Expo's API routes (still beta).
- **Cloud iOS builds without a Mac.** EAS Build runs iOS builds on cloud macOS machines.

What remains to confirm on a real iPhone at the store release gate: that morphing and gesture-driven motion meet the brief's standard. If they do not, the fallback is a native SwiftUI iOS app sharing the same server, domain rules and API.

## 3. Domain model

Every table carries `org_id`, `created_at` and, where it can change, `updated_at` and a `version` integer for conflict detection. Identifiers are UUIDv7 (time-ordered, safe to create on a device while offline).

### 3.1 Identity and tenancy

| Table | Key fields |
|---|---|
| `organisation` | name, kind (`company` or `personal`), data region, sign-in policy |
| `user` | email, name, locale (`en` or `ar`), appearance (`system`, `light`, `dark`). Sign-in tables (`session`, `account`, `verification`) belong to Better Auth |
| `membership` | organisation, user, organisation role (`owner`, `admin`, `portfolio_lead`, `member`, `guest`), the party a guest represents |
| `invitation` | organisation, email, organisation role, optional project and project role, invited by, expiry, accepted at |
| `project_member` | project, user, project role (`manager`, `co_manager`, `team`, `sponsor`, `client_rep`, `vendor_rep`, `observer`), linked person |

### 3.2 Project

| Table | Key fields |
|---|---|
| `project` | name, short code (used in IDs such as MDR-142), phase (`initiating`, `planning`, `executing`, `closing`), delivery approach (`predictive`, `agile`, `hybrid`), planned start and finish, currency, project manager, Deputy authority (`suggest`, `act_after_approval`, `act_on_routine`) |
| `party` | project, name, kind (`client`, `vendor`, `sponsor`, `internal`, `partner`), external or internal |
| `person` | party, name, role title, email, optional linked user. People exist before they have accounts |

### 3.3 Sources

| Table | Key fields |
|---|---|
| `source_document` | project, kind (`contract`, `rfp`, `proposal`, `annex`, `minutes`, `message`, `answer`, `other`), title, language, file key, SHA-256, page count, status (`uploaded`, `parsing`, `parsed`, `refused`, `failed`), refusal reason, supersedes |
| `document_text` | document, full normalised text, page start offsets |
| `passage` | document, order, page start and end, clause reference ("4.2", "Annex B, 3"), heading, text, start and end offsets into the document text |
| `citation` | the cited object (type and id), passage, exact quote, start and end offsets in the passage, verified at. Every fact cites through this table; a fact may cite several passages (a contradiction cites both) |

### 3.4 What the contract says (Phase 1a)

The first six rows below, with the scope (what is included and what is excluded), were built as one `contract_item` table with a `kind` and validated `fields` (section 14). Each fact has the common review fields: `review_status` (`proposed`, `confirmed`, `corrected`, `rejected`), `origin` (`extracted`, `answered`, `manual`), the extraction run, and citations.

| Table | Key fields |
|---|---|
| `deliverable` | reference, title, description, due date or due rule ("30 days after the start date") |
| `acceptance_criterion` | deliverable, text, whether it is measurable |
| `milestone` | title, date or date rule, deliverables |
| `payment_term` | milestone, amount, currency, percentage, trigger, days to pay |
| `penalty` | kind (`delay`, `performance`, `other`), rate, cap, trigger |
| `obligation` | owed by party, owed to party, kind (`report`, `notice`, `approval`, `provide`, `confidentiality`, `other`), description, due rule, recurrence, notice period in days |
| `finding` | kind (`gap`, `contradiction`, `ambiguity`), description, severity, status |
| `question` | text, why it is asked, answer, answered by, answered at. An answer becomes a source document of kind `answer` so it can be cited |
| `extraction_run` | documents, model, prompt version, status, token usage, started and finished |

### 3.5 Commitments (Phase 2)

The interface says **commitment** for what the brief calls a promise. Commitments are not stored as their own rows: each is read from a task in the Project plan, so nothing is typed twice (`docs/commitments.md` section 1, and section 16 below).

| Table | Key fields |
|---|---|
| `plan_task.owed_to_party_id` | The party outside the team a task is owed to, such as the client for a milestone. Empty means the team |
| `commitment_checkin` | task, person, level (`sure`, `likely`, `at_risk`, `will_miss`), percent, note, note source (`owner`, `draft`), the draft confirmed, the project's date, and who recorded it (a manager can record for someone without an account). **Append-only**: this is the confidence history |
| `progress_draft` | task, person, the evidence it was drafted from, percent, note, comments cited, status, outcome (`confirmed`, `set_aside`), model |
| `meeting_brief` | project, day, who the meeting is with (`client`, `sponsor`, `team`, `vendor`), party, title, the difficult topic (item, why, opening, chosen by Deputy or by rule) |
| `people_prompt` | project, owning PM, person, kind (`overloaded`, `quiet`, `conversation`), the signal and its facts, status (`open`, `talked`, `not_now`). **Readable by the owning PM only** |

### 3.6 Plans (Phase 1b)

The design, and what each plan holds, is in `docs/plan-set.md`. Migration `0005_plans.sql`.

| Table | Key fields |
|---|---|
| `plan_document` | kind (`charter`, `scope`, `schedule`, `stakeholders`, `responsibilities`, `risks`, `communication`), one per project and kind; current version (the newest, draft or approved); approved version (the one in force) |
| `plan_version` | plan, number, content (typed sections, validated by the Zod schema for the plan's kind in `packages/domain/src/plans.ts`), summary (what readiness needs from it, worked out by the server on every save), status (`draft`, `approved`, `superseded`), the run that drafted it, created by, approved by and at |
| `plan_run` | Deputy's work on the plan set: kind (`draft`, `challenge`, `kickoff`), the plan or version it was for, status, model, prompt version, token counts, error code. Never the text sent or received |
| `plan_challenge` | the version and the second-opinion run it came from; origin (`check`, worded by the app from its code; `deputy`, in Deputy's words); section and entry; weak point, why it matters, what usually goes wrong, suggested fix, references; the answer (`open`, `accepted`, `adjusted`, `dismissed`) with its reason, who gave it and when |
| `kickoff_draft` | kind (`kickoff_outline`, `client_email`), content, the run that drafted it, marked sent by and at |
| `readiness_mark` | key, status (`ready`, `not_applicable`), note, marked by and at |

- **Only a draft changes.** Row-level security lets the manager and co-manager edit a version only while it is a draft, and a trigger refuses any change to an approved version's content, even from the database owner. At most one draft and one approved version of a plan exist at a time.
- **Approving** goes through `app.approve_plan`, which only the project manager may call (`app.is_project_manager`). It refuses while the latest second opinion is still running or has an unanswered point, refuses a version with no second opinion unless the manager confirms, marks the previously approved version `superseded`, and writes the audit row. Approving the schedule also saves a baseline of the Project plan, in the same transaction.
- **Who reads what.** The manager and co-manager read every version, the second opinion, Deputy's runs and the kickoff drafts. Team members and the sponsor read approved and replaced versions only, so they see a confirmed fact once a plan holding it is approved. Client and vendor representatives, and the organisation's leaders without a project role, see no plan.
- **Readiness** (`packages/domain/src/readiness.ts`) is judged on `app.readiness_evidence`: counts from the reading, the issues and questions, whether a sponsor is on the team, whether the client email was marked sent, and the summaries of approved plans. It carries no contract text. Our side of the project sees it (members other than client and vendor representatives, and the organisation's owners, admins and portfolio leads; `app.sees_readiness`). The stage moves through `app.set_stage`, by the project manager only.
- **Audit and live updates.** Triggers record drafts, edits, second opinions, answers, approvals, sent emails, marks and stage moves as ids and states only (`app.audit_plans`), and announce each change on the plan's live channel. Tested in `packages/db/test/plans.test.ts`.
- **Drafting** (`apps/server/src/routers/plans.ts`, `apps/server/src/plans/`). The sections that come straight from confirmed facts, the team and the Project plan are composed at once by `packages/domain/src/planCompose.ts`, so a plan exists even with Deputy switched off. With Deputy on, a background job (`draft_plan`) fills the judgement sections from the planning brief (`apps/server/src/plans/brief.ts`), running as the person who asked, and writes them only if the draft has not changed meanwhile (`plan_changed` otherwise). Nothing in the draft can be edited while Deputy writes.
- **Editing** (`apps/server/src/plans/edit.ts`). An entry the manager changes or adds becomes theirs (origin `manager`) and loses Deputy's reasoning and check. Its sources can be removed but never added, so no entry can claim a source Deputy did not link or the contract did not give.
- **Second opinion.** The app's own checks (`checkPlan` in `packages/domain/src/plans.ts`) are recorded at once; Deputy's points follow from the `challenge_plan` job. Answers the same person gave to an identical check on the previous review of the same version carry over. Approval asks for a fresh review, or the manager's explicit confirmation, when the plan changed after its last review.
- **Kickoff drafts** come from the approved charter, in its language. Almodeer sends nothing: "Mark as sent" records that the project manager sent the email from their own mail, after which it no longer changes.

### 3.6.1 Project plan and tasks (built ahead of Phase 1b, owner request of 6 December 2026)

The schedule a manager edits directly, like MS Project. The design and the research behind it are in `docs/plan-and-tasks.md`.

| Table | Key fields |
|---|---|
| `project` (added columns) | working weekdays, holidays, time zone: the project's calendar |
| `plan_task` | parent (summary tasks are tasks with children), position among siblings, name, duration in working days (0 is a milestone), scheduling mode (`auto`, `manual` with its own start), date rule (`ASAP`, `ALAP`, start or finish no earlier or no later than, must start or finish on) with its date, deadline, % complete and status kept in step, notes, version |
| `task_link` | predecessor, successor, type (`FS`, `SS`, `FF`, `SF`), lag or lead in working days or as a % of the predecessor's duration, version |
| `task_assignment` | task, person, allocation (1 to 100% of their day) |
| `task_comment` | task, author, body, edited at |
| `plan_baseline` | saved by, saved at, every task's start, finish and duration at that moment |

- **Dates are computed, not stored.** `packages/schedule` is a pure critical-path engine (forward and backward pass over the four link types, the date rules, the working calendar, slack, the critical path, baseline variance). The server runs it on every read of the plan; the app runs the same code to preview a drag before anything is saved.
- **Who may do what** is enforced by row-level security (`app.sees_plan`, `app.manages_project`): the manager and co-manager change the plan; team members update the progress of their own tasks through `app.update_task_progress`, which allows nothing else; the sponsor reads; everyone else sees nothing. Tested in `packages/db/test/plan.test.ts` and `apps/server/test/plan.test.ts`.
- **Every change is audited** by trigger (`app.audit_plan`), and a task's history is read through `app.task_history`.
- **Conflicts.** Every task and link carries a version; a change against an old version is refused (`changedElsewhere`) and the app fetches the latest. A task's people and the links into it carry no version of their own: replacing either sends the list the person saw, and the server, holding a lock on the task, refuses the change when the list has changed since. The app chooses the version it sends field by field, and sends a person's changes to one task in turn, each past the ones they have just made, so their own changes are not refused as someone else's (`plan-and-tasks.md`, Conflicts).
- **Live updates.** A trigger (`app.notify_plan`) announces each change on the `almodeer_plan` channel, with ids only. Each server listens on one connection (`apps/server/src/live.ts`) and tells every open plan, over server-sent events, to fetch again with the viewer's own access. Who has the plan open is shared between servers on `almodeer_presence`. Live updates carry on through a database outage or failover:
  - If the connection drops, the server keeps trying to listen again, waiting longer each time the database is still away. Once it listens again, it tells every open plan to fetch, since changes made in the meantime were never announced.
  - A failover can take the database host away without closing the connection, and a connection that only receives would never notice. So the server asks it a question every 30 seconds and treats it as dropped when no answer comes within 10 seconds. Starting to listen has the same 10-second limit, because the failover leaves the pool's idle connections just as silent.
  - The server checks about once a minute that each browser may still see the plan, and ends its stream only when the answer is no. A check the database cannot answer is tried again 25 seconds later, so an outage does not close streams.
  - When the server answers a stream with an error, which a browser never retries by itself, the app opens a new one, waiting longer each time (`usePlanLive` in `apps/app/src/plan/data.ts`).
- **Today** is the date in the project's time zone, decided by the server (`todayIn` in `apps/server/src/plan/snapshot.ts`). The plan, the workload and the Overview's countdown all use it, so no page judges progress against a different day from another. Test and demo servers can pin it with `ALMODEER_TODAY`; the server refuses to start in production with it set.
- **Workload** (`apps/server/src/plan/workload.ts`) adds up each person's assigned working days per week, against the working days in that week, from the computed dates and allocations. The manager and co-manager see everyone; a team member sees their own once a person record on the project is linked to them; the sponsor sees none. The plan reports the same answer (`workloadScope`), so the app offers the Workload view only to those it serves.

### 3.7 Running the project

| Table | Key fields |
|---|---|
| `risk` | title, cause, effect, likelihood, impact, owner, response, status, citations |
| `issue` | title, description, owner, status, raised and resolved dates |
| `decision` | question, options with consequences, chosen option, reasoning, agreed by, decided at, review date, observed outcome |
| `change_request` | request text, classification (`in_scope`, `change`, `unclear`), clauses cited, impact, status |
| `meeting`, `minute` | the meeting and its approved minutes (the brief prepared before it is `meeting_brief`, section 3.5) |
| `report`, `communication` | drafts produced by the communication plan; status (`draft`, `approved`, `sent`, `cancelled`), approved by. Nothing is sent without an approval row |
| `private_review` | project, milestone, owning PM, content. **Readable by the owning PM only** |
| `assistant_action` | what Deputy did or proposed, subject, reasoning, evidence citations, model, prompt version, idempotency key. **Append-only** |
| `assistant_action_event` | action, event (`approved`, `rejected`, `executed`, `failed`), by, at. **Append-only** |

## 4. Tenant isolation and privacy in the database

- The app connects as a role without `BYPASSRLS`. Migrations run as a separate owner role.
- Each request runs in a transaction that sets `app.user_id` and `app.org_id` with `SET LOCAL`. Row-level security policies on every table compare `org_id` with `app.org_id` and check membership through `SECURITY DEFINER` functions.
- Project visibility uses one function, `can_see_project(project_id)`. Guest visibility of promises is limited to promises whose owner or receiver belongs to the guest's party.
- Isolation by party follows the project role as well as the organisation role (`app.guest_party`): whoever represents a client or vendor on a project sees only their own party and ours there, and documents only when shared with their party. A client or vendor representative who is an organisation guest stays one: accepting an invitation never raises their organisation role (migration 0007). Accepting never lowers a role either, so an existing member who accepts a client or vendor invitation keeps the member's view of the organisation's people, while party isolation still applies on that project.
- An invitation is listed and accepted only once the sign-in provider has confirmed the address it was sent to (`app_user.email_verified`, passed on by the sign-in service). No provider is trusted to join a sign-in to an existing account on an address it did not confirm.
- `private_review` and `people_prompt` policies allow access only when `owner_user_id = app.user_id`. There is no admin exception.
- `assistant_action`, `assistant_action_event` and `commitment_checkin` have `INSERT` and `SELECT` policies only; `UPDATE` and `DELETE` are revoked from the app role.
- Tests create two organisations and several roles and assert, for every table, that rows from the other organisation, other projects and other people's private items are invisible and unwritable.

What "private to the PM" covers, stated honestly: no other user of the product, at any role, can read these rows through the product or its API. People who operate the database (the hosting provider and our own operators) could still read them, as with any server-side data, unless a customer chooses per-user encryption (backlog). The privacy notice will say exactly this.

## 5. The AI layer

### 5.1 One interface

`packages/ai` exposes tasks, not prompts: `extractContract`, `findGapsAndContradictions`, `askQuestions`, `draftPlan`, `challengePlan`, `assessReadiness`, `draftEmail`, and later `briefMeeting`, `classifyRequest` and so on. Each task has a Zod input schema, a Zod output schema, a versioned prompt and an evaluation set. Feature code calls tasks; only the provider adapter knows about Claude.

Settings come from the environment: `AI_PROVIDER=anthropic`, `AI_MODEL` (the model id; it is never written in the code, and the AI layer reports itself unavailable when it is missing), `AI_EFFORT` per task. The Anthropic SDK reads `ANTHROPIC_API_KEY` from the environment, never from code or the database.

Current API facts (checked 5 December 2026 against the Anthropic SDK reference):

- The model is the one set in `AI_MODEL`, with adaptive thinking. Its default effort is `medium`, so every task sets effort explicitly (extraction and plan challenges `high`; short drafts `medium`).
- Responses are validated against a schema with structured outputs (`messages.parse` with a Zod schema), then validated again by our own code.
- Requests enable server-side fallbacks (`fallbacks: "default"`), which retries on another model if a safety classifier declines a request. Every response is checked for a refusal before it is read.
- Long documents are streamed, and the document part of the prompt is cached so several tasks over the same contract cost less.

### 5.2 Citations we can prove

Claude's built-in citation feature cannot be combined with structured outputs, and its page-level citations for PDFs are not precise enough for "nothing invented". So citations are ours:

1. `packages/documents` splits every document into numbered passages with exact offsets (section 6).
2. The prompt gives Claude the passages, each with its identifier and clause reference.
3. The output schema requires, for every extracted item, one or more `{ passageId, quote }` pairs.
4. Code checks that each quote appears word for word in that passage, after Unicode normalisation (NFC), whitespace folding and removal of Arabic tatweel. Matching records exact offsets.
5. An item whose quote cannot be found is **rejected**, logged with the run, and counted against citation accuracy in evaluation. It is never shown as a fact.

Numbers (amounts, percentages, dates, day counts) must also appear in the quoted text, or the item is marked "needs confirmation" with the reason shown.

### 5.3 Evaluation

- `packages/eval` holds at least ten fictional contracts written for the purpose: different sectors, lengths, both languages, with deliberate gaps and contradictions. Each has hand-written expected items with expected passages.
- The scorer measures, per item kind, precision and recall of extracted items (matched on normalised fields) and citation correctness (quote verified, and the cited passage is the expected one or an accepted alternative).
- **In CI**, model responses are replayed from recordings keyed by a hash of the prompt version, input and model, so builds are fast, free and repeatable. Any change to a prompt or schema changes the hash; the build then fails until the recordings are refreshed with a live run, and the refreshed scores must meet the thresholds in `packages/eval/thresholds.json`.
- **Nightly** (and on demand), the same set runs live against the model and fails if any score falls below its threshold.

### 5.4 Deputy's actions

Every Deputy action is idempotent (keyed by task, subject and input hash), written to `assistant_action` with its reasoning and evidence before anything happens, and executed only when the project's authority level and the action's audience allow it. External communication always requires an approval event from the PM.

## 6. Document pipeline

1. **Upload.** The file goes to object storage under its SHA-256; the same file uploaded twice is stored once, and a project refuses it as already there, unless its processing failed: then it is processed again, and recorded in the audit trail as an upload by whoever added it again. Maximum 50 MB and 600 pages per file.
2. **Parse** (background job, resumable):
   - **PDF:** pdf.js reads the text layer page by page with positions. A page with no text layer marks the document as scanned; the document is refused with the explanation "This file is a scan. Almodeer needs a digital PDF or Word file." Right-to-left runs are reordered into logical order before storage, and checked against a known Arabic sample in tests.
   - **Word:** the document XML is read directly so that automatic clause numbering ("4.2", "المادة 5") is reconstructed exactly, which plain-text converters lose.
3. **Segment:** clause headings and numbering patterns in both languages split the text into passages; each keeps page, clause reference and offsets.
4. **Extract** (background job): AI tasks run over the passages; results are verified (section 5.2) and stored as `proposed` for review.

Each step records its state, so a failed job resumes from the last completed step instead of starting again. A step is committed once: a worker that finishes a step another worker has already committed drops its results. A worker whose job another worker has claimed (its lease ran out) asks the model nothing more and does not stop the reading. Reading again keeps the project manager's decisions on every fact read the same way; they are carried over in the transaction that finishes the new reading, so decisions made while it ran are kept, and a decision on the reading it replaced is refused as out of date.

## 7. Offline and sync

The server is the source of truth. The app keeps a persistent local cache of everything the person can see (IndexedDB on web, SQLite on phones) and an outbox of changes made while offline.

- Every change carries a client-generated id, an idempotency key and the `version` it was based on.
- Append-only changes (confidence updates, approvals, comments, captured notes) always merge.
- Edits to the same field of the same object made on two devices are detected by version. The person sees both values and chooses; nothing is overwritten silently.
- Offline read on web arrives with Phase 0's data layer; offline capture and approve arrive with the store release gate.
- Kept answers belong to one account and one organisation. When a different account signs in, or the person switches organisation or joins one from an invitation, everything but their own account is forgotten before anything is shown or asked in the new one. Each browser tab knows which organisation its own answers belong to, so two tabs can stay in different organisations. The offline copy, which every tab writes, names the organisation of the answers in it, and a tab that opens another organisation forgets them on reading it (`apps/app/src/lib/query.ts`, `apps/app/src/state/session.tsx`).

## 8. Files, exports and email

- Files are stored encrypted at rest. Every download is a signed link valid for five minutes, issued after a permission check.
- Word exports use the `docx` library with right-to-left paragraphs for Arabic. PDF exports render an HTML template in headless Chromium, which shapes Arabic correctly.
- Plan exports (`apps/server/src/plans/export.ts`, `routes.ts`) are laid out once (`layoutPlan`) and rendered to either format. The export link is signed for one version, format, language and person, and expires with the file links. When used, the version is read again under row-level security as the person it was signed for, so a link never outlives the right to read the plan. Each paragraph and cell takes its direction from its own first strong character, so an English clause reference stays left to right inside an Arabic document. IBM Plex Sans Arabic is embedded in the PDF; Chromium prints with scripts off, offline, and with every request refused. A table with more than eight columns (a responsibility matrix with many people) is printed across the page in both formats.
- Nothing is emailed from the product. Integrations with email, calendar and chat are Phase 5 (owner decision 15). Until then a draft is approved, copied or exported, and marked as sent by the person who sent it from their own mail.

## 9. Security and privacy

- Encryption in transit (TLS) and at rest (database and storage encryption).
- Secrets only in environment variables or the host's secret store. No secrets in the repository.
- **No contract text in logs.** Logs carry ids, sizes and timings only; a lint rule and a test guard the logger.
- Full audit of sign-in, membership changes, approvals and Deputy actions.
- Confidence and workload data exist to help the person and the PM. There are no individual productivity scores and no hidden tracking.
- The data sent to Claude for processing is the document text and the minimum project context a task needs. The privacy notice names Anthropic as a processor and says where processing happens.

## 10. Hosting (recommendation)

- One container image runs the API, serves the web app, and runs the worker as a second process. PostgreSQL and object storage are managed services.
- Recommended: AWS in the region nearest the first customer (for a Gulf company, `me-central-1` in the UAE), using ECS Fargate for the containers, RDS for PostgreSQL with encryption, S3 with KMS encryption, and Secrets Manager. The design uses only portable pieces (a container, PostgreSQL, the S3 API), so another cloud or a customer's own region needs no code changes.
- A customer can keep stored data in a chosen region by deploying the same image there. AI processing happens where the AI provider runs it; this is stated in the privacy notice and revisited if a customer requires in-region processing.
- Development and all tests run in this repository's container: a local PostgreSQL 16 cluster and the local storage driver.

## 11. Testing and quality gates

- **Unit:** every rule in `packages/domain` and the citation verifier.
- **Integration:** every API flow against a real PostgreSQL database, including the isolation tests in section 4.
- **End-to-end:** Playwright on the web build for the critical journeys of each phase, at phone, tablet and desktop sizes, in both languages and both appearances.
- **Visual regression:** the `visual` Playwright project (`apps/e2e/tests/visual.spec.ts`, run with `pnpm --filter @almodeer/e2e visual`) compares 21 pictures of the core screens with the ones committed beside the test: sign-in, Project plan, My tasks, the task board, Overview, Documents, Charter and plans, the charter, Commitments, Team and Stages at desktop width in English and light appearance; sign-in, Project plan, My tasks and Overview also in Arabic and in dark appearance; and Overview and My tasks at phone width. Before its first picture it makes the database afresh and seeds it, so it sees the demo as seeded even when the journeys ran first. What would change a picture without the app changing is held still:
  - the server's date and the browser's clock, time zone and language are pinned;
  - reduced motion is asked for, animations are stopped and the caret is hidden;
  - every image is drawn again once it has decoded, because Chromium sometimes paints a CSS background image a pixel off while it is still decoding;
  - Chromium is given only the fonts the app bundles (`apps/e2e/fonts/fonts.conf`). The app writes Latin text in the platform's face, which differs from one machine to the next, so in this test Inter stands in for it, and each test waits until the app's own web fonts have loaded;
  - only the day a job ran (the reading, the charter's approval) is masked.

  A pixel counts as changed when its colour moves by more than about five steps of grey out of 255, and a picture fails when more than 0.05% of its pixels change. That leaves room only for the rounding of shadows and glyph edges that varies between processors. The pictures are made on Linux, as CI is; on macOS or Windows the test has no pictures of its own to compare with. After a deliberate change, they are made again with `--update-snapshots`, looked at and committed. When a comparison fails in CI, the expected, actual and difference images are kept as an artifact.
- **Accessibility:** automated checks (axe) on every screen in the end-to-end run, plus manual screen-reader passes recorded in the design review.
- **AI evaluation:** section 5.3.
- **CI** runs type checks, lint, unit, integration, end-to-end, visual and evaluation (replay). Nothing is skipped; a failure blocks the phase.

## 12. Repository conventions

- Small commits with a described purpose.
- No TODOs, dead code or placeholder text in a finished phase.
- Every user-facing string lives in `packages/i18n` in both languages, reviewed together.

## 13. What the Project plan and Tasks built differently, and why

| Planned (`docs/plan-and-tasks.md`) | Built | Why |
|---|---|---|
| Drag a board card to change its status | Buttons on each card named for the next and previous column | The same action works by mouse, touch, keyboard and screen reader; a drag-only board fails the last two |
| Tab and Shift+Tab indent and outdent in the plan | Alt+Shift+arrows indent, outdent and move; Tab moves between controls | Taking Tab would trap keyboard users inside the grid |
| A "no date" group in My tasks | Every task has dates; a "Done recently" group shows the last eight finished tasks instead | A plan task always has a start and a finish |
| Workload by remaining work | Workload by planned dates | Late, unfinished work stays where it was planned until the manager changes its dates. Said on the screen's design and in the status report |

## 14. What Phase 1a built differently, and why

| Planned | Built | Why |
|---|---|---|
| A table per kind of fact | One `contract_item` table with a `kind` and validated `fields` (jsonb), checked against the Zod schemas in `packages/domain/src/contract.ts`; a correction keeps what was read in `extracted_fields` | Seven kinds share review status, versions, citations and corrections. One table keeps one review path and one set of row-level security policies |
| A job library | Our own `job` table, claimed with `for update skip locked` and a lease (`app.claim_job`, `app.finish_job`). A running job renews its lease (`app.renew_job`), and only the worker holding the claim, named by its attempt number, can end it or stop its reading | Two job kinds (parse a file, read the documents). A table in the same database keeps the job under the same backups and needs no extra service |
| The reading visible to everyone on the project | Only the project manager and co-manager see the reading, the facts, issues and questions (`app.manages_project`, enforced by row-level security and tested) | Unreviewed facts are drafts. From Phase 1b, team members and the sponsor see a confirmed fact once the project manager approves a plan that holds it |
| Output read with the SDK's parse helper | The response's `stop_reason` is checked for `refusal` and `max_tokens` first, then the text is parsed and validated with the Zod schema (`packages/ai/src/anthropic.ts`) | A refusal or a cut-off answer is reported as such instead of as a schema error |
| Quotes matched after NFC | NFC, whitespace folding and tatweel removal as planned, plus Arabic presentation forms expanded where the PDF text uses them | PDFs printed from Word often store Arabic as presentation forms; without this, true quotes failed to match |
| Corrections feed the evaluation set | `pnpm --filter @almodeer/eval corrections` exports a manager's corrections, read as that person under row-level security, to an uncommitted folder | A real client's contract text must not enter the repository. A correction joins the set only rewritten as fiction, or with the client's written permission |
| Thresholds only | Thresholds (`packages/eval/thresholds.json`) and a recorded baseline (`packages/eval/results/baseline.json`): a full run fails below either | "A regression fails the build" needs the last good score, not only a floor |
| End-to-end tests against a live model | The end-to-end server runs with `AI_PROVIDER=fixture` and answers from hand-written fixtures (`apps/e2e/fixtures/`: the reading in `demo-reading.ts`, the plan set, second opinions and kickoff drafts in `demo-plans.ts`, in English and Arabic) through the real pipeline. Every run they answer records its model as `hand-written-e2e-fixture`, and the app labels their text as hand-written test text. The server refuses the fixture provider and `AI_FIXTURES` in production | The journeys run on every push without a key or cost, and still prove verification, storage, review, drafting and the second opinion. A fixture is a function of the request, so it cites facts by the numbers the brief gives them and never depends on database ids |

## 15. What Phase 1b built differently, and why

| Planned (`docs/plan-set.md`) | Built | Why |
|---|---|---|
| In the matrix, tap a cell to choose a letter | The matrix is edited in a sheet, one row at a time: the activity, then a row of five choices (none, R, A, C, I) for each person, chosen by tap, click or arrow keys. People are added and removed as columns at the top | A wide grid of tappable cells cannot be reached in a sensible order by keyboard or screen reader, and does not fit a phone. Each row of choices is announced as "Choose for Layla Haddad on Solution design document", and each choice by its full name, such as "Accountable" |
| Editing an approved plan starts the next draft | An approved version is read-only, with a **Start a new version** button that copies it into a draft | Editing in place made it unclear which version was in force. The approved version stays in force, and says so, until the new one is approved |
| Approving waits for every point to be answered | As planned, and approval also asks for confirmation when the plan changed after its last second opinion ("Approve as it is") | Otherwise a plan could be changed after its review and approved as if reviewed |
| A second opinion starts from nothing each time | An answer carries over to an identical check on the next review of the same version, when the same person gave it | Asking again after a small edit would otherwise make the manager answer the same certain check twice |
| (not planned) | **Draft again** replaces the current draft with a fresh one from Deputy; approved versions are kept | A first draft drafted before the facts were complete can be redone without deleting anything that is in force |
| Commitments appear once a plan is approved (Phase 0 report) | Commitments are still empty, and the page says so in plain words | The PRD puts the promise map in Phase 2. The Phase 0 report was wrong to promise them with Phase 1b; nothing in this phase invents them |

## 16. What Phase 2 built differently, and why

| Planned (section 3.5 before this phase) | Built | Why |
|---|---|---|
| A `promise` table, with `promise_dependency` for who waits on whom | No promise table. A commitment is read from each assigned task in the Project plan: its owners are the people assigned, who waits on it comes from the plan's links, and its due date is the contract's deadline or the baseline's finish | The plan already holds who owes what, by when, and what waits on it. A second table would have to be kept in step by hand, and the two would drift |
| `confidence_update` | `commitment_checkin`, append-only, with the percent, the note and where the note came from (typed, or a confirmed draft) | A check-in carries progress as well as confidence, so the owner says both with one tap |
| Promise status `missed`, `renegotiated`, `cancelled` | Only kept (the task is done) and overdue (its due date has passed) | Calling a commitment missed is the manager's judgement, not a date sum |
| (not planned) | `plan_task.owed_to_party_id`: a task can be owed to the client or a vendor | The contract's milestones are owed to the client; without this, the meeting brief could not say what each side owes the other |
| Guest visibility of promises through the promise rows | `app.my_party_commitments`, a function that returns only the commitments between the guest's party and ours | The rule is the database's, the same way the PM's private rows are |
| Offline read keeps whatever the person last saw (section 7) | The app asks who is signed in before showing any page, and forgets the copy kept for a different account first | Otherwise someone signing in on a shared browser could briefly see what was kept for the person before, including people prompts |

