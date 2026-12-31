import { expect, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { dayWords, headlines, interpolate, knowledgePageWords, lessonPageWords, pluralise, riskPageWords, type HeadlineSaid } from '@almodeer/i18n';
import { confirmRegisters, DEMO, startRegisters, tile, trpc, USERS, whole } from './helpers';
import { ensureKnowledge, GUIDE, L1, L1_RISK, L2, orgLessonIds } from './knowledge-fixture';
import { anyCount, DAY, like, localeOf, todayReady, toTop, within, wordsOf } from './shot-page';

/**
 * The screenshot matrix's shots of step 3h-b's lessons across the organisation and the Library
 * (docs/knowledge-and-archive.md sections 3 and 13 to 15), on Qamar lab results app as its fixture and
 * its knowledge leave it on Wednesday 10 March 2027, with the Qamar patient portal's registers confirmed
 * so lessons are offered to it: Knowledge before any lesson is shared, then as Lina Farouk reads it, a
 * lesson's page, the Library, a word it doesn't have, one kind of thing at a time, one of them beside the page
 * and adding a contact, as Hana Aziz has them; Plan → Decisions and lessons → Lessons on QLR, one of them open with
 * who may learn from it, and From other projects with none (QLR). On the Qamar patient portal: From other projects,
 * Knowledge with the lessons to answer, the lessons counted at the foot of Today, a new risk naming what an earlier project learned, and a team
 * member's Today, which offers none; then the guide marked still right, and the offers answered, with the draft risk
 * that "Make it a risk" made. QLR and its knowledge are played the first time a shot needs them.
 */
export interface KnowledgeShot {
  name: string;
  signedIn: boolean;
  path: string | ((request: APIRequestContext) => Promise<string>);
  as: keyof typeof USERS;
  prepare?: (request: APIRequestContext) => Promise<void>;
  project?: (request: APIRequestContext) => Promise<string>;
  ready: (page: Page, ar: boolean) => Promise<void>;
}

const main = (page: Page) => page.getByRole('main');
const words = (ar: boolean) => knowledgePageWords(localeOf(ar));
const lessonWords = (ar: boolean) => lessonPageWords(localeOf(ar), DAY);
/** What Knowledge says first. */
const says = (page: Page, of: (n: number) => HeadlineSaid) => expect(main(page).getByRole('heading', { level: 1, name: anyCount((n) => of(n).lines.join(' ')) })).toBeVisible();
const at = (ar: boolean) => ({ locale: localeOf(ar), today: DAY });

/** Knowledge, whole, with what past projects learned. */
async function knowledge(page: Page, ar: boolean): Promise<void> {
  await whole(page, wordsOf(ar).m.knowledge.title);
  await says(page, (n) => headlines.knowledge.clear(at(ar), { n }));
}
/** The Library, which its own address brings the reader to. */
async function library(page: Page, ar: boolean): Promise<void> {
  await whole(page, wordsOf(ar).m.knowledge.title);
  await toTop(main(page).getByRole('heading', { level: 2, name: words(ar).library.title }));
}
/** The view of Decisions and lessons that holds what a project learned, or what was offered to it. */
const lessons = (page: Page, ar: boolean) => whole(page, wordsOf(ar).m.registerPages.pages.decisions);

const qlr = (request: APIRequestContext) => ensureKnowledge(request);

/** QLR with its knowledge, and the Qamar patient portal's registers confirmed, as its project manager does. */
async function offered(request: APIRequestContext): Promise<void> {
  await ensureKnowledge(request);
  const back = await request.post('/api/auth/dev/sign-in', { data: { email: USERS.layla.email } });
  expect(back.ok()).toBe(true);
  await startRegisters(request);
  await confirmRegisters(request, ['risks', 'assumptions', 'dependencies']);
}

async function lessonPath(request: APIRequestContext): Promise<string> {
  await ensureKnowledge(request);
  return `/knowledge/lessons/${(await orgLessonIds(request)).get(L1)!}`;
}

async function guidePath(request: APIRequestContext): Promise<string> {
  await ensureKnowledge(request);
  const library = await trpc<{ items: { id: string; title: string }[] }>(request, 'knowledge.library', undefined, 'query');
  return `/knowledge/library/${library.items.find((i) => i.title === GUIDE)!.id}`;
}

type Offers = { offers: { lessonId: string; title: string; answer: string | null; riskId: string | null }[] };

/** The Qamar patient portal's offers answered as journey H14 answers them: L1 made a risk, L2 not for this project. Once. */
async function answered(request: APIRequestContext): Promise<void> {
  await offered(request);
  const now = await trpc<Offers>(request, 'lessons.offers', { projectId: DEMO.project }, 'query');
  const l1 = now.offers.find((o) => o.title === L1);
  const l2 = now.offers.find((o) => o.title === L2);
  if (l1 && !l1.answer) await trpc(request, 'lessons.makeRisk', { projectId: DEMO.project, lessonId: l1.lessonId, title: L1_RISK }, 'mutation');
  if (l2 && !l2.answer) await trpc(request, 'lessons.answer', { projectId: DEMO.project, lessonId: l2.lessonId, answer: 'not_relevant' }, 'mutation');
}

/** The draft risk "Make it a risk" made from L1 on the Qamar patient portal, opened in its sheet. */
async function madeRiskPath(request: APIRequestContext): Promise<string> {
  await answered(request);
  const now = await trpc<Offers>(request, 'lessons.offers', { projectId: DEMO.project }, 'query');
  return `/plan/risks?entry=${now.offers.find((o) => o.title === L1)!.riskId!}`;
}

/** The guide due for a check, marked still right by Hana, its keeper, once. */
async function checkedGuidePath(request: APIRequestContext): Promise<string> {
  const path = await guidePath(request);
  const id = path.split('/').pop()!;
  const signedIn = await request.post('/api/auth/dev/sign-in', { data: { email: USERS.hana.email } });
  expect(signedIn.ok()).toBe(true);
  const { item } = await trpc<{ item: { version: number; due: boolean } }>(request, 'knowledge.item', { id }, 'query');
  if (item.due) await trpc(request, 'knowledge.stillRight', { id, version: item.version }, 'mutation');
  return path;
}

/** Knowledge → Library with one kind chosen, its things under it. */
function libraryKind(kind: 'guide' | 'term' | 'contact' | 'client_question' | 'template_file'): KnowledgeShot {
  return {
    name: `knowledge-library-${kind.replace('_', '-')}`,
    signedIn: true,
    as: 'hana',
    path: `/knowledge?view=library&kind=${kind}`,
    prepare: async (r) => void (await ensureKnowledge(r)),
    ready: async (p, ar) => {
      const { kinds } = wordsOf(ar).m.knowledge.library;
      await library(p, ar);
      await expect(main(p).getByRole('list', { name: kinds[kind], exact: true }).getByRole('listitem').first()).toBeVisible();
      // Nothing of another kind stands beside them.
      await expect(main(p).getByRole('list', { name: kinds[kind === 'term' ? 'guide' : 'term'], exact: true })).toHaveCount(0);
    },
  };
}

async function l1Entry(request: APIRequestContext): Promise<string> {
  const project = await ensureKnowledge(request);
  const lessons = await trpc<{ entries: { id: string; title: string }[] }>(request, 'registers.entries', { projectId: project, view: 'lessons' }, 'query');
  return `/plan/decisions?view=lessons&entry=${lessons.entries.find((e) => e.title === L1)!.id}`;
}

export function knowledgeShots(): KnowledgeShot[] {
  return [
    // Before any project shares a lesson: Knowledge says so, and how one comes to be. First, before QLR's knowledge is played.
    {
      name: 'knowledge-empty',
      signedIn: true,
      as: 'lina',
      path: '/knowledge',
      ready: async (p, ar) => {
        await whole(p, wordsOf(ar).m.knowledge.title);
        await expect(main(p).getByText(words(ar).first)).toBeVisible();
      },
    },
    { name: 'knowledge-lessons', signedIn: true, as: 'lina', path: '/knowledge', prepare: async (r) => void (await ensureKnowledge(r)), ready: knowledge },
    {
      name: 'knowledge-filter-none',
      signedIn: true,
      as: 'lina',
      path: '/knowledge',
      prepare: async (r) => void (await ensureKnowledge(r)),
      ready: async (p, ar) => {
        const { library: shelf, found } = words(ar);
        await knowledge(p, ar);
        await main(p).getByRole('searchbox', { name: shelf.find }).fill('zebra crossing');
        await expect(main(p).getByRole('heading', { name: interpolate(found.none, { what: 'zebra crossing' }) })).toBeVisible();
      },
    },
    {
      // A lesson of a project the reader isn't on: what it cost and what to do next time, without who and where.
      name: 'knowledge-lesson',
      signedIn: true,
      as: 'lina',
      path: lessonPath,
      ready: async (p, ar) => {
        await whole(p, words(ar).lesson.name);
        await expect(main(p).getByRole('heading', { level: 1, name: L1.slice(0, -1) })).toBeVisible();
        await expect(main(p).getByTestId('lesson-source-closed')).toHaveText(words(ar).lesson.closed);
      },
    },
    { name: 'knowledge-library', signedIn: true, as: 'hana', path: '/knowledge?view=library', prepare: async (r) => void (await ensureKnowledge(r)), ready: library },
    {
      // The guide that is due for a check, beside the page, with the question to the one who keeps it.
      name: 'knowledge-library-item',
      signedIn: true,
      as: 'hana',
      path: guidePath,
      ready: async (p, ar) => {
        const panel = p.getByRole('dialog', { name: GUIDE });
        await expect(panel.getByRole('button', { name: words(ar).item.stillRight, exact: true })).toBeVisible();
        await expect(panel.getByTestId('loading')).toHaveCount(0);
      },
    },
    {
      name: 'knowledge-library-new',
      signedIn: true,
      as: 'hana',
      path: '/knowledge/library/new?kind=contact',
      prepare: async (r) => void (await ensureKnowledge(r)),
      ready: async (p, ar) => {
        const form = p.getByRole('dialog', { name: wordsOf(ar).m.knowledge.library.addKind.contact });
        await expect(form.getByRole('textbox', { name: words(ar).add.ask })).toBeVisible();
      },
    },
    libraryKind('guide'),
    libraryKind('term'),
    libraryKind('contact'),
    libraryKind('client_question'),
    libraryKind('template_file'),
    // After the shots of the guide due for a check: Hana marks it still right.
    {
      name: 'knowledge-library-checked',
      signedIn: true,
      as: 'hana',
      path: checkedGuidePath,
      ready: async (p, ar) => {
        const { checked, next, stillRight } = words(ar).item;
        const panel = p.getByRole('dialog', { name: GUIDE });
        await expect(panel.getByText(like(next)).or(panel.getByText(like(checked))).first()).toBeVisible();
        await expect(panel.getByRole('button', { name: stillRight, exact: true })).toHaveCount(0);
      },
    },
    {
      name: 'lessons-from-others-none',
      signedIn: true,
      as: 'hana',
      project: qlr,
      path: '/plan/decisions?view=from-others',
      ready: async (p, ar) => {
        await lessons(p, ar);
        await expect(main(p).getByText(lessonWords(ar).offered.none)).toBeVisible();
      },
    },
    {
      name: 'lessons-register-scope',
      signedIn: true,
      as: 'hana',
      project: qlr,
      path: '/plan/decisions?view=lessons',
      ready: async (p, ar) => {
        await lessons(p, ar);
        const written = main(p).getByRole('list', { name: lessonWords(ar).written, exact: true });
        await expect(written.getByText(within(wordsOf(ar).m.knowledge.scope.shared)).first()).toBeVisible();
      },
    },
    {
      name: 'lesson-scope-sheet',
      signedIn: true,
      as: 'hana',
      project: qlr,
      path: l1Entry,
      ready: async (p, ar) => {
        const { scope } = wordsOf(ar).m.knowledge;
        const who = p.getByRole('dialog', { name: L1 }).getByRole('group', { name: scope.question });
        await expect(who.getByRole('button', { name: scope.organisation })).toHaveAttribute('aria-pressed', 'true');
      },
    },
    {
      name: 'lessons-from-others',
      signedIn: true,
      as: 'layla',
      prepare: offered,
      path: '/plan/decisions?view=from-others',
      project: async () => DEMO.project,
      ready: async (p, ar) => {
        await lessons(p, ar);
        const { offered: w } = lessonWords(ar);
        await expect(main(p).getByRole('list', { name: w.waits, exact: true }).getByRole('listitem').filter({ hasText: L1 })).toBeVisible();
        await expect(main(p).getByRole('link', { name: w.answer, exact: true })).toBeVisible();
      },
    },
    {
      // Where they are answered: each with what it cost or saved, and what to do this time.
      name: 'knowledge-offers',
      signedIn: true,
      as: 'layla',
      prepare: offered,
      path: '/knowledge',
      project: async () => DEMO.project,
      ready: async (p, ar) => {
        await whole(p, wordsOf(ar).m.knowledge.title);
        await says(p, (n) => headlines.knowledge.fit(at(ar), { n }));
        await expect(main(p).getByRole('listitem').filter({ hasText: L1 }).getByRole('button', { name: words(ar).notHere, exact: true })).toBeVisible();
      },
    },
    {
      // With whatever else on Today has no day: how many lessons were offered, and the way to them. Where more kinds wait than the tile holds, they are behind its button.
      name: 'today-lesson-offer',
      signedIn: true,
      as: 'layla',
      prepare: offered,
      path: '/today',
      project: async () => DEMO.project,
      ready: async (p, ar) => {
        const { m, locale } = wordsOf(ar);
        const say = dayWords(locale, DAY);
        await todayReady(p, ar);
        const lessons = (of: Locator) => of.getByRole('link', { name: anyCount((n) => `${n} ${pluralise(locale, m.day.later.lessons, n)}`) });
        const spare = tile(p, say.parts.spare);
        const all = spare.getByRole('button', { name: anyCount(say.seeAll) });
        await expect(lessons(spare).or(all).first()).toBeVisible();
        if (await lessons(spare).isVisible()) return toTop(spare);
        await all.click();
        await expect(lessons(p.getByRole('dialog', { name: say.parts.spare }))).toBeVisible();
      },
    },
    {
      name: 'risk-earlier-lessons',
      signedIn: true,
      as: 'layla',
      prepare: offered,
      path: '/plan/risks',
      project: async () => DEMO.project,
      ready: async (p, ar) => {
        const w = riskPageWords(localeOf(ar), DAY);
        await whole(p, w.title);
        await p.getByRole('button', { name: w.add, exact: true }).first().click();
        const form = p.getByRole('dialog', { name: w.panel.title.risk });
        await form.getByRole('textbox').first().fill('Hosting approval may come late');
        // What an earlier project learned that fits it, and what that cost.
        await expect(form.getByRole('listitem').filter({ hasText: L1 })).toBeVisible({ timeout: 15_000 });
      },
    },
    // A team member's Today: lessons are offered to the managers only, so Yousef has no card.
    {
      name: 'today-no-offer',
      signedIn: true,
      as: 'yousef',
      prepare: offered,
      path: '/today',
      project: async () => DEMO.project,
      ready: async (p, ar) => {
        await whole(p, wordsOf(ar).m.nav.spaces.today);
        await expect(main(p)).not.toContainText(ar ? /درس|دروس/ : /lesson/i);
      },
    },
  ];
}

/**
 * The offers answered, as journey H14 answers them: L1 made a risk, L2 not for this project. Taken
 * after Ask's shots too (screenshots.spec.ts), since Ask's search would find the risk made from L1.
 */
export function answeredOfferShots(): KnowledgeShot[] {
  return [
    {
      name: 'lessons-from-others-answered',
      signedIn: true,
      as: 'layla',
      prepare: answered,
      path: '/plan/decisions?view=from-others',
      project: async () => DEMO.project,
      ready: async (p, ar) => {
        const { offered: w } = lessonWords(ar);
        await lessons(p, ar);
        const of = (name: string, title: string) => main(p).getByRole('list', { name, exact: true }).getByRole('listitem').filter({ hasText: title });
        await expect(of(w.used, L1)).toContainText(wordsOf(ar).m.knowledge.offers.answered.made_risk);
        await expect(of(w.left, L2)).toBeVisible();
      },
    },
    {
      name: 'lesson-made-risk',
      signedIn: true,
      as: 'layla',
      path: madeRiskPath,
      project: async () => DEMO.project,
      ready: async (p, ar) => {
        const { record } = riskPageWords(localeOf(ar), DAY);
        await expect(main(p).getByRole('heading', { name: L1_RISK }).first()).toBeVisible();
        await expect(main(p).getByText(like(record.lesson))).toBeVisible();
        await expect(main(p).getByRole('link', { name: L1, exact: true })).toBeVisible();
      },
    },
  ];
}
