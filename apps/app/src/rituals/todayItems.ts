/**
 * The Scrum moments' cards as items of the Today ring (docs/delivery-and-agile.md section 11.2): each
 * counts as one item while it applies, keyed by its kind and its sprint, so the ring counts it handled
 * once the stand-up is answered or the record is kept.
 */
import { sprintCardText, type Locale, type Messages } from '@almodeer/i18n';
import type { SprintCard } from '@almodeer/domain';
import type { TodayItem } from '../overview/answers';

/** Where the person's own stand-up card sits on Today, so an item can bring it into view. */
export const STANDUP_ID = 'your-standup';

/** Today with the items that wait for the product owner's answer open over it: a client's product owner reads no sprint. */
export const ACCEPT_HREF = '/today?accept=open';

/** Where each card opens: the records on Run → Sprint, or the items to accept on Today. The stand-up is answered on Today itself. */
function hrefOf(card: Exclude<SprintCard, { kind: 'standup' }>): string {
  switch (card.kind) {
    case 'standup_summary':
      return '/run/sprint?view=standup';
    case 'review_and_retrospective':
      return `/run/sprint/${card.number}/review`;
    case 'items_to_accept':
      return ACCEPT_HREF;
    case 'plan_sprint':
    case 'close_sprint':
      return '/run/sprint';
  }
}

export function sprintCardItems(locale: Locale, cards: readonly SprintCard[], sprint: number | null): TodayItem[] {
  return cards.map((card) => ({
    key: `sprint:${card.kind}:${'number' in card ? card.number : (sprint ?? '')}`,
    label: sprintCardText(locale, card),
    target: card.kind === 'standup' ? { seek: STANDUP_ID } : { href: hrefOf(card) },
  }));
}

/** The button that opens a moment's item where Today's Next step names it: the stand-up, its records, the items to accept, or the sprint. */
export function momentButton(m: Messages, key: string): string {
  const kind = key.split(':')[1] as SprintCard['kind'];
  const w = m.rituals.today;
  if (kind === 'standup' || kind === 'standup_summary') return w.openStandup;
  if (kind === 'review_and_retrospective') return w.openReview;
  if (kind === 'items_to_accept') return w.accept;
  return w.openSprint;
}
