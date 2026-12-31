/**
 * The first words of each record on the shelf (docs/ui/pages/paper.md section 8), so that the page can draw a
 * file as its own first page: a contract's opening, a plan's first sections, a request's sum. A stored file
 * whose first page is a picture already has that (`archive.thumbnails`) and is left out. Everything is read
 * under the reader's own access, from the items `app.archive_items` gives them.
 */
import { sql, type Tx } from '@almodeer/db';
import { ChangeRequestContent, ClosurePackContent, groupKindOf, isRegisterPlan, parsePlanContent, type PackItem, type MatrixRow, type PlanContent, type PlanKind, type RegisterPlanKind, type TableRow } from '@almodeer/domain';
import { formatDate, formatMoneyMinor, formatNumber, interpolate, messages, pluralise, type Locale } from '@almodeer/i18n';
import type { ExportBlock } from '../exports/render';
import { layoutPack } from '../closure/layout';
import { wordRequestLine, type WordRequestContent } from '../foresight/wordRequestExport';
import type { LaidOutContent } from '../living/export';
import { languagesOf, parseContent } from '../reports/content';
import { titleIn } from '../reports/frozen';
import { layoutReport, outsideCopy, withoutLeftOut } from '../reports/layout';
import { layoutPlan } from '../plans/export';
import { withoutOwn } from '../plans/fromRegisters';
import type { ArchiveItemRow } from './items';

export interface CoverLine {
  /** `large` is the one sum a request asks for. */
  as: 'title' | 'note' | 'lead' | 'heading' | 'text' | 'large';
  text: string;
}

export interface Cover {
  language: Locale;
  /** Who wrote it and what it is, at the head of a page that our organisation wrote. */
  head: { from: string; kind: string } | null;
  lines: CoverLine[];
  /** What a change request changes, in its own words: its number alone names it for nobody. */
  about?: string;
  /** What a payment request asks for, which a list says in its reader's own words. */
  sum?: { minor: string; digits: number; currency: string };
}

/** As many lines and letters as the head of a page holds. */
const LINES = 11;
const LETTERS = 220;
/** The newest of each kind, and the newest of all: what the shelf shows before a person asks for a list. */
const OF_A_KIND = 8;
const NEWEST = 30;

function grouped<T>(rows: readonly T[], keyOf: (row: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const row of rows) groups.set(keyOf(row), [...(groups.get(keyOf(row)) ?? []), row]);
  return groups;
}

const newest = (rows: readonly ArchiveItemRow[]) => [...rows].sort((a, b) => b.dated_on.localeCompare(a.dated_on) || b.created_at.valueOf() - a.created_at.valueOf());

/** The records the shelf draws from their words. */
function shown(rows: readonly ArchiveItemRow[]): ArchiveItemRow[] {
  const drawn = newest(rows.filter((r) => r.access === 'content' && !r.has_thumbnail && ['source', 'file', 'plan', 'outgoing'].includes(r.item_type)));
  const kinds = grouped(drawn, (r) => `${groupKindOf[r.item_type]}:${r.item_type === 'outgoing' || r.item_type === 'source' ? r.sub_kind : ''}`);
  return [...new Set([...drawn.slice(0, NEWEST), ...[...kinds.values()].flatMap((k) => k.slice(0, OF_A_KIND))])];
}

const cut = (text: string) => (text.length > LETTERS ? `${text.slice(0, LETTERS).trimEnd()}…` : text);

/** A cover from its lines: empty ones left out, long ones cut, and no more than a page's head holds. */
const cover = (language: Locale, lines: readonly (CoverLine | null)[], head: Cover['head'] = null): Cover => ({
  language,
  head,
  lines: lines.flatMap((l) => (l?.text.trim() ? [{ as: l.as, text: cut(l.text.trim()) }] : [])).slice(0, LINES),
});

/** What a block of a laid-out document says, a line for each paragraph, item or row. */
function textsOf(language: Locale, block: ExportBlock): string[] {
  switch (block.type) {
    case 'paragraph':
    case 'note':
      return [block.text];
    case 'list':
      return block.items.map((i) => i.text);
    case 'table':
      return block.rows.map((r) => r.filter(Boolean).slice(0, 2).join(language === 'ar' ? '، ' : ', '));
    case 'fields':
      return block.rows.map((r) => `${r.label}: ${r.value}`);
    default:
      return [];
  }
}

/** What a cover needs to know of a record: which it is, and the day it is dated. */
type Drawn = Pick<ArchiveItemRow, 'id' | 'item_type' | 'title' | 'dated_on'>;

async function ofFiles(tx: Tx, rows: readonly Drawn[]): Promise<[string, Cover][]> {
  if (rows.length === 0) return [];
  const passages = (
    await tx.execute<{ document_id: string; language: Locale; heading: string | null; clause_ref: string | null; text: string }>(
      sql`select x.document_id, x.language, x.heading, x.clause_ref, x.text
          from (select p.document_id, d.language, p.heading, p.clause_ref, left(p.text, ${LETTERS + 1}) as text, p.ordinal, row_number() over (partition by p.document_id order by p.ordinal) as n
                from passage p join source_document d on d.id = p.document_id where p.document_id = any(${sql.param(rows.map((r) => r.id))}::uuid[])) x
          where x.n <= ${LINES} order by x.document_id, x.ordinal`,
    )
  ).rows;
  return [...grouped(passages, (p) => p.document_id)].map(([id, own]) => {
    const first = own[0]!;
    // A file that opens with a heading of its own, before any clause, is called by it; any other by the name it was given.
    const opens = first.heading !== null && first.clause_ref === null;
    const lines: CoverLine[] = opens ? [] : [{ as: 'title', text: rows.find((r) => r.id === id)!.title ?? '' }];
    let under: string | null = null;
    for (const [n, p] of own.entries()) {
      if (p.heading && p.heading !== under) lines.push({ as: opens && n === 0 ? 'title' : 'heading', text: p.heading });
      under = p.heading;
      lines.push({ as: 'text', text: p.clause_ref ? `${p.clause_ref}  ${p.text}` : p.text });
    }
    return [id, cover(first.language, lines)];
  });
}

/** A register's copy opens with how much it holds, since it is one table that can be long or have nothing in it, and then its first entries. */
function registerLines(kind: RegisterPlanKind, content: PlanContent, texts: readonly string[]): CoverLine[] {
  const rows = Object.values(content.sections).flatMap((s): readonly (MatrixRow | TableRow)[] => ('rows' in s ? s.rows : []));
  const w = messages(content.language).registerPlans;
  // A deliverable and a risk stand by themselves: a letter or a likelihood beside them says nothing without its column's name.
  const first = rows.flatMap((r) => ('activity' in r ? [r.activity] : kind === 'risks' ? [r.cells.risk ?? ''] : []));
  return [{ as: 'heading', text: rows.length ? pluralise(content.language, w.holds[kind], rows.length) : w.holdsNone }, ...(first.length ? first : texts).slice(0, 8).map((text): CoverLine => ({ as: 'text', text }))];
}

async function ofPlans(tx: Tx, from: string, rows: readonly Drawn[]): Promise<[string, Cover][]> {
  if (rows.length === 0) return [];
  const versions = (
    await tx.execute<{ id: string; project_id: string; kind: PlanKind; number: number; status: 'draft' | 'approved' | 'superseded'; content: unknown; release_plan: boolean }>(
      sql`select v.id, v.project_id, d.kind::text as kind, v.number, v.status::text as status, v.content, app.works_in_sprints(p.id) and p.approach = 'agile' as release_plan
          from plan_version v join plan_document d on d.id = v.document_id join project p on p.id = v.project_id
          where v.id = any(${sql.param(rows.map((r) => r.id))}::uuid[])`,
    )
  ).rows;
  const covers: [string, Cover][] = [];
  for (const v of versions) {
    const content = await withoutOwn(tx, v.project_id, v.kind, parsePlanContent(v.kind, v.content));
    const { language } = content;
    const row = rows.find((r) => r.id === v.id)!;
    const doc = layoutPlan(
      { kind: v.kind, content, number: v.number, status: v.status, approvedBy: null, approvedOn: null, project: { name: '', code: '', client: null }, today: row.dated_on, releasePlan: v.release_plan },
      language,
    );
    const said = doc.sections.map((s) => ({ heading: s.heading, texts: s.blocks.flatMap((b) => (b.type === 'note' ? [] : textsOf(language, b))) }));
    covers.push([
      v.id,
      cover(
        language,
        [
          { as: 'title', text: doc.title },
          v.status === 'draft' ? null : { as: 'note', text: `${interpolate(messages(language).plans.version, { number: formatNumber(language, v.number) })}${language === 'ar' ? '،' : ','} ${formatDate(language, row.dated_on, 'long')}` },
          // A section nobody has written yet has nothing for a page's head to say.
          ...(isRegisterPlan(v.kind)
            ? registerLines(v.kind, content, said.flatMap((s) => s.texts))
            : said.filter((s) => s.texts.length > 0).flatMap((s): CoverLine[] => [{ as: 'heading', text: s.heading }, ...s.texts.slice(0, 5).map((text): CoverLine => ({ as: 'text', text }))])),
        ],
        { from, kind: messages(language).archive.coverKinds.plan },
      ),
    ]);
  }
  return covers;
}

type SentRow = { id: string; kind: string; sequence: number; title: string; /** A report and a closure pack can be written in both. */ language: Locale | 'both'; content: unknown; on: string };

function ofRequest(o: SentRow, from: string, guest: boolean): Cover {
  // What is written in both languages opens with its English.
  const language = languagesOf(o.language)[0]!;
  const m = messages(language);
  const head = (kind: keyof typeof m.archive.coverKinds, locale = language) => ({ from, kind: messages(locale).archive.coverKinds[kind] });
  const on: CoverLine = { as: 'note', text: formatDate(language, o.on, 'long') };
  if (o.kind === 'payment_request') {
    const c = o.content as LaidOutContent;
    const sum = { minor: c.amountMinor, digits: c.basis.digits, currency: c.basis.currency };
    const page = cover(language, [
      { as: 'title', text: interpolate(m.outgoingDoc.paymentRequest, { number: formatNumber(language, o.sequence) }) },
      on,
      { as: 'large', text: formatMoneyMinor(language, sum.minor, sum.digits, sum.currency) },
      { as: 'text', text: c.milestone?.label ?? c.event?.note ?? '' },
      { as: 'text', text: c.note },
    ], head('payment_request'));
    return { ...page, sum };
  }
  if (o.kind === 'change_request') {
    const c = ChangeRequestContent.parse(o.content);
    const w = m.money.changeDoc;
    const about = (c.change || c.request.text).trim();
    const lines = [
      { as: 'title', text: `CR-${o.sequence}` },
      on,
      { as: 'lead', text: about },
      ...([['effectDates', c.effects.dates], ['effectFee', c.effects.fee], ['effectScope', c.effects.scope]] as const).flatMap(([label, text]): CoverLine[] =>
        text.trim() ? [{ as: 'heading', text: w[label] }, { as: 'text', text }] : [],
      ),
    ] satisfies CoverLine[];
    return { ...cover(language, lines, head('change_request')), about: cut(about) };
  }
  if (o.kind === 'closure_pack') {
    const c = ClosurePackContent.parse(o.content);
    const doc = layoutPack(c, language, { outside: true, draft: false });
    return cover(language, [
      { as: 'title', text: doc.title },
      on,
      ...doc.sections.flatMap((s): CoverLine[] => [{ as: 'heading', text: s.heading }, ...s.lines.slice(0, 3).map((l): CoverLine => ({ as: 'text', text: l.text }))]),
    ], head('closure_pack'));
  }
  if (o.kind === 'word_request') {
    const { party, records } = o.content as WordRequestContent;
    const w = m.notHeard;
    return cover(language, [
      { as: 'title', text: interpolate(w.messageTitle, { party: party.name }) },
      on,
      { as: 'text', text: w.messageIntro },
      ...records.map((r): CoverLine => ({ as: 'text', text: wordRequestLine(r, language) })),
    ], head('word_request'));
  }
  const content = parseContent(o.content);
  const [locale] = languagesOf(content.language);
  const laid = withoutLeftOut(layoutReport(content, { locale: locale!, title: titleIn(content, o.title, locale!) }));
  const doc = guest || content.audience === 'client' ? outsideCopy(laid) : laid;
  return cover(locale!, [
    { as: 'title', text: doc.title },
    on,
    ...doc.blocks
      .filter((b) => b.key !== 'heading')
      .map((b) => ({ heading: b.heading, texts: [...b.lines.map((l) => l.text), ...b.figures.map((f) => `${f.label}: ${f.value}`)] }))
      .filter((b) => b.texts.length > 0)
      .flatMap((b): CoverLine[] => [{ as: 'heading', text: b.heading }, ...b.texts.slice(0, 3).map((text): CoverLine => ({ as: 'text', text }))]),
  ], head('report', locale));
}

async function ofOutgoing(tx: Tx, projectId: string, from: string, rows: readonly Drawn[], outside: boolean): Promise<[string, Cover][]> {
  if (rows.length === 0) return [];
  const ids = sql.param(rows.map((r) => r.id));
  const who = (await tx.execute<{ manages: boolean; guest: boolean }>(sql`select app.manages_project(${projectId}) as manages, app.org_role() = 'guest' as guest`)).rows[0]!;
  const found = (
    await tx.execute<Omit<SentRow, 'on'>>(
      who.manages
        ? sql`select id, kind::text as kind, app.paper_number(kind, content, sequence) as sequence, title, language::text as language, content from outgoing where id = any(${ids}::uuid[])`
        : sql`select id, kind::text as kind, sequence, title, language::text as language, content from app.shared_outgoing(${projectId}) where id = any(${ids}::uuid[])`,
    )
  ).rows;
  return found.map((o) => [o.id, ofRequest({ ...o, on: rows.find((r) => r.id === o.id)!.dated_on }, from, who.guest || outside)]);
}

async function drawn(tx: Tx, projectId: string, rows: readonly Drawn[], outside: boolean): Promise<Record<string, Cover>> {
  if (rows.length === 0) return {};
  const from = (await tx.execute<{ name: string }>(sql`select name from organisation where id = app.org_id()`)).rows[0]?.name ?? '';
  const of = (...types: ArchiveItemRow['item_type'][]) => rows.filter((r) => types.includes(r.item_type));
  const all = [...(await ofFiles(tx, of('source', 'file'))), ...(await ofPlans(tx, from, of('plan'))), ...(await ofOutgoing(tx, projectId, from, of('outgoing'), outside))];
  return Object.fromEntries(all.filter(([, c]) => c.lines.length > 0));
}

/** Each record's first words, by its id. A record with none is left out, and the page draws its name alone. */
export const coversOf = (tx: Tx, projectId: string, items: readonly ArchiveItemRow[]): Promise<Record<string, Cover>> => drawn(tx, projectId, shown(items), false);

/**
 * The same for what a closure pack hands over. `outside`: for whoever gets the pack, each paper as it leaves the organisation, so
 * nothing stands on its cover that isn't in the copy they are given.
 */
export const coversOfPack = (tx: Tx, projectId: string, items: readonly Pick<PackItem, 'type' | 'id' | 'title' | 'datedOn'>[], outside: boolean): Promise<Record<string, Cover>> =>
  drawn(tx, projectId, items.map((i) => ({ id: i.id, item_type: i.type === 'task_file' ? ('file' as const) : i.type, title: i.title, dated_on: i.datedOn })), outside);
