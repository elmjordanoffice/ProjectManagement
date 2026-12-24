/**
 * How a register row reads in the app (docs/spaces-and-registers.md section 6): its status and its
 * person in words, the scale words of a risk, its sources, and what a proposed change would change.
 * Kept apart from the components so they can be tested without a renderer.
 */
import { impactWord, likelihoodWord, type RaciLetter, type RegisterKind, type RiskPoint, type RiskRating } from '@almodeer/domain';
import { formatDate, interpolate, sourceLabel, teamPageWords, type Locale, type Messages } from '@almodeer/i18n';
import type { Entry, Proposal } from './data';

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

/** A row's sources as the full table names them: clause numbers, which only the managers read, then its other sources by label; never a quote. */
export function sourcesText(w: Words, e: Pick<Entry, 'id' | 'refs'>, clauses: Record<string, string[]> | undefined): string {
  const named = (clauses?.[e.id] ?? []).map((clause) => interpolate(w.m.outgoingDoc.clause, { clause }));
  return [...named, ...e.refs.map((r) => sourceLabel(w.locale, r))].join(w.locale === 'ar' ? '، ' : ', ');
}

/** One part of a proposed change to an entry, in words: what it changes, as it reads now and as proposed. */
export interface ChangeLine {
  key: string;
  /** Null where the change is to one thing only, which the row's own name already says. */
  label: string | null;
  now: string;
  proposed: string;
}

const DATE_FIELDS = new Set(['confirmBy', 'neededBy', 'targetDate']);
const NAMED_FIELDS = new Set(['whoCanConfirm', 'onPersonId', 'onPartyId']);

/** What a proposed column or field holds, in words. Somebody who has left since is said to have left, never that there is no one. */
function valuesIn(w: Words, names: ReadonlyMap<string, string>) {
  const { form, notOnProject } = w.m.registerPages;
  const { none } = form;
  const who = (v: unknown) => (typeof v === 'string' && v ? (names.get(v) ?? notOnProject) : none);
  return {
    none,
    who,
    date: (v: unknown) => (typeof v === 'string' && v ? formatDate(w.locale, v) : none),
    list: (v: unknown) => (Array.isArray(v) && v.length ? v.map(who).join(w.locale === 'ar' ? '، ' : ', ') : none),
    words: (v: unknown) => (typeof v === 'string' && v.trim() ? v : none),
  };
}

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
): (ChangeLine & { label: string })[] {
  const p = w.m.registerPages;
  const { none, date, who, list, words } = valuesIn(w, names);
  const lines: (ChangeLine & { label: string })[] = [];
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
        add(column, p.form.owner, personWord(w, entry.owner), value ? who(value) : p.noOwner);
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

/**
 * The same for the other rows a change can be proposed to: a person or a group on the stakeholder register, a letter of the
 * responsibilities, a line of the communication plan and a check. Who a message is for is one line, though the row holds a
 * party and a group apart, and so is what a check rests on.
 */
export function rowChangeLines(w: Words, { now: held, changes }: Pick<Proposal, 'now' | 'changes'>, names: ReadonlyMap<string, string>): ChangeLine[] {
  const p = w.m.registerPages;
  const { none, date, who, list, words } = valuesIn(w, names);
  const { letterOf } = teamPageWords(w.locale, '');
  const known = (of: Record<string, string>) => (v: unknown) => (typeof v === 'string' && v ? (of[v] ?? v) : none);
  const level = known(w.m.plans.levels);
  const audience = (of: Record<string, unknown>) => (of.audience_party_id ? who(of.audience_party_id) : words(of.audience_group));
  const linesOf = (of: Record<string, unknown>): [key: string, label: string | null, value: string][] => [
    ['role', p.columns.role, words(of.role)],
    ['influence', p.columns.influence, level(of.influence)],
    ['interest', p.columns.interest, level(of.interest)],
    ['relationship_owner_id', p.columns.relationshipOwner, who(of.relationship_owner_id)],
    ['letter', null, of.letter ? letterOf(of.letter as RaciLetter) : none],
    ['what', p.columns.what, words(of.what)],
    ['audience', p.columns.audience, audience(of)],
    ['purpose', p.columns.purpose, words(of.purpose)],
    ['frequency', p.columns.frequency, words(of.frequency)],
    ['channel', p.columns.channel, words(of.channel)],
    ['owner_person_id', p.columns.owner, of.owner_person_id ? who(of.owner_person_id) : p.noOwner],
    ['named_person_ids', p.form.named, list(of.named_person_ids)],
    ['kind', p.columns.messageKind, known(p.communication.kinds)(of.kind)],
    ['language', p.columns.language, known(p.communication.languages)(of.language)],
    ['check_text', p.columns.check, words(of.check_text)],
    ['status', p.columns.status, known(p.deliverables.checkStatuses)(of.status)],
    ['evidence', p.columns.evidence, of.evidence_acceptance_id || of.evidence_document_id ? p.yes : p.no],
    ['evidence_note', p.deliverables.evidenceNote, words(of.evidence_note)],
    ['checked_on', p.columns.checkedOn, date(of.checked_on)],
  ];
  const now = linesOf(held ?? {});
  return linesOf({ ...held, ...changes }).flatMap(([key, label, proposed], i) => (now[i]![2] === proposed ? [] : [{ key, label, now: now[i]![2], proposed }]));
}
