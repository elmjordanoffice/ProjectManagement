/**
 * The pages a person had open last in a project, by what the navigation calls them, for a page whose address leads nowhere
 * (docs/ui/pages/sheets-states.md section 15). Apart from React, so that it can be tested.
 */

/** As many as are shown, and as many again, since some may not be offered any more. */
const KEPT = 6;
const SHOWN = 3;

/** The list with this page first, once. */
export const visited = (list: readonly string[], page: string): string[] => [page, ...list.filter((one) => one !== page)].slice(0, KEPT);

export const listFrom = (text: string | null): string[] => (text ? text.split(' ') : []);

/** Those of them that are offered now, the last one first. */
export const lastOf = <P extends { key: string }>(list: readonly string[], offered: readonly P[]): P[] => list.flatMap((key) => offered.find((page) => page.key === key) ?? []).slice(0, SHOWN);
