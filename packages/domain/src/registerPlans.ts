/**
 * The four Phase 1b plans drawn from the registers (docs/spaces-and-registers.md section 13;
 * docs/architecture.md section 3.8.1): the stakeholder register, the responsibility matrix, the risk
 * register and the communication plan. Editing happens in the registers. Opening one of these plans
 * composes its draft from the confirmed rows, in the plan's own content schema (plans.ts), each row
 * keeping its register row's id; approving it freezes that copy while the registers move on.
 *
 * The stakeholder register's copy leaves out every assessment and the influence and interest of
 * people on our side, so the sponsor may read it.
 */
import { foldRating, type RiskRating } from './registers';
import { emptyPlan, LIMITS, type EntryOrigin, type MatrixSection, type PlanContent, type PlanRef, type RaciLetter, type TableRow } from './plans';

export const REGISTER_PLAN_KINDS = ['stakeholders', 'responsibilities', 'risks', 'communication'] as const;
export type RegisterPlanKind = (typeof REGISTER_PLAN_KINDS)[number];

export function isRegisterPlan(kind: string): kind is RegisterPlanKind {
  return (REGISTER_PLAN_KINDS as readonly string[]).includes(kind);
}

/** The register each plan is drawn from, which the plan's page links to. */
export const PLAN_REGISTER: Record<RegisterPlanKind, 'stakeholders' | 'responsibilities' | 'risks' | 'communication'> = {
  stakeholders: 'stakeholders',
  responsibilities: 'responsibilities',
  risks: 'risks',
  communication: 'communication',
};

/** What a composed plan is drawn from: confirmed rows only, as the server reads them for the managers. */
export interface RegisterPlanData {
  language: 'en' | 'ar';
  risks: {
    id: string;
    title: string;
    ownerName: string | null;
    likelihood: RiskRating | null;
    impact: RiskRating | null;
    response: string | null;
    earlySign: string | null;
    origin: string;
    refs: { kind: string; id: string; label: string }[];
  }[];
  stakeholders: { id: string; name: string; partyName: string; ourSide: boolean; role: string | null; influence: 'high' | 'medium' | 'low' | null; origin: string }[];
  /** Confirmed deliverables, each a row of the matrix with letters or without. */
  deliverables: { factId: string; key: string; name: string }[];
  letters: { subjectKey: string; subjectKind: 'deliverable' | 'task' | 'activity'; subject: string; factId: string | null; taskId: string | null; personId: string; personName: string; letter: RaciLetter; origin: string }[];
  messages: {
    id: string;
    what: string;
    audience: string | null;
    purpose: string | null;
    frequency: string | null;
    channel: string | null;
    ownerName: string | null;
    origin: string;
  }[];
}

const clip = (s: string | null | undefined, n: number) => {
  const t = (s ?? '').replace(/\s+/g, ' ').trim();
  return t.length <= n ? t : `${t.slice(0, n - 1).trimEnd()}…`;
};

/** A register row's origin, as a plan row reads it. */
function planOrigin(origin: string): EntryOrigin {
  return origin === 'contract' || origin === 'team' || origin === 'deputy' ? origin : 'manager';
}

/**
 * The sources a composed risk row keeps: the confirmed facts only. A version is read by the sponsor as
 * well as the managers, and the reading's issues and answers stay the managers' (docs/spaces-and-
 * registers.md section 16), as the live register shows them to no one else.
 */
const planRefs = (refs: { kind: string; id: string; label: string }[]): PlanRef[] =>
  refs.filter((r): r is PlanRef => r.kind === 'fact').slice(0, LIMITS.refs);

const row = (id: string, cells: Record<string, string>, origin: string, refs: PlanRef[] = []): TableRow => ({ id, cells, origin: planOrigin(origin), refs, why: null, check: null });

/** A matrix row's id, at most 64 characters: the deliverable's fact, the task, or the activity's words. */
export function matrixRowId(subject: { kind: 'deliverable' | 'task' | 'activity'; factId: string | null; taskId: string | null; subject: string }): string {
  if (subject.kind === 'deliverable' && subject.factId) return subject.factId;
  if (subject.kind === 'task' && subject.taskId) return subject.taskId;
  return `activity:${subject.subject.trim().toLowerCase()}`.slice(0, 64);
}

/** The plan's content composed from the confirmed rows of its register. */
export function composeRegisterPlan(kind: RegisterPlanKind, data: RegisterPlanData): PlanContent {
  const content = emptyPlan(kind, data.language);
  if (kind === 'risks') {
    content.sections.register = {
      block: 'table',
      rows: data.risks.slice(0, LIMITS.entries).map((r) =>
        row(
          r.id,
          {
            risk: clip(r.title, LIMITS.longCell),
            likelihood: r.likelihood === null ? '' : foldRating(r.likelihood),
            impact: r.impact === null ? '' : foldRating(r.impact),
            owner: clip(r.ownerName, LIMITS.cell),
            response: clip(r.response, LIMITS.longCell),
            trigger: clip(r.earlySign, LIMITS.longCell),
          },
          r.origin,
          planRefs(r.refs),
        ),
      ),
    };
  }
  if (kind === 'stakeholders') {
    content.sections.register = {
      block: 'table',
      rows: data.stakeholders.slice(0, LIMITS.entries).map((s) =>
        row(
          s.id,
          {
            name: clip(s.name, LIMITS.cell),
            organisation: clip(s.partyName, LIMITS.cell),
            role: clip(s.role, LIMITS.cell),
            // Assessments are the managers' working notes and stay out of the copy, with our side's ratings.
            needs: '',
            influence: s.ourSide || s.influence === null ? '' : s.influence,
            engagement: '',
          },
          s.origin,
        ),
      ),
    };
  }
  if (kind === 'communication') {
    content.sections.plan = {
      block: 'table',
      rows: data.messages.slice(0, LIMITS.entries).map((m) =>
        row(
          m.id,
          {
            what: clip(m.what, LIMITS.cell),
            audience: clip(m.audience, LIMITS.cell),
            purpose: clip(m.purpose, LIMITS.longCell),
            frequency: clip(m.frequency, LIMITS.cell),
            channel: clip(m.channel, LIMITS.cell),
            owner: clip(m.ownerName, LIMITS.cell),
          },
          m.origin,
        ),
      ),
    };
  }
  if (kind === 'responsibilities') {
    const people = new Map<string, string>();
    for (const l of [...data.letters].sort((a, b) => a.personName.localeCompare(b.personName) || a.personId.localeCompare(b.personId))) people.set(l.personId, l.personName);
    const subjects = new Map<string, { id: string; name: string; origin: string }>();
    for (const d of data.deliverables) subjects.set(`deliverable:${d.key}`, { id: d.factId, name: d.name, origin: 'contract' });
    for (const l of data.letters) {
      if (l.subjectKind === 'deliverable') continue;
      if (!subjects.has(l.subjectKey)) subjects.set(l.subjectKey, { id: matrixRowId({ kind: l.subjectKind, factId: l.factId, taskId: l.taskId, subject: l.subject }), name: l.subject, origin: l.origin });
    }
    const deliverableOf = new Map(data.deliverables.map((d) => [d.factId, `deliverable:${d.key}`]));
    const matrix: MatrixSection = {
      block: 'matrix',
      columns: [...people].slice(0, LIMITS.columns).map(([id, name]) => ({ id, name: clip(name, LIMITS.cell), personId: id })),
      rows: [...subjects].slice(0, LIMITS.entries).map(([key, s]) => {
        const cells: Record<string, RaciLetter> = {};
        for (const l of data.letters) {
          const sameRow = l.subjectKey === key || (l.factId !== null && deliverableOf.get(l.factId) === key);
          if (sameRow && people.has(l.personId) && [...people.keys()].indexOf(l.personId) < LIMITS.columns) cells[l.personId] = l.letter;
        }
        return { id: s.id, activity: clip(s.name, LIMITS.cell), cells, origin: planOrigin(s.origin), refs: [], why: null, check: null };
      }),
    };
    content.sections.matrix = matrix;
  }
  return content;
}

export type PlanChange = { kind: 'added' | 'removed' | 'changed'; id: string; label: string };

/** What changed in a register since its plan's approved copy: rows added, removed and changed, by row id. */
export function planChanges(kind: RegisterPlanKind, approved: PlanContent, now: PlanContent): PlanChange[] {
  const section = kind === 'responsibilities' ? 'matrix' : kind === 'communication' ? 'plan' : 'register';
  type Row = { id: string; label: string; body: string };
  const rowsOf = (content: PlanContent): Row[] => {
    const value = content.sections[section];
    if (!value) return [];
    if (value.block === 'matrix') return value.rows.map((r) => ({ id: r.id, label: r.activity, body: JSON.stringify(Object.entries(r.cells).sort()) }));
    if (value.block === 'table') {
      return value.rows.map((r) => ({ id: r.id, label: r.cells.risk ?? r.cells.name ?? r.cells.what ?? '', body: JSON.stringify(Object.entries(r.cells).sort()) }));
    }
    return [];
  };
  const before = new Map(rowsOf(approved).map((r) => [r.id, r]));
  const after = new Map(rowsOf(now).map((r) => [r.id, r]));
  const out: PlanChange[] = [];
  for (const [id, r] of after) {
    const old = before.get(id);
    if (!old) out.push({ kind: 'added', id, label: r.label });
    else if (old.body !== r.body) out.push({ kind: 'changed', id, label: r.label });
  }
  for (const [id, r] of before) if (!after.has(id)) out.push({ kind: 'removed', id, label: r.label });
  return out;
}

/** JSON with object keys sorted, so content read back from the database compares equal to content composed now. */
function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.entries(value as Record<string, unknown>)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([k, v]) => `${JSON.stringify(k)}:${stableJson(v)}`)
      .join(',')}}`;
  }
  return JSON.stringify(value ?? null);
}

/** Whether two contents say the same thing, section by section. */
export function samePlanContent(a: PlanContent, b: PlanContent): boolean {
  return stableJson(a.sections) === stableJson(b.sections);
}
