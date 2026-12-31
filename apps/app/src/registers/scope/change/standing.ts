import { daysPast, type ChangeStanding } from '@almodeer/i18n';
import type { ChangePage } from '../../../money/data';

/** Where a request stands, for the line under it. */
export function standingOf({ today, request, document, daysLeft }: Pick<ChangePage, 'today' | 'request' | 'document' | 'daysLeft'>): ChangeStanding {
  const { status, assessBy } = request;
  switch (status) {
    case 'assessing':
      if (!assessBy || assessBy > today) return { is: 'yours', by: assessBy, daysLeft };
      return assessBy === today ? { is: 'today' } : { is: 'past', days: daysPast(assessBy, today), by: assessBy };
    case 'waiting':
      return { is: 'client' };
    case 'in_scope':
      return { is: 'inScope' };
    case 'drafted':
      if (document?.status === 'approved') return { is: 'approved' };
      return { is: document && !document.gaps.length ? 'ready' : 'draft' };
    case 'sent':
      return { is: 'sent' };
    default:
      return { is: status, on: document?.outcomeOn ?? request.receivedOn };
  }
}

/** How far a request is on its way, asked, weighed, answered, signed: how many of them it has behind it, and the one it stands on, or -1 where nothing is left to do. */
export function wayOf(status: ChangePage['request']['status']): { done: number; now: number } {
  switch (status) {
    case 'assessing':
      return { done: 1, now: 1 };
    case 'waiting':
      return { done: 2, now: 2 };
    case 'drafted':
    case 'sent':
      return { done: 3, now: 3 };
    case 'signed':
      return { done: 4, now: -1 };
    default:
      return { done: 3, now: -1 };
  }
}
