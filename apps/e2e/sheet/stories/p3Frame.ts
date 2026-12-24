import type { ReactNode } from 'react';
import type { FrameFacts, Person } from '@/kit';
import { factsOf, GUEST, manager, SPONSOR, TEAM, whole } from './frame';

const YOUSEF: Person = { name: 'Yousef Karim', initials: 'YK', side: 'you' };
const OMAR: Person = { name: 'Omar Saleh', initials: 'OS', side: 'you' };
const SALMA: Person = { name: 'Salma Rahman', initials: 'SR', side: 'you' };

/** A client's frame gives the contract's date alone, since they read no forecast, and has no Knowledge, which is the organisation's own. */
function clientFrame(facts: FrameFacts): FrameFacts {
  const { around } = facts;
  return { ...facts, others: [], around: around?.kind === 'project' && around.goLive ? { ...around, goLive: { ...around.goLive, lands: null } } : around };
}

/** What needs the project manager in the demo, as its own Today counts it. */
const NEEDS = 4;

/** A page in the whole frame, as the person who reads it has it: the pages they are offered and who they are. */
export function inFrame({ here, reader = 'manager' }: { here: FrameFacts['here']; reader?: 'manager' | 'team' | 'sponsor' | 'client' }, page: ReactNode) {
  const facts =
    reader === 'manager'
      ? manager(() => ({ here, needs: NEEDS }))
      : (say: Parameters<typeof factsOf>[0]) => {
          const own = factsOf(say, reader === 'team' ? TEAM : reader === 'sponsor' ? SPONSOR : GUEST, { here, me: reader === 'team' ? YOUSEF : reader === 'sponsor' ? OMAR : SALMA, needs: reader === 'client' ? 1 : 2, deputy: null });
          return reader === 'client' ? clientFrame(own) : own;
        };
  return whole({ facts, behind: page });
}
