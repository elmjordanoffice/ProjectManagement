/** Who can see a file besides the project's managers: the sponsor and each side by a person's name, a team by what it is. */
import type { AppRouterOutputs } from '@almodeer/server/router';
import { filePageWords, formatNumber, interpolate, isolate, pluralise, type Locale } from '@almodeer/i18n';
import type { Side } from '../../drawings';
import type { Role } from '../FileFields';

type Parties = AppRouterOutputs['projects']['people']['parties'];
type Person = Parties[number]['people'][number];

export interface Sharing {
  roles: readonly string[];
  parties: readonly string[];
}

export interface Seer {
  /** The role, or the side by its id. */
  id: string;
  name: string;
  /** A name somebody has, not a word of the app's. */
  record: boolean;
  note?: string | undefined;
  /** Whose face stands before it; none before a team. */
  face: { name: string; side: Side } | null;
  sees: boolean;
}

/** The order people are asked about in: who pays, who receives, who works on it, who watches. */
export function seersOf(locale: Locale, people: Parties, sides: readonly { id: string; name: string }[], sharing: Sharing): Seer[] {
  const w = filePageWords(locale).who;
  const all = people.flatMap((p) => p.people);
  const count = (n: number) => pluralise(locale, w.people, n, { count: formatNumber(locale, n) });
  const team = (role: Role): Seer => {
    const of = all.filter((p) => p.projectRole === role);
    return { id: role, name: w.many[role], record: false, face: null, sees: sharing.roles.includes(role), note: of.length === 0 ? w.nobody : of.length === 1 ? of[0]!.name : count(of.length) };
  };
  const sponsors = all.filter((p) => p.projectRole === 'sponsor');
  const [sponsor] = sponsors;
  const paying: Seer = sponsor && sponsors.length === 1 ? { ...team('sponsor'), name: sponsor.name, record: true, note: w.roles.sponsor, face: { name: sponsor.name, side: 'us' } } : team('sponsor');
  const side = ({ id, name }: { id: string; name: string }): Seer => {
    const party = people.find((p) => p.id === id);
    const first: Person | undefined = party?.people.find((p) => p.projectRole);
    const sees = sharing.parties.includes(id);
    return first
      ? { id, name: first.name, record: true, note: interpolate(w.everyone, { party: isolate(name) }), face: { name: first.name, side: party!.kind === 'client' ? 'client' : 'vendor' }, sees }
      : { id, name, record: true, note: w.nobodyThere, face: null, sees };
  };
  return [paying, ...sides.map(side), team('team'), team('observer')];
}
