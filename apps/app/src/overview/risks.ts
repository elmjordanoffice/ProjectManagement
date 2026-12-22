/**
 * What the managers' "Risks and issues" on Today reads from the live register
 * (docs/spaces-and-registers.md section 4; UX-51, step 2): the confirmed risks still open, in the
 * register's own order, the three that most need attention by the register's one fixed rule
 * (section 6.2), and the issue log's open issues. The server returns confirmed entries only, as the
 * register's row-level rules let the reader read them, so a draft never reaches here; every count is
 * code's.
 */
import { logSentence, pluralise, type Locale, type Messages } from '@almodeer/i18n';
import { logCounts, risksInOrder } from '../registers/compute';
import type { Entry } from '../registers/data';

export interface TodayRisks {
  /** Every open risk, those that need attention first. */
  open: Entry[];
  /** The open risks that need attention, in the same order. */
  attention: Entry[];
  /** The first three of those, as the card lists them. */
  top: Entry[];
  issues: { open: number; late: number };
}

export function todayRisks(entries: readonly Entry[], count = 3): TodayRisks {
  const open = risksInOrder(entries.filter((e) => e.kind === 'risk' && e.open));
  const attention = open.filter((e) => e.needsAttention === true);
  const issues = logCounts(entries, 'issue');
  return { open, attention, top: attention.slice(0, count), issues: { open: issues.open, late: issues.late } };
}

/** One line of the card's issues, and whether it opens a list that holds something. */
export interface IssueLine {
  text: string;
  open: boolean;
}

/**
 * The card's two lines on issues, each naming the list it read: the issue log, and the contract's
 * own open issues from the reading, which are left out until they are read or for someone who does
 * not read them. Neither list speaks for the other.
 */
export function issueLines(m: Messages, locale: Locale, c: { log: TodayRisks['issues']; contract: number | undefined }): { log: IssueLine; contract: IssueLine | null } {
  const w = { m, locale };
  return {
    log:
      c.log.open > 0
        ? { text: logSentence(w, 'issues', { total: c.log.open, open: c.log.open, late: c.log.late }), open: true }
        : { text: m.registerPages.raid.issuesNone, open: false },
    contract:
      c.contract === undefined
        ? null
        : c.contract > 0
          ? { text: pluralise(locale, m.today.issuesOpen, c.contract), open: true }
          : { text: m.today.issuesNone, open: false },
  };
}
