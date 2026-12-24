import type { MatterPerson } from '@almodeer/domain';
import type { Person } from '../kit';
import { initialsOf } from '../ui/initials';

const SIDES = { internal: 'us', client: 'client', vendor: 'vendor', other: 'vendor' } as const;

/** Whose side a party stands on, as a matter says it. */
export const sideOf = (partyKind: string): MatterPerson['side'] => (partyKind === 'client' || partyKind === 'vendor' ? partyKind : partyKind === 'internal' || partyKind === 'sponsor' ? 'internal' : 'other');

/** The place of someone who hasn't been named yet. */
export const NOBODY: Person = { name: '', initials: '?', side: 'none' };

/** Someone as a drawing takes them: ink for the reader, a colour for another company. */
export const faceOf = (who: MatterPerson | undefined, me: string): Person =>
  who ? { name: who.name, initials: initialsOf(who.name), side: who.name === me && who.side === 'internal' ? 'you' : SIDES[who.side] } : NOBODY;
