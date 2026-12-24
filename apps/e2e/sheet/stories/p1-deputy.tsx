import { useEffect } from 'react';
import type { AppRouterInputs, AppRouterOutputs } from '@almodeer/server/router';
import type { RegisterKind } from '@almodeer/domain';
import Today from '../../../app/app/(app)/today/index';
import manager from '../answers/p1-today.json';
import { Refused, served, type Answers } from '../served';

type Detail = AppRouterOutputs['registers']['entry'];
type Entry = Detail['entry'];

const parties = manager['projects.people'].parties;
const person = (name: string) => {
  const { id } = parties.flatMap((p) => p.people).find((p) => p.name === name)!;
  return { id, name, onProject: true };
};
const task = (name: string) => manager['plan.get'].tasks.find((t) => t.name === name)!;
const QAMAR = parties.find((p) => p.kind === 'client')!;

const entry = (id: string, kind: RegisterKind, title: string, over: Partial<Entry> = {}): Entry => ({
  id,
  kind,
  number: null,
  label: null,
  title,
  description: null,
  owner: null,
  named: [],
  verifier: null,
  onPerson: null,
  status: 'open',
  open: true,
  raisedOn: '2027-03-10',
  reviewOn: null,
  lastReviewedOn: null,
  closedOn: null,
  note: null,
  fields: {} as Entry['fields'],
  refs: [],
  state: 'draft',
  origin: 'deputy',
  why: null,
  sharing: 'internal',
  version: 1,
  tags: [],
  scope: 'project',
  dueOn: null,
  pastItsDate: false,
  asksIfHeld: false,
  needsAttention: null,
  canSetStatus: false,
  ...over,
});
const of = (e: Entry, over: Partial<Detail> = {}): Detail => ({ entry: e, links: [], quotes: [], checkin: null, comment: null, proposals: [], ...over });

const design = task('UX design and clickable prototype');
const solution = task('Write the solution design document');
const B4 = 'The client gives its written approval of the hosting company before the production environment is built.';
const PASSAGE = `B.4 Hosting. ${B4} The contractor asks for the approval at least fifteen working days before it is needed.`;

const issue = of(entry('issue', 'issue', 'The booking flow needs a further design round with the clinicians.', { owner: person('Dana Yassin') }), {
  checkin: { id: 'c1', taskId: design.id, task: design.name, person: 'Dana Yassin', note: 'The booking flow needs another round with the clinicians.', checkedOn: '2027-03-04' },
});
const need = of(entry('need', 'dependency', 'The interface specification of the hospital information system.', { fields: { onPartyId: QAMAR.id, onPersonId: null, needed: null, neededBy: null, direction: 'we_wait' } as Entry['fields'] }), {
  comment: { taskId: solution.id, task: solution.name, person: 'Yousef Karim', body: 'Section 5, the integration design, is half written. It needs the interface specification of the hospital information system.', saidOn: '2027-03-08' },
});
const risk = of(entry('risk', 'risk', 'The production environment is late because hosting is not approved.', { owner: person('Yousef Karim'), origin: 'manager' }), {
  quotes: [{ citationId: 'q1', passageId: 'pa1', documentId: 'd1', documentTitle: 'Annex B', documentKind: 'annex', language: 'en', clauseRef: 'B.4', heading: 'Hosting', page: 7, quote: B4, start: 13, end: 13 + B4.length, passageText: PASSAGE }],
});
const lesson = of(entry('lesson', 'lesson', 'Solution design accepted was due on 7 March (Annex B, M2) and was not accepted by then.', { origin: 'entry', refs: [{ kind: 'fact', id: 'f1', label: 'Annex B, clause M2' }] as Entry['refs'] }));
const arabic = of(entry('arabic', 'issue', 'تحتاج شاشات الحجز إلى جولة تصميم أخرى مع الأطباء.', { owner: person('Dana Yassin') }), {
  comment: { taskId: design.id, task: design.name, person: 'Salma Rahman', body: 'شاشات الحجز بحاجة إلى جولة أخرى مع الأطباء قبل اعتمادها.', saidOn: '2027-03-09' },
});

const none = { risk: 0, assumption: 0, issue: 0, dependency: 0, lesson: 0, benefit: 0, stakeholder: 0, letter: 0, message: 0, check: 0 };

/** The drafts as they are read again after each press. */
function living(details: Detail[], over: Answers = {}, more: Partial<typeof none> = {}): Answers {
  const all = new Map(details.map((d) => [d.entry.id, d]));
  const put = (id: string, change: Partial<Entry>) => {
    const d = all.get(id)!;
    all.set(id, { ...d, entry: { ...d.entry, ...change, version: d.entry.version + 1 } });
    return { version: d.entry.version + 1 };
  };
  const waiting = () => [...all.values()].map((d) => d.entry).filter((e) => e.state === 'draft');
  return {
    ...manager,
    'drafting.state': () => ({ visible: true, drafts: waiting().reduce((n, e) => ({ ...n, [e.kind]: n[e.kind] + 1 }), { ...none, ...more }), proposals: 0, deputy: { running: false } }),
    'registers.drafts': () => ({ today: '2027-03-10', drafts: waiting().map(({ id, kind, title }) => ({ id, kind, title })) }),
    'registers.entry': ({ entryId }: AppRouterInputs['registers']['entry']) => all.get(entryId),
    'registers.correct': ({ entryId, entry: { title, ownerPersonId } }: AppRouterInputs['registers']['correct']) => put(entryId, { title, owner: parties.flatMap((p) => p.people).filter((p) => p.id === ownerPersonId).map(({ name }) => person(name))[0] ?? null, origin: 'manager' }),
    'registers.confirm': ({ id }: AppRouterInputs['registers']['confirm']) => put(id, { state: 'confirmed' }),
    'registers.setAside': ({ id }: AppRouterInputs['registers']['setAside']) => put(id, { state: 'set_aside' }),
    'registers.putBack': ({ entryId }: AppRouterInputs['registers']['putBack']) => put(entryId, { state: 'draft' }),
    ...over,
  };
}

/** Presses what a person would, one after the other, as soon as each is there. */
function Opening({ press }: { press: readonly RegExp[] }) {
  useEffect(() => {
    let next = 0;
    const each = setInterval(() => {
      const wanted = press[next];
      if (!wanted) return clearInterval(each);
      const found = [...document.querySelectorAll<HTMLElement>('button, [role="button"]')].find((b) => wanted.test(b.getAttribute('aria-label') ?? b.innerText));
      if (!found) return;
      next += 1;
      found.click();
    }, 60);
    return () => clearInterval(each);
  }, [press]);
  return <Today />;
}

const PANEL = /^(Deputy|النائب)/;
const at = (answers: Answers, ...press: RegExp[]) => served({ at: '/today', answers }, () => <Opening press={[PANEL, ...press]} />);
const four = [issue, need, risk, lesson];

/** Deputy's panel as the manager opens it over Today: what waits in its own words, and one draft judged in the panel itself. */
export default {
  wait: at(living(four, {}, { stakeholder: 3 })),
  many: at(living(Array.from({ length: 14 }, (_, i) => of({ ...four[i % 4]!.entry, id: `e${i}` })))),
  draft: at(living(four), /booking flow/),
  need: at(living(four), /interface specification/),
  quote: at(living(four), /production environment is late/),
  lesson: at(living(four), /Solution design accepted was due/),
  arabic: at(living([arabic, ...four]), /شاشات الحجز/),
  edit: at(living(four), /booking flow/, /^(Change the words|تعديل النص)$/),
  done: at(living(four), /booking flow/, /^(Record as an issue|تسجيلها مشكلة)$/),
  aside: at(living(four), /booking flow/, /^(Set aside|استبعادها)$/),
  last: at(living([issue]), /booking flow/, /^(Record as an issue|تسجيلها مشكلة)$/),
  clear: at(living([])),
  elsewhere: at(living(four, { 'registers.confirm': new Refused('CONFLICT', 409) }), /booking flow/, /^(Record as an issue|تسجيلها مشكلة)$/),
  meanwhile: at(living(four, { 'registers.correct': new Refused('CONFLICT', 409) }), /booking flow/, /^(Change the words|تعديل النص)$/),
  notsaved: at(living(four, { 'registers.confirm': new Refused('INTERNAL_SERVER_ERROR', 500) }), /booking flow/, /^(Record as an issue|تسجيلها مشكلة)$/),
  loading: at(living(four, { 'registers.drafts': undefined })),
  failed: at(living(four, { 'registers.drafts': new Refused('INTERNAL_SERVER_ERROR', 500) })),
};
