import type { Side } from '../drawings/marks';
import type { Person } from '../kit';
import { initialsOf } from '../ui/initials';
import type { MeetingPerson, MeetingSide } from './types';

const SIDES: Record<MeetingSide, Side> = { internal: 'us', sponsor: 'us', client: 'client', vendor: 'vendor', partner: 'vendor' };

/** Somebody at a meeting as their face is drawn: ink for the reader, a colour for another company. */
export const faceOf = (p: Pick<MeetingPerson, 'id' | 'name' | 'side' | 'me'>): Person & { id: string } => ({ id: p.id, name: p.name, initials: initialsOf(p.name), side: p.me ? 'you' : SIDES[p.side] });
