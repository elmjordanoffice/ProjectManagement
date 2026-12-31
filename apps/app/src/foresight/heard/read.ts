import { calendarDaysBetween, notHeardAlone, notHeardKey } from '@almodeer/domain';
import type { NotHeardLine } from '../data';
import { registerHref } from '../../registers/registerHref';

/** What Not heard yet is drawn from (docs/ui/pages/roles.md section 8), worked out from its lines. */

/** One silence: a line, and beneath a company's own what it stands for. */
export interface Silent {
  line: NotHeardLine;
  beneath: readonly NotHeardLine[];
}

/** The silences, the soonest needed first; the one the page was opened for before the rest. */
export function silencesOf(lines: readonly NotHeardLine[], first?: string): Silent[] {
  const all = notHeardAlone(lines).map((line) => ({ line, beneath: lines.filter((l) => l.parentKey === line.key) }));
  const key = first && notHeardKey('party', first);
  return key ? [...all].sort((a, b) => Number(b.line.key === key) - Number(a.line.key === key)) : all;
}

/** One that was heard, or isn't needed, keeps its place while the page is open. */
export interface Settled extends Silent {
  at: number;
}

/** The silences with those settled here still among them, each where it stood. */
export function withSettled(open: readonly Silent[], settled: readonly Settled[]): Silent[] {
  const all = open.filter(({ line }) => !settled.some((s) => s.line.key === line.key));
  for (const { at, ...silent } of [...settled].sort((a, b) => a.at - b.at)) all.splice(at, 0, silent);
  return all;
}

/** The lines with one that was settled here among them again, where it stood: what the page draws until it is read again. */
export function standAgain(lines: readonly NotHeardLine[], { line, beneath, at }: Settled): NotHeardLine[] {
  const mine = [line, ...beneath];
  const others = lines.filter((l) => !mine.some((one) => one.key === l.key));
  const next = notHeardAlone(others)[at];
  const place = next ? others.indexOf(next) : others.length;
  return [...others.slice(0, place), ...mine, ...others.slice(place)];
}

export type Says = { is: 'silent'; days: number } | { is: 'waits'; n: number; /** Those needed later. */ more: number } | { is: 'clear' };

/** What the page's large thing says: how long the client has been silent, where all that is due is theirs, or how many answers are due and how many more will be. */
export function saysOf(silences: readonly Silent[], { today, clientId }: { today: string; clientId: string | null }): Says {
  const due = silences.filter(({ line }) => line.neededOn <= today);
  if (!due.length) return { is: 'clear' };
  const client = due.find(({ line }) => line.kind === 'party' && line.recordId === clientId)?.line;
  if (client?.lastWordOn && client.lastWordOn < today && due.every(({ line }) => line.party?.id === clientId)) return { is: 'silent', days: calendarDaysBetween(client.lastWordOn, today) };
  return { is: 'waits', n: due.length, more: silences.length - due.length };
}

/** The days without a word on a line: since its last word, or since a document went out; and how many of them it is late. */
export function quietOf({ lastWordOn, sentOn, neededOn }: Pick<NotHeardLine, 'lastWordOn' | 'sentOn' | 'neededOn'>, today: string) {
  const since = lastWordOn ?? sentOn;
  return { since, sent: !!sentOn && since === sentOn, needed: neededOn, days: Math.abs(calendarDaysBetween(since ?? neededOn, today)), late: Math.max(0, calendarDaysBetween(neededOn, today)) };
}

/** Where a line's record opens: a task over this page, or a page of its own. */
export type Opens = { is: 'commitment' | 'review'; taskId: string } | { is: 'question' | 'request' | 'document' | 'dependency' | 'duty' | 'risk'; href: string };

export function opensOf({ kind, recordId, taskId, documentKind }: Pick<NotHeardLine, 'kind' | 'recordId' | 'taskId' | 'documentKind'>): Opens | null {
  switch (kind) {
    case 'commitment':
    case 'review':
      return taskId === null ? null : { is: kind, taskId };
    case 'reply':
      if (documentKind === 'change_request') return { is: 'request', href: `/plan/scope/changes/${recordId}` };
      if (documentKind === 'payment_request') return { is: 'document', href: `/plan/documents/outgoing/${recordId}` };
      return { is: 'question', href: `/run/decisions/${recordId}` };
    case 'dependency':
      return { is: kind, href: registerHref('dependencies', recordId) };
    case 'risk':
      return { is: kind, href: registerHref('risks', recordId) };
    case 'duty':
      return { is: kind, href: '/plan/contract?view=dates' };
    case 'party':
      return null;
  }
}

/** How word can still be asked for: a message to another company, or a note to the owners on our side. */
export const canAsk = ({ ask, asked }: Pick<NotHeardLine, 'ask' | 'asked'>): 'party' | 'owner' | null => (asked ? null : ask);
