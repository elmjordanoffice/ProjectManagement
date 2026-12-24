/**
 * Project templates (docs/delivery-and-agile.md section 4.3; decision E44). A template carries
 * structure, never facts: no date, person, deadline, progress, note, register entry or contract
 * text, because a template that set one would put on a project something nobody on it chose or
 * confirmed. The built-in templates set the approach and its settings and no task; their words are in
 * packages/i18n. An organisation's template is a frozen copy of a project's outline (names, levels,
 * kinds and durations) and its links, which `project_template_outline_shape` checks on save.
 */
import { z } from 'zod';
import type { ApproachChoice } from './agile/approach';
import { DEFAULT_COLUMNS } from './agile/board';
import type { EstimateMode, ItemKind, SprintWeeks } from './agile/model';
import type { DeliveryApproach } from './path';

/** The built-in templates, in the order the New project sheet lists them: Continuous flow (3f-b) after Mixed. */
export const BUILT_IN_TEMPLATES = ['blank', 'step_by_step', 'sprints', 'mixed', 'flow'] as const;
export type BuiltInTemplate = (typeof BUILT_IN_TEMPLATES)[number];

/** The lines a template may put in the definition of done, as keys the words give in the project's language. */
export const DONE_LINES = ['meets_criteria'] as const;
export type DoneLine = (typeof DONE_LINES)[number];

/** How the work runs and its settings, as a template sets them. Each setting is a choice about how to work, labelled "From the template" until changed. */
export interface TemplateSettings {
  /** Null: chosen in the sheet's second step. */
  approach: DeliveryApproach | null;
  /** The cadence of agile work: sprints, or continuous flow with no sprints. */
  cadence: 'sprints' | 'flow' | null;
  sprintWeeks: SprintWeeks | null;
  estimates: EstimateMode | null;
  /** The board's columns, by their default keys, with their limits; empty when the approach has no sprint board. */
  columns: readonly { key: (typeof DEFAULT_COLUMNS)[number]['key']; limit: number | null }[];
  definitionOfDone: readonly DoneLine[];
}

const SPRINT_SETTINGS = {
  cadence: 'sprints',
  sprintWeeks: 2,
  estimates: 'points',
  columns: DEFAULT_COLUMNS.map((c) => ({ key: c.key, limit: null })),
  definitionOfDone: ['meets_criteria'],
} as const satisfies Omit<TemplateSettings, 'approach'>;

/** Continuous flow: the board's four columns with a limit of 3 on In progress, and the definition of done's one line; no sprint length. */
const FLOW_SETTINGS = {
  cadence: 'flow',
  sprintWeeks: null,
  estimates: 'points',
  columns: DEFAULT_COLUMNS.map((c) => ({ key: c.key, limit: c.key === 'in_progress' ? 3 : null })),
  definitionOfDone: ['meets_criteria'],
} as const satisfies Omit<TemplateSettings, 'approach'>;

const NONE = { cadence: null, sprintWeeks: null, estimates: null, columns: [], definitionOfDone: [] } as const satisfies Omit<TemplateSettings, 'approach'>;

/** What each built-in template sets: the approach and its settings, and no task, date or person. */
export const TEMPLATE_SETTINGS: Readonly<Record<BuiltInTemplate, TemplateSettings>> = {
  blank: { approach: null, ...NONE },
  step_by_step: { approach: 'predictive', ...NONE },
  sprints: { approach: 'agile', ...SPRINT_SETTINGS },
  mixed: { approach: 'hybrid', ...SPRINT_SETTINGS },
  flow: { approach: 'agile', ...FLOW_SETTINGS },
};

/** How a project made from a built-in template runs, in the words the choice is made in; null for Blank, which leaves it to be chosen. Continuous flow is agile work with the cadence `flow` (section 5.1). */
export function templateApproach(template: BuiltInTemplate): ApproachChoice | null {
  const { approach, cadence } = TEMPLATE_SETTINGS[template];
  if (approach === null) return null;
  if (approach === 'agile') return cadence === 'flow' ? 'flow' : 'sprints';
  return approach === 'hybrid' ? 'mixed' : 'step_by_step';
}

/** The limits on an organisation's template (section 4.3). */
export const TEMPLATE_LIMITS = { name: 80, line: 300, rowName: 300 } as const;

/**
 * An organisation template's outline: rows in outline order, each holding only a name, a level, a
 * kind and a duration, and links between rows by index with their type and lag. No id, date, person,
 * deadline, progress, note or entry fits in it.
 */
export const TemplateOutlineSchema = z.strictObject({
  rows: z
    .array(
      z.strictObject({
        name: z.string().trim().min(1).max(TEMPLATE_LIMITS.rowName),
        level: z.number().int().min(1).max(20),
        kind: z.enum(['task', 'epic']),
        duration: z.number().int().min(0).max(10_000),
      }),
    )
    .max(2000),
  links: z
    .array(
      z.strictObject({
        from: z.number().int().min(0),
        to: z.number().int().min(0),
        type: z.enum(['FS', 'SS', 'FF', 'SF']),
        lag: z.number().int().min(-10_000).max(10_000),
        lagUnit: z.enum(['d', '%']),
      }),
    )
    .max(5000),
});
export type TemplateOutline = z.infer<typeof TemplateOutlineSchema>;

/** A plan row as a template reads it: its place, name, kind and duration, nothing else. */
export interface TemplateSourceRow {
  id: string;
  parentId: string | null;
  position: number;
  name: string;
  kind: ItemKind;
  duration: number;
}

/**
 * The frozen copy of a project's structure (section 4.3): its phases, tasks and milestones by name and
 * level in outline order, each task's duration, the links between them with their types and lags,
 * and the epics' names on a project with sprints. Stories, bugs and the tasks among backlog items are
 * never copied, nor anything under them; a link to a row left out is left out.
 */
export function templateOutline(rows: readonly TemplateSourceRow[], links: readonly { predecessorId: string; successorId: string; type: 'FS' | 'SS' | 'FF' | 'SF'; lag: number; lagUnit: 'd' | '%' }[], backlogItems: ReadonlySet<string> = new Set()): TemplateOutline {
  const children = new Map<string | null, TemplateSourceRow[]>();
  for (const r of rows) children.set(r.parentId, [...(children.get(r.parentId) ?? []), r]);
  for (const list of children.values()) list.sort((a, b) => a.position - b.position);
  const kept: { row: TemplateSourceRow; level: number }[] = [];
  const walk = (parent: string | null, level: number) => {
    for (const r of children.get(parent) ?? []) {
      if (r.kind === 'story' || r.kind === 'bug' || (r.kind === 'task' && backlogItems.has(r.id))) continue;
      kept.push({ row: r, level });
      walk(r.id, level + 1);
    }
  };
  walk(null, 1);
  const index = new Map(kept.map((k, i) => [k.row.id, i]));
  return {
    rows: kept.map(({ row, level }) => ({ name: row.name, level, kind: row.kind === 'epic' ? 'epic' : 'task', duration: row.kind === 'epic' ? 0 : row.duration })),
    links: links.filter((l) => index.has(l.predecessorId) && index.has(l.successorId)).map((l) => ({ from: index.get(l.predecessorId)!, to: index.get(l.successorId)!, type: l.type, lag: l.lag, lagUnit: l.lagUnit })),
  };
}

/** One row at the top of a template's outline: a phase with how many tasks and milestones it holds, or a task, milestone or group of stories that stands on its own. */
export interface TemplateTop {
  name: string;
  kind: 'phase' | 'task' | 'milestone' | 'epic';
  tasks: number;
  milestones: number;
}

/** What an organisation's template holds, as its page says it: the top of its outline in order, and its tasks, milestones and groups of stories counted. */
export interface TemplateHolds {
  tops: TemplateTop[];
  tasks: number;
  milestones: number;
  epics: number;
}

/** Reads what a template holds out of its rows. A row with rows under it is a phase and counts as no task; a row of no days is a milestone. */
export function templateHolds(rows: readonly { name: string; level: number; kind: 'task' | 'epic'; duration: number }[]): TemplateHolds {
  const top = Math.min(...rows.map((r) => r.level));
  const holds: TemplateHolds = { tops: [], tasks: 0, milestones: 0, epics: 0 };
  rows.forEach((row, i) => {
    const phase = (rows[i + 1]?.level ?? 0) > row.level;
    const kind = row.kind === 'epic' ? 'epic' : phase ? 'phase' : row.duration === 0 ? 'milestone' : 'task';
    if (row.level === top) holds.tops.push({ name: row.name, kind, tasks: 0, milestones: 0 });
    if (kind === 'phase') return;
    holds[kind === 'epic' ? 'epics' : kind === 'milestone' ? 'milestones' : 'tasks'] += 1;
    if (row.level > top && kind !== 'epic') holds.tops.at(-1)![kind === 'milestone' ? 'milestones' : 'tasks'] += 1;
  });
  return holds;
}

/** The rows a project made from a template starts with: each under its parent by index, in order, to be scheduled from the new project's start. */
export function outlineRows(outline: TemplateOutline): { index: number; parentIndex: number | null; position: number; name: string; kind: 'task' | 'epic'; duration: number }[] {
  const stack: number[] = [];
  const positions = new Map<number | null, number>();
  return outline.rows.map((row, index) => {
    stack.length = row.level - 1;
    const parentIndex = stack.at(-1) ?? null;
    const position = (positions.get(parentIndex) ?? 0) + 1;
    positions.set(parentIndex, position);
    stack.push(index);
    return { index, parentIndex, position, name: row.name, kind: row.kind, duration: row.duration };
  });
}

/**
 * A project's short code from its name (section 4.2): the first letters of its first three words,
 * in capitals ("Wadi Ghaim refill app" gives WGR), then of its first four or five, then the three
 * with a letter added, until one is not taken in the organisation. Null when the name has fewer than
 * two words in Latin letters to make one from, such as an Arabic name; the person types the code.
 */
export function projectCodeFrom(name: string, taken: ReadonlySet<string> = new Set()): string | null {
  const initials = name
    .split(/[^A-Za-z]+/)
    .filter(Boolean)
    .map((w) => w[0]!.toUpperCase());
  if (initials.length < 2) return null;
  const candidates = [3, 4, 5].filter((n) => n <= initials.length || n === 3).map((n) => initials.slice(0, n).join(''));
  const base = candidates[0]!;
  for (const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') candidates.push(base.length < 5 ? `${base}${letter}` : `${base.slice(0, 4)}${letter}`);
  return [...new Set(candidates)].find((c) => /^[A-Z]{2,5}$/.test(c) && !taken.has(c)) ?? null;
}
