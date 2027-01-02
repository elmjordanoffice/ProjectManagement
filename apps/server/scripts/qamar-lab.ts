/**
 * Qamar lab results app (docs/knowledge-and-archive.md sections 21.1 and 21.2): demo data, fictional and
 * written by us. The third demo project, Step by step, that Sarab Systems delivered to Qamar Health
 * Cluster in 2026, played through the server's own routes in process, one day at a time with the
 * project's day pinned to the day played, and its stored times then placed on those days (story-days.ts),
 * so every record carries the day it would have had. It is the
 * project the archive and the organisation's lessons are shown on.
 *
 * It plays from Sunday 1 March 2026 to Monday 30 November 2026 and leaves the project in Closing, not
 * archived, with CR-2's signed copy missing, so of the archive's ten checks only `signed_copy_missing`
 * fires:
 * - Hana Aziz creates the project through the New project route with its people; those with an account
 *   join by accepting their invitations. The agreement is added and read (Deputy answering from the
 *   hand-written fixture apps/e2e/fixtures/qamar-lab-reading.ts) and every fact confirmed, with "About
 *   the contract". The charter, scope statement and Schedule are approved; the Schedule's second
 *   version replaces the first on 14 September.
 * - Qamar approves the hosting environment seven weeks after the request; CR-1 and CR-2 are sent and
 *   signed; "Release to patients" slips from 30 September to 28 October by a decision; Go-live is
 *   delivered and accepted by Qamar in the app; Payment requests 1 and 2 are sent; two files sit on
 *   tasks; the lessons L1 to L4 are confirmed; the milestone and closure report is sent; the stage moves
 *   to Closing.
 * - The archive's own files (the hosting letter, CR-1's signed copy, the acceptance certificate, the user
 *   guide and the go-live photo) are added through the archive's route on the days they came, each shared
 *   as section 17 reads: the team, the sponsor and Qamar Health Cluster as each file says.
 *
 * Deputy is on only while the agreement is read; everything else plays with Deputy off, as a project
 * manager works without it.
 */
import { DEMO, type Connection } from '@almodeer/db';
import { ORG_HEADER, type createApp } from '../src/app';
import { sampleFile } from './sample-files';
import { placeInStory, type StoryMarks } from './story-days';
import { clientOf, signInDev } from './wadi-ghaim';

type App = ReturnType<typeof createApp>['app'];
type Api = ReturnType<typeof clientOf>;


export type QlrPerson = 'hana' | 'yousef' | 'omar' | 'salma';

export const QLR_PROJECT = {
  name: 'Qamar lab results app',
  code: 'QLR',
  client: 'Qamar Health Cluster',
  startsOn: '2026-03-01',
  finishesOn: '2026-09-30',
} as const;
/** The day the play stops: the stage moved to Closing. */
export const QLR_CLOSING = '2026-11-30';
/** The demo's today, which the archive's journeys read QLR on. */
export const QLR_TODAY = '2027-03-10';

/** QLR's people, as the New project page's third step adds them; Dana Yassin has no account. */
const PEOPLE = [
  { key: 'yousef', name: 'Yousef Karim', title: 'Technical lead', email: 'yousef@sarab.example', role: 'team', joins: true },
  { key: 'omar', name: 'Omar Saleh', title: 'Delivery director', email: 'omar@sarab.example', role: 'sponsor', joins: true },
  { key: 'dana', name: 'Dana Yassin', title: 'UX designer', email: 'dana@sarab.example', role: 'team', joins: false },
  { key: 'salma', name: 'Salma Rahman', title: 'Director of digital health', email: 'salma@qamar-health.example', role: 'client_rep', joins: true },
] as const;

/**
 * The lessons Hana Aziz confirms between 23 and 26 November 2026 (section 21.2). Their cost or saving,
 * tags and who may learn from them are step 3h-b's, set by its own fixture module.
 */
export const QLR_LESSONS = [
  {
    key: 'L1',
    on: '2026-11-23',
    title: 'Hosting approval took seven weeks, not ten working days.',
    whatHappened:
      'Qamar Health Cluster approved the hosting environment seven weeks after our request, though clause 4.1 gives ten working days, and go-live moved to 28 October 2026.',
    learned: "Qamar's review starts only once the hosting form reaches its IT security office.",
    nextTime: "Send the hosting form to Qamar's IT security office in the first week, and log the approval as a dependency with its date.",
  },
  {
    key: 'L2',
    on: '2026-11-24',
    title: 'Arabic test scripts came late.',
    whatHappened: 'Writing the Arabic test scripts after the English ones left two weeks of testing for Arabic.',
    learned: 'Test scripts in both languages take as long to write as the English ones alone, twice over.',
    nextTime: 'Write both together.',
  },
  {
    key: 'L3',
    on: '2026-11-25',
    title: 'Training clinic staff in groups of eight worked.',
    whatHappened: 'Small groups needed fewer repeat sessions.',
    learned: 'Groups of eight leave time for every person to try each step.',
    nextTime: 'Plan training in groups of eight.',
  },
  {
    key: 'L4',
    on: '2026-11-26',
    title: 'We priced the results screen too low.',
    whatHappened: 'Internal margin.',
    learned: 'The results screen took more design rounds than the estimate allowed.',
    nextTime: 'Price screens that patients read with a design round for each language.',
  },
] as const;

/** The ids the play wrote, for the tests, the journeys and the other fixture modules that build on QLR. */
export interface QamarLabIds {
  project: string;
  code: string;
  partyUs: string;
  partyClient: string;
  people: Record<string, string>;
  contract: string;
  tasks: Record<'design' | 'hosting' | 'test' | 'train' | 'release' | 'goLive', string>;
  plans: Record<'charter' | 'scope' | 'schedule1' | 'schedule2', string>;
  outgoing: Record<'pr1' | 'pr2' | 'cr1' | 'cr2', string>;
  changes: Record<'cr1' | 'cr2', string>;
  report: string;
  acceptance: string;
  lessons: Record<(typeof QLR_LESSONS)[number]['key'], string>;
  attachments: Record<'testReport' | 'resultsScreen', string>;
  /** The files added to the archive (section 21.2). */
  files: Record<'hosting' | 'cr1Signed' | 'certificate' | 'userGuide' | 'photo', string>;
}

export interface QamarLabOptions {
  app: App;
  /** The server's settings, whose pinned day the play moves day by day. */
  env: { ALMODEER_TODAY?: string; APP_ORIGIN: string };
  /** Runs every queued job, as the worker would. */
  drain: () => Promise<void>;
  /** The database the server writes to, as its owner or a superuser, to place the play's times on the days of its story. */
  database: Connection;
  /** Switches Deputy on (answering from the hand-written fixture) or off for what follows. */
  deputy: (on: boolean) => void;
}

/** Adds a file through the server's upload routes as the person the cookie signs in. */
async function upload(app: App, cookie: string, origin: string, url: string, bytes: Buffer, name: string, fields: Record<string, string> = {}): Promise<{ id: string }> {
  const form = new FormData();
  form.set('file', new Blob([new Uint8Array(bytes)]), name);
  for (const [k, v] of Object.entries(fields)) form.set(k, v);
  const res = await app.fetch(new Request(`http://localhost${url}`, { method: 'POST', headers: { cookie, [ORG_HEADER]: DEMO.org, origin }, body: form }));
  if (res.status !== 201) throw new Error(`Adding ${name} failed: ${res.status} ${await res.text()}`);
  return (await res.json()) as { id: string };
}

/**
 * Runs this process's queued jobs until `done` holds, for at most `seconds`: a job another worker took is
 * waited for, since its outcome lands in the same database. Says whether it came to that.
 */
async function comes(o: QamarLabOptions, done: () => Promise<boolean>, seconds: number): Promise<boolean> {
  for (const until = Date.now() + seconds * 1000; ; ) {
    await o.drain();
    if (await done()) return true;
    if (Date.now() > until) return false;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
}

/** Waits for what the story can't go on without. */
async function settle(o: QamarLabOptions, done: () => Promise<boolean>): Promise<void> {
  if (!(await comes(o, done, 120))) throw new Error('A job of the Qamar lab results app fixture did not finish within two minutes.');
}

/** Plays Qamar lab results app's history from 1 March to 30 November 2026 through the server's routes. */
export async function playQamarLab(o: QamarLabOptions): Promise<QamarLabIds> {
  const U = DEMO.users;
  const cookies = new Map<QlrPerson, string>();
  for (const who of ['hana', 'yousef', 'omar', 'salma'] as const) cookies.set(who, await signInDev(o.app, U[who].email, o.env.APP_ORIGIN));
  const as = (who: QlrPerson): Api => clientOf(o.app, cookies.get(who)!);
  const marks: StoryMarks = [];
  const on = (day: string) => {
    o.env.ALMODEER_TODAY = day;
    marks.push({ at: new Date(), day });
  };
  const hana = as('hana');
  const salma = as('salma');

  // Sunday 1 March 2026: Hana Aziz creates the project, Step by step, with its people, and becomes its project manager.
  on('2026-03-01');
  const made = await hana.newProject.create.mutate({
    name: QLR_PROJECT.name,
    code: QLR_PROJECT.code,
    client: QLR_PROJECT.client,
    ourParty: null,
    startsOn: QLR_PROJECT.startsOn,
    finishesOn: QLR_PROJECT.finishesOn,
    template: 'step_by_step',
    approach: 'step_by_step',
    managerId: null,
    clientPart: 'our_side',
    people: PEOPLE.map((p) => ({ name: p.name, email: p.email, roleTitle: p.title, role: p.role })),
    language: 'en',
  });
  const project = made.projectId;
  const parties = { us: made.ourPartyId, client: made.clientPartyId! };
  for (const p of PEOPLE) {
    if (!p.joins) continue;
    const guest = p.role === 'client_rep';
    const invited = await hana.invitations.create.mutate({ email: p.email, orgRole: guest ? 'guest' : 'member', projectId: project, projectRole: p.role, partyId: guest ? parties.client : undefined });
    await as(p.key as QlrPerson).invitations.accept.mutate({ id: invited.id });
  }
  const people = Object.fromEntries((await hana.projects.people.query({ projectId: project })).parties.flatMap((pa) => pa.people.map((pe) => [pe.name, pe.id] as const)));
  const person = (name: string) => people[name]!;

  // The agreement, added and read with Deputy on, every fact confirmed.
  const hanaCookie = cookies.get('hana')!;
  const contract = (await upload(o.app, hanaCookie, o.env.APP_ORIGIN, `/api/projects/${project}/documents`, sampleFile('contracts/qamar-lab-contract.docx'), 'qamar-lab-contract.docx', { kind: 'contract', title: 'Qamar lab results app agreement' })).id;
  // A worker of a server running beside the play (an end-to-end server's) may take a job first, so each
  // step waits for its outcome, whoever runs it, draining this process's own worker as it waits.
  await settle(o, async () => (await hana.projects.documents.query({ projectId: project })).every((d) => d.status !== 'uploaded' && d.status !== 'parsing'));
  o.deputy(true);
  await hana.reading.start.mutate({ projectId: project });
  await settle(o, async () => {
    const run = (await hana.reading.state.query({ projectId: project })).run;
    return run?.status === 'succeeded' || run?.status === 'failed';
  });
  o.deputy(false);
  for (const item of await hana.reading.items.query({ projectId: project })) {
    if (item.reviewStatus === 'proposed') await hana.reading.review.mutate({ action: 'confirm', itemId: item.id, version: item.version });
  }
  const terms = (await hana.reading.items.query({ projectId: project })).filter((i) => i.kind === 'payment_term');
  const term = (trigger: string) => terms.find((t) => (t.fields as { trigger: string }).trigger === trigger)!.id;
  // "About the contract": the fee of clause 8.1, VAT not stated, and the thirty days of clause 8.2.
  const found = await hana.contract.propose.query({ projectId: project });
  const fee = found.fees.find((f) => f.clause === '8.1' && f.currency === 'SAR')!;
  const period = found.paymentPeriods.find((p) => p.daysToPay === 30)!;
  await hana.contract.confirm.mutate({
    projectId: project,
    clientPartyId: parties.client,
    fee: { passageId: fee.passageId, quote: fee.quote, amount: fee.amount, currency: fee.currency },
    vat: { basis: 'not_stated' },
    payFactId: period.fact.id,
  });

  // The Schedule: the work, and Go-live owed to Qamar Health Cluster by 30 September 2026 (Clause 4.3).
  const add = async (name: string, extra: { parentId?: string; duration?: number; milestone?: boolean; deadline?: string } = {}) =>
    (await hana.plan.addTask.mutate({ projectId: project, name, ...extra })).id;
  const versionOf = async (id: string) => (await hana.plan.get.query({ projectId: project })).tasks.find((t) => t.id === id)!.version;
  const design = await add('Design the results screen', { duration: 15 });
  const hosting = await add('Set up the hosting environment', { duration: 10 });
  const test = await add('Test with clinic staff', { duration: 15 });
  const train = await add('Train clinic staff', { duration: 10 });
  const release = await add('Release to patients', { duration: 5, deadline: '2026-09-30' });
  const goLive = await add('Go-live', { milestone: true, deadline: '2026-09-30' });
  await hana.plan.updateTask.mutate({ taskId: goLive, version: await versionOf(goLive), deadlineSource: 'Clause 4.3', owedToPartyId: parties.client });
  await hana.plan.addLinks.mutate({
    projectId: project,
    links: [
      { predecessorId: design, successorId: test },
      { predecessorId: hosting, successorId: test },
      { predecessorId: test, successorId: train },
      { predecessorId: train, successorId: release },
      { predecessorId: release, successorId: goLive },
    ],
  });
  for (const [task, who] of [[design, 'Dana Yassin'], [hosting, 'Yousef Karim'], [test, 'Yousef Karim'], [train, 'Hana Aziz'], [release, 'Hana Aziz']] as const) {
    await hana.plan.assign.mutate({ taskId: task, assignees: [{ personId: person(who), allocation: 100 }], expected: [] });
  }
  await hana.plan.saveBaseline.mutate({ projectId: project });

  // The charter, the scope statement and the Schedule, composed from the confirmed facts and approved.
  await hana.plans.draft.mutate({ projectId: project, kinds: ['charter', 'scope', 'schedule'], language: 'en' });
  const draftOf = async (kind: 'charter' | 'scope' | 'schedule') => {
    const v = await hana.plans.get.query({ projectId: project, kind });
    return { id: v.version!.id, rowVersion: v.version!.rowVersion };
  };
  const approve = async (kind: 'charter' | 'scope' | 'schedule') => {
    const d = await draftOf(kind);
    await hana.plans.approve.mutate({ versionId: d.id, rowVersion: d.rowVersion, withoutReview: true });
    return d.id;
  };
  // The project moves through its stages as the work does, so the archive files each record under the stage it was in.
  const stage = async (to: 'planning' | 'executing' | 'closing') => {
    const readiness = await hana.readiness.get.query({ projectId: project });
    await hana.readiness.moveStage.mutate({ projectId: project, stage: to, rowVersion: readiness.rowVersion! });
  };
  const charter = await approve('charter');
  await stage('planning');
  const scope = await approve('scope');
  const schedule1 = await approve('schedule');

  // Payment request 1: 30% on signing, sent on 15 March, as the work starts.
  on('2026-03-15');
  await stage('executing');
  const sendPayment = async (made: { ok: true; id: string } | { ok: false; problem: string }, sentOn: string) => {
    if (!made.ok) throw new Error(`Payment request refused: ${made.problem}`);
    const doc = await hana.outgoing.get.query({ projectId: project, id: made.id });
    const approved = await hana.outgoing.approve.mutate({ id: made.id, version: doc.version! });
    await hana.outgoing.markSent.mutate({ id: made.id, version: approved.version, sentOn, share: ['sponsor'] });
    return made.id;
  };
  const pr1 = await sendPayment((await hana.payments.fromEvent.mutate({ projectId: project, payFactId: term('Signing'), on: '2026-03-15', note: 'The agreement was signed.' })) as never, '2026-03-15');

  // Hosting: asked for on 5 April, approved by Qamar on 24 May, seven weeks later; Yousef's task done that day.
  const done = async (task: string, day: string) => {
    on(day);
    await hana.plan.setProgressMany.mutate({ projectId: project, tasks: [{ taskId: task, version: await versionOf(task), status: 'done' }] });
  };
  await done(design, '2026-04-30');
  await done(hosting, '2026-05-24');
  // Files are added to the archive through its own route, each with what it is, its lifecycle and who reads it.
  const archive = (file: string, name: string, f: { kind?: string; lifecycle?: string; description?: string; roles?: string[]; parties?: string[]; signedCopyOf?: string }) =>
    upload(o.app, hanaCookie, o.env.APP_ORIGIN, `/api/projects/${project}/archive`, sampleFile(file), name, {
      ...(f.kind ? { kind: f.kind } : {}),
      ...(f.lifecycle ? { lifecycle: f.lifecycle } : {}),
      ...(f.description ? { description: f.description } : {}),
      ...(f.signedCopyOf ? { signedCopyOf: f.signedCopyOf } : {}),
      roles: JSON.stringify(f.roles ?? []),
      parties: JSON.stringify(f.parties ?? []),
    });
  const hostingLetter = (
    await archive('archive/qlr-hosting-approval.pdf', 'Hosting approval letter.pdf', { kind: 'correspondence', lifecycle: 'received', roles: ['team'] })
  ).id;

  // CR-1, "Show results in Arabic first": received from Salma on 1 June, treated as a change, sent on 2 June, signed on 9 June.
  const changeRequest = async (request: string, receivedOn: string, sentOn: string, signedOn: string) => {
    on(receivedOn);
    const recorded = await hana.changes.record.mutate({ projectId: project, request, receivedOn, fromPersonId: person('Salma Rahman'), origin: 'client', language: 'en' });
    const change = await hana.changes.get.query({ projectId: project, id: recorded.id });
    const decision = change.decisions.at(-1)!;
    const decided = await hana.decisions.decide.mutate({
      id: decision.id,
      version: decision.version!,
      optionId: 'change',
      reason: 'Qamar Health Cluster asked for it, and both sides agree it is a change to the scope.',
      agreedWith: [],
      lookBackOn: null,
      language: 'en',
    });
    const documentId = decided.documentId!;
    let doc = (await hana.changes.get.query({ projectId: project, id: recorded.id })).document!;
    const edited = await hana.changes.editDocument.mutate({
      id: documentId,
      version: doc.version,
      change: request,
      effects: { scope: request, dates: 'None.', fee: 'None.' },
    });
    const approved = await hana.changes.approve.mutate({ id: documentId, version: edited.version });
    on(sentOn);
    const sent = await hana.changes.markSent.mutate({ id: documentId, version: approved.version, sentOn, share: ['sponsor', 'team'] });
    on(signedOn);
    await hana.changes.outcome.mutate({ id: documentId, version: sent.version, outcome: 'signed', on: signedOn });
    // Neither moves a date nor the fee, and the work of each was planned the day it was signed.
    await hana.changes.carry.mutate({ projectId: project, id: recorded.id, part: 'work', as: 'done' });
    doc = (await hana.changes.get.query({ projectId: project, id: recorded.id })).document!;
    return { change: recorded.id, document: doc.id };
  };
  const cr1 = await changeRequest('Show results in Arabic first.', '2026-06-01', '2026-06-02', '2026-06-09');
  // Its signed copy, a scan, kept beside its frozen copy.
  const cr1Signed = (
    await archive('archive/qlr-cr1-signed-scan.pdf', 'CR-1 signed.pdf', {
      signedCopyOf: cr1.document,
      description: 'CR-1, Show results in Arabic first, signed by both parties.',
      roles: ['sponsor'],
      parties: [parties.client],
    })
  ).id;

  // The Schedule's second version, Go-live planned for 28 October: approved on 14 September, the first replaced.
  on('2026-09-14');
  const schedule = await hana.plans.get.query({ projectId: project, kind: 'schedule' });
  await hana.plans.newVersion.mutate({ documentId: schedule.documentId! });
  const schedule2 = await approve('schedule');
  // "Release to patients" will miss 30 September: Hana says so, and decides the slip, moving it to 28 October.
  await hana.commitments.checkIn.mutate({ projectId: project, taskId: release, personId: person('Hana Aziz'), confidence: 'will_miss', note: 'Waiting on the hosting delay.' });
  await hana.dates.prepare.mutate({ projectId: project });
  const slipId = (await hana.decisions.list.query({ projectId: project })).decisions.find((d) => d.kind === 'slip' && d.status === 'open')!.id;
  const slip = await hana.decisions.get.query({ projectId: project, id: slipId });
  await hana.decisions.decide.mutate({
    id: slipId,
    version: slip.decision.version,
    optionId: 'move_date',
    reason: 'The hosting environment was approved seven weeks late.',
    agreedWith: [],
    lookBackOn: null,
    newDueOn: '2026-10-28',
    language: 'en',
  });
  await done(test, '2026-09-30');
  await done(train, '2026-10-15');

  // CR-2, "Add a results history screen": sent on 20 October, its outcome recorded as signed, with no signed copy attached.
  const cr2 = await changeRequest('Add a results history screen.', '2026-10-19', '2026-10-20', '2026-10-22');

  // Go-live: delivered on 28 October, shared with Qamar, accepted by Salma in the app on 3 November.
  await done(release, '2026-10-28');
  const delivered = await hana.acceptance.deliver.mutate({ taskId: goLive, deliveredOn: '2026-10-28', reviewRuleId: null, payFactId: term('Acceptance of the delivery under clause 4.3') });
  const shared = await hana.acceptance.share.mutate({ id: delivered.id, version: delivered.version });
  on('2026-11-03');
  await salma.acceptance.answer.mutate({ projectId: project, id: delivered.id, version: shared.version, accept: true, note: null });
  await done(goLive, '2026-11-03');
  // The acceptance certificate (a scan), the user guide (a digital PDF of six pages) and the go-live photo.
  const certificate = (
    await archive('archive/qlr-acceptance-certificate-scan.pdf', 'Acceptance certificate.pdf', {
      kind: 'approval',
      lifecycle: 'signed',
      description: "Qamar's signed acceptance certificate for the go-live delivery.",
      roles: ['sponsor'],
      parties: [parties.client],
    })
  ).id;
  const userGuide = (
    await archive('archive/qlr-user-guide.pdf', 'User guide.pdf', { kind: 'deliverable', lifecycle: 'approved', roles: ['team', 'sponsor'], parties: [parties.client] })
  ).id;
  const photo = (
    await archive('archive/qlr-go-live.jpg', 'Go-live day.jpg', {
      kind: 'photo',
      lifecycle: 'received',
      description: 'The results screen at the first clinic on go-live day.',
      roles: ['team', 'sponsor'],
    })
  ).id;

  // Task files: the test report on "Test with clinic staff", the results screen on "Design the results screen".
  // Each is posted with a comment, so whoever reads the task reads its file.
  const attach = async (task: string, file: string, name: string, body: string) => {
    const id = (await upload(o.app, hanaCookie, o.env.APP_ORIGIN, `/api/tasks/${task}/attachments`, sampleFile(file), name)).id;
    await hana.tasks.addComment.mutate({ taskId: task, body, files: [id] });
    return id;
  };
  const testReport = await attach(test, 'archive/qlr-test-report.xlsx', 'Test report.xlsx', 'The clinic staff test report.');
  const resultsScreen = await attach(design, 'archive/qlr-results-screen.png', 'Results screen.png', 'The results screen as designed.');

  // Payment request 2: 70% on acceptance of the delivery under clause 4.3, sent on 10 November.
  on('2026-11-10');
  const pr2 = await sendPayment((await hana.payments.fromAcceptance.mutate({ acceptanceId: delivered.id })) as never, '2026-11-10');

  // The lessons, confirmed by Hana between 23 and 26 November.
  const lessons = {} as QamarLabIds['lessons'];
  for (const l of QLR_LESSONS) {
    on(l.on);
    lessons[l.key] = (
      await hana.registers.create.mutate({
        projectId: project,
        kind: 'lesson',
        entry: { title: l.title, description: null, ownerPersonId: person('Hana Aziz'), namedPersonIds: [], reviewOn: null, sharing: 'internal' },
        fields: { whatHappened: l.whatHappened, learned: l.learned, nextTime: l.nextTime },
      })
    ).id;
  }

  // 26 November: the milestone and closure report, sent to Qamar Health Cluster.
  on('2026-11-26');
  const report = await hana.reports.create.mutate({ projectId: project, kind: 'milestone_closure', language: 'en', milestoneTaskId: goLive });
  const composed = await hana.reports.get.query({ projectId: project, id: report.id, locale: 'en' });
  const approvedReport = await hana.reports.approve.mutate({ id: report.id, version: composed.version!, includeOnPurpose: false });
  await hana.reportDelivery.markSent.mutate({
    id: report.id,
    version: approvedReport.version,
    sentOn: '2026-11-26',
    share: ['sponsor'],
    recipients: [{ personId: person('Salma Rahman') }],
  });

  // 30 November: the stage moves to Closing.
  on(QLR_CLOSING);
  await stage('closing');
  // The files' text read for search, and their pages drawn for the preview, whoever's worker runs them. Where no
  // browser can start there is no preview, and the story is told without it.
  const files = () => Promise.all(Object.values({ hostingLetter, cr1Signed, certificate, userGuide, photo }).map((id) => hana.archive.file.query({ id })));
  await settle(o, async () => (await files()).every((f) => f.status !== 'uploaded'));
  await comes(o, async () => (await files()).every((f) => f.contentType !== 'application/pdf' || !!f.links?.pages.length), 30);

  // What the routes kept as a time reads, on the demo's day, as the day of the story it was done.
  await placeInStory(o.database, project, marks, QLR_TODAY);

  return {
    project,
    code: QLR_PROJECT.code,
    partyUs: parties.us,
    partyClient: parties.client,
    people,
    contract,
    tasks: { design, hosting, test, train, release, goLive },
    plans: { charter, scope, schedule1, schedule2 },
    outgoing: { pr1, pr2, cr1: cr1.document, cr2: cr2.document },
    changes: { cr1: cr1.change, cr2: cr2.change },
    report: report.id,
    acceptance: delivered.id,
    lessons,
    attachments: { testReport, resultsScreen },
    files: { hosting: hostingLetter, cr1Signed, certificate, userGuide, photo },
  };
}
