import type { Person } from '../../kit';
import { initialsOf } from '../../ui/initials';
import type { LogPage } from './useLog';

const SIDES: Record<LogPage['parties'][number]['kind'], Person['side']> = { internal: 'us', client: 'client', vendor: 'vendor', sponsor: 'us', partner: 'vendor' };

/** A person an entry names, on the side they stand on. */
export function personOf(page: Pick<LogPage, 'parties'>, at: { id: string; name: string }): Person {
  const party = page.parties.find((p) => p.people.some((x) => x.id === at.id));
  return { name: at.name, initials: initialsOf(at.name), side: party ? SIDES[party.kind] : 'us' };
}

export const sideOf = (kind: LogPage['parties'][number]['kind']): Person['side'] => SIDES[kind];
