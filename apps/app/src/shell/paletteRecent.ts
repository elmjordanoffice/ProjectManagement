/**
 * The palette's groups in the order they are shown, and Recent: the rows a person opened, kept on
 * this device so an empty search box offers them again (UX-17). Kept apart from the rows' icons so
 * it can be tested on its own.
 */
export const GROUPS = [
  'recent',
  'goTo',
  'actions',
  'tasks',
  'commitments',
  'plans',
  'risks',
  'briefs',
  'people',
  'parties',
  'documents',
  'passages',
  'projects',
  'organisations',
] as const;
export type Group = (typeof GROUPS)[number];

/** Where a row goes. Only these can be kept as Recent; a row that runs something is not. */
export type Target = { kind: 'href'; href: string } | { kind: 'task'; id: string } | { kind: 'person'; id: string };

/** The rows in the order of their groups, keeping each group's own order. */
export function inGroupOrder<R extends { group: Group }>(rows: readonly R[]): R[] {
  return [...rows].sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group));
}

/** A row the person opened, as kept on the device for Recent. */
export interface Kept {
  id: string;
  group: Group;
  label: string;
  detail?: string;
  lang?: 'en' | 'ar';
  target: Target;
}

/** How many opened rows Recent keeps. */
export const RECENT_MAX = 6;

/** Recent with this row at the top, once. */
export function remembered(list: readonly Kept[], row: Kept): Kept[] {
  return [row, ...list.filter((k) => k.id !== row.id)].slice(0, RECENT_MAX);
}

/**
 * Recent as kept on the device, leaving out anything that is not a row it could open: what is kept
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
