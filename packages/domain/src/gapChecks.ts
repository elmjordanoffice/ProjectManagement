/**
 * Gap checks (docs/spaces-and-registers.md section 7): the gaps the registers make certain, found by
 * code, never by Deputy. They read confirmed rows only, so a draft never raises or settles a gap.
 *
 * Two families:
 * - the checks of section 7.1, which a manager may dismiss with a reason (`gap_check_answer`). A
 *   dismissal is kept against a fingerprint of what the check saw, so when the facts change the check
 *   comes back, showing the earlier reason;
 * - the date checks of section 7.2: a date has passed, and the fix is on the entry itself, so they
 *   cannot be dismissed.
 *
 * The words are composed from what each finding names (packages/i18n `gapChecks`), and identical
 * findings are grouped into one line that opens the entries it stands for.
 */
import type { RaciLetter } from './plans';
import {
  asksIfHeld,
  GAP_CHECKS,
  isOpenEntry,
  lacks,
  type EntryLack,
  type GapCheck,
  type QualityStatus,
  type RaciSubjectKind,
  type RegisterKind,
} from './registers';

export const DATE_CHECKS = ['risk_review_due', 'issue_review_due', 'dependency_overdue'] as const;
export type DateCheck = (typeof DATE_CHECKS)[number];
export type AnyGapCheck = GapCheck | DateCheck;

/** The register whose plain list shows a finding. The RAID log shows those of risks, assumptions, issues and dependencies. */
export const GAP_REGISTERS = ['responsibilities', 'risks', 'assumptions', 'issues', 'dependencies', 'deliverables', 'communication', 'benefits', 'budget'] as const;
export type GapRegister = (typeof GAP_REGISTERS)[number];

/** The field a finding's fix opens. */
export type GapFix = 'accountable' | 'owner' | 'confirmBy' | 'response' | 'reviewOn' | 'neededBy' | 'criteria' | 'checks' | 'audience' | 'measure' | 'line' | 'status';

export type GapTarget =
  | { kind: 'entry'; id: string; entryKind: RegisterKind }
  | { kind: 'row'; subjectKey: string; subjectKind: RaciSubjectKind }
  | { kind: 'deliverable'; factId: string; key: string }
  | { kind: 'party'; id: string }
  | { kind: 'line'; id: string };

/** What a line names; every date and amount in it comes from a row, never from a model. */
export interface GapParams {
  title?: string;
  name?: string;
  names?: string[];
  date?: string;
  count?: number;
  spentMinor?: string;
  plannedMinor?: string;
}

export interface GapFinding {
  check: AnyGapCheck;
  register: GapRegister;
  /** What the check is about, stable while the row lives: `entry:<id>`, `row:<subject key>`, `deliverable:<fact key>`, `party:<id>`, `line:<id>`. */
  subject: string;
  target: GapTarget;
  /** Which of the check's sentences: an owner no longer on the project, a date passed or none set, a kind of entry. */
  variant: string | null;
  params: GapParams;
  /** What the check saw. A dismissal holds while this stays the same. */
  seen: string;
  dismissible: boolean;
  fix: GapFix;
}

export interface GapEntry {
  id: string;
  kind: RegisterKind;
  title: string;
  status: string;
  ownerPersonId: string | null;
  reviewOn: string | null;
  fields: Record<string, unknown>;
  /** For an assumption: every task that rests on it is done. */
  workDone?: boolean;
}

export interface GapInput {
  /** The project's today, which dates are compared with. */
  today: string;
  /** Names of the project's people, by id. */
  people: ReadonlyMap<string, string>;
  /** The people still on the project (docs/spaces-and-registers.md section 5). */
  onProject: ReadonlySet<string>;
  /** Confirmed deliverables: their fact, the criteria they have (assigned criteria and confirmed checks) and whether step 3a accepted them. */
  deliverables: readonly { factId: string; key: string; name: string; hash: string; criteria: number; accepted: boolean }[];
  /** Confirmed letters of the responsibility matrix. */
  letters: readonly { subjectKey: string; subjectKind: RaciSubjectKind; subject: string; factId: string | null; personId: string; letter: RaciLetter }[];
  /** Confirmed entries of every kind. */
  entries: readonly GapEntry[];
  /** Confirmed quality checks, by the subject key they are on. */
  checks: readonly { subjectKey: string; status: QualityStatus }[];
  /** The project's parties. */
  parties: readonly { id: string; name: string; ourSide: boolean }[];
  /** The parties a confirmed communication item's audience reaches. */
  reached: ReadonlySet<string>;
  /** Budget lines with what they have spent, in minor units as decimal strings. */
  lines: readonly { id: string; name: string; plannedMinor: string; spentMinor: string }[];
}

const seen = (...parts: unknown[]) => JSON.stringify(parts);
const text = (v: unknown) => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null);
const dateOf = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);

const REGISTER_OF: Record<RegisterKind, GapRegister> = {
  risk: 'risks',
  assumption: 'assumptions',
  issue: 'issues',
  dependency: 'dependencies',
  lesson: 'risks',
  benefit: 'benefits',
};

/** Every gap and every date passed in the project's confirmed registers, in the order of section 7. */
export function findGaps(input: GapInput): GapFinding[] {
  const out: GapFinding[] = [];
  const onProject = (id: string | null) => id !== null && input.onProject.has(id);
  const name = (id: string) => input.people.get(id) ?? '';

  // The matrix checks wait for the matrix: a matrix nobody has started raises nothing.
  if (input.letters.length > 0) {
    const rows = new Map<string, { kind: RaciSubjectKind; subject: string; factId: string | null }>();
    for (const d of input.deliverables) rows.set(`deliverable:${d.key}`, { kind: 'deliverable', subject: d.name, factId: d.factId });
    for (const l of input.letters) if (l.subjectKind !== 'deliverable' && !rows.has(l.subjectKey)) rows.set(l.subjectKey, { kind: l.subjectKind, subject: l.subject, factId: null });
    for (const [key, row] of rows) {
      const holders = [
        ...new Set(
          input.letters
            .filter((l) => l.letter === 'A' && (l.subjectKey === key || (row.factId !== null && l.factId === row.factId)))
            .map((l) => l.personId),
        ),
      ];
      const held = holders.filter((p) => onProject(p)).sort((a, b) => name(a).localeCompare(name(b)) || a.localeCompare(b));
      const base = { register: 'responsibilities' as const, subject: `row:${key}`, target: { kind: 'row' as const, subjectKey: key, subjectKind: row.kind }, dismissible: true, fix: 'accountable' as const };
      if (held.length === 0) {
        out.push({ ...base, check: 'no_accountable', variant: null, params: { name: row.subject }, seen: seen(holders.sort(), held) });
      } else if (held.length > 1) {
        out.push({ ...base, check: 'two_accountable', variant: null, params: { name: row.subject, names: held.map(name) }, seen: seen(held) });
      }
    }
  }

  const entries = input.entries.filter((e) => isOpenEntry(e));
  const short = new Map(
    entries.map((e) => [
      e.id,
      lacks({
        kind: e.kind,
        open: true,
        hasOwner: onProject(e.ownerPersonId),
        hasVerifier: onProject(text(e.fields.whoCanConfirm)),
        hasResponse: text(e.fields.response) !== null,
        reviewOn: e.reviewOn,
      }),
    ]),
  );
  const lacking = (e: GapEntry, what: EntryLack) => short.get(e.id)!.includes(what);
  const entry = (e: GapEntry) => ({ subject: `entry:${e.id}`, target: { kind: 'entry' as const, id: e.id, entryKind: e.kind }, register: REGISTER_OF[e.kind] });

  for (const e of entries.filter((x) => x.kind === 'risk')) {
    if (lacking(e, 'owner')) {
      const left = e.ownerPersonId !== null;
      out.push({
        ...entry(e),
        check: 'risk_without_owner',
        variant: left ? 'left' : null,
        params: left ? { title: e.title, name: name(e.ownerPersonId!) } : { title: e.title },
        seen: seen(e.ownerPersonId, left),
        dismissible: true,
        fix: 'owner',
      });
    }
  }
  for (const e of entries.filter((x) => x.kind === 'assumption')) {
    const by = dateOf(e.fields.confirmBy);
    if (asksIfHeld(e, e.workDone === true, input.today)) {
      // The work that rests on it is done, so nothing is late: it is asked whether it held.
      out.push({
        ...entry(e),
        check: 'assumption_unconfirmed',
        variant: 'work_done',
        params: by === null ? { title: e.title } : { title: e.title, date: by },
        seen: seen(by, 'work_done'),
        dismissible: true,
        fix: 'status',
      });
    } else if (by === null || by < input.today) {
      out.push({
        ...entry(e),
        check: 'assumption_unconfirmed',
        variant: by === null ? 'none' : 'late',
        params: by === null ? { title: e.title } : { title: e.title, date: by },
        seen: seen(by, by !== null && by < input.today),
        dismissible: true,
        fix: 'confirmBy',
      });
    }
  }
  for (const e of entries.filter((x) => x.kind === 'risk')) {
    if (lacking(e, 'response')) out.push({ ...entry(e), check: 'risk_without_response', variant: null, params: { title: e.title }, seen: seen(null), dismissible: true, fix: 'response' });
  }
  for (const e of entries.filter((x) => x.kind === 'issue' || x.kind === 'dependency')) {
    if (lacking(e, 'owner')) {
      out.push({ ...entry(e), check: 'entry_without_owner', variant: e.kind, params: { title: e.title }, seen: seen(e.ownerPersonId), dismissible: true, fix: 'owner' });
    }
  }
  for (const e of entries) {
    if (lacking(e, 'review_date')) {
      out.push({ ...entry(e), check: 'entry_without_date', variant: 'risk', params: { title: e.title }, seen: seen(null), dismissible: true, fix: 'reviewOn' });
    }
    if (e.kind === 'dependency' && dateOf(e.fields.neededBy) === null) {
      out.push({ ...entry(e), check: 'entry_without_date', variant: 'dependency', params: { title: e.title }, seen: seen(null), dismissible: true, fix: 'neededBy' });
    }
  }

  for (const d of input.deliverables) {
    const base = { register: 'deliverables' as const, subject: `deliverable:${d.key}`, target: { kind: 'deliverable' as const, factId: d.factId, key: d.key }, dismissible: true };
    if (d.criteria === 0) out.push({ ...base, check: 'deliverable_without_criteria', variant: null, params: { name: d.name }, seen: seen(d.hash, 0), fix: 'criteria' });
  }
  for (const d of input.deliverables) {
    if (!d.accepted) continue;
    const open = input.checks.filter((c) => c.subjectKey === `deliverable:${d.key}` && (c.status === 'not_checked' || c.status === 'failed'));
    if (open.length === 0) continue;
    out.push({
      register: 'deliverables',
      subject: `deliverable:${d.key}`,
      target: { kind: 'deliverable', factId: d.factId, key: d.key },
      check: 'accepted_with_open_checks',
      variant: null,
      params: { name: d.name, count: open.length },
      seen: seen(open.map((c) => c.status).sort()),
      dismissible: true,
      fix: 'checks',
    });
  }

  for (const p of input.parties) {
    if (p.ourSide || input.reached.has(p.id)) continue;
    out.push({
      register: 'communication',
      subject: `party:${p.id}`,
      target: { kind: 'party', id: p.id },
      check: 'party_not_reached',
      variant: null,
      params: { name: p.name },
      seen: seen(p.id),
      dismissible: true,
      fix: 'audience',
    });
  }

  for (const e of entries.filter((x) => x.kind === 'benefit')) {
    const noOwner = lacking(e, 'owner');
    const noMeasure = text(e.fields.measure) === null;
    if (!noOwner && !noMeasure) continue;
    out.push({
      ...entry(e),
      check: 'benefit_incomplete',
      variant: noOwner ? 'owner' : 'measure',
      params: { title: e.title },
      seen: seen(e.ownerPersonId, noOwner, noMeasure),
      dismissible: true,
      fix: noOwner ? 'owner' : 'measure',
    });
  }

  for (const l of input.lines) {
    if (BigInt(l.spentMinor) <= BigInt(l.plannedMinor)) continue;
    out.push({
      register: 'budget',
      subject: `line:${l.id}`,
      target: { kind: 'line', id: l.id },
      check: 'line_over_budget',
      variant: null,
      params: { name: l.name, spentMinor: l.spentMinor, plannedMinor: l.plannedMinor },
      seen: seen(l.spentMinor, l.plannedMinor),
      dismissible: true,
      fix: 'line',
    });
  }

  // Past their date (section 7.2): not dismissible, fixed on the entry.
  for (const e of entries) {
    if ((e.kind === 'risk' || e.kind === 'issue') && e.reviewOn !== null && e.reviewOn < input.today) {
      out.push({
        ...entry(e),
        check: e.kind === 'risk' ? 'risk_review_due' : 'issue_review_due',
        variant: null,
        params: { title: e.title, date: e.reviewOn },
        seen: seen(e.reviewOn),
        dismissible: false,
        fix: 'reviewOn',
      });
    }
    const needed = e.kind === 'dependency' ? dateOf(e.fields.neededBy) : null;
    if (needed !== null && needed < input.today) {
      out.push({ ...entry(e), check: 'dependency_overdue', variant: null, params: { title: e.title, date: needed }, seen: seen(needed), dismissible: false, fix: 'status' });
    }
  }
  return out;
}

/** Whether a finding is about a date that has passed, which Plan's home lists first. */
export function aboutPassedDate(f: GapFinding): boolean {
  return (DATE_CHECKS as readonly string[]).includes(f.check) || (f.check === 'assumption_unconfirmed' && f.params.date !== undefined);
}

/** A manager's dismissal of a check, as `gap_check_answer` keeps it. */
export interface GapAnswer {
  check: GapCheck;
  /** The stored key of what it is about. */
  subjectKey: string;
  fingerprint: string;
  reason: string;
  by: string;
  /** The project's day it was given. */
  on: string;
}

export interface OpenGap extends GapFinding {
  /** The stored key a dismissal is kept under. */
  key: string;
  /** A dismissal given before the facts changed: its reason is shown again. */
  earlier: GapAnswer | null;
}

export interface DismissedGap extends GapFinding {
  key: string;
  answer: GapAnswer;
}

/**
 * Splits findings into open and dismissed. A dismissal holds while its fingerprint matches what the
 * check sees now; when the facts change the check is open again and shows the earlier reason. The
 * server computes the stored key and the fingerprint (a SHA-256 of `seen`), so both are passed in.
 */
export function applyAnswers(
  findings: readonly GapFinding[],
  answers: readonly GapAnswer[],
  keyOf: (subject: string) => string,
  fingerprintOf: (finding: GapFinding) => string,
): { open: OpenGap[]; dismissed: DismissedGap[] } {
  const open: OpenGap[] = [];
  const dismissed: DismissedGap[] = [];
  const byKey = new Map(answers.map((a) => [`${a.check}|${a.subjectKey}`, a]));
  for (const f of findings) {
    const key = keyOf(f.subject);
    const answer = f.dismissible ? byKey.get(`${f.check}|${key}`) : undefined;
    if (answer && answer.fingerprint === fingerprintOf(f)) dismissed.push({ ...f, key, answer });
    else open.push({ ...f, key, earlier: answer ?? null });
  }
  return { open, dismissed };
}

/** Findings that read the same way are grouped: the same check, and for checks worded by kind the same kind. */
export function groupKey(f: Pick<GapFinding, 'check' | 'variant'>): string {
  return f.check === 'entry_without_owner' || f.check === 'entry_without_date' || f.variant === 'work_done' ? `${f.check}:${f.variant}` : f.check;
}

export interface GapGroup<F extends GapFinding = GapFinding> {
  key: string;
  check: AnyGapCheck;
  variant: string | null;
  register: GapRegister;
  items: F[];
}

/** Groups findings in the order they come, each group in its first finding's place. */
export function groupGaps<F extends GapFinding>(findings: readonly F[]): GapGroup<F>[] {
  const groups = new Map<string, GapGroup<F>>();
  for (const f of findings) {
    const key = groupKey(f);
    const g = groups.get(key);
    if (g) g.items.push(f);
    else groups.set(key, { key, check: f.check, variant: groupKey(f) === f.check ? null : f.variant, register: f.register, items: [f] });
  }
  return [...groups.values()];
}

/** The registers a list of findings belongs to: the RAID log gathers those of its four kinds. */
export function inRegister(f: Pick<GapFinding, 'register'>, register: GapRegister | 'raid'): boolean {
  if (register === 'raid') return f.register === 'risks' || f.register === 'assumptions' || f.register === 'issues' || f.register === 'dependencies';
  return f.register === register;
}

export function isDismissibleCheck(code: string): code is GapCheck {
  return (GAP_CHECKS as readonly string[]).includes(code);
}
