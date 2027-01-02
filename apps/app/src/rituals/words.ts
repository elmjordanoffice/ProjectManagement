/** Where each of Today's sprint cards leads (docs/delivery-and-agile.md section 11.2), kept apart from the screens so it can be tested on its own. */
import type { Messages } from '@almodeer/i18n';
import type { SprintCard } from '@almodeer/domain';

/** Where a card's buttons go, and their words; the stand-up card is the person's own form, and items to accept open a sheet. */
export function sprintCardAction(m: Messages, card: SprintCard): { label: string; href: string }[] {
  switch (card.kind) {
    case 'standup':
    case 'items_to_accept':
      return [];
    case 'standup_summary':
      return [{ label: m.rituals.today.openStandup, href: '/run/sprint?view=standup' }];
    case 'start_sprint':
      return [{ label: m.rituals.today.openSprint, href: '/run/sprint/next' }];
    case 'plan_sprint':
    case 'close_sprint':
      return [{ label: m.rituals.today.openSprint, href: '/run/sprint' }];
    case 'review_and_retrospective':
      return [
        { label: m.rituals.today.openReview, href: `/run/sprint/${card.number}/review` },
        { label: m.rituals.today.openRetrospective, href: `/run/sprint/${card.number}/retrospective` },
      ];
  }
}
