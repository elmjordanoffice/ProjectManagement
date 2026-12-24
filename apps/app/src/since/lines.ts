/**
 * What the app works out for "Since you last looked" (docs/reports-and-sponsor.md section 13) from
 * the lines the server composed: where each line opens, how many show before "Show more", the words
 * of a line and the muted line beneath it, and the line under a visual's title saying what moved
 * (docs/design-system.md section 14.5). The server decides what is listed; nothing here adds to it.
 */
import { SINCE_FIRST_SHOWN, type ProjectRole } from '@almodeer/domain';
import { messages, movedText, overdueSinceText, sinceDetail, sinceLineText, type Locale } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { dayAndTime } from '../plan/format';
import { PAGE_HREF } from '../shell/navOrder';

export type SinceView = AppRouterOutputs['since']['list'];
export type SinceLineView = SinceView['lines'][number];
export type SinceTargetView = SinceLineView['opens'];

/** Where a line takes the reader: a task's sheet, in place; a part of Today brought into view; or a page. */
export type SinceOpen = { task: string } | { href: string };

/** Those who read the Schedule open a task's sheet; a client or vendor representative opens their commitments. */
const READS_PLAN: readonly (ProjectRole | null)[] = ['manager', 'co_manager', 'team', 'sponsor'];

/** Where each kind of line opens for a reader in this role. */
export function sinceOpen(target: SinceTargetView, role: ProjectRole | null): SinceOpen {
  if ('task' in target) return READS_PLAN.includes(role) ? { task: target.task } : { href: '/run/commitments' };
  // The sponsor reads the status and the budget's totals on their own home, which takes the place of their Today; everyone else reads the status on Report's home.
  if ('status' in target) return { href: role === 'sponsor' ? PAGE_HREF.sponsorHome : '/report' };
  if ('entry' in target) return { href: `/plan/risks?entry=${target.entry}` };
  if ('decision' in target) return { href: `/run/decisions/${target.decision}` };
  if ('report' in target) return { href: `/report/reports/${target.report}` };
  if ('document' in target) return { href: `/plan/documents/outgoing/${target.document}` };
  if ('budget' in target) return { href: role === 'sponsor' ? PAGE_HREF.sponsorHome : PAGE_HREF.budget };
  if ('schedule' in target) return { href: PAGE_HREF.schedule };
  // Work in sprints: a sprint's page, the backlog or its releases, a client request, the stand-up.
  if ('sprint' in target) return { href: `/run/sprint/${target.sprint}` };
  if ('backlog' in target) return { href: target.backlog === 'releases' ? '/plan/backlog?view=releases' : '/plan/backlog' };
  if ('change' in target) return { href: `/plan/scope/changes/${target.change}` };
  if ('standup' in target) return { href: '/run/sprint?view=standup' };
  // Phase 5b: a benefit's verdict opens the benefit's page.
  if ('benefit' in target) return { href: `/plan/scope/benefits/${target.benefit}` };
  // Phase 5's join: a closure pack answered, or shared with the reader, opens the pack.
  if ('pack' in target) return { href: `/report/stages/closure/${target.pack}` };
  // A delivery that waits for the client's answer leads their Today.
  return { href: PAGE_HREF.today };
}

/** The lines shown: the newest ten, until the reader asks for the rest. */
export function shownLines<L>(lines: readonly L[], all: boolean): { shown: L[]; more: boolean } {
  if (all || lines.length <= SINCE_FIRST_SHOWN) return { shown: [...lines], more: false };
  return { shown: lines.slice(0, SINCE_FIRST_SHOWN), more: true };
}

/** A line's words, and beneath them who made the change and when, or for an item overdue the day it became so; the reader's own that waits says that it waits. */
export function lineWords(locale: Locale, line: SinceLineView): { text: string; detail: string } {
  const since = line.waits ? messages(locale).riskReasons.held_up : line.overdueOn ? overdueSinceText(locale, line.overdueOn) : null;
  return { text: sinceLineText(locale, line), detail: since ?? sinceDetail(locale, line.who, dayAndTime(locale, line.day, line.at)) };
}

/**
 * The line under a visual's title on Plan's or Run's home: how many of the lines its space lists
 * moved since the reader last looked there, and on what day. None on a first visit, or with nothing
 * listed: the visual is drawn in place, with no line.
 */
export function movedLine(locale: Locale, space: 'plan' | 'run', view: SinceView | undefined): string | null {
  if (!view || view.firstVisit || view.lines.length === 0) return null;
  return movedText(locale, space, view.lines.length + view.earlier, view.lastLookDay);
}

/** The lines left once the ones just opened are taken out, while the server catches up. */
export function withoutOpened<L extends { id: string }>(lines: readonly L[], opened: ReadonlySet<string>): L[] {
  return lines.filter((l) => !opened.has(l.id));
}
