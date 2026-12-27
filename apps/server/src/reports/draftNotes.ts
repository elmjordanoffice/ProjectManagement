/**
 * What the managers read beside a draft and its readers never do (docs/reports-and-sponsor.md section
 * 12.3): why a section is not in the report, that a milestone a client reads by its due date is now
 * expected after it, and that the contract gives two dates for one. They are worked out from the
 * Schedule each time the draft is read, are kept nowhere in the report's content, and so are in no
 * copy of it. They are in the language of the manager who reads them, whatever the report's. And what
 * its opening words leave out, which the managers settle before it goes.
 */
import { foldText } from '@almodeer/domain';
import { expectedText, formatDate, interpolate, messages, type Locale } from '@almodeer/i18n';
import type { PlanSnapshot } from '../plan/snapshot';
import { isListBlock, type ContentBlockKey, type ReportContent } from './content';
import { own, type LaidReport } from './layout';

export interface DraftNotes {
  block: ContentBlockKey;
  notes: string[];
}

/** The lists that name a client's milestones and work by their due dates, the milestones' own first. */
const DATED: readonly ContentBlockKey[] = ['milestones', 'milestone', 'coming_up', 'we_owe', 'you_owe'];

export function draftNotes(content: ReportContent, laid: LaidReport, plan: Pick<PlanSnapshot, 'tasks'>, locale: Locale): DraftNotes[] {
  const w = messages(locale).reports.report.draftNotes;
  const long = (day: string) => formatDate(locale, day, 'long');
  const tasks = new Map(plan.tasks.map((t) => [t.id, t]));
  // Each piece of work is noted once, in the first list that names it.
  const said = new Set<string>();
  const out: DraftNotes[] = [];
  const blocks = [...laid.blocks].sort((a, b) => order(a.key) - order(b.key));
  for (const block of blocks) {
    const notes: string[] = [];
    if (block.leftOut) notes.push(block.key === 'risks' ? w.noSafeRisk : block.key === 'issues' ? w.noSafeIssue : w.noSafeBenefit);
    const held = content.blocks.find((b) => b.key === block.key);
    if (content.audience === 'client' && held && isListBlock(held) && DATED.includes(held.key)) {
      for (const r of held.rows) {
        const t = tasks.get(r.id);
        if (!t || t.status === 'done' || t.due === null || said.has(t.id)) continue;
        const name = own(locale, t.name);
        const expected = t.expected !== null && t.expected > t.due ? expectedText(locale, { restToPlan: t.expected, atPace: null }) : null;
        if (expected) notes.push(interpolate(w.expectedLater, { name, due: long(t.due), expected }));
        const [first, other] = t.deadlines;
        if (first && other) notes.push(interpolate(w.twoDates, { name, first: long(first.date), second: long(other.date) }));
        if (expected || other) said.add(t.id);
      }
      if (notes.length > 0) notes.push(w.notInReport);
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
 * The work of ours that a client's report gives with a day that has passed, not done and not delivered, and that its opening
 * words in a language say nothing of: they give neither its name nor that day. A client who reads the opening alone would
 * believe that all is on time. None while the report has no opening words.
 */
export function unsaidInOpening(content: ReportContent, locale: Locale): PassedWork[] {
  const words = content.words[locale];
  const opening = foldText([words?.summary, ...(words?.points ?? [])].map((w) => w?.text ?? '').join('\n'));
  if (!opening.trim()) return [];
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
