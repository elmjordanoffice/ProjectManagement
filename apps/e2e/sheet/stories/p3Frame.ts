import type { ReactNode } from 'react';
import type { FrameFacts, Person } from '@/kit';
import { factsOf, GUEST, manager, SPONSOR, TEAM, whole } from './frame';

const YOUSEF: Person = { name: 'Yousef Karim', initials: 'YK', side: 'you' };
const OMAR: Person = { name: 'Omar Saleh', initials: 'OS', side: 'you' };
const SALMA: Person = { name: 'Salma Rahman', initials: 'SR', side: 'you' };

/** A page in the whole frame, as the person who reads it has it: the pages they are offered and who they are. */
export function inFrame({ here, reader = 'manager' }: { here: FrameFacts['here']; reader?: 'manager' | 'team' | 'sponsor' | 'client' }, page: ReactNode) {
  const facts =
    reader === 'manager'
      ? manager(() => ({ here }))
      : (say: Parameters<typeof factsOf>[0]) =>
          factsOf(say, reader === 'team' ? TEAM : reader === 'sponsor' ? SPONSOR : GUEST, { here, me: reader === 'team' ? YOUSEF : reader === 'sponsor' ? OMAR : SALMA, needs: 2, deputy: null });
  return whole({ facts, behind: page });
}
