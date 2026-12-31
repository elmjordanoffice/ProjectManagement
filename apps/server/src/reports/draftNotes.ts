/**
 * What the managers read beside a draft and its readers never do (docs/reports-and-sponsor.md section
 * 12.3): why a section is not in the report, that a milestone a client reads by its due date is now
 * expected after it or that no work leads to it yet, and that the contract gives two dates for one. They are worked out from the
 * Schedule each time the draft is read, are kept nowhere in the report's content, and so are in no
 * copy of it. They are in the language of the manager who reads them, whatever the report's. And what
 * its opening words leave out, which the managers settle before it goes.
 */
import { sql, type Tx } from '@almodeer/db';
import { foldText } from '@almodeer/domain';
import { clausePlace, expectedText, formatDate, inMarks, interpolate, messages, type Locale } from '@almodeer/i18n';
import type { PlanSnapshot } from '../plan/snapshot';
import { isListBlock, type ContentBlockKey, type ReportContent } from './content';
import { own, type LaidReport } from './layout';

/** What a note is about, for the page to say several of one kind once and to put beside it what can be done. */
export type NoteKind =
  /** The part is not in the report. */
  | 'left_out'
  /** A milestone the client reads by its day in the contract comes later than that. */
  | 'later'
  /** The contract gives two dates for it. */
  | 'dates'
  /** No work leads to it yet. */
  | 'unlinked'
  /** A risk rated as unlikely, whose day the plan is to miss. */
  | 'risk'
  /** That the notes before it are in no copy of the report. */
  | 'outside';

export interface DraftNotes {
  block: ContentBlockKey;
  notes: { is: NoteKind; text: string }[];
}

/** The lists that name a client's milestones and work by their due dates, the milestones' own first. */
const DATED: readonly ContentBlockKey[] = ['milestones', 'milestone', 'coming_up', 'we_owe', 'you_owe'];

/** The clauses that each risk of the report quotes, as a date's own source names them ("Clause 4.4"), by the risk. */
export async function clausesOfRisks(tx: Tx, content: ReportContent): Promise<Map<string, string[]>> {
  const ids = content.blocks.flatMap((b) => (b.key === 'risks' ? b.rows.map((r) => r.id) : []));
  const out = new Map<string, string[]>();
  if (ids.length === 0) return out;
  const rows = (
    await tx.execute<{ id: string; clause_ref: string; title: string; language: Locale }>(
      sql`select c.subject_id as id, p.clause_ref, d.title, d.language from citation c join passage p on p.id = c.passage_id join source_document d on d.id = p.document_id
          where c.subject_type = 'register_entry' and c.subject_id = any(${sql.param(ids)}::uuid[]) and p.clause_ref is not null`,
    )
  ).rows;
  for (const r of rows) {
    const place = clausePlace(r.language, r.clause_ref, r.title);
    if (place) out.set(r.id, [...(out.get(r.id) ?? []), place]);
  }
  return out;
}

export function draftNotes(content: ReportContent, laid: LaidReport, plan: Pick<PlanSnapshot, 'tasks' | 'keyDate'>, locale: Locale, clauses: ReadonlyMap<string, readonly string[]> = new Map()): DraftNotes[] {
  const w = messages(locale).reports.report.draftNotes;
  const long = (day: string) => formatDate(locale, day, 'long');
  const tasks = new Map(plan.tasks.map((t) => [t.id, t]));
  // Each piece of work is noted once, in the first list that names it.
  const said = new Set<string>();
  // A client reads the contract's date alone while no work leads to a milestone of it, and their manager why.
  const unlinked = (of: { id: string; name: string }) => {
    said.add(of.id);
    return { is: 'unlinked' as const, text: interpolate(w.unlinked, { name: own(locale, of.name) }) };
  };
  const goLive = plan.tasks.find((t) => t.unlinked && t.id === plan.keyDate?.taskId);
  const outside = { is: 'outside' as const, text: w.notInReport };
  const out: DraftNotes[] = [];
  const blocks = [...laid.blocks].sort((a, b) => order(a.key) - order(b.key));
  for (const block of blocks) {
    const notes: DraftNotes['notes'] = [];
    if (block.leftOut) notes.push({ is: 'left_out', text: block.key === 'budget' ? w.noBudget : block.key === 'risks' ? w.noSafeRisk : block.key === 'issues' ? w.noSafeIssue : w.noSafeBenefit });
    const held = content.blocks.find((b) => b.key === block.key);
    if (content.audience === 'client' && held && isListBlock(held) && DATED.includes(held.key)) {
      for (const r of held.rows) {
        const t = tasks.get(r.id);
        if (!t || t.status === 'done' || t.due === null || said.has(t.id)) continue;
        const name = own(locale, t.name);
        const expected = t.expected !== null && t.expected > t.due ? expectedText(locale, { restToPlan: t.expected, atPace: null }) : null;
        if (expected) notes.push({ is: 'later', text: interpolate(w.expectedLater, { name, due: long(t.due), expected }) });
        const [first, other] = t.deadlines;
        if (first && other) notes.push({ is: 'dates', text: interpolate(w.twoDates, { name, first: long(first.date), second: long(other.date) }) });
        if (t.unlinked) notes.push(unlinked(t));
        if (expected || other) said.add(t.id);
      }
      if (notes.length > 0) notes.push(outside);
    }
    if (content.audience === 'client' && held?.key === 'status' && goLive && !said.has(goLive.id)) notes.push(unlinked(goLive), outside);
    // A risk rated as unlikely, whose own clause sets a day that the plan is now expected to miss.
    if (held?.key === 'risks' && isListBlock(held)) {
      for (const r of held.rows.filter((r) => r.tags.includes('likelihood_low'))) {
        const t = plan.tasks.find((t) => t.status !== 'done' && t.due !== null && t.expected !== null && t.expected > t.due && t.deadlines.some((d) => d.source && clauses.get(r.id)?.includes(d.source)));
        if (t) notes.push({ is: 'risk', text: interpolate(w.lowRisk, { risk: inMarks(r.name.replace(/[.؟?!]$/, '')), name: own(locale, t.name), due: long(t.due!), expected: expectedText(locale, { restToPlan: t.expected, atPace: null }) ?? '' }) });
      }
    }
    if (notes.length > 0) out.push({ block: block.key, notes });
  }
  return out;
}

/** Work of ours in a client's report whose day has passed. */
export interface PassedWork {
  id: string;
  name: string;
  due: string;
}

/**
 * The work of ours that a client's report gives with a day that has passed, not done and not delivered, and that its opening in a
 * language says nothing of: it gives neither its name nor that day. A client who reads the opening alone would believe that all is on
 * time. None while nobody has written opening words. `head`: what the paper says first, which is the records' own sentence where the
 * words hold points alone.
 */
export function unsaidInOpening(content: ReportContent, locale: Locale, head: string | null): PassedWork[] {
  const words = content.words[locale];
  const written = [words?.summary, ...(words?.points ?? [])].map((w) => w?.text ?? '').join('\n');
  if (!written.trim()) return [];
  const opening = foldText(`${head ?? ''}\n${written}`);
  const passed = new Map<string, PassedWork>();
  for (const block of content.blocks) {
    if (!isListBlock(block)) continue;
    for (const r of block.rows) {
      const due = content.figures[r.figures.due ?? '']?.value;
      if (r.tags.includes('passed') && typeof due === 'string' && !passed.has(r.id)) passed.set(r.id, { id: r.id, name: r.name, due });
    }
  }
  const says = (words: string) => new RegExp(`(?<!\\d)${foldText(words).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'u').test(opening);
  return [...passed.values()].filter((w) => !says(w.name) && !says(formatDate(locale, w.due, 'long').replace(` ${w.due.slice(0, 4)}`, '')));
}

const order = (key: ContentBlockKey) => (DATED.includes(key) ? DATED.indexOf(key) : DATED.length);
