import { formatPercent, interpolate, type Locale, type Messages } from '@almodeer/i18n';
import { names } from '../plan/format';
import type { ItemDetails } from './briefText';
import { owedBySide } from './briefWords';
import type { Brief, BriefItem } from './data';
import { commitmentDates, estimateStatus, reasonText } from './estimate';

/** The two sides of the contract by name, as the brief gives them. */
type Sides = Brief['sides'];

/** An item's lines and status as words, for printing and copying a meeting's brief. */
export function itemDetails(locale: Locale, m: Messages, item: BriefItem, sides: Sides, today: string): ItemDetails {
  if (item.source === 'commitment') {
    const dates = commitmentDates(locale, m, item, today).flatMap((part) => (!part ? [] : [typeof part === 'string' ? part : part.text]));
    // The brief already carries the owners' names, so they read as themselves.
    const reason = reasonText(locale, { ...item, owners: [] }, (name) => name);
    return {
      lines: [[names(locale, item.owners), ...dates, interpolate(m.commitments.percentDone, { percent: formatPercent(locale, item.percentComplete / 100) })].filter((part) => part !== ''), ...(reason ? [[reason]] : [])],
      status: item.confidence || item.expectedOn ? estimateStatus(locale, m, item).label : null,
    };
  }
  if (item.source === 'obligation') {
    return {
      lines: [[interpolate(m.brief.owedBy, { side: owedBySide(locale, m, item.owedBy, sides) })], ...(item.dueRule ? [[interpolate(m.brief.dueRule, { rule: item.dueRule })]] : [])],
      status: item.clause ? interpolate(m.brief.clause, { clause: item.clause }) : null,
    };
  }
  return { lines: [], status: `${m.findings.kinds[item.kind]} · ${m.findings.severity[item.severity]}` };
}
