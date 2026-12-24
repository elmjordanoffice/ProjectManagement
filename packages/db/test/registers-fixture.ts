/**
 * Confirmed registers for the demo project, written by the test harness (not by Deputy, and not part
 * of the demo seed, which drafts registers in the journeys): the entries, stakeholders, letters and
 * messages of docs/spaces-and-registers.md section 18.2 as a manager would have confirmed them, a
 * draft and a proposed change waiting for the managers, two quality checks, a client request with its
 * open decision, a general decision involving the sponsor, links and a dismissed gap check. Inserted
 * as the table owner, past row-level security, so the access tests have rows to act on.
 */
import { createHash } from 'node:crypto';
import type pg from 'pg';
import { DEMO } from '../seed/demo';
import { planId } from '../seed/plan';

const P = DEMO.people;
const LAYLA = DEMO.users.layla.id;

/** Deterministic ids for the fixture's rows. */
export function fixtureId(key: string): string {
  const h = createHash('sha256').update(`almodeer-registers-fixture:${key}`).digest('hex');
  const variant = ((parseInt(h[16]!, 16) & 0x3) | 0x8).toString(16);
  return `01a2309f-${h.slice(0, 4)}-7${h.slice(5, 8)}-${variant}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

export const TITLES = {
  testingDate: 'The testing release is planned for the wrong one of its two dates.',
  annexA: 'Scope disputes because Annex A is missing.',
  hosting: 'The production environment is late because hosting is not approved.',
  integration: 'Integration slips while test environments are unavailable.',
  penalty: 'A late go-live triggers the delay penalty.',
  bookingFlow: 'The booking flow needs a further design round with the clinicians.',
  testers: 'The client provides at least 12 testers for user acceptance testing.',
} as const;

/** Why Deputy drafted each entry, as it says it: from the demo's contract and Schedule. */
export const WHY: Readonly<Record<string, string>> = {
  [TITLES.testingDate]: 'The contract gives two dates for this release, 15 June and 22 June, and nothing says which one was agreed.',
  [TITLES.annexA]: 'Clause 2.4 measures every request against Annex A, and Annex A isn’t among the documents.',
  [TITLES.hosting]: 'Clause 11.2 asks for the client’s written approval of the hosting company, and none is recorded.',
  [TITLES.integration]: 'Integration can’t be tested without the hospital’s test environments, which clause 5.2 leaves to the client.',
  [TITLES.penalty]: 'Clause 9.1 takes 0.5% of the total fee for each week that go-live is late.',
  [TITLES.testers]: 'Testing at this size needs a team, and the contract doesn’t say how large.',
  'The client names its sponsor and single point of contact on time.': 'Every review and decision goes through them, and clause 5.1 gives the client five working days to name them.',
  'Test environments of the hospital information system are available when integration starts.': 'The Schedule starts the integration on a set date, and clause 5.2 leaves the environments to the client.',
  'Annex A, once found, matches the scope in the agreement.': 'The scope was planned from the agreement alone, because Annex A is missing.',
  'The client supplies anonymised test data before testing starts.': 'Clause 5.3 asks the client for it ten working days before testing starts.',
  'The client’s written approval of the hosting company.': 'Clause 11.2 asks for it in writing before a hosting company is used.',
  'The interface specification of the hospital information system.': 'The integration design can’t be finished without it.',
  'Patients book appointments without calling the clinic.': 'Booking is the first service the contract asks the portal for.',
  'Patients see their test results and request prescription renewals in the portal.': 'The contract asks the portal for both.',
  [`${TITLES.hosting} (again)`]: 'Clause 11.2 asks for the client’s written approval of the hosting company.',
};

const RISKS: { key: string; title: string; likelihood: number; impact: number; owner: string; response: string; earlySign: string }[] = [
  { key: 'testing', title: TITLES.testingDate, likelihood: 4, impact: 4, owner: P.layla, response: 'Get the agreed date in writing from the client before the design is accepted.', earlySign: 'The client’s test plan names a different week.' },
  { key: 'annex', title: TITLES.annexA, likelihood: 3, impact: 4, owner: P.layla, response: 'Ask the client for Annex A this week and record the scope we assume until it arrives.', earlySign: 'A request arrives for a feature we cannot place in the contract.' },
  { key: 'hosting', title: TITLES.hosting, likelihood: 3, impact: 4, owner: P.yousef, response: 'Ask for the written approval now and agree a date for it with the client.', earlySign: 'No approval a month before the environment is due.' },
  { key: 'integration', title: TITLES.integration, likelihood: 3, impact: 3, owner: P.sami, response: 'Build against the documented interfaces with stubs, and escalate access after a week.', earlySign: 'Access not granted by the date the contract gives the client.' },
  { key: 'penalty', title: TITLES.penalty, likelihood: 2, impact: 4, owner: P.omar, response: 'Track the critical path weekly and hold time back before go-live.', earlySign: 'The critical path loses more than a week.' },
];

const ASSUMPTIONS: { key: string; title: string; confirmBy: string | null; task: string | null }[] = [
  { key: 'sponsor', title: 'The client names its sponsor and single point of contact on time.', confirmBy: '2027-01-10', task: 'sponsor' },
  { key: 'environments', title: 'Test environments of the hospital information system are available when integration starts.', confirmBy: '2027-03-01', task: 'his' },
  { key: 'annex', title: 'Annex A, once found, matches the scope in the agreement.', confirmBy: null, task: null },
  { key: 'data', title: 'The client supplies anonymised test data before testing starts.', confirmBy: '2027-06-07', task: 'uat' },
];

export const FIXTURE = {
  risk: (key: string) => fixtureId(`risk:${key}`),
  assumption: (key: string) => fixtureId(`assumption:${key}`),
  issue: fixtureId('issue:booking'),
  dependencyHosting: fixtureId('dependency:hosting'),
  dependencyInterface: fixtureId('dependency:interface'),
  benefit: (n: number) => fixtureId(`benefit:${n}`),
  lesson: fixtureId('lesson:review'),
  draftAssumption: fixtureId('draft:testers'),
  setAside: fixtureId('set-aside:duplicate'),
  proposal: fixtureId('proposal:hosting'),
  stakeholder: (person: keyof typeof P) => fixtureId(`stakeholder:${person}`),
  draftStakeholder: fixtureId('stakeholder:group'),
  assessment: fixtureId('assessment:salma'),
  message: (key: string) => fixtureId(`message:${key}`),
  checkDesign: fixtureId('check:design'),
  checkTraining: fixtureId('check:training'),
  change: fixtureId('change:training'),
  requestDecision: fixtureId('decision:training'),
  sponsorDecision: fixtureId('decision:hosting'),
  linkHosting: fixtureId('link:hosting'),
  linkAnnex: fixtureId('link:annex'),
  gap: fixtureId('gap:annex'),
} as const;

/** Rows of the demo seed the fixture points at, found when it is written. */
export const SEEDED = {
  /** Dana Yassin's check-in of 4 March 2027 on the UX design, which the issue was drafted from. */
  danaCheckin: '',
};

/** The deliverable rows of the responsibility matrix, by a link to a confirmed fact the reading would give them. */
const deliverable = (title: string) => ({
  id: fixtureId(`deliverable:${title}`),
  key: `deliverable:${title.toLowerCase()}`,
  hash: createHash('sha256').update(title).digest('hex'),
  label: title,
});

export const DELIVERABLES = {
  design: deliverable('Solution design document'),
  release: deliverable('Release for user acceptance testing'),
  production: deliverable('Production release'),
  training: deliverable('Training materials'),
  handbook: deliverable('Operations handbook'),
} as const;

const RACI: [keyof typeof DELIVERABLES, keyof typeof P, 'R' | 'A' | 'C' | 'I'][] = [
  ['design', 'layla', 'A'], ['design', 'yousef', 'R'], ['design', 'dana', 'R'], ['design', 'salma', 'C'], ['design', 'omar', 'I'],
  ['release', 'layla', 'A'], ['release', 'tariq', 'R'], ['release', 'sami', 'R'], ['release', 'lina', 'C'], ['release', 'salma', 'I'],
  ['production', 'layla', 'A'], ['production', 'yousef', 'R'], ['production', 'rami', 'C'], ['production', 'omar', 'I'],
  ['training', 'hana', 'A'], ['training', 'dana', 'R'], ['training', 'salma', 'C'],
  ['handbook', 'yousef', 'A'], ['handbook', 'sami', 'R'], ['handbook', 'rami', 'C'], ['handbook', 'layla', 'I'],
];

const entry = (c: pg.Client, v: {
  id: string;
  kind: string;
  title: string;
  owner?: string | null;
  named?: string[];
  status?: string;
  reviewOn?: string | null;
  fields: Record<string, unknown>;
  state?: string;
  origin?: string;
  why?: string | null;
  checkin?: string | null;
  sharing?: string;
}) =>
  c.query(
    `insert into register_entry (id, org_id, project_id, kind, title, owner_person_id, named_person_ids, status, raised_on, review_on, fields,
       state, origin, why, source_checkin_id, sharing, confirmed_by, created_by)
     values ($1, $2, $3, $4, $5, $6, $7, $8, '2027-03-01', $9, $10, $11, $12, $13, $14, $15, $16, $17)`,
    [
      v.id, DEMO.org, DEMO.project, v.kind, v.title, v.owner ?? null, v.named ?? [], v.status ?? (v.kind === 'benefit' ? 'planned' : 'open'),
      v.reviewOn ?? null, v.fields, v.state ?? 'confirmed', v.origin ?? 'deputy', v.why === undefined ? ((v.origin ?? 'deputy') === 'deputy' ? WHY[v.title]! : null) : v.why,
      v.checkin ?? null, v.sharing ?? 'internal', v.state === 'draft' ? null : LAYLA, LAYLA,
    ],
  );

/** Writes the fixture into the demo project. Call after prepareTestDatabase. */
export async function insertRegisterFixture(c: pg.Client): Promise<void> {
  await c.query('begin');
  try {
    const dana = await c.query("select id from commitment_checkin where task_id = $1 and person_id = $2 and checked_on = '2027-03-04'", [planId('ux'), P.dana]);
    SEEDED.danaCheckin = dana.rows[0].id as string;

    for (const r of RISKS) {
      await entry(c, {
        id: FIXTURE.risk(r.key),
        kind: 'risk',
        title: r.title,
        owner: r.owner,
        reviewOn: '2027-03-15',
        fields: { likelihood: r.likelihood, impact: r.impact, cause: null, effect: null, response: r.response, earlySign: r.earlySign },
        sharing: r.key === 'annex' ? 'external_safe' : 'internal',
      });
    }
    for (const a of ASSUMPTIONS) {
      await entry(c, { id: FIXTURE.assumption(a.key), kind: 'assumption', title: a.title, fields: { restsOn: null, whoCanConfirm: null, confirmBy: a.confirmBy } });
    }
    // The issue drafted from Dana's check-in: worded as a fact about the work, with the check-in kept apart.
    await entry(c, {
      id: FIXTURE.issue,
      kind: 'issue',
      title: TITLES.bookingFlow,
      owner: P.dana,
      fields: { impact: null, action: null },
      origin: 'checkin',
      why: null,
      checkin: SEEDED.danaCheckin,
    });
    await entry(c, {
      id: FIXTURE.dependencyHosting,
      kind: 'dependency',
      title: 'The client’s written approval of the hosting company.',
      fields: { onPartyId: DEMO.partyClient, onPersonId: null, needed: null, neededBy: '2027-03-15', direction: 'we_wait' },
    });
    await entry(c, {
      id: FIXTURE.dependencyInterface,
      kind: 'dependency',
      title: 'The interface specification of the hospital information system.',
      owner: P.yousef,
      fields: { onPartyId: DEMO.partyClient, onPersonId: null, needed: null, neededBy: '2027-01-25', direction: 'we_wait' },
    });
    for (const [n, title, measure] of [
      [1, 'Patients book appointments without calling the clinic.', 'Bookings made through the portal, compared with bookings by phone.'],
      [2, 'Patients see their test results and request prescription renewals in the portal.', 'Results viewed and renewal requests received through the portal.'],
    ] as const) {
      await entry(c, { id: FIXTURE.benefit(n), kind: 'benefit', title, owner: P.omar, fields: { measure, startingValue: null, target: null, targetDate: null } });
    }
    await entry(c, {
      id: FIXTURE.lesson,
      kind: 'lesson',
      title: 'A single review workshop settles comments faster.',
      owner: P.hana,
      named: [P.yousef],
      fields: { whatHappened: 'The design review ran as one workshop.', learned: null, nextTime: null },
      origin: 'manager',
    });
    // Waiting for the managers: a draft, and a confirmed duplicate set aside with its reason.
    await entry(c, { id: FIXTURE.draftAssumption, kind: 'assumption', title: TITLES.testers, owner: P.yousef, fields: { restsOn: null, whoCanConfirm: null, confirmBy: null }, state: 'draft' });
    await entry(c, { id: FIXTURE.setAside, kind: 'risk', title: `${TITLES.hosting} (again)`, owner: P.yousef, fields: { likelihood: null, impact: null, cause: null, effect: null, response: null, earlySign: null } });
    await c.query("update register_entry set state = 'set_aside', set_aside_by = $2, set_aside_reason = 'A duplicate of R3.' where id = $1", [FIXTURE.setAside, LAYLA]);
    await c.query(
      `insert into register_proposal (id, org_id, project_id, subject_table, subject_id, read_version, action, changes, reason, origin, created_by)
       values ($1, $2, $3, 'register_entry', $4, 1, 'change', $5, 'Yousef’s comment says the approval has been asked for.', 'deputy', $6)`,
      [FIXTURE.proposal, DEMO.org, DEMO.project, FIXTURE.risk('hosting'), { review_on: '2027-03-11' }, LAYLA],
    );

    // Stakeholders: everyone on the project but the project manager, and a named group still a draft.
    const ratings: Partial<Record<keyof typeof P, [string, string]>> = { salma: ['high', 'high'], khalid: ['medium', 'low'], rami: ['medium', 'high'] };
    const parties: Record<keyof typeof P, string> = {
      layla: DEMO.partyUs, hana: DEMO.partyUs, yousef: DEMO.partyUs, omar: DEMO.partyUs, dana: DEMO.partyUs, tariq: DEMO.partyUs, sami: DEMO.partyUs,
      lina: DEMO.partyUs, salma: DEMO.partyClient, khalid: DEMO.partyClient, rami: DEMO.partyVendor,
    };
    for (const person of Object.keys(P) as (keyof typeof P)[]) {
      if (person === 'layla') continue;
      const [influence, interest] = ratings[person] ?? [null, null];
      await c.query(
        `insert into stakeholder (id, org_id, project_id, person_id, party_id, influence, interest, relationship_owner_id, state, origin, confirmed_by, created_by)
         values ($1, $2, $3, $4, $5, $6, $7, $8, 'confirmed', 'team', $9, $9)`,
        [FIXTURE.stakeholder(person), DEMO.org, DEMO.project, P[person], parties[person], influence, interest, person === 'salma' ? P.layla : null, LAYLA],
      );
    }
    // A manager rated a colleague: only the managers read it.
    await c.query("update stakeholder set influence = 'high', interest = 'medium' where id = $1", [FIXTURE.stakeholder('omar')]);
    await c.query(
      "insert into stakeholder (id, org_id, project_id, party_id, group_name, state, origin, created_by) values ($1, $2, $3, $4, 'Qamar’s clinic staff', 'draft', 'manager', $5)",
      [FIXTURE.draftStakeholder, DEMO.org, DEMO.project, DEMO.partyClient, LAYLA],
    );
    await c.query(
      `insert into stakeholder_assessment (id, org_id, project_id, stakeholder_id, attitude, engagement_now, engagement_wanted, needs, approach, assessed_by)
       values ($1, $2, $3, $4, 'supportive', 'medium', 'high', 'Early sight of the design.', 'A short call before each review.', $5)`,
      [FIXTURE.assessment, DEMO.org, DEMO.project, FIXTURE.stakeholder('salma'), LAYLA],
    );

    // The responsibility matrix, and its activity row.
    for (const [row, person, letter] of RACI) {
      const d = DELIVERABLES[row];
      await c.query(
        `insert into raci_assignment (id, org_id, project_id, subject_kind, deliverable_fact_id, deliverable_fact_key, deliverable_fact_hash,
           deliverable_fact_label, person_id, letter, state, origin, why, confirmed_by, created_by)
         values (app.uuidv7(), $1, $2, 'deliverable', $3, $4, $5, $6, $7, $8, 'confirmed', 'deputy', 'From the fixture.', $9, $9)`,
        [DEMO.org, DEMO.project, d.id, d.key, d.hash, d.label, P[person], letter, LAYLA],
      );
    }
    for (const [person, letter] of [['layla', 'A'], ['hana', 'R'], ['salma', 'I']] as const) {
      await c.query(
        `insert into raci_assignment (id, org_id, project_id, subject_kind, activity, person_id, letter, state, origin, why, confirmed_by, created_by)
         values (app.uuidv7(), $1, $2, 'activity', 'Progress report every two weeks', $3, $4, 'confirmed', 'deputy', 'From the fixture.', $5, $5)`,
        [DEMO.org, DEMO.project, P[person], letter, LAYLA],
      );
    }

    // The communication plan.
    const team = [P.yousef, P.dana, P.tariq, P.sami, P.lina];
    for (const [key, what, party, group, frequency, owner, named, kind] of [
      ['report', 'Send the Client a written progress report', DEMO.partyClient, null, 'Every two weeks', P.hana, [], 'report'],
      ['steering', 'Report progress to the steering committee', null, 'Sponsors on both sides', 'Monthly', P.layla, [], 'meeting'],
      ['standup', 'Team stand-up', null, 'Delivery team', 'Daily', P.yousef, team, 'meeting'],
      ['breach', 'Notify the Client of any personal data breach', DEMO.partyClient, null, 'Within 24 hours of becoming aware of it', P.layla, [], 'message'],
    ] as const) {
      await c.query(
        `insert into communication_item (id, org_id, project_id, what, audience_party_id, audience_group, frequency, owner_person_id, named_person_ids, kind,
           state, origin, confirmed_by, created_by)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'confirmed', 'contract', $11, $11)`,
        [FIXTURE.message(key), DEMO.org, DEMO.project, what, party, group, frequency, owner, named, kind, LAYLA],
      );
    }

    // Quality checks on two deliverables: Yousef holds R on the design document, nothing on the training materials.
    for (const [id, d, text] of [
      [FIXTURE.checkDesign, DELIVERABLES.design, 'The client signs off every section.'],
      [FIXTURE.checkTraining, DELIVERABLES.training, 'Trainers rehearse each module once.'],
    ] as const) {
      await c.query(
        `insert into quality_check (id, org_id, project_id, subject_kind, deliverable_fact_id, deliverable_fact_key, deliverable_fact_hash,
           deliverable_fact_label, check_text, state, origin, confirmed_by, created_by)
         values ($1, $2, $3, 'deliverable', $4, $5, $6, $7, $8, 'confirmed', 'manager', $9, $9)`,
        [id, DEMO.org, DEMO.project, d.id, d.key, d.hash, d.label, text, LAYLA],
      );
    }

    // A client request with its open decision, and a general decision involving the sponsor.
    await c.query(
      `insert into change_request (id, org_id, project_id, origin, request, received_on, from_person_id, assess_by, created_by)
       values ($1, $2, $3, 'client', 'Please train 60 of our staff as trainers before go-live.', '2027-03-10', $4, '2027-03-24', $5)`,
      [FIXTURE.change, DEMO.org, DEMO.project, P.salma, LAYLA],
    );
    const options = (labels: string[]) => JSON.stringify(labels.map((label, i) => ({ id: `o${i + 1}`, label, origin: 'code', consequence: null })));
    await c.query(
      `insert into decision (id, org_id, project_id, kind, question, change_request_id, involved_person_ids, options, raised_on, created_by)
       values ($1, $2, $3, 'request', 'Is training 60 trainers a change?', $4, $5, $6, '2027-03-10', $7)`,
      [FIXTURE.requestDecision, DEMO.org, DEMO.project, FIXTURE.change, [P.yousef, P.omar], options(['Treat it as in scope', 'Treat it as a change', 'Ask the client first']), LAYLA],
    );
    await c.query(
      `insert into decision (id, org_id, project_id, kind, question, involved_person_ids, options, raised_on, decide_by, created_by)
       values ($1, $2, $3, 'general', 'Who asks Qamar for the hosting approval?', $4, $5, '2027-03-10', '2027-03-12', $6)`,
      [FIXTURE.sponsorDecision, DEMO.org, DEMO.project, [P.omar], options(['The sponsor', 'The project manager']), LAYLA],
    );

    // Links: the hosting risk threatens its task; the Annex A risk was raised in the request's decision.
    await c.query(
      "insert into record_link (id, org_id, project_id, from_type, from_id, to_type, to_id, relation, created_by) values ($1, $2, $3, 'register_entry', $4, 'plan_task', $5, 'threatens', $6)",
      [FIXTURE.linkHosting, DEMO.org, DEMO.project, FIXTURE.risk('hosting'), planId('hosting'), LAYLA],
    );
    await c.query(
      "insert into record_link (id, org_id, project_id, from_type, from_id, to_type, to_id, relation, created_by) values ($1, $2, $3, 'register_entry', $4, 'plan_task', $5, 'threatens', $6)",
      [FIXTURE.linkAnnex, DEMO.org, DEMO.project, FIXTURE.risk('annex'), planId('m4'), LAYLA],
    );
    await c.query(
      "insert into gap_check_answer (id, org_id, project_id, check_code, subject_key, fingerprint, reason, answered_by) values ($1, $2, $3, 'assumption_unconfirmed', $4, repeat('d', 64), 'Annex A is being chased through the open question to Qamar.', $5)",
      [FIXTURE.gap, DEMO.org, DEMO.project, FIXTURE.assumption('annex'), LAYLA],
    );
    await c.query('commit');
  } catch (e) {
    await c.query('rollback');
    throw e;
  }
}

/** An observer on the demo project: a member of the organisation who reads what is shared with observers. */
export const OBSERVER = { id: '01a230a2-0000-7000-8000-0000000000c1', email: 'observer@example.test', name: 'Project observer' } as const;

/** Adds the observer to the demo organisation and project. */
export async function addObserver(c: pg.Client): Promise<void> {
  await c.query('insert into auth."user" (id, name, email, email_verified) values ($1, $2, $3, true)', [OBSERVER.id, OBSERVER.name, OBSERVER.email]);
  await c.query('insert into app_user (id, email, name, email_verified) values ($1, $2, $3, true)', [OBSERVER.id, OBSERVER.email, OBSERVER.name]);
  await c.query("insert into membership (id, org_id, user_id, role) values (app.uuidv7(), $1, $2, 'member')", [DEMO.org, OBSERVER.id]);
  await c.query("insert into project_member (id, org_id, project_id, user_id, role, party_id) values (app.uuidv7(), $1, $2, $3, 'observer', $4)", [
    DEMO.org, DEMO.project, OBSERVER.id, DEMO.partyUs,
  ]);
}

/** Every register table of step 3b, and the two views over the entries. */
export const REGISTER_TABLES = [
  'register_entry',
  'stakeholder',
  'stakeholder_assessment',
  'raci_assignment',
  'communication_item',
  'quality_check',
  'register_proposal',
  'budget_line',
  'cost_import',
  'cost_entry',
  'change_request',
  'decision',
  'record_link',
  'gap_check_answer',
] as const;
export const REGISTER_VIEWS = ['risk_register', 'raid_log'] as const;
