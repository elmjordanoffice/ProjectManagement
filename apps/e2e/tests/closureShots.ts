import { expect, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { archivePageWords, asLine, closurePaperWords, interpolate, paperWords, partsWords, reportPaperWords } from '@almodeer/i18n';
import { restored } from './benefits-fixture';
import { approvedDaysAgo } from './database-clock';
import { drawn, trpc, USERS, whole } from './helpers';
import { EMPTY_PROJECT } from '../fixtures/second-project';
import { makeJabalSahr } from './jabal-sahr';
import { ensureKnowledge } from './knowledge-fixture';
import { like, loads, localeOf, notLoaded, toTop, wordsOf } from './shot-page';
import { failAnswer, rewriteAnswer } from './shot-states';
import { dayIs } from './wadi-ghaim';

/**
 * The screenshot matrix's shots of Phase 5a's closure pack (docs/closure-and-portfolio.md sections 3 and 4), on
 * Qamar lab results app as its fixture and its knowledge play it, on Wednesday 10 March 2027, Deputy answering
 * from the hand-written fixtures. First Stages: what "Handover done" says of the pack before there is one, in
 * error, and on a project that owes no party a milestone (the empty project fixture, not a rewritten answer).
 * Pack 1 as a draft with the go-live photo picked and flagged; the files kept on tasks, which go with it once
 * they are in Documents; a newer version of a file in it; a pack with nothing in it; the pack loading and in
 * error; everything settled and nothing left but approving it; adding an entry of the registers; its opening
 * words changed, written by Deputy, failed and edited. Approved, with how it is given beside it: its payments
 * and its certificate, the downloads, a download refused for a file changed since, its links and how it was
 * sent. Sent, as Hana with the answer on paper, on Stages, and as Salma with their answer, a file changed and
 * one gone, and returning it; the archive check, the list of packs, Reports → Sent and Documents → Outgoing;
 * its link opened with no account, on its way, and stopped. Returned on 15 March 2027; Pack 2 prepared from
 * it, accepted in the app, then signed on paper, with closing's handover met. Last, the archived project,
 * whose party reads nothing more while the link serves. Each shot brings the project to the state it needs,
 * in this order, and leaves it for the next.
 */
export interface ClosureShot {
  name: string;
  signedIn: boolean;
  path: string | ((request: APIRequestContext) => Promise<string>);
  as?: keyof typeof USERS;
  project?: (request: APIRequestContext) => Promise<string>;
  before?: (page: Page) => Promise<void>;
  ready: (page: Page, ar: boolean) => Promise<void>;
}

type Card = { parties: { id: string; name: string }[]; packs: { id: string; number: number; state: string }[] };
type Offers = { offers: { id: string; packType: string; picked: boolean; title: string | null }[] };
type Pack = { view: 'manager'; version: number; state: string; letter?: { drafting: boolean } };
type Level = 'none' | 'draft' | 'approved' | 'sent' | 'returned' | 'second' | 'accepted';
const ORDER: Level[] = ['none', 'draft', 'approved', 'sent', 'returned', 'second', 'accepted'];

const as = async (request: APIRequestContext, who: keyof typeof USERS) => {
  await request.post('/api/auth/dev/sign-in', { data: { email: USERS[who].email } });
};

/** QLR, played once and live: restored, as Hana, if an earlier shot archived it, its deletion cancelled first. */
async function project(request: APIRequestContext): Promise<string> {
  await as(request, 'hana');
  await dayIs(request, '2027-03-10');
  const qlr = await ensureKnowledge(request);
  await restored(request, qlr, 'Reopened to hand over the closure pack.');
  return qlr;
}

/** Picks the go-live photo too, as Hana does. */
async function withPhoto(request: APIRequestContext, qlr: string, id: string): Promise<void> {
  const offers = await trpc<Offers>(request, 'closurePack.offers', { id }, 'query');
  const photo = offers.offers.find((o) => o.title === 'Go-live day')!;
  if (photo.picked) return;
  // Deputy's letter is drafted as a job just after preparing, which moves the pack's version: pick once it is done.
  await expect.poll(async () => (await trpc<Pack>(request, 'closurePack.get', { projectId: qlr, id }, 'query')).letter?.drafting, { timeout: 30_000 }).toBe(false);
  const pack = await trpc<Pack>(request, 'closurePack.get', { projectId: qlr, id }, 'query');
  await trpc(request, 'closurePack.setItems', { id, version: pack.version, items: offers.offers.filter((o) => o.picked || o.id === photo.id).map((o) => ({ type: o.packType, id: o.id })) }, 'mutation');
}

async function approve(request: APIRequestContext, qlr: string, id: string): Promise<void> {
  // A pack prepared from another has its letter drafted as a job, which moves its version: approve once it is done.
  await expect.poll(async () => (await trpc<Pack>(request, 'closurePack.get', { projectId: qlr, id }, 'query')).letter?.drafting, { timeout: 30_000 }).not.toBe(true);
  const pack = await trpc<Pack>(request, 'closurePack.get', { projectId: qlr, id }, 'query');
  if (pack.state === 'draft') await trpc(request, 'closurePack.approve', { id, version: pack.version, includeOnPurpose: true }, 'mutation');
}

async function send(request: APIRequestContext, qlr: string, id: string, on: string): Promise<void> {
  const pack = await trpc<Pack>(request, 'closurePack.get', { projectId: qlr, id }, 'query');
  if (pack.state !== 'approved') return;
  const salma = (await trpc<{ people: { id: string }[] }>(request, 'closurePack.sendOptions', { id }, 'query')).people[0]!.id;
  await trpc(request, 'closurePack.markSent', { id, version: pack.version, sentOn: on, share: ['sponsor'], recipients: [salma] }, 'mutation');
}

/** Brings QLR's packs to a level, from wherever they are; each step is skipped once done. Gives the pack the level shows. */
async function packAt(request: APIRequestContext, level: Level): Promise<{ qlr: string; pack: string }> {
  const qlr = await project(request);
  const reach = (l: Level) => ORDER.indexOf(level) >= ORDER.indexOf(l);
  let card = await trpc<Card>(request, 'closurePack.card', { projectId: qlr }, 'query');
  const party = card.parties[0]!.id;
  let pack1 = card.packs.find((p) => p.number === 1);
  if (reach('draft') && !pack1) {
    await trpc(request, 'closurePack.prepare', { projectId: qlr, partyId: party }, 'mutation');
    card = await trpc<Card>(request, 'closurePack.card', { projectId: qlr }, 'query');
    pack1 = card.packs.find((p) => p.number === 1)!;
    await withPhoto(request, qlr, pack1.id);
  }
  if (!pack1) return { qlr, pack: '' };
  if (reach('approved')) await approve(request, qlr, pack1.id);
  if (reach('sent')) await send(request, qlr, pack1.id, '2027-03-10');
  if (reach('returned')) {
    // The day moves on five days for Salma's answer; the approval, made on 10 March, keeps its own day.
    await approvedDaysAgo(pack1.id, 5);
    await dayIs(request, '2027-03-15');
    if ((await trpc<Pack>(request, 'closurePack.get', { projectId: qlr, id: pack1.id }, 'query')).state === 'sent') {
      await as(request, 'salma');
      await trpc(request, 'closurePack.answer', { projectId: qlr, id: pack1.id, accept: false, reason: 'The user guide has no Arabic edition.' }, 'mutation');
      await as(request, 'hana');
    }
  }
  if (!reach('second')) return { qlr, pack: pack1.id };
  card = await trpc<Card>(request, 'closurePack.card', { projectId: qlr }, 'query');
  let pack2 = card.packs.find((p) => p.number === 2);
  if (!pack2) {
    await trpc(request, 'closurePack.prepareFrom', { id: pack1.id }, 'mutation');
    card = await trpc<Card>(request, 'closurePack.card', { projectId: qlr }, 'query');
    pack2 = card.packs.find((p) => p.number === 2)!;
  }
  if (level === 'second') return { qlr, pack: pack2.id };
  await approve(request, qlr, pack2.id);
  await send(request, qlr, pack2.id, '2027-03-15');
  if ((await trpc<Pack>(request, 'closurePack.get', { projectId: qlr, id: pack2.id }, 'query')).state === 'sent') {
    await as(request, 'salma');
    await trpc(request, 'closurePack.answer', { projectId: qlr, id: pack2.id, accept: true, reason: null }, 'mutation');
    await as(request, 'hana');
  }
  return { qlr, pack: pack2.id };
}

/**
 * Pack 1 for Qamar on the Qamar patient portal, prepared by Layla Haddad and holding no item: as seeded, QPP's archive
 * holds nothing that can be handed over (its contract is shared with Qamar but has no stored file).
 */
async function emptyPack(request: APIRequestContext): Promise<{ qpp: string; pack: string }> {
  await as(request, 'layla');
  const qpp = (await trpc<{ id: string; code: string }[]>(request, 'projects.list', undefined, 'query')).find((p) => p.code === 'QPP')!.id;
  const card = await trpc<Card>(request, 'closurePack.card', { projectId: qpp }, 'query');
  const pack = card.packs.find((p) => p.number === 1)?.id ?? (await trpc<{ id: string }>(request, 'closurePack.prepare', { projectId: qpp, partyId: card.parties[0]!.id }, 'mutation')).id;
  await expect.poll(async () => (await trpc<Pack>(request, 'closurePack.get', { projectId: qpp, id: pack }, 'query')).letter?.drafting, { timeout: 30_000 }).toBe(false);
  const now = await trpc<Pack & { counts: { items: number } }>(request, 'closurePack.get', { projectId: qpp, id: pack }, 'query');
  if (now.state === 'draft' && now.counts.items > 0) await trpc(request, 'closurePack.setItems', { id: pack, version: now.version, items: [] }, 'mutation');
  return { qpp, pack };
}

/**
 * The empty project fixture, which owes no party a milestone: its shell (with Jabal Sahr's) written once, as the flow
 * shots do, when the run has not made it yet. Layla manages it.
 */
async function noParty(request: APIRequestContext): Promise<string> {
  await as(request, 'layla');
  const projects = await trpc<{ id: string; code: string }[]>(request, 'projects.list', undefined, 'query');
  if (!projects.some((p) => p.code === EMPTY_PROJECT.code)) await makeJabalSahr(request);
  return EMPTY_PROJECT.project;
}

/** Pack 1's letter edited by Hana, once: its first sentence in her own words, so the document reads "Edited by Hana Aziz". */
async function editedLetter(request: APIRequestContext): Promise<string> {
  const { qlr, pack } = await packAt(request, 'draft');
  type Letter = { version: number; documents: { language: 'en' | 'ar'; letter: { sentences: { text: string; origin: string }[] } }[] };
  const now = await trpc<Letter>(request, 'closurePack.get', { projectId: qlr, id: pack }, 'query');
  for (const doc of now.documents) {
    const sentences = doc.letter.sentences;
    if (sentences.length === 0 || sentences.some((x) => x.origin === 'edited')) continue;
    const first = doc.language === 'ar' ? 'تبيّن هذه الحزمة ما سُلِّم لتطبيق نتائج المختبر، والملفات المسلَّمة.' : 'This pack sets out what was delivered for the lab results app, and the files handed over.';
    const fresh = await trpc<Letter>(request, 'closurePack.get', { projectId: qlr, id: pack }, 'query');
    await trpc(request, 'closurePack.editLetter', { id: pack, version: fresh.version, language: doc.language, sentences: sentences.map((x, i) => ({ text: i === 0 ? first : x.text, from: i })) }, 'mutation');
  }
  return `/report/stages/closure/${pack}`;
}

/** A tRPC answer given on the page's way to the server, the server never asked: for a refusal the run cannot reach. */
async function answerWith(page: Page, procedure: string, json: unknown): Promise<void> {
  await page.route(
    (url) => url.pathname.includes(procedure),
    async (route) => {
      const batched = new URL(route.request().url()).searchParams.get('batch') === '1';
      const answer = { result: { data: { json } } };
      await route.fulfill({ status: 200, json: batched ? [answer] : answer });
    },
 );
}

/**
 * QLR archived, as Hana, for the last shots: its party reads nothing more, and a link made for Pack 2 before archiving
 * still serves. Made once in a run; a later shot reads what the first one made.
 */
let archivedOnce: { qlr: string; pack: string; link: string } | null = null;
async function archivedQlr(request: APIRequestContext): Promise<{ qlr: string; pack: string; link: string }> {
  if (archivedOnce) return archivedOnce;
  const { qlr, pack } = await packAt(request, 'accepted');
  const made = await trpc<{ ok: boolean; url: string }>(request, 'closurePack.makeLink', { id: pack, days: 30 }, 'mutation');
  await trpc(request, 'archive.archive', { projectId: qlr, note: 'Handed over to Qamar Health Cluster.' }, 'mutation');
  archivedOnce = { qlr, pack, link: new URL(made.url).pathname };
  return archivedOnce;
}

const at = (level: Level) => async (request: APIRequestContext) => (await packAt(request, level)).qlr;
const pagePath = (level: Level, suffix = '') => async (request: APIRequestContext) => `/report/stages/closure/${(await packAt(request, level)).pack}${suffix}`;
/**
 * A pack link for Pack 1, made as Hana once in a run for the link's own page; every later variant opens the same
 * link, so the archive check lists the one link a manager made rather than one for each shot taken.
 */
let linkOnce: string | null = null;
const linkPath = async (request: APIRequestContext) => {
  if (linkOnce) return linkOnce;
  const { pack } = await packAt(request, 'sent');
  const made = await trpc<{ ok: boolean; url: string }>(request, 'closurePack.makeLink', { id: pack, days: 30 }, 'mutation');
  linkOnce = new URL(made.url).pathname;
  return linkOnce;
};
const stoppedLinkPath = async (request: APIRequestContext) => {
  const { pack } = await packAt(request, 'returned');
  const made = await trpc<{ ok: boolean; url: string; linkId: string }>(request, 'closurePack.makeLink', { id: pack, days: 30 }, 'mutation');
  await trpc(request, 'closurePack.revokeLink', { linkId: made.linkId }, 'mutation');
  return new URL(made.url).pathname;
};

const words = (ar: boolean) => closurePaperWords(localeOf(ar));
const main = (p: Page) => p.getByRole('main');
/** The sheet itself, whose name is in the language it is read in. */
const paper = (p: Page, ar: boolean) => main(p).getByRole('article', { name: wordsOf(ar).m.closure.document.heading });
/** What stands beside the sheet, or on a phone under the line it is about. */
const beside = (p: Page, says: string) => main(p).getByText(like(says)).first();

/** A pack's own page, whole: its sheet, with what the shot asks of the page at the top of the picture where it is of that. */
const pack = (number: 1 | 2, shows?: (p: Page, ar: boolean) => Locator) => async (p: Page, ar: boolean) => {
  await whole(p, number === 1 ? words(ar).name.one : interpolate(words(ar).name.many, { k: number }));
  await expect(paper(p, ar)).toBeVisible();
  if (shows) await expect(shows(p, ar)).toBeVisible();
};
/** The same, with a part of its sheet at the top of the picture. */
const section = (key: 'payments' | 'certificate') => async (p: Page, ar: boolean) => {
  await pack(1)(p, ar);
  const heading = paper(p, ar).getByRole('heading', { name: wordsOf(ar).m.closure.document.sections[key] });
  await expect(heading).toBeVisible();
  await toTop(heading);
};
/** The same, with what stands beside one of its lines at the top. */
const noted = (says: (w: ReturnType<typeof words>) => string) => async (p: Page, ar: boolean) => {
  await pack(1)(p, ar);
  const note = beside(p, says(words(ar)));
  await expect(note).toBeVisible();
  await toTop(note);
};
/** The words the pack opens with, once their stale note is settled, as a manager does who keeps the words. */
const opening = (says: (w: ReturnType<typeof words>, demo: string) => string) => async (p: Page, ar: boolean) => {
  await pack(1)(p, ar);
  await main(p).getByRole('button', { name: words(ar).note.stale.keep, exact: true }).click();
  await expect(beside(p, says(words(ar), partsWords(localeOf(ar)).demo.mark))).toBeVisible();
};
/** Opens a panel of the pack's by its button, and gives it. */
async function panel(p: Page, ar: boolean, button: string, title: string): Promise<Locator> {
  await pack(1)(p, ar);
  await main(p).getByRole('button', { name: button, exact: true }).first().click();
  return opened(p, title);
}
/** The same for one that stands behind the pack's three dots. */
async function fromDots(p: Page, ar: boolean, way: string, title: string): Promise<Locator> {
  await pack(1)(p, ar);
  await main(p).getByRole('button', { name: paperWords(localeOf(ar)).more, exact: true }).click();
  await p.getByRole('menuitem', { name: way, exact: true }).click();
  return opened(p, title);
}
async function opened(p: Page, title: string): Promise<Locator> {
  const shown = p.getByRole('dialog', { name: title });
  await expect(shown).toBeVisible();
  await expect(shown.getByTestId('loading')).toHaveCount(0);
  return shown;
}
/** "Download the pack", with the pack and all of its files chosen. */
async function theWhole(p: Page, ar: boolean): Promise<Locator> {
  const { download } = words(ar);
  const shown = await panel(p, ar, download.go, download.title);
  await shown.getByRole('radio', { name: download.kinds.all }).click();
  await expect(shown.getByText(like(download.allNote))).toBeVisible();
  return shown;
}

/** Stages, whole, with what "Handover done" says of the pack at the top of the picture. */
const handover = (says: (p: Page, ar: boolean) => Locator) => async (p: Page, ar: boolean) => {
  await whole(p, wordsOf(ar).m.nav.stages);
  const said = says(p, ar).first();
  await expect(said).toBeVisible({ timeout: 30_000 });
  await toTop(said);
};
const prepare = (p: Page, ar: boolean) => main(p).getByRole('button', { name: new RegExp(`^${wordsOf(ar).m.closure.card.prepare}`) });

const hold = (procedure: string) => async (p: Page) => {
  await p.route(new RegExp(`/trpc/[^?]*\\b${procedure.replace('.', '\\.')}\\b`), () => undefined);
};
/** Only this procedure's answer fails, even when the app asks for it in one request with others. */
const failing = (procedure: string) => (p: Page) => failAnswer(p, procedure);

/** The pack as its link opens it, with no account: when to answer by, and the sheet. */
const link = async (p: Page, ar: boolean) => {
  await expect(p.getByRole('heading', { level: 1, name: wordsOf(ar).m.closure.document.heading })).toBeVisible();
  await expect(p.getByText(like(words(ar).open.title)).or(p.getByText(like(words(ar).open.was))).first()).toBeVisible();
};
/** The same once the project is archived: it says how the pack was answered, or whom to ask, and asks for nothing. */
const closedLink = (says: (w: ReturnType<typeof words>['open']) => readonly string[]) => async (p: Page, ar: boolean) => {
  const w = words(ar).open;
  await expect(p.getByRole('heading', { level: 1, name: wordsOf(ar).m.closure.document.heading })).toBeVisible();
  for (const one of says(w)) await expect(p.getByText(like(one)).first()).toBeVisible();
  for (const asked of [w.title, w.was, w.how, w.sign, words(ar).sheet.answerBy]) await expect(p.getByText(like(asked))).toHaveCount(0);
  await expect(p.getByRole('button', { name: w.go, exact: true })).toBeVisible();
};
/** The archive check, whole, with one of its lists at the top. */
const checkList = (name: 'before' | 'links', says: 'pack' | 'until') => async (p: Page, ar: boolean) => {
  const w = archivePageWords(localeOf(ar));
  await whole(p, w.name);
  const list = main(p).getByRole('list', { name: w[name], exact: true });
  await expect(list.getByRole('listitem').filter({ has: p.getByText(like(w[says])) }).first()).toBeVisible();
  await toTop(list);
};

export function closureShots(): ClosureShot[] {
  return [
    // Before any pack: what "Handover done" says of it, with the way to prepare one; its answer failed; and a project owing no one a milestone.
    { name: 'closure-card', signedIn: true, as: 'hana', path: '/report/stages', project: at('none'), ready: handover(prepare) },
    {
      name: 'closure-card-error',
      signedIn: true,
      as: 'hana',
      path: '/report/stages',
      project: at('none'),
      before: failing('closurePack.card'),
      ready: async (p, ar) => {
        // The check says that its pack couldn't be read, with the way to read it again; the rest of the page stands.
        const { m } = wordsOf(ar);
        await handover(() => main(p).getByText(asLine(m.closure.card.failed), { exact: true }))(p, ar);
        await expect(main(p).getByRole('button', { name: new RegExp(`^${m.common.retry}`) }).first()).toBeVisible();
      },
    },
    // The empty project fixture owes no party a milestone, so the check says there is no one to hand over to, and Handover stays the manager's mark.
    {
      name: 'closure-card-no-party',
      signedIn: true,
      as: 'layla',
      path: '/report/stages',
      project: noParty,
      // The project is starting up, so Closing is opened from the line of stages first, where the check is.
      ready: async (p, ar) => {
        const { m } = wordsOf(ar);
        await whole(p, m.nav.stages);
        await main(p).getByRole('link', { name: new RegExp(`^${m.stages.closing}`) }).first().click();
        // The page is Closing's then, and no longer that of all the stages.
        const said = main(p).getByRole('list', { name: m.stages.closing, exact: true }).getByText(like(asLine(m.closure.card.noParty)));
        await expect(said).toBeVisible();
        await toTop(said);
      },
    },
    // Pack 1, a draft with the go-live photo picked and flagged; its task files, a newer version, a pack with nothing in it; loading; in error.
    { name: 'pack-draft', signedIn: true, as: 'hana', path: pagePath('draft'), project: at('draft'), ready: pack(1, (p, ar) => beside(p, words(ar).note.yours)) },
    {
      // The files kept on tasks, which go with a pack once they are in Documents.
      name: 'pack-keep-first',
      signedIn: true,
      as: 'hana',
      path: pagePath('draft'),
      project: at('draft'),
      ready: async (p, ar) => {
        const { files, menu } = words(ar);
        const shown = await fromDots(p, ar, menu.add, files.title);
        const kept = shown.getByRole('list', { name: files.kept, exact: true });
        await expect(kept.getByRole('button', { name: new RegExp(`^${files.keep}`) }).first()).toBeVisible();
        await toTop(kept);
      },
    },
    {
      name: 'pack-newer-version',
      signedIn: true,
      as: 'hana',
      path: pagePath('draft'),
      project: at('draft'),
      // The user guide picked at version 1, while a version 2 has since been added to the archive.
      before: (p) =>
        rewriteAnswer(p, 'closurePack.offers', (d) => {
          const data = d as { offers: { title: string | null; picked: boolean; id: string }[] };
          return { ...data, offers: data.offers.map((o) => (o.picked && /guide/i.test(o.title ?? '') ? { ...o, version: 1, versions: 2, newestId: o.id } : o)) };
        }),
      ready: noted((w) => w.note.newer.title),
    },
    {
      name: 'pack-items-empty',
      signedIn: true,
      as: 'layla',
      path: async (request) => `/report/stages/closure/${(await emptyPack(request)).pack}`,
      project: async (request) => (await emptyPack(request)).qpp,
      // Whatever an earlier shot of the whole matrix kept in QPP's archive, nothing is offered here.
      before: (p) => rewriteAnswer(p, 'closurePack.offers', (d) => ({ ...(d as object), offers: [] })),
      ready: pack(1, (p, ar) => beside(p, words(ar).empty.title)),
    },
    { name: 'pack-loading', signedIn: true, as: 'hana', path: pagePath('draft'), project: at('draft'), before: hold('closurePack.get'), ready: (p) => loads(main(p)) },
    { name: 'pack-error', signedIn: true, as: 'hana', path: pagePath('draft'), project: at('draft'), before: failing('closurePack.get'), ready: (p, ar) => notLoaded(main(p), ar) },
    {
      // Each thing to settle settled, as a manager who keeps the pack as it stands: nothing is left but approving it.
      name: 'pack-to-approve',
      signedIn: true,
      as: 'hana',
      path: pagePath('draft'),
      project: at('draft'),
      ready: async (p, ar) => {
        const { go, note } = words(ar);
        await pack(1)(p, ar);
        for (const settles of [note.stale.keep, note.copy.without, note.new.send, note.payments.none]) await main(p).getByRole('button', { name: settles, exact: true }).first().click();
        await expect(p.getByRole('button', { name: go.approve, exact: true })).toBeVisible();
      },
    },
    // What of the registers may be added to what is still open: here none is, and a lesson isn't offered.
    {
      name: 'pack-entries-sheet',
      signedIn: true,
      as: 'hana',
      path: pagePath('draft'),
      project: at('draft'),
      ready: async (p, ar) => {
        const { entries, menu } = words(ar);
        const shown = await fromDots(p, ar, menu.entry, entries.title);
        await expect(shown.getByText(entries.none, { exact: true })).toBeVisible();
      },
    },
    {
      name: 'pack-letter-sheet',
      signedIn: true,
      as: 'hana',
      path: pagePath('draft'),
      project: at('draft'),
      ready: async (p, ar) => {
        const w = words(ar);
        const shown = await panel(p, ar, w.note.change, w.words.title);
        await expect(shown.getByRole('textbox').first()).toBeVisible();
      },
    },
    // Its opening words while Deputy writes them, when Deputy could not, and once Hana has changed them.
    {
      name: 'pack-letter-drafting',
      signedIn: true,
      as: 'hana',
      path: pagePath('draft'),
      project: at('draft'),
      before: (p) => rewriteAnswer(p, 'closurePack.get', (d) => ({ ...(d as object), letter: { ...((d as { letter: object }).letter ?? {}), drafting: true, ended: {} } })),
      ready: pack(1, (p, ar) => beside(p, words(ar).note.writing)),
    },
    {
      name: 'pack-letter-failed',
      signedIn: true,
      as: 'hana',
      path: pagePath('draft'),
      project: at('draft'),
      before: (p) => rewriteAnswer(p, 'closurePack.get', (d) => ({ ...(d as object), letter: { ...((d as { letter: object }).letter ?? {}), drafting: false, ended: { en: 'failed', ar: 'failed' } } })),
      ready: opening((w) => w.note.failed),
    },
    {
      name: 'pack-letter-edited',
      signedIn: true,
      as: 'hana',
      path: editedLetter,
      project: at('draft'),
      // The line ends with the mark of what was written by hand for the demo.
      ready: opening((w, demo) => `${w.note.deputyPart} ${demo}`),
    },
    // Approved: the sheet with how it is given beside it, its lower parts, and each of the panels.
    { name: 'pack-approved', signedIn: true, as: 'hana', path: pagePath('approved'), project: at('approved'), ready: pack(1, given) },
    { name: 'pack-document-payments', signedIn: true, as: 'hana', path: pagePath('approved'), project: at('approved'), ready: section('payments') },
    { name: 'pack-document-certificate', signedIn: true, as: 'hana', path: pagePath('approved'), project: at('approved'), ready: section('certificate') },
    {
      name: 'pack-export-sheet',
      signedIn: true,
      as: 'hana',
      path: pagePath('approved'),
      project: at('approved'),
      ready: async (p, ar) => {
        const { download } = words(ar);
        const shown = await panel(p, ar, download.go, download.title);
        await expect(shown.getByRole('radio', { name: download.kinds.pdf })).toBeChecked();
      },
    },
    { name: 'pack-package-sheet', signedIn: true, as: 'hana', path: pagePath('approved'), project: at('approved'), ready: async (p, ar) => void (await theWhole(p, ar)) },
    // A file gone or changed since approval: the package (as the PDF, the link and "Mark as sent") is refused, naming it.
    {
      name: 'pack-item-changed',
      signedIn: true,
      as: 'hana',
      path: pagePath('approved'),
      project: at('approved'),
      // One put together before the change doesn't stand for the pack any more, so there is none to take.
      before: async (p) => {
        await answerWith(p, 'closurePack.packages', [{ id: '0190a000-0000-7000-8000-000000000001', language: 'en', state: 'stale', items: 12, problem: 'itemChanged', until: null, download: null }]);
        await answerWith(p, 'closurePack.requestPackage', { ok: false, problem: 'itemChanged', item: 'The results screen at the first clinic on go-live day.' });
      },
      ready: async (p, ar) => {
        const shown = await theWhole(p, ar);
        await shown.getByRole('button', { name: words(ar).download.go, exact: true }).click();
        // The line of the package made before says that a file changed, and goes as the answer comes, which names the file.
        const { changed, old } = words(ar).download;
        await expect(shown.getByText(like(changed)).filter({ hasNotText: old.itemChanged })).toBeVisible();
      },
    },
    { name: 'pack-link-sheet', signedIn: true, as: 'hana', path: pagePath('approved'), project: at('approved'), ready: async (p, ar) => void (await fromDots(p, ar, words(ar).menu.links, words(ar).links.title)) },
    {
      name: 'pack-send-sheet',
      signedIn: true,
      as: 'hana',
      path: pagePath('approved'),
      project: at('approved'),
      ready: async (p, ar) => {
        const { give, how } = words(ar);
        const shown = await panel(p, ar, give.other, how.title);
        await expect(shown.getByRole('checkbox').first()).toBeVisible();
      },
    },
    // Sent: as Hana, with the answer recorded from paper, on Stages, as Salma with her answer, returning it, the archive check, the list,
    // Reports → Sent and Documents → Outgoing, and the link with no account, loading and opened, and the archive check's open link.
    { name: 'pack-sent', signedIn: true, as: 'hana', path: pagePath('sent'), project: at('sent'), ready: pack(1, (p, ar) => headed(p, words(ar).has.title)) },
    {
      name: 'pack-record-sheet',
      signedIn: true,
      as: 'hana',
      path: pagePath('sent'),
      project: at('sent'),
      ready: async (p, ar) => {
        const { menu, record } = words(ar);
        const shown = await panel(p, ar, menu.record, record.title);
        await expect(shown.getByRole('button', { name: record.signed, exact: true })).toBeVisible();
      },
    },
    {
      name: 'closure-card-pack',
      signedIn: true,
      as: 'hana',
      path: '/report/stages',
      project: at('sent'),
      ready: handover((p, ar) => main(p).getByText(like(wordsOf(ar).m.closure.packTitle))),
    },
    { name: 'pack-party', signedIn: true, as: 'salma', path: pagePath('sent'), project: at('sent'), ready: pack(1, asked) },
    // A file changed since approval and one gone, as Salma reads them, each said in place of its download (the review of Phase 5, finding 16).
    {
      name: 'pack-party-item-errors',
      signedIn: true,
      as: 'salma',
      path: pagePath('sent'),
      project: at('sent'),
      before: (p) =>
        rewriteAnswer(p, 'closurePack.get', (data) => {
          const d = data as { items?: { state: string }[] };
          return d.items ? { ...d, items: d.items.map((i, k) => (k === 1 ? { ...i, state: 'changed' } : k === 2 ? { ...i, state: 'gone' } : i)) } : d;
        }),
      ready: async (p, ar) => {
        await pack(1, asked)(p, ar);
        const changed = paper(p, ar).getByText(like(words(ar).open.changed)).first();
        await expect(changed).toBeVisible();
        await expect(paper(p, ar).getByText(like(words(ar).open.gone)).first()).toBeVisible();
        await changed.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      },
    },
    {
      name: 'pack-return-sheet',
      signedIn: true,
      as: 'salma',
      path: pagePath('sent'),
      project: at('sent'),
      ready: async (p, ar) => {
        const { answer } = words(ar);
        await pack(1, asked)(p, ar);
        await main(p).getByRole('group', { name: answer.label }).getByRole('button', { name: answer.return, exact: true }).click();
        const reason = main(p).getByRole('textbox', { name: answer.reason });
        await reason.fill(ar ? 'لا توجد نسخة عربية من دليل المستخدم.' : 'The user guide has no Arabic edition.');
        await expect(p.getByRole('button', { name: answer.returnGo, exact: true })).toBeEnabled();
        await reason.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      },
    },
    { name: 'archive-check-packs', signedIn: true, as: 'hana', path: '/report/stages/archive', project: at('sent'), ready: checkList('before', 'pack') },
    {
      name: 'closure-list',
      signedIn: true,
      as: 'hana',
      path: '/report/stages/closure',
      project: at('sent'),
      ready: async (p, ar) => {
        const { all } = words(ar);
        await whole(p, all.name);
        await expect(main(p).getByRole('list', { name: all.name, exact: true }).getByRole('link').first()).toBeVisible();
      },
    },
    {
      name: 'reports-sent-pack',
      signedIn: true,
      as: 'salma',
      path: '/report/reports?view=sent',
      project: at('sent'),
      // A pack is listed by the title it was prepared with, in the pack's own language.
      ready: (p) => expect(p.getByText(/Closure pack 1|حزمة الإغلاق 1/).first()).toBeVisible(),
    },
    {
      name: 'documents-outgoing-pack',
      signedIn: true,
      as: 'hana',
      path: '/plan/documents?view=outgoing',
      project: at('sent'),
      ready: async (p) => {
        const listed = p.getByText(/Closure pack 1|حزمة الإغلاق 1/).first();
        await expect(listed).toBeVisible();
        await listed.scrollIntoViewIfNeeded();
      },
    },
    { name: 'pack-link-loading', signedIn: false, path: linkPath, before: hold('closurePack.openLink'), ready: (p) => loads(main(p)) },
    { name: 'pack-link-page', signedIn: false, path: linkPath, ready: link },
    // The pack's open link, listed with the report links that still open.
    { name: 'archive-check-links', signedIn: true, as: 'hana', path: '/report/stages/archive', project: at('sent'), ready: checkList('links', 'until') },
    // Returned on 15 March 2027, with "Prepare pack 2" its main action, and its approval on its own day.
    { name: 'pack-returned', signedIn: true, as: 'hana', path: pagePath('returned'), project: at('returned'), ready: pack(1, (p, ar) => headed(p, words(ar).came.returned)) },
    {
      name: 'pack-link-stopped',
      signedIn: false,
      path: stoppedLinkPath,
      ready: (p, ar) => expect(p.getByRole('heading', { level: 1, name: drawn(reportPaperWords(localeOf(ar)).open.gone) })).toBeVisible(),
    },
    // Pack 2, prepared from Pack 1 as a draft; then accepted in the app by Salma, and closing's handover met on Stages.
    { name: 'pack-second-draft', signedIn: true, as: 'hana', path: pagePath('second'), project: at('second'), ready: pack(2, (p, ar) => beside(p, words(ar).note.from.title)) },
    { name: 'pack-accepted', signedIn: true, as: 'hana', path: pagePath('accepted'), project: at('accepted'), ready: pack(2, (p, ar) => headed(p, words(ar).came.accepted)) },
    // Signed on paper, as the project manager records it, with its signed copy in the archive.
    {
      name: 'pack-signed',
      signedIn: true,
      as: 'hana',
      path: pagePath('accepted'),
      project: at('accepted'),
      before: (p) =>
        rewriteAnswer(p, 'closurePack.get', (d) => {
          const data = d as { answer: { on: string } | null };
          return { ...data, state: 'signed', signedCopy: true, answer: { outcome: 'signed', on: data.answer?.on ?? '2027-03-15', by: 'Hana Aziz', via: 'paper', reason: null } };
        }),
      ready: pack(2, (p, ar) => headed(p, words(ar).came.signed)),
    },
    {
      name: 'stages-handover-met',
      signedIn: true,
      as: 'hana',
      path: '/report/stages',
      project: at('accepted'),
      ready: handover((p, ar) => main(p).getByText(like(wordsOf(ar).m.readinessReasons.handover_met))),
    },
    // Last: QLR archived. Salma reads the pack no more; the pack link keeps serving until it expires or is stopped.
    {
      name: 'pack-archived-party',
      signedIn: true,
      as: 'salma',
      path: async (request) => `/report/stages/closure/${(await archivedQlr(request)).pack}`,
      // Its sheet says that the project may be archived and that a link still opens, and leads back to Today: it gives nothing of the pack.
      ready: async (p, ar) => {
        await expect(main(p).getByRole('heading', { level: 2, name: like(words(ar).notHere) })).toBeVisible();
        await expect(p.getByRole('article')).toHaveText(like(words(ar).notHere + wordsOf(ar).m.nav.overview));
      },
    },
    { name: 'pack-link-archived', signedIn: false, path: async (request) => (await archivedQlr(request)).link, ready: closedLink((w) => [w.answered.signed]) },
    {
      name: 'pack-link-archived-unanswered',
      signedIn: false,
      path: async (request) => (await archivedQlr(request)).link,
      before: (p) => rewriteAnswer(p, 'closurePack.openLink', (d) => ({ ...(d as object), answer: null })),
      ready: closedLink((w) => [w.archived.title, w.archived.unanswered]),
    },
  ];
}

/** What is asked or said first beside the sheet, by its heading. */
const headed = (p: Page, says: string) => main(p).getByRole('heading', { name: like(says) }).first();
function given(p: Page, ar: boolean): Locator {
  return headed(p, words(ar).give.title);
}
function asked(p: Page, ar: boolean): Locator {
  return headed(p, words(ar).answer.ask);
}
