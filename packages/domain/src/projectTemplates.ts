/**
 * Project templates (docs/delivery-and-agile.md section 4.3; decision E44). A template carries
 * structure, never facts: no date, person, deadline, progress, note, register entry or contract
 * text, because a template that set one would put on a project something nobody on it chose or
 * confirmed. The built-in templates set the approach and its settings and no task; their words are in
 * packages/i18n. An organisation's template is a frozen copy of a project's outline (names, levels,
 * kinds and durations) and its links, which `project_template_outline_shape` checks on save.
 */
import { DEFAULT_COLUMNS } from './agile/board';
import type { EstimateMode, SprintWeeks } from './agile/model';
import type { DeliveryApproach } from './path';

/** The built-in templates, in the order the New project page lists them: Continuous flow (3f-b) after Mixed. */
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

/** The Latin letter that each Arabic one is written with, near enough for a code. */
const LATIN: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries({ A: 'اأإآءع', B: 'ب', T: 'تثط', J: 'ج', H: 'حهة', K: 'خك', D: 'دذض', R: 'ر', Z: 'زظ', S: 'سشص', G: 'غ', F: 'ف', Q: 'ق', L: 'ل', M: 'م', N: 'ن', W: 'وؤ', Y: 'يىئ' }).flatMap(([latin, arabic]) => [...arabic].map((a) => [a, latin])),
);
/** Words that join two others and carry no meaning of their own. */
const JOINING: ReadonlySet<string> = new Set(['في', 'من', 'إلى', 'على', 'عن', 'مع', 'أو']);

/** The first letter of each word, in capitals. An Arabic word is taken without the article it opens with. */
const latinInitials = (name: string) => name.split(/[^A-Za-z]+/).filter(Boolean).map((w) => w[0]!.toUpperCase());
const arabicInitials = (name: string) =>
  (name.replace(/[\u064b-\u0652\u0640]/g, '').match(/[A-Za-z]+|[\u0621-\u064a]+/g) ?? [])
    .filter((w) => !JOINING.has(w))
    .map((w) => w.replace(/^(?:[وبك]?ال|لل)(?=..)/, ''))
    .map((w) => LATIN[w[0]!] ?? w[0]!.toUpperCase());

/**
 * A project's short code from its name (section 4.2): the first letters of its first three words,
 * in capitals ("Wadi Ghaim refill app" gives WGR, «تطبيق وادي غيم» TWG), then of its first four or five, then the three
 * with a letter added, until one is not taken in the organisation. Null when the name has fewer than
 * two words to make one from; the person types the code.
 */
export function projectCodeFrom(name: string, taken: ReadonlySet<string> = new Set()): string | null {
  const latin = latinInitials(name);
  const initials = latin.length < 2 ? arabicInitials(name) : latin;
  if (initials.length < 2) return null;
  const candidates = [3, 4, 5].filter((n) => n <= initials.length || n === 3).map((n) => initials.slice(0, n).join(''));
  const base = candidates[0]!;
  for (const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') candidates.push(base.length < 5 ? `${base}${letter}` : `${base.slice(0, 4)}${letter}`);
  return [...new Set(candidates)].find((c) => /^[A-Z]{2,5}$/.test(c) && !taken.has(c)) ?? null;
}
