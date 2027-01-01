/** What the page of meetings is about today: the first thing that needs the reader, or the next meeting. */
import { dayOf } from '@almodeer/i18n';
import type { MeetingLine, MeetingsHome, ProposalLine } from './types';

export type HomeLead =
  | { is: 'today'; meeting: MeetingLine; now: boolean; n: number }
  | { is: 'book'; proposal: ProposalLine; n: number }
  | { is: 'answer'; proposal: ProposalLine; n: number }
  | { is: 'again'; proposal: ProposalLine; n: number }
  | { is: 'next'; meeting: MeetingLine; n: number }
  | { is: 'arranging'; proposal: ProposalLine; n: number }
  /** Nothing lies ahead; `first` where nothing ever was. */
  | { is: 'none'; first: boolean };

export function leadOf(home: MeetingsHome): HomeLead {
  const { today, now, zone } = home;
  const coming = home.coming.filter((m) => m.status === 'scheduled' && m.endsAt > now);
  const mine = coming.filter((m) => m.mine);
  const todays = mine.filter((m) => dayOf(m.startsAt, zone) === today);
  const first = todays[0];
  if (first) return { is: 'today', meeting: first, now: first.startsAt <= now, n: todays.length };
  for (const is of ['book', 'answer', 'again'] as const) {
    const asks = home.arranging.filter((p) => p.asks === is);
    if (asks[0]) return { is, proposal: asks[0], n: is === 'again' ? home.arranging.length : asks.length };
  }
  const next = mine[0] ?? coming[0];
  if (next) return { is: 'next', meeting: next, n: coming.length };
  if (home.arranging[0]) return { is: 'arranging', proposal: home.arranging[0], n: home.arranging.length };
  return { is: 'none', first: home.past.length === 0 };
}

/** What is being arranged beside whatever the dark tile is about. */
export const besides = (home: MeetingsHome, lead: HomeLead): ProposalLine[] => home.arranging.filter((p) => !('proposal' in lead) || lead.proposal.id !== p.id);
