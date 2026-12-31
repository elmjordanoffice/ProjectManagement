import type { AppRouterInputs } from '@almodeer/server/router';
import { PlanPage } from '@/plans/PlanPage';
import { around, lists, plan as anyPlan, type Get, type List } from '../answers/plans';
import sources from '../answers/planSources.json';
import { portal } from '../answers/documents';
import { noneRead, said, state } from '../answers/contract';
import { Refused, served, type Answers } from '../served';

/** One that is written. */
type Plan = Extract<Get, { version: { id: string } }>;
type Version = Plan['version'];
type Kind = Get['kind'];
const plan = (at: string) => anyPlan(at) as Plan;
const read: Answers = { ...around, 'reading.items': sources.items, 'reading.findings': sources.findings, 'projects.document': said['projects.document'], 'plans.list': lists['7'] };
const page = (kind: Kind, answers: Answers, params: { version?: string; focus?: string } = {}) =>
  served({ at: `/plan/plans/${kind}`, params: { kind, ...params }, answers: { ...read, ...answers } }, () => <PlanPage kind={kind} versionId={params.version} focus={params.focus} />);
const as = (over: Partial<(typeof portal)['projects.list'][number]>) => ({ 'projects.list': portal['projects.list'].map((p) => ({ ...p, ...over })) });
const got = (of: Plan, over: Partial<Plan> = {}): Answers => ({ 'plans.get': { ...of, ...over } });
const versioned = (of: Plan, over: Partial<Version>): Plan => ({ ...of, version: { ...of.version, ...over } });
const none = (of: Plan, kind: Kind): Answers => ({ 'plans.get': { ...of, kind, version: null, versions: [], points: [], review: null, draftRun: null } });
const noDeputy: List = { ...lists['7'], ai: { available: false } };

/** A plan with one check of the app's own, about one row of its table. */
const onRow = (of: Plan, code: 'milestone_late' | 'row_without_accountable', section: string, row: number): Plan => {
  const value = of.version.content.sections[section];
  const [id, subject] = value?.block === 'matrix' ? [value.rows[row]!.id, value.rows[row]!.activity] : value?.block === 'table' ? [value.rows[row]!.id, value.rows[row]!.cells.milestone ?? ''] : [null, null];
  return { ...of, points: [...of.points, { ...of.points[0]!, id: 'row', origin: 'check', section, code, entryId: id, subject, weakness: null, why: null, usually: null, fix: null, words: null, refs: [] }] };
};

/** The server's part of writing and answering: what is typed and pressed is kept, as it would keep it. */
const kept = (from: Plan, over: Answers = {}): Answers => {
  let at = from;
  const changed = (next: Partial<Version>) => {
    at = { ...at, version: { ...at.version, ...next, rowVersion: at.version.rowVersion + 1 }, review: at.review && { ...at.review, stale: true } };
    return { rowVersion: at.version.rowVersion };
  };
  const answer = (ids: readonly string[], response: Plan['points'][number]['response'], reason?: string | null) => {
    const points = at.points.map((p) => (ids.includes(p.id) ? { ...p, response, reason: reason ?? null, rowVersion: p.rowVersion + 1, respondedOn: response === 'open' ? null : '2027-03-10', respondedBy: response === 'open' ? null : 'Layla Haddad' } : p));
    at = { ...at, points, review: at.review && { ...at.review, open: points.filter((p) => p.response === 'open').length } };
    return { ok: true };
  };
  return {
    'plans.get': () => at,
    'plans.editSection': ({ section, value }: AppRouterInputs['plans']['editSection']) => {
      const { content } = at.version;
      return changed({ content: { ...content, sections: { ...content.sections, [section]: value } } as Version['content'] });
    },
    'plans.respond': ({ challengeId, response, reason }: AppRouterInputs['plans']['respond']) => answer([challengeId], response, reason),
    'plans.respondAll': ({ challengeIds, response, reason }: AppRouterInputs['plans']['respondAll']) => answer(challengeIds, response, reason),
    'plans.approve': () => {
      at = { ...versioned(at, { status: 'approved', approvedOn: '2027-03-10', approvedBy: 'Layla Haddad' }), versions: at.versions.map((v, i) => (i ? v : { ...v, status: 'approved' as const, approvedOn: '2027-03-10', approvedBy: 'Layla Haddad' })) };
      return { ok: true };
    },
    'plans.newVersion': () => {
      const { version } = plan('8:charter');
      at = plan('8:charter');
      return { versionId: version.id };
    },
    'plans.refreshMilestones': () => {
      at = { ...at, scheduleOutOfDate: false };
      return changed({});
    },
    'plans.challenge': () => {
      const after = plan('3:charter');
      at = { ...at, points: [], review: { ...after.review!, status: 'running', open: 0, total: 0 } };
      setTimeout(() => (at = { ...at, points: after.points, review: after.review }), 1500);
      return { runId: 'x' };
    },
    'plans.export': { url: '#' },
    ...over,
  };
};

/** The schedule with two milestones more: hosting, due by the contract on a Saturday, and one of the manager's own. */
function contractDays(got: Plan): Plan {
  const { milestones } = got.version.content.sections;
  if (milestones?.block !== 'table') return got;
  const row = (id: string, milestone: string, contract: string, planned: string) => ({ ...milestones.rows[0]!, id, cells: { milestone, contract, planned } });
  const rows = [...milestones.rows.slice(0, 3), row('hosting', 'Production environment ready', '2027-05-15', '2027-05-01'), row('own', 'Design workshop held', '', '2027-05-20'), ...milestones.rows.slice(3)];
  const mark = { kind: 'day_off' as const, section: 'milestones', entryId: 'hosting', column: 'contract', name: 'Production environment ready', due: '2027-05-15', off: { on: '2027-05-15', by: '2027-05-13', holiday: false } };
  return { ...versioned(got, { content: { ...got.version.content, sections: { ...got.version.content.sections, milestones: { ...milestones, rows } } } }), marks: [...got.marks, mark] };
}
const charter = plan('3:charter');
const approved = plan('5:charter');
const both = plan('9:charter');
const LONG = 'The portal exchanges appointments, test results, prescriptions and messages with the hospital information system of every site of the cluster, through each of the interfaces that Annex A lists, and goes on doing so while the hospital changes from the old system to the new one, without any patient having to enter anything twice.';
const long = (() => {
  const { objectives } = charter.version.content.sections;
  if (objectives?.block !== 'list') return charter;
  const [first] = objectives.items;
  const items = Array.from({ length: 14 }, (_x, i) => ({ ...first!, id: `long${i}`, text: i % 3 ? first!.text : LONG }));
  return versioned(charter, { content: { ...charter.version.content, sections: { ...charter.version.content.sections, objectives: { ...objectives, items } } } });
})();

export default {
  /** Checked: three points beside the words they are about. Everything pressed and typed is kept. */
  charter: page('charter', kept(charter)),
  /** Written, and nobody has checked it. */
  ask: page('charter', kept(plan('2:charter'))),
  askAlone: page('charter', { ...kept(plan('2:charter')), 'plans.list': noDeputy }),
  ready: page('charter', kept(plan('4:charter'))),
  /** Every point is settled, and then a line was typed. */
  stale: page('charter', kept({ ...plan('4:charter'), review: { ...plan('4:charter').review!, stale: true } })),
  checking: page('charter', got(charter, { points: [], review: { ...charter.review!, status: 'running', open: 0, total: 0 } })),
  /** Deputy didn't answer, so the points are the app's own. */
  onlyChecks: page('charter', got(charter, { points: charter.points.filter((p) => p.origin === 'check'), review: { ...charter.review!, status: 'failed', errorCode: 'unavailable', open: 1, total: 1 } })),
  sound: page('charter', got(charter, { points: [], review: { ...charter.review!, open: 0, total: 0 } })),
  drafting: page('charter', got(plan('running:charter'))),
  draftFailed: page('charter', got(plan('2:charter'), { draftRun: { status: 'failed', errorCode: 'unavailable', handWritten: false } })),
  /** The Schedule's dates moved after it was written. */
  moved: page('charter', kept({ ...charter, scheduleOutOfDate: true })),
  /** Someone else saved the same line, and the server can't be reached. */
  notSaved: page('charter', { ...got(charter), 'plans.editSection': new Refused('INTERNAL_SERVER_ERROR', 500) }),
  /** Every other answer to a point is lost on its way; what is typed is kept. */
  answersLost: page('charter', (() => {
    const all = kept(charter);
    let turn = 0;
    const lost = (then: unknown) => (input: unknown) => (turn++ % 2 ? (then as (input: unknown) => unknown)(input) : new Refused('INTERNAL_SERVER_ERROR', 500));
    return { ...all, 'plans.respond': lost(all['plans.respond']), 'plans.respondAll': lost(all['plans.respondAll']) };
  })()),
  meanwhile: page('charter', (() => {
    let turn = 0;
    const { risks } = charter.version.content.sections;
    const theirs = risks?.block === 'list' ? { ...risks, items: risks.items.map((r, i) => (i ? r : { ...r, text: 'Nobody has settled which of the two dates for the testing release holds.' })) } : risks!;
    return { 'plans.get': () => (turn++ ? versioned(charter, { rowVersion: 99, content: { ...charter.version.content, sections: { ...charter.version.content.sections, risks: theirs } } }) : charter), 'plans.editSection': new Refused('changedElsewhere', 409) };
  })()),
  long: page('charter', kept(long)),
  coManager: page('charter', { ...kept({ ...plan('4:charter'), canApprove: false }), ...as({ myRole: 'co_manager' }) }),
  approved: page('charter', kept(approved)),
  /** An approved one with a newer draft, and the one before it. */
  newer: page('charter', got(versioned(both, { ...approved.version, isCurrent: false })), { version: approved.version.id }),
  arabic: page('charter', kept(both)),
  scope: page('scope', kept(plan('3:scope'))),
  schedule: page('schedule', kept(plan('3:schedule'))),
  /** A day of the contract's that is a day off, and a milestone that the contract gives no day. */
  contractDays: page('schedule', kept(contractDays(plan('3:schedule')))),
  /** What is said is about one row of a table, not the whole of it. */
  lateRow: page('schedule', kept(onRow(plan('3:schedule'), 'milestone_late', 'milestones', 3))),
  emptyRow: page('responsibilities', got(onRow(plan('7:responsibilities'), 'row_without_accountable', 'matrix', 2))),
  stakeholders: page('stakeholders', got(plan('7:stakeholders'))),
  responsibilities: page('responsibilities', got(plan('7:responsibilities'))),
  risks: page('risks', got(plan('6:risks'))),
  /** Its register has moved on since the version in force, and a new draft shows it. */
  registerChanged: page('risks', got(plan('6:risks'), { changed: [{ kind: 'changed', id: 'b', label: 'Annex A is missing' }, { kind: 'removed', id: 'c', label: 'Test data comes late' }] })),
  communication: page('communication', got(plan('6:communication'))),
  /** A plan drawn from its register, approved, and what has changed there since. */
  registerApproved: page('risks', got(versioned(plan('6:risks'), { status: 'approved', approvedOn: '2027-03-01', approvedBy: 'Layla Haddad' }), { changed: [{ kind: 'added', id: 'a', label: 'The hosting company isn’t approved in time' }, { kind: 'changed', id: 'b', label: 'Annex A is missing' }], versions: plan('6:risks').versions.map((v) => ({ ...v, status: 'approved' as const, approvedOn: '2027-03-01', approvedBy: 'Layla Haddad' })) })),
  sponsor: page('charter', { ...got(plan('omar:charter')), ...as({ myRole: 'sponsor' }), 'reading.items': new Refused('notAllowed', 403), 'reading.findings': new Refused('notAllowed', 403) }),
  /** Not approved, or kept in a register, for someone in the team. */
  teamWaits: page('scope', { ...none(plan('yousef:charter'), 'scope'), ...as({ myRole: 'team' }) }),
  teamRegister: page('risks', { 'plans.get': anyPlan('yousef:risks'), ...as({ myRole: 'team' }) }),
  unwritten: page('scope', { ...none(plan('3:scope'), 'scope'), 'plans.list': lists['1'] }),
  /** No fact is confirmed: it can't be written yet. */
  unread: page('charter', { ...none(plan('3:scope'), 'charter'), 'plans.list': lists['0'], 'reading.state': noneRead }),
  toCheck: page('charter', { ...none(plan('3:scope'), 'charter'), 'plans.list': lists['0'], 'reading.state': { ...state, counts: { ...state.counts!, proposed: 33, confirmed: 0 } } }),
  /** Nothing is confirmed in the register that it is written from. */
  registerEmpty: page('risks', none(plan('6:risks'), 'risks')),
  finished: page('charter', { ...got(charter), ...as({ archivedOn: '2027-03-01', archivedBy: 'Layla Haddad' }) }),
  client: page('charter', { ...as({ myRole: 'client_rep' }), 'plans.get': new Refused('notAllowed', 403) }),
  unknown: page('budget' as Kind, {}),
  loading: page('charter', { 'plans.get': undefined }),
  broken: page('charter', { 'plans.get': new Refused('INTERNAL_SERVER_ERROR', 500) }),
  focused: page('charter', kept(charter), { focus: 'section-risks' }),
};
