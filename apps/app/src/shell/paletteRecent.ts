/**
 * Search's groups in the order they are shown, and what was opened lately: the rows a person opened, kept on this device so an
 * empty field offers them again (UX-17). Kept apart from the rows' marks so it can be tested on its own.
 */
export const GROUPS = [
  'recent',
  'questions',
  'goTo',
  'actions',
  'tasks',
  'commitments',
  'plans',
  'risks',
  'entries',
  'decisions',
  'stakeholders',
  'requests',
  'issues',
  'comments',
  'sent',
  'briefs',
  'people',
  'parties',
  'documents',
  'titles',
  'passages',
  'files',
  'lessons',
  'library',
  'projects',
  'organisations',
] as const;
export type Group = (typeof GROUPS)[number];

/** Where a row goes. Only these can be kept as Recent; a row that runs something is not. */
export type Target = { kind: 'href'; href: string } | { kind: 'task'; id: string } | { kind: 'person'; id: string };

/** A row the person opened, as kept on the device. The state it was in then isn't kept: it may have changed since. */
export interface Kept {
  id: string;
  group: Group;
  label: string;
  detail?: string;
  /** The label is a document's own words, in this language. */
  lang?: 'en' | 'ar';
  target: Target;
}

/** How many opened rows are kept. */
export const RECENT_MAX = 6;

/** What was opened lately with this row at the top, once. */
export function remembered(list: readonly Kept[], row: Kept): Kept[] {
  return [row, ...list.filter((k) => k.id !== row.id)].slice(0, RECENT_MAX);
}

/**
 * What was opened lately as kept on the device, leaving out anything that is not a row it could open: what is kept
 * may be from an older version, and an address must stay inside the app.
 */
export function keptFrom(text: string | null): Kept[] {
  if (!text) return [];
  try {
    const list = JSON.parse(text) as unknown;
    if (!Array.isArray(list)) return [];
    return list
      .filter((k): k is Kept => {
        const v = k as Partial<Kept> | null;
        const target = v?.target as { kind?: unknown; href?: unknown; id?: unknown } | undefined;
        if (!v || typeof v.id !== 'string' || typeof v.label !== 'string' || !GROUPS.includes(v.group as Group) || !target) return false;
        if (target.kind === 'href') return typeof target.href === 'string' && target.href.startsWith('/') && !target.href.startsWith('//');
        return (target.kind === 'task' || target.kind === 'person') && typeof target.id === 'string';
      })
      .slice(0, RECENT_MAX);
  } catch {
    return [];
  }
}

/** How many of a group stand before the rest is asked for: three of what is offered with nothing typed, five of what is found. */
export const PER_GROUP = { offered: 3, found: 5 } as const;
/** A passage takes three lines, and asking Deputy stands under them all. */
const PASSAGES = 2;

/**
 * Rows by their groups, in the groups' order, each cut to so many unless the person asked for that group in full; `hidden` is
 * what "Show more" shows in place (docs/living-plans.md section 11). `first` comes before the others.
 */
export function inGroups<R extends { group: Group }>(rows: readonly R[], per: number, whole: ReadonlySet<Group>, first?: Group): { group: Group; rows: R[]; hidden: R[] }[] {
  const order = first ? [first, ...GROUPS.filter((group) => group !== first)] : GROUPS;
  return order.flatMap((group) => {
    const own = rows.filter((r) => r.group === group);
    const shown = whole.has(group) ? own.length : group === 'passages' ? Math.min(per, PASSAGES) : per;
    return own.length ? [{ group, rows: own.slice(0, shown), hidden: own.slice(shown) }] : [];
  });
}
