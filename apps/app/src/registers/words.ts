/**
 * How a register row reads in the app (docs/spaces-and-registers.md section 6): its status in words,
 * the date that matters for its kind, its line in the plain list, and the scale words of a risk.
 * Kept apart from the components so they can be tested without a renderer.
 */
import { impactWord, likelihoodWord, type RegisterKind, type RiskPoint, type RiskRating } from '@almodeer/domain';
import { detailLine, formatDate, interpolate, isolate, sourceLabel, type Locale, type Messages } from '@almodeer/i18n';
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

/** Who answers for an entry: its owner, or for an assumption who can verify it, else the owner someone gave it. */
export function answersFor(w: Words, e: Pick<Entry, 'kind' | 'owner' | 'verifier'>): string {
  if (e.kind !== 'assumption' || (!e.verifier && e.owner)) return personWord(w, e.owner);
  return e.verifier ? interpolate(w.m.registerPages.verifies, { name: w.locale === 'ar' ? isolate(personWord(w, e.verifier)) : personWord(w, e.verifier) }) : w.m.registerPages.noVerifier;
}

/** An entry's second line in the plain list: its number, who answers for it and the date that matters, or that the work resting on it is done. */
export function entryLine(w: Words, e: Entry): string {
  const parts = [e.label, answersFor(w, e), e.asksIfHeld ? w.m.registerPages.workDone : dueWord(w, e)];
  if (e.kind === 'risk') {
    const f = e.fields as Record<string, unknown>;
    const l = ratingWord(w, 'likelihood', (f.likelihood ?? null) as RiskRating | null);
    const i = ratingWord(w, 'impact', (f.impact ?? null) as RiskRating | null);
    parts.splice(1, 0, l && i ? interpolate(w.m.registerPages.risks.line, { likelihood: l, impact: i }) : w.m.registerPages.risks.unrated);
  }
  return detailLine(w.locale, parts);
}

/** What a row's trailing words say: past its date first, then the question it asks, then needing attention, else its status when it is not open. */
export function entryFlag(w: Words, e: Entry, attention: boolean): string | null {
  if (e.pastItsDate) return w.m.registerPages.pastDate;
  if (e.asksIfHeld) return w.m.registerPages.didItHold;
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
  return [...named, ...e.refs.map((r) => sourceLabel(w.locale, r))].join(w.locale === 'ar' ? '، ' : ', ');
}

/** One part of a proposed change to an entry, in words: what it changes, as it reads now and as proposed. */
export interface ChangeLine {
  key: string;
  label: string;
  now: string;
  proposed: string;
}

const DATE_FIELDS = new Set(['confirmBy', 'neededBy', 'targetDate']);
const NAMED_FIELDS = new Set(['whoCanConfirm', 'onPersonId', 'onPartyId']);

/** A field's label: the issue's impact is its own word, and a dependency's party and person are named as such. */
function fieldLabel(w: Words, kind: RegisterKind, key: string): string {
  const f = w.m.registerPages.fields;
  if (kind === 'issue' && key === 'impact') return f.issueImpact;
  if (key === 'onPartyId') return f.onParty;
  if (key === 'onPersonId') return f.onPerson;
  return (f as Record<string, string>)[key] ?? key;
}

/**
 * A proposed change to an entry, side by side with the entry as it reads now (docs/spaces-and-registers.md
 * section 8): each column or field the change touches, by its label, with its value in words. People
 * and parties are named from `names`, dates written out, ratings, statuses and directions in their
 * words; a field the change leaves as it is is not listed.
 */
export function entryChangeLines(
  w: Words,
  entry: Pick<Entry, 'kind' | 'title' | 'description' | 'owner' | 'named' | 'status' | 'reviewOn' | 'closedOn' | 'fields'>,
  changes: Record<string, unknown>,
  names: ReadonlyMap<string, string>,
): ChangeLine[] {
  const p = w.m.registerPages;
  const none = p.form.none;
  const date = (v: unknown) => (typeof v === 'string' && v ? formatDate(w.locale, v) : none);
  const who = (v: unknown) => (typeof v === 'string' && v ? (names.get(v) ?? none) : none);
  const list = (v: unknown) => (Array.isArray(v) && v.length ? v.map(who).join(w.locale === 'ar' ? '، ' : ', ') : none);
  const words = (v: unknown) => (typeof v === 'string' && v.trim() ? v : none);
  const lines: ChangeLine[] = [];
  const add = (key: string, label: string, now: string, proposed: string) => {
    if (now !== proposed) lines.push({ key, label, now, proposed });
  };
  for (const [column, value] of Object.entries(changes)) {
    switch (column) {
      case 'title':
        add(column, p.form.title, entry.title, words(value));
        break;
      case 'description':
        add(column, p.form.description, words(entry.description), words(value));
        break;
      case 'owner_person_id':
        add(column, p.form.owner, personWord(w, entry.owner), typeof value === 'string' && names.has(value) ? names.get(value)! : p.noOwner);
        break;
      case 'named_person_ids':
        add(column, p.form.named, entry.named.length ? entry.named.map((n) => personWord(w, n)).join(w.locale === 'ar' ? '، ' : ', ') : none, list(value));
        break;
      case 'status':
        add(column, p.form.status, statusWord(w, entry.kind, entry.status), typeof value === 'string' ? statusWord(w, entry.kind, value) : none);
        break;
      case 'review_on':
        add(column, p.form.reviewOn, date(entry.reviewOn), date(value));
        break;
      case 'closed_on':
        add(column, p.form.closedOn, date(entry.closedOn), date(value));
        break;
      case 'fields': {
        const before = entry.fields as Record<string, unknown>;
        for (const [key, after] of Object.entries((value ?? {}) as Record<string, unknown>)) {
          const was = before[key] ?? null;
          if (JSON.stringify(was) === JSON.stringify(after ?? null)) continue;
          const say = (v: unknown): string => {
            if (v === null || v === undefined || v === '') return none;
            if (entry.kind === 'risk' && (key === 'likelihood' || key === 'impact')) return ratingWord(w, key, v as RiskRating) ?? none;
            if (DATE_FIELDS.has(key)) return date(v);
            if (NAMED_FIELDS.has(key)) return who(v);
            if (key === 'direction') return p.directions[v as 'we_wait' | 'they_wait'] ?? none;
            return words(v);
          };
          add(`fields.${key}`, fieldLabel(w, entry.kind, key), say(was), say(after));
        }
        break;
      }
    }
  }
  return lines;
}
