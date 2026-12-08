/**
 * How a register row reads in the app (docs/spaces-and-registers.md section 6): its status in words,
 * the date that matters for its kind, its line in the plain list, and the scale words of a risk.
 * Kept apart from the components so they can be tested without a renderer.
 */
import { impactWord, likelihoodWord, type RegisterKind, type RiskPoint, type RiskRating } from '@almodeer/domain';
import { formatDate, interpolate, isolate, type Locale, type Messages } from '@almodeer/i18n';
import type { Entry } from './data';

export interface Words {
  m: Messages;
  locale: Locale;
}

export function statusWord(w: Words, kind: RegisterKind, status: string): string {
  return (w.m.registerPages.statuses[kind] as Record<string, string>)[status] ?? status;
}

/** A person as a row names them: "No longer on the project" beside someone who left (section 5). */
export function personWord(w: Words, p: { name: string; onProject: boolean } | null): string {
  if (!p) return w.m.registerPages.noOwner;
  return p.onProject ? p.name : `${p.name} (${w.m.registerPages.notOnProject})`;
}

export function ratingWord(w: Words, scale: 'likelihood' | 'impact', r: RiskRating | null): string | null {
  if (r === null) return null;
  if (typeof r === 'string') return w.m.plans.levels[r];
  return scale === 'likelihood' ? w.m.registerPages.likelihood[likelihoodWord(r as RiskPoint)] : w.m.registerPages.impact[impactWord(r as RiskPoint)];
}

/** The date that matters for an entry, with its word: "Review on 15 Mar 2027", "Verify by 1 Mar 2027". */
export function dueWord(w: Words, e: Pick<Entry, 'kind' | 'dueOn'>): string | null {
  if (!e.dueOn) return null;
  const word = (w.m.registerPages.dateWords as Record<string, string>)[e.kind];
  return word ? interpolate(w.m.registerPages.dueOn, { what: word, date: formatDate(w.locale, e.dueOn) }) : null;
}

/** An entry's second line in the plain list: its number, its owner and the date that matters. */
export function entryLine(w: Words, e: Entry): string {
  const parts = [e.label, personWord(w, e.owner), dueWord(w, e)];
  if (e.kind === 'risk') {
    const f = e.fields as Record<string, unknown>;
    const l = ratingWord(w, 'likelihood', (f.likelihood ?? null) as RiskRating | null);
    const i = ratingWord(w, 'impact', (f.impact ?? null) as RiskRating | null);
    parts.splice(1, 0, l && i ? interpolate(w.m.registerPages.risks.line, { likelihood: l, impact: i }) : w.m.registerPages.risks.unrated);
  }
  return parts.filter(Boolean).join(' · ');
}

/** What a row's trailing words say: past its date first, then needing attention, else its status when it is not open. */
export function entryFlag(w: Words, e: Entry, attention: boolean): string | null {
  if (e.pastItsDate) return w.m.registerPages.pastDate;
  if (attention) return w.m.registerPages.needsAttention;
  if (!e.open) return statusWord(w, e.kind, e.status);
  return null;
}

/**
 * Words someone wrote, such as an entry's title, as the title of an Arabic sheet: isolated, so an
 * English title keeps its own direction and its full stop stays at its end (UX-49).
 */
export function writtenTitle(w: Words, text: string): string {
  return w.locale === 'ar' ? isolate(text) : text;
}

/** A row's sources as the full table names them: clause numbers, which only the managers read, then its other sources by label; never a quote. */
export function sourcesText(w: Words, e: Pick<Entry, 'id' | 'refs'>, clauses: Record<string, string[]> | undefined): string {
  const named = (clauses?.[e.id] ?? []).map((clause) => interpolate(w.m.outgoingDoc.clause, { clause }));
  return [...named, ...e.refs.map((r) => r.label)].join(w.locale === 'ar' ? '، ' : ', ');
}
