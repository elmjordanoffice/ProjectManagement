import type { DayOff } from '@almodeer/domain';
import type { Due } from '../kit';
import { PAGE_HREF } from '../shell/navOrder';

/** When a piece of work is due, as the words and the drawings take it: with the second day the contract gives for it, or the contract's own where that is a day off. */
export const dueDay = ({ due, otherDue, off }: { due: string; otherDue: string | null; off?: DayOff }): Due => ({ on: due, ...(otherDue ? { or: otherDue } : {}), ...(off ? { off } : {}) });

/** The Schedule, at the row of one piece of work. */
export const inSchedule = (taskId: string): string => `${PAGE_HREF.schedule}?row=${taskId}`;
