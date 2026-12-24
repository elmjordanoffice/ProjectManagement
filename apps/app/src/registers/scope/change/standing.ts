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

/** The step of its way that a request stands on, or -1 where nothing is left of it: asked, weighed, answered, signed. */
export function stepOf(status: ChangePage['request']['status']): number {
  switch (status) {
    case 'assessing':
      return 1;
    case 'waiting':
      return 2;
    case 'drafted':
    case 'sent':
      return 3;
    default:
      return -1;
  }
}
