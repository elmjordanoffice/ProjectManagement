# Almodeer and the PMBOK Guide, Eighth Edition

Version 2, 6 December 2026, revised on 7 December 2026. Version 2 turns the seven health dials into seven health rings, first shown in step 3c, uses "commitments" where version 1 said "promises", and adds section 2.5, which maps the registers and the four spaces of step 3b to the domains and focus areas. The revision says, in section 2.1, which first versions step 3c pulls forward from Phase 4, what Phase 4 still adds, which of each ring's evidence step 3c checks, in the words of its checks, and who sees the rings, as `docs/prd.md` sets it. This file records what was verified about the current PMBOK Guide and how Almodeer reflects it. Everything below is written in our own words. Almodeer does not reproduce PMI text, figures or tables, does not use PMI marks, and does not claim endorsement.

## 1. What was verified

The pmi.org product pages block automated reading, so the strongest evidence is two official PMI documents read in full, a PMI playbook and the Eighth Edition errata (second printing), supported by PMI search extracts and several training providers.

| Fact | Finding | Confidence |
|---|---|---|
| Edition and date | Eighth Edition, published November 2025; second printing with errata in 2026. The PMP exam moves to it in July 2026 | Confirmed by PMI extracts and several secondary sources |
| Principles | **Six**, down from twelve. In short: take a holistic view, focus on value, build quality in, lead accountably, integrate sustainability, build empowered teams. Exact headings in the book vary slightly between sources | Count confirmed by PMI; exact wording unconfirmed, so the product does not quote the headings |
| Performance domains | **Seven**: governance, scope, schedule, finance, stakeholders, resources, risk | Confirmed by official PMI documents |
| Focus areas | **Five**: initiating, planning, executing, monitoring and controlling, closing. A focus area says *when* in the life cycle something matters most; a domain says *what* it mainly affects | Confirmed by official PMI documents |
| Processes | The edition brings back processes (about forty), described as non-prescriptive, each with inputs, tools and techniques, and outputs | Confirmed by the errata (structure) and several secondary sources (count) |
| Tailoring | Guidance on tailoring the approach, governance, processes, life cycle and deliverables to the project | Secondary sources |
| Delivery approaches | Predictive and adaptive work are treated differently within the domains; hybrid is covered | Predictive and adaptive confirmed by PMI documents; hybrid by secondary sources |
| Other changes | More coverage of AI, PMOs and procurement | PMI extracts |

Sources consulted: the PMI M.O.R.E. playbook (pmi.org, PDF); the Eighth Edition errata, second printing (pmi.org, PDF); search extracts of pmi.org/standards/pmbok; Learning Tree, 4PMTI, Project Management Academy, The Rebel's Guide to PM, and the University of Sydney Centre for Continuing Education. Anything marked "secondary" is re-checked against a copy of the book before it shapes a feature.

## 2. How the structure shows up in the product

The rigour stays under the surface. The PM never sees process names or numbers unless they ask.

### 2.1 Seven domains become seven health rings (first versions in step 3c, deeper in Phase 4)

The brief put the seven domain dials and probabilistic forecasts in Phase 4. The additions ask for seven health rings and a finish forecast in Report, so their first honest versions are pulled forward to step 3c (`docs/prd.md` section 2.3, item 6, and section 7):
- **The seven health rings** «حلقات صحة المشروع», on the Health page «صحة المشروع» of the Report space, as seven segmented rings, not needle dials (`docs/design-system.md` section 14.4 draws them; section 14.5 rules out needle gauges). They are for the project manager and co-manager only, on Report → Health and as the visual of their Report home. They never appear on the sponsor's home or on What the sponsor sees, and they appear in no report or export, because some of their checks count what only the managers read, such as stakeholder engagement and workload (decision E30 in `docs/prd.md` section 2.2; `docs/reports-and-sponsor.md` sections 5 and 19). They always appear in the order of the table below.
- **The finish forecast**, as a range against the contract date: the earliest date if the rest goes to plan, and the likely date at the pace so far, with the method in plain words and the basis stated (`docs/reports-and-sponsor.md` section 6). It gives no percentage.

How the rings read:
- Each segment of a ring is one check, computed from evidence in the project. Under each ring, the domain's state is given in words, and each check shows its reasons in plain words.
- A check with no evidence yet is drawn as an outline, so a ring shows what is known without guessing the rest. A domain with no evidence at all says "Too little data".
- Step 3c sets the exact checks (`docs/reports-and-sponsor.md` section 5.2).

**What stays in Phase 4** (foresight): deeper probabilistic forecasts that build on step 3c's finish forecast, giving a spread with known chances; the signals that need a measure no earlier step has, such as "parties gone quiet", which needs the silence radar; and the rest of foresight, which is the rehearsal room, the time machine and the private milestone review (`docs/prd.md` section 7, Phase 4).

The table lists the evidence each ring can draw on. Most of it comes from the registers of step 3b (`docs/spaces-and-registers.md` section 6). Step 3c checks most of it; the last column says what it leaves out, and why in short (`docs/reports-and-sponsor.md` sections 5.2 and 19).

| Domain | What can feed the ring | Not checked in step 3c |
|---|---|---|
| Governance | Decisions waiting and past their "decide by" date (decision log); documents waiting for approval; requests classed as changes but not handled as changes (change log); whether the change-control plan exists and is followed | Documents waiting for approval are counted where their date matters, in the stakeholders and finance rings, so one draft is not counted twice. The change log always exists, so only "followed" is checked |
| Scope | Deliverables with no acceptance criteria, and checks not passed (quality and acceptance checklist); client requests past their assessment date (change log) | – |
| Schedule | Critical-path work whose owner says it is at risk or will miss; dates the contract sets, passed with their work not done or expected to be missed; buffer remaining before acceptance; dependencies past their needed-by date (dependency log) | Buffer remaining: how much is enough needs a threshold no source sets. The forecast shows the days between the likely finish and the contract date, and Phase 4's chances deepen it |
| Finance | Budget spent against the work done (budget and cost tracking); lines over their budget; payment milestones reached but not yet requested; penalties exposed | Penalties exposed: the amount depends on how the contract's penalty clause is read, which no confirmed fact settles |
| Stakeholders | Parties gone quiet; commitments owed to the client that are at risk; parties on the project that no message in the communication plan reaches; people to manage closely who are less engaged than needed, as counts (stakeholder register); reports due and unsent (step 3c) | Parties gone quiet: it needs a measure of silence, which is Phase 4's silence radar |
| Resources | Overload in the workload view; unfinished tasks with no one assigned (schedule and milestones); deliverables with nobody accountable, or two people accountable (responsibility matrix) | – |
| Risk | Risks that need attention with no owner, no response or no review date, and risks past their review date (risk register); assumptions not verified by their date, or with no date to verify them by (assumption log); open issues with no owner or past their date (issue log) | – |

### 2.2 Five focus areas become the project's path

The path shows initiating, planning, executing and closing as stages. Monitoring and controlling is not a stage that comes after executing; it runs alongside planning and executing, so the path shows it as a continuous band. The interface names them in plain words (`docs/design-system.md` section 14.4):

| Focus area | Name in the interface | Arabic |
|---|---|---|
| Initiating | Starting up | الانطلاق |
| Planning | Planning | التخطيط |
| Executing | Delivering | التسليم |
| Closing | Closing | الإغلاق |
| Monitoring and controlling | Keeping on course, a band beneath Planning and Delivering | الحفاظ على المسار |

The Arabic «التسليم» replaces the stage's earlier «التنفيذ», which is now the name of the Run space, so that a space never reads as a stage. The product always knows the current stage and what a strong PM would have ready by now (readiness). From step 3b the path lives in the Report space, on the Stages page. The stage never locks a space: the four spaces are always open (section 2.5).

Readiness, in our own words, as a starting set:

| Stage | What a strong PM has ready |
|---|---|
| Initiating | The contract read and understood; the client's real objective in one sentence; the sponsor named; the parties and decision-makers known; the gaps in the contract raised |
| Planning | Scope with acceptance criteria for every deliverable; a schedule with buffer before acceptance; who is responsible for what; the top risks with owners; how and when each party hears from the project; how changes are handled |
| Executing | Commitments tracked with honest confidence; decisions logged with reasons; reports going out on schedule; changes handled as changes |
| Monitoring and controlling | Early warning on slipping commitments; scope requests checked against the contract; risks reviewed on their dates |
| Closing | Acceptance evidence per deliverable; final payments claimed; handover done; lessons written while they are fresh |

Four of these were already checked from the approved Phase 1b plans: the parties known, who is responsible for what, the top risks with owners, and how each party hears from the project. From step 3b they read the live registers instead of the plans' text, and they still need the plan approved. Risks reviewed on their dates, which the manager ticked by hand, is now checked from the risk register, and decisions logged with reasons, changes handled as changes and scope requests checked against the contract are checked from the decision and change logs (`docs/spaces-and-registers.md` section 17).

### 2.3 Tailoring is a project setting

The PM chooses predictive, agile or hybrid at setup (suggested from the contract). The choice changes which plans are drafted, which ceremonies the communication plan schedules, and what readiness expects. For example, an agile project gets a backlog and a release roadmap instead of a fixed schedule baseline, and sprint reviews instead of monthly progress meetings.

### 2.4 The six principles become product behaviours

| Principle (paraphrased) | How Almodeer behaves |
|---|---|
| Take a holistic view | Commitments, in Plan and in Run, show what is owed across every party, not just the team's tasks; the RAID log shows risks, assumptions, issues and dependencies together |
| Focus on value | Scope guard ties every request to the contract; the benefits tracker records from step 3b what each deliverable should bring, and measuring after go-live follows in Phase 5 |
| Build quality in | Every deliverable needs acceptance criteria, and the quality and acceptance checklist shows the checks behind each acceptance; plans get a second opinion before approval |
| Lead accountably | The decision log keeps each decision's options, reasoning and outcome; lessons are written while they are fresh; the private review helps the PM learn from their own calls |
| Integrate sustainability | The workload view surfaces overload early; people prompts suggest a conversation before burnout |
| Build empowered teams | Team members own their commitments, their confidence and the register entries they are given; honesty is treated as help; nobody is ranked |

### 2.5 Registers and spaces, mapped to the domains and focus areas

This mapping is ours. The guide is not prescriptive, and we do not claim that it calls for these registers, these names or these spaces. Each register is placed under the domain it mainly informs and the focus areas in which it matters most, so that the health rings (section 2.1) and readiness (section 2.2) draw on the right evidence. A register can inform more than one domain.

**The registers** (`docs/spaces-and-registers.md` section 6)

| Register | Domains it mainly informs | Focus areas in which it matters most | Why, in brief |
|---|---|---|---|
| Responsibility matrix | Resources; governance | Planning, executing | One person answers for each deliverable, and everyone knows their part |
| Risk register | Risk | Planning, monitoring and controlling | Uncertain events are named, owned, answered and reviewed on a date |
| RAID log | Risk; scope; schedule | Planning, executing, monitoring and controlling | One list of what could go wrong, what is assumed, what has gone wrong and what is awaited |
| Stakeholder register | Stakeholders | Initiating, planning | Who can sway the project, and how much each cares |
| Issue log | Risk; governance | Executing, monitoring and controlling | Problems that have happened are owned and resolved |
| Assumption log | Risk; scope | Initiating, planning | What the plan takes as true is verified before work rests on it |
| Dependency log | Schedule | Planning, monitoring and controlling | What the work waits on is dated and watched |
| Change log and change requests | Scope; governance | Monitoring and controlling | Every request is checked against the agreed scope and decided in the open |
| Decision log | Governance | Executing, monitoring and controlling | Choices keep their options, reasons and outcomes |
| Lessons learned | Governance, drawing on every domain | Executing, closing | What the project learned is written down while it is fresh |
| Communication plan | Stakeholders | Planning, executing | Each party hears what it needs, when it needs it |
| Schedule and milestones | Schedule | Planning, monitoring and controlling | When everything happens, and what has no time to spare |
| Budget and cost tracking | Finance | Planning, monitoring and controlling | Spending is compared with the value of the work done |
| Quality and acceptance checklist | Scope | Planning, closing | Each deliverable meets agreed criteria before it is accepted |
| Benefits tracker | Stakeholders; governance | Planning, closing | What the client should gain is recorded now and measured after go-live (Phase 5) |

**The four spaces**

A focus area says when in the life cycle something matters most; a space is where a person goes with a question. So the spaces are not stages, and no focus area belongs to one space alone.

| Space | The question it answers | Domains it mostly draws on | Focus areas it serves most |
|---|---|---|---|
| Today | What needs me now? | All seven: it gathers what needs the person, whatever the domain | Every focus area |
| Plan | What did we commit to, and how will we deliver it? | All seven, as planned and as they change: every register lives here | Initiating and planning, and monitoring and controlling for the registers kept current |
| Run | How is the work going, and who needs me? | Schedule, resources and governance (the decisions to make and to look back on) | Executing, and monitoring and controlling |
| Report | What do I tell people, and what do they see? | Stakeholders and governance, with the finish forecast and, for the managers only, the seven health rings, from step 3c | Monitoring and controlling, and closing; its path, on the Stages page, shows every focus area |

## 3. Rules for writing guidance

- Write every explanation, template and checklist in our own words.
- Do not quote the guide, reproduce its figures, tables or process lists, or use PMI logos.
- Use PMI terms only where they are ordinary English (scope, risk, schedule), never process names or numbers in the interface.
