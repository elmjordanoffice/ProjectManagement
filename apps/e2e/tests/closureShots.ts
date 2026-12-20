import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { trpc, trpcStatus, USERS } from './helpers';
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
type Level = 'none' | 'draft' | 'approved' | 'sent' | 'returned' | 'accepted';
const ORDER: Level[] = ['none', 'draft', 'approved', 'sent', 'returned', 'accepted'];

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

const at = (level: Level) => async (request: APIRequestContext) => (await packAt(request, level)).qlr;
const pagePath = (level: Level, suffix = '') => async (request: APIRequestContext) => `/report/stages/closure/${(await packAt(request, level)).pack}${suffix}`;
/** A new pack link for Pack 1, made as Hana, for the link's own page. */
const linkPath = async (request: APIRequestContext) => {
  const { pack } = await packAt(request, 'sent');
  const made = await trpc<{ ok: boolean; url: string }>(request, 'closurePack.makeLink', { id: pack, days: 30 }, 'mutation');
  return new URL(made.url).pathname;
};
const stoppedLinkPath = async (request: APIRequestContext) => {
  const { pack } = await packAt(request, 'returned');
  const made = await trpc<{ ok: boolean; url: string; linkId: string }>(request, 'closurePack.makeLink', { id: pack, days: 30 }, 'mutation');
  await trpc(request, 'closurePack.revokeLink', { linkId: made.linkId }, 'mutation');
  return new URL(made.url).pathname;
};

const sentence = (p: Page) => expect(p.getByTestId('pack-sentence')).toBeVisible();
/** The picture is of the screen as it shows, so what a shot is of is scrolled into view first. */
const inView = async (p: Page, target: ReturnType<Page['getByTestId']>) => {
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
    {
      name: 'closure-card-no-party',
      signedIn: true,
      as: 'hana',
      path: '/report/stages',
      project: at('none'),
      before: (p) => rewriteAnswer(p, 'closurePack.card', (d) => ({ ...(d as object), parties: [], packs: [] })),
      ready: (p, ar) => inView(p, p.getByText(ar ? /لا يُستحق لأي طرف معلَم/ : /No party is owed a milestone on this project/)),
    },
    // Pack 1, a draft with the go-live photo picked and flagged; "What goes in" with nothing to hand over; loading; in error.
    { name: 'pack-draft', signedIn: true, as: 'hana', path: pagePath('draft'), project: at('draft'), ready: sentence },
    {
      name: 'pack-items-empty',
      signedIn: true,
      as: 'layla',
      path: async (request) => `/report/stages/closure/${(await emptyPack(request)).pack}`,
      project: async (request) => (await emptyPack(request)).qpp,
      // Whatever an earlier shot of the whole matrix kept in QPP's archive, "What goes in" shows nothing offered.
      before: (p) => rewriteAnswer(p, 'closurePack.offers', (d) => ({ ...(d as object), offers: [] })),
      // The document's files section says the same, after it.
      ready: (p, ar) => expect(p.getByText(ar ? /لا شيء في الأرشيف جاهز للتسليم بعد/ : /Nothing in the archive is ready to hand over yet/).first()).toBeVisible(),
    },
    { name: 'pack-loading', signedIn: true, as: 'hana', path: pagePath('draft'), project: at('draft'), before: hold('closurePack.get'), ready: (p) => expect(p.getByRole('progressbar').first()).toBeVisible() },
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
    // Approved: the document with what the project manager does with it, and each of those sheets.
    { name: 'pack-approved', signedIn: true, as: 'hana', path: pagePath('approved'), project: at('approved'), ready: sentence },
    { name: 'pack-export-sheet', signedIn: true, as: 'hana', path: pagePath('approved'), project: at('approved'), ready: sheet('Export', 'تصدير') },
    { name: 'pack-package-sheet', signedIn: true, as: 'hana', path: pagePath('approved'), project: at('approved'), ready: sheet('Download the package', 'تنزيل الحزمة') },
    { name: 'pack-link-sheet', signedIn: true, as: 'hana', path: pagePath('approved'), project: at('approved'), ready: sheet('Make a link', 'إنشاء رابط') },
    { name: 'pack-send-sheet', signedIn: true, as: 'hana', path: pagePath('approved'), project: at('approved'), ready: sheet('Mark as sent', 'تسجيله مرسَلًا') },
    // Sent: as Hana, as Salma with her answer, the return sheet, the archive check, the list and the link with no account.
    { name: 'pack-sent', signedIn: true, as: 'hana', path: pagePath('sent'), project: at('sent'), ready: sentence },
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
    { name: 'pack-link-page', signedIn: false, path: linkPath, ready: (p, ar) => expect(p.getByRole('heading', { level: 1, name: ar ? /التسليم والقبول من/ : /Handover and acceptance from/ })).toBeVisible() },
    // Returned on 15 March 2027, with "Prepare a new pack from this one".
    { name: 'pack-returned', signedIn: true, as: 'hana', path: pagePath('returned'), project: at('returned'), ready: sentence },
    { name: 'pack-link-stopped', signedIn: false, path: stoppedLinkPath, ready: (p, ar) => expect(p.getByText(ar ? /انتهت صلاحية هذا الرابط/ : /This link has expired or is no longer available/)).toBeVisible() },
    // Pack 2, accepted in the app by Salma, and closing's handover met on Report → Stages.
    { name: 'pack-accepted', signedIn: true, as: 'hana', path: pagePath('accepted'), project: at('accepted'), ready: sentence },
    {
      name: 'stages-handover-met',
      signedIn: true,
      as: 'hana',
      path: '/report/stages',
      project: at('accepted'),
      ready: (p, ar) => inView(p, p.getByText(ar ? /ملف الإغلاق قُبل في/ : /Closure pack accepted on 15 March 2027/)),
    },
  ];
}
