import { LessonPage } from '@/knowledge/page/LessonPage';
import { knowledge, lessons, offers, type Lesson, type Offer } from '../answers/knowledge';
import { as } from '../answers/reports';
import { Pressed, type Name } from '../pressed';
import { Refused, served, type Answers } from '../served';

const by = (tag: string) => lessons.lessons.find((l) => l.tags.includes(tag))!;
const page = (lesson: Lesson, over: Answers = {}, { readsInProject = false, press }: { readsInProject?: boolean; press?: readonly Name[] } = {}) =>
  served({ at: `/knowledge/lessons/${lesson.id}`, params: { id: lesson.id }, answers: { ...knowledge, 'lessons.lesson': { lesson, readsInProject }, ...over } }, () =>
    press ? (
      <Pressed each={press}>
        <LessonPage />
      </Pressed>
    ) : (
      <LessonPage />
    ),
  );
const RISK = { entryId: 'r1', kind: 'risk', label: 'R-3', title: 'The production environment is late because hosting is not approved', owner: { personId: 'p1', name: 'Hana Aziz' }, dueOn: '2027-03-15', version: 1 } as const;
const DEPENDENCY = { entryId: 'd1', kind: 'dependency', label: 'D-1', title: 'The client’s written approval of the hosting company.', owner: null, dueOn: '2027-03-15', version: 1 } as const;
const given = (over: Partial<Offer> = {}): Answers => ({ 'lessons.offers': { canManage: true, offers: offers.offers.map((o) => (o.tags.includes('hosting') ? { ...o, touches: [RISK, DEPENDENCY], ...over } : o)) } });
/** A server that makes the risk it is asked for, and says of the lesson that it became one. */
const makes = (): Answers => {
  let made: string | null = null;
  return {
    'lessons.offers': () => ({ canManage: true, offers: offers.offers.map((o) => (made && o.tags.includes('hosting') ? { ...o, answer: 'made_risk', riskId: 'r1' } : o)) }),
    'lessons.makeRisk': ({ title }: { title: string }) => {
      made = title;
      document.documentElement.dataset.made = title;
      return { riskId: 'r1' };
    },
  };
};
/** A risk of the open project speaks of hosting already. The server keeps what is written there, and what was answered. */
const holds = (): Answers => {
  let [response, answer]: [string, string | null] = ['Layla asks the client’s IT office for a date.', null];
  return {
    'lessons.offers': () => ({ canManage: true, offers: offers.offers.map((o) => (o.tags.includes('hosting') ? { ...o, touches: [RISK], answer } : o)) }),
    'registers.entry': () => ({ entry: { id: 'r1', kind: 'risk', version: 1, title: RISK.title, description: null, owner: { id: 'p1', name: 'Hana Aziz' }, named: [], reviewOn: null, sharing: 'managers', status: 'open', closedOn: null, fields: { response } } }),
    'registers.correct': ({ fields }: { fields: { response: string } }) => {
      response = fields.response;
      document.documentElement.dataset.response = response;
      return { version: 2 };
    },
    'lessons.answer': ({ answer: said }: { answer: string }) => ((answer = said), { ok: true }),
    'lessons.takeBack': () => ((answer = null), { ok: true }),
  };
};
const [hosting, training] = [by('hosting'), by('training')];

const AS_RISK: readonly Name[] = [['Make it a risk', 'تحويله إلى خطر']];
const NEW_RISK: readonly Name[] = [['More', 'المزيد'], ['Make it a new risk', 'تحويله إلى خطر جديد']];

export default {
  /** It cost, and the open project has a dependency about it that nobody owns. */
  cost: page(hosting, given()),
  owned: page(hosting, given({ touches: [RISK, { ...DEPENDENCY, owner: { personId: 'p2', name: 'Layla Haddad' } }] })),
  /** Nothing in the open project is about it yet. */
  apart: page(hosting, makes()),
  /** What may happen here is asked for, with what the lesson advises under it. */
  asRisk: page(hosting, makes(), { press: AS_RISK }),
  /** A risk speaks of it already: the advice can go there, and a new one is worded under it. */
  riskHere: page(hosting, holds(), { press: NEW_RISK }),
  useful: page(hosting, given({ answer: 'useful' })),
  madeRisk: page(hosting, given({ answer: 'made_risk', riskId: 'r1' })),
  saving: page(training),
  learned: page(by('testing'), {}, { readsInProject: true }),
  /** Read by somebody whose open project it isn't offered to. */
  reader: page(hosting, { 'lessons.offers': { canManage: false, offers: [] }, ...as({ myRole: 'team' }) }),
  notShared: page(hosting, { 'lessons.lesson': new Refused('notFound', 404) }),
  loading: page(hosting, { 'lessons.lesson': undefined }),
  failed: page(hosting, { 'lessons.lesson': new Refused('INTERNAL_SERVER_ERROR') }),
};
