/**
 * One Today's server tests (docs/one-today.md section 11.3, T4 to T6) start from the demo as the
 * portfolio's do (portfolio-setup.ts): the seed, Wadi Ghaim refill app with its ceremonies, Qamar lab
 * results app with its knowledge and benefits, each played through the routes, and the day pinned to
 * Wednesday 10 March 2027. Reem Khatib, who holds one project, signs in too.
 */
import { DEMO } from '@almodeer/db';
import { playedPortfolio, type PlayedPortfolio, type Who } from './portfolio-setup';
import { client, signIn } from './helpers';

export type Person = Who | 'reem';

/** Everyone the seed signs in, with and without project roles. */
export const PEOPLE: readonly Person[] = ['faris', 'maha', 'noura', 'layla', 'hana', 'yousef', 'omar', 'salma', 'rami', 'lina', 'reem'];

export interface PlayedToday extends Omit<PlayedPortfolio, 'api'> {
  api: (who: Person) => ReturnType<typeof client>;
}

export async function playedToday(): Promise<PlayedToday> {
  const p = await playedPortfolio();
  const reem = await signIn(p.built.app, DEMO.users.reem.email);
  return { ...p, api: (who) => (who === 'reem' ? client(p.built.app, reem) : p.api(who)) };
}

/** The projects a person holds a role on, not archived, as the app's session lists them. */
export async function heldBy(p: PlayedToday, who: Person): Promise<{ id: string; code: string; myRole: string }[]> {
  const list = await p.api(who).projects.list.query();
  return list.filter((x) => x.myRole !== null && x.archivedOn === null).map((x) => ({ id: x.id, code: x.code, myRole: x.myRole! }));
}
