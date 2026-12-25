import type { AppRouterOutputs } from '@almodeer/server/router';
import { KnowledgePage } from '@/knowledge/page/KnowledgePage';
import { keepers, knowledge, lessons, library, offers, type Detail, type Item, type Lesson, type Offer } from '../answers/knowledge';
import { as } from '../answers/reports';
import { Refused, served, type Answers } from '../served';

type Place = { params?: Record<string, string>; at?: 'item' | 'new' };
const page = (over: Answers = {}, { params, at }: Place = {}) => served({ at: '/knowledge', params, answers: { ...knowledge, ...over } }, () => <KnowledgePage at={at} />);

/** Two records of the open project that the hosting lesson speaks of, as the server names them. */
const RISK = { entryId: 'r1', kind: 'risk', label: 'R-3', title: 'The production environment is late because hosting is not approved', owner: { personId: 'p1', name: 'Hana Aziz' }, dueOn: '2027-03-15', version: 1 } as const;
const DEPENDENCY = { entryId: 'd1', kind: 'dependency', label: 'D-1', title: 'The client’s written approval of the hosting company.', owner: null, dueOn: '2027-03-15', version: 1 } as const;
const given = (over: (o: Offer) => Partial<Offer> = () => ({})): Answers => ({ 'lessons.offers': { canManage: true, offers: offers.offers.map((o) => ({ ...o, ...(o.tags.includes('hosting') ? { touches: [RISK, DEPENDENCY] } : {}), ...over(o) })) } });
const none: Answers = { 'lessons.offers': { canManage: true, offers: [] } };
const reader: Answers = { 'lessons.offers': { canManage: false, offers: [] }, ...as({ myRole: 'team' }) };
const empty: Answers = { ...none, 'lessons.organisation': { ...lessons, lessons: [], counts: { lessons: 0, projects: 0, recent: 0 } }, 'knowledge.library': { ...library, items: [], counts: { ...library.counts, guide: 0, term: 0, contact: 0, client_question: 0, template_file: 0, due: 0 } } };

const kept = (over: (i: Item) => Partial<Item>): Answers => ({ 'knowledge.library': { ...library, items: library.items.map((i) => ({ ...i, ...over(i) })) } });
const mine = kept(() => ({ canEdit: true, keeper: keepers.find((k) => k.name === 'Layla Haddad')! }));
const item = (kind: Item['kind'], over: Partial<Item> = {}, links: Detail['links'] = []): [Answers, Place] => {
  const one = library.items.find((i) => i.kind === kind)!;
  return [{ 'knowledge.item': { item: { ...one, ...over }, links } satisfies Detail, 'knowledge.askKeeper': { version: 1 }, ...(over.canEdit ? mine : {}) }, { at: 'item', params: { id: one.id } }];
};
const LINKS: Detail['links'] = [
  { id: 'l1', type: 'source_document', targetId: 'd1', projectId: 'p1', project: 'Qamar patient portal', label: 'Services agreement: Qamar patient portal', reads: true },
  { id: 'l2', type: 'source_document', targetId: null, projectId: null, project: null, label: null, reads: false },
];
const keeper = keepers.find((k) => k.name === 'Layla Haddad')!;

/** A guide that a colleague writes in while its form is open here: what is sent over the older one is refused, and what is sent over theirs is kept. */
const changedMeanwhile = (): [Answers, Place] => {
  const [answers, place] = item('guide', { canEdit: true, keeper });
  const { item: first, links } = answers['knowledge.item'] as Detail;
  let now: Item = first;
  const save = ({ version, item: to }: { version: number; item: Pick<Item, 'title' | 'body' | 'tags'> }) => {
    if (now === first) now = { ...first, version: first.version + 1, title: 'Hosting: what to ask for first', body: 'Ask for the environment in the first month.' };
    if (version !== now.version) return new Refused('changedElsewhere', 409);
    now = { ...now, title: to.title, body: to.body, tags: to.tags, version: version + 1 };
    return { id: now.id, version: now.version };
  };
  return [{ ...answers, 'knowledge.item': () => ({ item: now, links }), 'knowledge.save': save as (input: unknown) => unknown }, place];
};

/** The server is slow to keep what is added. What it kept is read as the guide that stands in the library. */
const slow = (): Answers => {
  const [answers, place] = item('guide', { canEdit: true, keeper });
  return {
    ...given(),
    ...answers,
    'knowledge.save': async () => {
      await new Promise((done) => setTimeout(done, 2000));
      return { id: place.params!.id, version: 1 };
    },
  };
};

/** An organisation that has kept what it learned for years: its real things again, under other names. */
const many = (): Answers => {
  const clients = ['Qamar Health Cluster', 'Sadu Municipality', 'Wadi Water'];
  const names = ['Qamar lab results app', 'Permits portal', 'Meter readings', 'Clinic booking'];
  const repeat = <T extends { id: string; title: string }>(of: readonly T[], n: number, more: (i: number) => Partial<T>): T[] => Array.from({ length: n }, (_, i) => ({ ...of[i % of.length]!, id: `${of[i % of.length]!.id}-${i}`, title: `${of[i % of.length]!.title.replace(/\.$/, '')}${i < of.length ? '' : `, ${i}`}`, ...more(i) }));
  const items = (['guide', 'template_file', 'contact', 'client_question', 'term'] as const).flatMap((kind, k) => repeat(library.items.filter((i) => i.kind === kind), [38, 96, 41, 27, 64][k]!, () => ({})));
  return { 'lessons.organisation': { ...lessons, lessons: repeat<Lesson>(lessons.lessons, 57, (i) => ({ projectId: `p${i % 4}`, projectName: names[i % 4]!, clients: [clients[i % 3]!], stage: (['planning', 'executing', 'closing'] as const)[i % 3]!, approach: i % 5 ? 'step_by_step' : 'sprints' })) }, 'knowledge.library': { ...library, items } };
};

const guest: Answers = { 'me.get': ((me) => ({ ...me, organisations: me.organisations.map((o) => ({ ...o, role: 'guest' as const })) }))(knowledge['me.get'] as NonNullable<AppRouterOutputs['me']['get']>) };

export default {
  offered: page(given()),
  /** One is answered on this visit's earlier day, one became a risk: they are what stands there. */
  answered: page(given((o) => ({ answer: o.tags.includes('hosting') ? 'made_risk' : o.tags.includes('training') ? 'useful' : 'not_relevant', riskId: o.tags.includes('hosting') ? 'r1' : null }))),
  noneFits: page(none),
  /** Somebody who doesn't manage the project, or has none open. */
  reader: page(reader),
  empty: page(empty),
  hosting: page(given(), { params: { words: 'hosting' } }),
  tag: page(given(), { params: { tag: 'training' } }),
  nothing: page(given(), { params: { words: 'parking' } }),
  lessons: page(given(), { params: { kind: 'lesson' } }),
  contacts: page(given(), { params: { kind: 'contact' } }),
  many: page({ ...none, ...many() }),
  manyLessons: page({ ...none, ...many() }, { params: { kind: 'lesson', stage: 'closing' } }),
  guide: page(...item('guide', { due: false, reviewOn: '2028-03-01' }, LINKS)),
  asked: page(...item('guide', { asked: { by: 'Layla Haddad', byMe: true, on: '2027-03-09' } })),
  keeper: page(...item('guide', { canEdit: true, keeper }, LINKS)),
  keeperAsked: page(...item('client_question', { canEdit: true, keeper, asked: { by: 'Omar Saleh', byMe: false, on: '2027-03-08' } })),
  /** Whoever kept it has left: a member is told who can hand it on, and an owner hands it on. */
  keeperLeft: page(...item('guide', { keeperLeft: true })),
  keeperLeftOwner: page(...item('guide', { canEdit: true, keeperLeft: true })),
  keeperLeftDue: page(...item('client_question', { canEdit: true, keeperLeft: true, due: true, asked: { by: 'Omar Saleh', byMe: false, on: '2027-03-08' } })),
  contact: page(...item('contact')),
  question: page(...item('client_question', { canEdit: true, keeper })),
  changedMeanwhile: page(...changedMeanwhile()),
  term: page(...item('term')),
  template: page(...item('template_file')),
  itemGone: page({ 'knowledge.item': new Refused('notFound', 404) }, { at: 'item', params: { id: 'gone' } }),
  add: page(given(), { at: 'new' }),
  addGuide: page(given(), { at: 'new', params: { kind: 'guide' } }),
  addContact: page(given(), { at: 'new', params: { kind: 'contact' } }),
  addTemplate: page(given(), { at: 'new', params: { kind: 'template_file' } }),
  addSlow: page(slow()),
  guest: page(guest),
  loading: page({ 'knowledge.library': undefined }),
  failed: page({ 'knowledge.library': new Refused('INTERNAL_SERVER_ERROR') }),
};
