import { LessonPage } from '@/knowledge/page/LessonPage';
import { knowledge, lessons, offers, type Lesson, type Offer } from '../answers/knowledge';
import { as } from '../answers/reports';
import { Refused, served, type Answers } from '../served';

const by = (tag: string) => lessons.lessons.find((l) => l.tags.includes(tag))!;
const page = (lesson: Lesson, over: Answers = {}, readsInProject = false) => served({ at: `/knowledge/lessons/${lesson.id}`, params: { id: lesson.id }, answers: { ...knowledge, 'lessons.lesson': { lesson, readsInProject }, ...over } }, () => <LessonPage />);
const RISK = { entryId: 'r1', kind: 'risk', label: 'R-3', title: 'The production environment is late because hosting is not approved', owner: { personId: 'p1', name: 'Hana Aziz' }, dueOn: '2027-03-15', version: 1 } as const;
const DEPENDENCY = { entryId: 'd1', kind: 'dependency', label: 'D-1', title: 'The client’s written approval of the hosting company.', owner: null, dueOn: '2027-03-15', version: 1 } as const;
const given = (over: Partial<Offer> = {}): Answers => ({ 'lessons.offers': { canManage: true, offers: offers.offers.map((o) => (o.tags.includes('hosting') ? { ...o, touches: [RISK, DEPENDENCY], ...over } : o)) } });
const [hosting, training] = [by('hosting'), by('training')];

export default {
  /** It cost, and the open project has a dependency about it that nobody owns. */
  cost: page(hosting, given()),
  owned: page(hosting, given({ touches: [RISK, { ...DEPENDENCY, owner: { personId: 'p2', name: 'Layla Haddad' } }] })),
  /** Nothing in the open project is about it yet. */
  apart: page(hosting),
  useful: page(hosting, given({ answer: 'useful' })),
  madeRisk: page(hosting, given({ answer: 'made_risk', riskId: 'r1' })),
  saving: page(training),
  learned: page(by('testing'), {}, true),
  /** Read by somebody whose open project it isn't offered to. */
  reader: page(hosting, { 'lessons.offers': { canManage: false, offers: [] }, ...as({ myRole: 'team' }) }),
  notShared: page(hosting, { 'lessons.lesson': new Refused('notFound', 404) }),
  loading: page(hosting, { 'lessons.lesson': undefined }),
  failed: page(hosting, { 'lessons.lesson': new Refused('INTERNAL_SERVER_ERROR') }),
};
