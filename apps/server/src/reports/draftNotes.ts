/**
 * What the managers read beside a draft and its readers never do (docs/reports-and-sponsor.md section
 * 12.3): why a section is not in the report, that a milestone a client reads by its due date is now
 * expected after it, and that the contract gives two dates for one. They are worked out from the
 * Schedule each time the draft is read, are kept nowhere in the report's content, and so are in no
 * copy of it. They are in the language of the manager who reads them, whatever the report's.
 */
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
        const other = t.dueSource === 'deadline' ? (t.altDeadline?.date ?? null) : null;
        if (other) notes.push(interpolate(w.twoDates, { name, first: long(other < t.due ? other : t.due), second: long(other < t.due ? t.due : other) }));
        if (expected || other) said.add(t.id);
      }
      if (notes.length > 0) notes.push(w.notInReport);
    }
    if (notes.length > 0) out.push({ block: block.key, notes });
  }
  return out;
}

const order = (key: ContentBlockKey) => (DATED.includes(key) ? DATED.indexOf(key) : DATED.length);
