/** How an address says which project it is about, so that a link opens the same thing whichever project its reader has open. */
import { isUuid } from '@almodeer/domain/ids';

type Asked = Readonly<Record<string, string | string[] | undefined>>;

/** A page's address with its project named in it, to hand to somebody else. */
export function linkTo(origin: string, projectId: string, path: string, asked: Readonly<Record<string, string>> = {}): string {
  return `${origin}${path}?${new URLSearchParams({ in: projectId, ...asked }).toString()}`;
}

/** The project a link names. */
export const projectIn = (asked: Asked): string | null => (typeof asked.in === 'string' && isUuid(asked.in) ? asked.in : null);

/** What a page is asked for beside its path: a message, a task, an entry of a register, an item of the backlog. */
const RECORDS = ['message', 'task', 'entry', 'item'];
/** Pages of no project, and those that name one themselves. */
const ELSEWHERE = /^\/(organisation|portfolio|projects|knowledge|settings|sponsor)(\/|$)/;

/** The record that an address names by its id: a link copied from the browser says no more than that. */
export function recordIn(pathname: string, asked: Asked): string | null {
  if (ELSEWHERE.test(pathname)) return null;
  return [...pathname.split('/').reverse(), ...RECORDS.map((key) => asked[key])].find((id): id is string => typeof id === 'string' && isUuid(id)) ?? null;
}
