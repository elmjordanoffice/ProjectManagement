import TablePage from '@/registers/log/TablePage';
import { as, entries, finished, idOf, nothing, project, said, with_ } from '../answers/p3Risks';
import { Refused, served, type Answers } from '../served';

/** A cell that is changed is kept, one version on. */
const kept = { 'registers.change': ({ version }: { version: number }) => ({ version: version + 1 }) };
const page = (params?: Record<string, string>, over: Answers = {}) => served({ at: '/plan/risks/table', params, answers: { ...said, ...kept, ...over } }, TablePage);

const long = 'The production environment for the patient portal of every hospital and clinic of the cluster is late because the hosting company has not been approved in writing';
/** Two hundred entries, some with very long names. */
const many = { ...entries, entries: Array.from({ length: 200 }, (_, i) => ({ ...entries.entries[i % entries.entries.length]!, id: `${entries.entries[i % entries.entries.length]!.id.slice(0, -3)}${100 + i}`, number: i + 1, ...(i % 4 === 1 ? { title: long } : {}) })) };
/** One risk carried over on three levels, and one nobody has rated. */
const rated = with_((e) => (e.label === 'R4' ? { fields: { ...e.fields, likelihood: 'high', impact: 'medium' } as typeof e.fields, needsAttention: false } : e.label === 'R5' ? { fields: { ...e.fields, likelihood: null, impact: null } as typeof e.fields, needsAttention: false } : {}));

export default {
  log: page(),
  risks: page({ show: 'risks' }),
  issues: page({ show: 'issues' }),
  dependencies: page({ show: 'dependencies' }),
  confirm: page({ show: 'confirm' }),
  /** Every change is refused: someone else's stands since. */
  refused: page({ show: 'risks' }, { 'registers.change': new Refused('changedElsewhere', 409) }),
  many: page(undefined, { 'registers.entries': many }),
  map: page({ as: 'map' }),
  mapAside: page({ as: 'map' }, { 'registers.entries': rated }),
  none: page(undefined, nothing),
  sponsor: page(undefined, as('omar')),
  owner: page(undefined, as('yousef')),
  client: page(undefined, as('salma')),
  finished: page(undefined, finished),
  loading: page(undefined, { 'registers.entries': undefined }),
  failed: page(undefined, { 'registers.entries': new Refused('INTERNAL_SERVER_ERROR') }),
  coManager: page(undefined, { 'projects.list': [{ ...project, myRole: 'co_manager' }], 'registers.entries': with_((e) => (e.id === idOf('R5') ? { status: 'closed', open: false, closedOn: '2027-03-02', needsAttention: false } : {})) }),
};
