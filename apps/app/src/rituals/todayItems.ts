/**
 * The Scrum moments' cards as items of the Today ring (docs/delivery-and-agile.md section 11.2): each
 * counts as one item while it applies, keyed by its kind and its sprint, so the ring counts it handled
 * once the stand-up is answered or the record is kept.
 */
import { sprintCardText, type Locale } from '@almodeer/i18n';
import type { SprintCard } from '@almodeer/domain';
import type { TodayItem } from '../overview/answers';

/** Where each card opens: the stand-up on Today itself, the records on Run → Sprint. */
function hrefOf(card: SprintCard): string {
  switch (card.kind) {
    case 'standup':
      return '/today';
    case 'standup_summary':
      return '/run/sprint?view=standup';
    case 'review_and_retrospective':
      return `/run/sprint/${card.number}/review`;
    case 'plan_sprint':
    case 'close_sprint':
    case 'items_to_accept':
      return '/run/sprint';
  }
}

export function sprintCardItems(locale: Locale, cards: readonly SprintCard[], sprint: number | null): TodayItem[] {
  return cards.map((card) => ({
    key: `sprint:${card.kind}:${'number' in card ? card.number : (sprint ?? '')}`,
    label: sprintCardText(locale, card),
    target: { href: hrefOf(card) },
  }));
}
