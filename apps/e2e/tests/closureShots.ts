import { expect, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { approvedDaysAgo } from './database-clock';
import { trpc, trpcStatus, USERS } from './helpers';
import { EMPTY_PROJECT } from '../fixtures/second-project';
import { makeJabalSahr } from './jabal-sahr';
import { ensureKnowledge } from './knowledge-fixture';
import { failAnswer, rewriteAnswer } from './shot-states';
import { moveDay } from './wadi-ghaim';

/**
 * The screenshot matrix's shots of Phase 5a's closure pack (docs/closure-and-portfolio.md sections 3 and 4), on
 * Qamar lab results app as its fixture and its knowledge play it, on Wednesday 10 March 2027, Deputy answering
 * from the hand-written fixtures: the closure card on Report → Stages before any pack, loading, in error and on
 * a project owing no one a milestone; Pack 1 as a draft with the go-live photo picked and flagged, "What goes
 * in" with nothing in the archive, the pack loading and in error, the approve, register entries and letter
 * sheets; approved, with its export, package, link and "Mark as sent" sheets; sent, as Hana and as Salma with
 * her answer, an item changed and one gone, and the return sheet, the archive check listing it, the packs' list and the pack link opened with no account; returned on
 * 15 March 2027; and Pack 2 accepted in the app, with closing's handover met, and a stopped link. Each shot
 * brings the project to the state it needs, in this order, and leaves it for the next.
 *
 * After the screen review of 20 December 2026 it also pictures the states the matrix lacked: the card on a
 * project that owes no party a milestone (the empty project fixture, not a rewritten answer) and once a pack
 * exists; task files reading "Keep it in the archive first"; a newer version of a picked item; the letter
 * drafting, failed and edited; the document's payments, what is still open and the certificate; the package
 * refused for an item changed since approval; "Record the answer" and a pack signed on paper; Reports → Sent
 * and Documents → Outgoing listing the pack; the link page loading; the archive check's open links; Pack 2
 * prepared from Pack 1; and, last, the archived project, whose party reads nothing more while the link serves.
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
  await moveDay(request, '2027-03-10');
  const qlr = await ensureKnowledge(request);
  const p = await trpc<{ archived: unknown }>(request, 'projects.get', { projectId: qlr }, 'query');
  if (p.archived) {
    // An earlier shot may have asked for its deletion, which only an owner cancels; refused when none was asked for.
    await as(request, 'faris');
    await trpcStatus(request, 'retention.cancelDeletion', { projectId: qlr }, 'mutation');
    await as(request, 'hana');
    const sheet = await trpc<{ guests: { userId: string }[] }>(request, 'archive.restoreSheet', { projectId: qlr }, 'query');
    await trpc(request, 'archive.restore', { projectId: qlr, note: 'Reopened to hand over the closure pack.', guests: sheet.guests.map((g) => g.userId), managerId: null }, 'mutation');
  }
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
    await moveDay(request, '2027-03-15');
    if ((await trpc<Pack>(request, 'closurePack.get', { projectId: qlr, id: pack1.id }, 'query')).state === 'sent') {
      await as(request, 'salma');
      await trpc(request, 'closurePack.answer', { projectId: qlr, id: pack1.id, accept: false, reason: 'The user guide has no Arabic edition.' }, 'mutation');
      await as(request, 'hana');
    }
  }
  if (!reach('accepted')) return { qlr, pack: pack1.id };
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

/** The document's part for `key` (payments, what is still open, the certificate), on a phone as the document's view. */
const section = (key: string) => async (p: Page, ar: boolean) => {
  await sentence(p);
  const view = p.getByRole('radio', { name: ar ? 'المستند' : 'The document' });
  if (await view.count()) await view.click();
  await inView(p, p.getByTestId(`pack-section-${key}`));
};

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

const sentence = (p: Page) => expect(p.getByTestId('pack-sentence')).toBeVisible();
/** The picture is of the screen as it shows, so what a shot is of is scrolled into view first. */
const inView = async (p: Page, target: Locator) => {
  await expect(target).toBeVisible();
  await target.scrollIntoViewIfNeeded();
};
const card = (p: Page) => inView(p, p.getByTestId('closure-card'));
const hold = (procedure: string) => async (p: Page) => {
  await p.route(new RegExp(`/trpc/[^?]*\\b${procedure.replace('.', '\\.')}\\b`), () => undefined);
};
/** Only this procedure's answer fails, even when the app asks for it in one request with others. */
const failing = (procedure: string) => (p: Page) => failAnswer(p, procedure);
const retry = (p: Page) => expect(p.getByRole('button', { name: /^(Try again|إعادة المحاولة)$/ }).first()).toBeVisible({ timeout: 30_000 });
/** Opens a sheet by its button, on a phone from the navigation bar's main action where it is one. */
const sheet = (en: string, ar: string) => async (p: Page, isAr: boolean) => {
  await sentence(p);
  await p.getByRole('button', { name: isAr ? ar : en }).first().click();
  await expect(p.getByRole('dialog')).toBeVisible();
};

export function closureShots(): ClosureShot[] {
  return [
    // Before any pack: the card's answer and "Prepare the closure pack"; held back, failed, and on a project owing no one a milestone.
    { name: 'closure-card', signedIn: true, as: 'hana', path: '/report/stages', project: at('none'), ready: card },
    { name: 'closure-card-loading', signedIn: true, as: 'hana', path: '/report/stages', project: at('none'), before: hold('closurePack.card'), ready: card },
    {
      name: 'closure-card-error',
      signedIn: true,
      as: 'hana',
      path: '/report/stages',
      project: at('none'),
      before: failing('closurePack.card'),
      ready: async (p) => {
        await retry(p);
        await card(p);
      },
    },
    // The empty project fixture owes no party a milestone, so the card says there is no one to hand over to, and Handover stays the manager's mark.
    {
      name: 'closure-card-no-party',
      signedIn: true,
      as: 'layla',
      path: '/report/stages',
      project: noParty,
      // The project is starting up, so its Closing stage is opened on the path first, where the card is.
      ready: async (p, ar) => {
        await p.getByRole('button', { name: ar ? /^الإغلاق/ : /^Closing\b/ }).first().click();
        await inView(p, p.getByText(ar ? /لا يُستحق لأي طرف معلَم/ : /No party is owed a milestone on this project/));
      },
    },
    // Pack 1, a draft with the go-live photo picked and flagged; its task files, a newer version, "What goes in" with nothing to hand over; loading; in error.
    { name: 'pack-draft', signedIn: true, as: 'hana', path: pagePath('draft'), project: at('draft'), ready: sentence },
    {
      name: 'pack-keep-first',
      signedIn: true,
      as: 'hana',
      path: pagePath('draft'),
      project: at('draft'),
      ready: async (p, ar) => {
        await sentence(p);
        await inView(p, p.getByText(ar ? 'حفظه في الأرشيف أولًا' : 'Keep it in the archive first', { exact: true }).first());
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
      ready: async (p, ar) => {
        await sentence(p);
        await inView(p, p.getByText(ar ? /توجد نسخة أحدث/ : /A newer version exists/).first());
      },
    },
    {
      name: 'pack-items-empty',
      signedIn: true,
      as: 'layla',
      path: async (request) => `/report/stages/closure/${(await emptyPack(request)).pack}`,
      project: async (request) => (await emptyPack(request)).qpp,
      // Whatever an earlier shot of the whole matrix kept in QPP's archive, "What goes in" shows nothing offered.
      before: (p) => rewriteAnswer(p, 'closurePack.offers', (d) => ({ ...(d as object), offers: [] })),
      ready: (p, ar) => expect(p.getByTestId('pack-sentence')).toHaveText(ar ? /^(لا عنصر|لا شيء) يُسلَّم بعد/ : /^(No item|Nothing) to hand over yet/),
    },
    { name: 'pack-loading', signedIn: true, as: 'hana', path: pagePath('draft'), project: at('draft'), before: hold('closurePack.get'), ready: (p) => expect(p.getByTestId('pack-skeleton')).toBeVisible() },
    { name: 'pack-error', signedIn: true, as: 'hana', path: pagePath('draft'), project: at('draft'), before: failing('closurePack.get'), ready: retry },
    { name: 'pack-approve-sheet', signedIn: true, as: 'hana', path: pagePath('draft'), project: at('draft'), ready: sheet('Approve', 'اعتماد') },
    // A register entry added to what is still open and handed on (the review of Phase 5, finding 8), from the document.
    {
      name: 'pack-entries-sheet',
      signedIn: true,
      as: 'hana',
      path: pagePath('draft'),
      project: at('draft'),
      ready: async (p, ar) => {
        const view = p.getByRole('radio', { name: ar ? 'المستند' : 'The document' });
        await sentence(p);
        if (await view.count()) await view.click();
        await p.getByRole('button', { name: ar ? 'إضافة بند من السجلات' : 'Add an entry from the registers' }).first().click();
        await expect(p.getByTestId('pack-entries')).toBeVisible();
      },
    },
    {
      name: 'pack-letter-sheet',
      signedIn: true,
      as: 'hana',
      path: pagePath('draft'),
      project: at('draft'),
      ready: async (p, ar) => {
        // On a phone the document is the second view, where its letter is edited.
        const view = p.getByRole('radio', { name: ar ? 'المستند' : 'The document' });
        await sentence(p);
        if (await view.count()) await view.click();
        await sheet('Edit', 'تعديل')(p, ar);
      },
    },
    // The letter while Deputy drafts it, when Deputy could not, and once Hana has edited it.
    {
      name: 'pack-letter-drafting',
      signedIn: true,
      as: 'hana',
      path: pagePath('draft'),
      project: at('draft'),
      before: (p) => rewriteAnswer(p, 'closurePack.get', (d) => ({ ...(d as object), letter: { ...((d as { letter: object }).letter ?? {}), drafting: true, failed: false } })),
      ready: section('summary'),
    },
    {
      name: 'pack-letter-failed',
      signedIn: true,
      as: 'hana',
      path: pagePath('draft'),
      project: at('draft'),
      before: (p) => rewriteAnswer(p, 'closurePack.get', (d) => ({ ...(d as object), letter: { ...((d as { letter: object }).letter ?? {}), drafting: false, failed: true } })),
      ready: section('summary'),
    },
    { name: 'pack-letter-edited', signedIn: true, as: 'hana', path: editedLetter, project: at('draft'), ready: section('summary') },
    // Approved: the document with what the project manager does with it, its lower parts, and each of those sheets.
    { name: 'pack-approved', signedIn: true, as: 'hana', path: pagePath('approved'), project: at('approved'), ready: sentence },
    { name: 'pack-document-payments', signedIn: true, as: 'hana', path: pagePath('approved'), project: at('approved'), ready: section('payments') },
    { name: 'pack-document-certificate', signedIn: true, as: 'hana', path: pagePath('approved'), project: at('approved'), ready: section('certificate') },
    { name: 'pack-export-sheet', signedIn: true, as: 'hana', path: pagePath('approved'), project: at('approved'), ready: sheet('Export', 'تصدير') },
    { name: 'pack-package-sheet', signedIn: true, as: 'hana', path: pagePath('approved'), project: at('approved'), ready: sheet('Download the package', 'تنزيل الملف المضغوط') },
    // An item gone or changed since approval: the package (as export, the link and "Mark as sent") is refused, naming it.
    {
      name: 'pack-item-changed',
      signedIn: true,
      as: 'hana',
      path: pagePath('approved'),
      project: at('approved'),
      before: (p) => answerWith(p, 'closurePack.requestPackage', { ok: false, problem: 'itemChanged', item: 'The results screen at the first clinic on go-live day.' }),
      ready: async (p, ar) => {
        await sheet('Download the package', 'تنزيل الملف المضغوط')(p, ar);
        await p.getByRole('dialog').getByRole('button', { name: ar ? 'تجهيز الملف المضغوط' : 'Build the package' }).click();
        await expect(p.getByText(ar ? /تغيّر عنصر منذ اعتماد الحزمة/ : /An item changed since the pack was approved/).first()).toBeVisible();
      },
    },
    { name: 'pack-link-sheet', signedIn: true, as: 'hana', path: pagePath('approved'), project: at('approved'), ready: sheet('Make a link', 'إنشاء رابط') },
    { name: 'pack-send-sheet', signedIn: true, as: 'hana', path: pagePath('approved'), project: at('approved'), ready: sheet('Mark as sent', 'تسجيلها مرسَلةً') },
    // Sent: as Hana, with the answer recorded from paper, the card, as Salma with her answer, the return sheet, the archive check, the list,
    // Reports → Sent and Documents → Outgoing, and the link with no account, loading and opened, and the archive check's open link.
    { name: 'pack-sent', signedIn: true, as: 'hana', path: pagePath('sent'), project: at('sent'), ready: sentence },
    { name: 'pack-record-sheet', signedIn: true, as: 'hana', path: pagePath('sent'), project: at('sent'), ready: sheet('Record the answer', 'تسجيل الرد') },
    { name: 'closure-card-pack', signedIn: true, as: 'hana', path: '/report/stages', project: at('sent'), ready: card },
    { name: 'pack-party', signedIn: true, as: 'salma', path: pagePath('sent'), project: at('sent'), ready: (p) => expect(p.getByTestId('pack-answer')).toBeVisible() },
    // An item changed since approval and one gone, as Salma reads them, each said in place of its download (the review of Phase 5, finding 16).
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
      ready: (p) => inView(p, p.getByTestId('pack-item-changed')),
    },
    {
      name: 'pack-return-sheet',
      signedIn: true,
      as: 'salma',
      path: pagePath('sent'),
      project: at('sent'),
      ready: async (p, ar) => {
        await expect(p.getByTestId('pack-answer')).toBeVisible();
        await p.getByRole('button', { name: ar ? 'إعادته مع ملاحظات' : 'Return it with comments' }).first().click();
        await p.getByRole('dialog').getByRole('textbox').fill(ar ? 'لا توجد نسخة عربية من دليل المستخدم.' : 'The user guide has no Arabic edition.');
      },
    },
    { name: 'archive-check-packs', signedIn: true, as: 'hana', path: '/report/stages/archive', project: at('sent'), ready: (p) => inView(p, p.getByTestId('archive-packs')) },
    { name: 'closure-list', signedIn: true, as: 'hana', path: '/report/stages/closure', project: at('sent'), ready: (p) => expect(p.getByRole('list').getByRole('link').first()).toBeVisible() },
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
      ready: (p) => inView(p, p.getByText(/Closure pack 1|حزمة الإغلاق 1/).first()),
    },
    { name: 'pack-link-loading', signedIn: false, path: linkPath, before: hold('closurePack.openLink'), ready: (p) => expect(p.getByRole('main')).toBeVisible() },
    { name: 'pack-link-page', signedIn: false, path: linkPath, ready: (p, ar) => expect(p.getByRole('heading', { level: 1, name: ar ? /التسليم والقبول من/ : /Handover and acceptance from/ })).toBeVisible() },
    {
      name: 'archive-check-links',
      signedIn: true,
      as: 'hana',
      path: '/report/stages/archive',
      project: at('sent'),
      // The pack's open link, listed with the report links under "Stop all links".
      ready: (p, ar) => inView(p, p.getByText(ar ? /، حتى \d/ : /, until \d/).first()),
    },
    // Returned on 15 March 2027, with "Prepare a new pack from this one" its main action, and its approval on its own day.
    { name: 'pack-returned', signedIn: true, as: 'hana', path: pagePath('returned'), project: at('returned'), ready: sentence },
    { name: 'pack-link-stopped', signedIn: false, path: stoppedLinkPath, ready: (p) => expect(p.getByTestId('pack-link-unavailable')).toBeVisible() },
    // Pack 2, prepared from Pack 1 as a draft; then accepted in the app by Salma, and closing's handover met on Report → Stages.
    { name: 'pack-second-draft', signedIn: true, as: 'hana', path: pagePath('second'), project: at('second'), ready: sentence },
    { name: 'pack-accepted', signedIn: true, as: 'hana', path: pagePath('accepted'), project: at('accepted'), ready: sentence },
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
      ready: sentence,
    },
    {
      name: 'stages-handover-met',
      signedIn: true,
      as: 'hana',
      path: '/report/stages',
      project: at('accepted'),
      ready: (p, ar) => inView(p, p.getByText(ar ? /حزمة الإغلاق قُبلت في/ : /Closure pack accepted on 15 March 2027/)),
    },
    // Last: QLR archived. Salma reads the pack no more; the pack link keeps serving until it expires or is stopped.
    {
      name: 'pack-archived-party',
      signedIn: true,
      as: 'salma',
      path: async (request) => `/report/stages/closure/${(await archivedQlr(request)).pack}`,
      ready: (p) => expect(p.getByRole('main').first()).toBeVisible(),
    },
    { name: 'pack-link-archived', signedIn: false, path: async (request) => (await archivedQlr(request)).link, ready: (p, ar) => expect(p.getByRole('heading', { level: 1, name: ar ? /التسليم والقبول من/ : /Handover and acceptance from/ })).toBeVisible() },
  ];
}
