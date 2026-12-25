import { interpolate, isolateName, itemChangedLine } from '@almodeer/i18n';
import { useLook } from '../kit';
import { errorCode } from '../lib/trpc';

/** Something in the pack changed after it was approved, so nothing of it goes out as it is. */
export class ItemChanged extends Error {
  constructor(readonly item: string) {
    super('itemChanged');
  }
}

/** Why the server refused a step of a closure pack, in words. Nothing for one that it gives no reason for. */
export function usePackRefusal(party = ''): (error: unknown) => string | undefined {
  const { locale, m } = useLook();
  const w = m.closure.errors;
  return (error) => {
    if (error instanceof ItemChanged) return error.item ? itemChangedLine(locale, error.item) : m.reports.errors.changedElsewhere;
    const name = isolateName(locale, party);
    switch (errorCode(error)) {
      case 'packLive':
        return interpolate(w.packLive, { party: name });
      case 'notOwed':
        return interpolate(w.notOwed, { party: name });
      case 'reasonNeeded':
        return w.reasonNeeded;
      case 'shareRefused':
        return w.shareRefused;
      case 'projectArchived':
        return m.reports.errors.projectArchived;
      case 'changedElsewhere':
      case 'CONFLICT':
        return m.reports.errors.changedElsewhere;
      case 'alreadyAnswered':
        return w.alreadyAnswered;
      case 'unknownItem':
        return w.unknownItem;
      default:
        return undefined;
    }
  };
}
