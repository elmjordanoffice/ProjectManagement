/**
 * Where each of Today's sprint cards leads (docs/delivery-and-agile.md section 11.2), and who took part
 * in a review, kept apart from the screens so they can be tested on their own. A sprint's name is
 * sprints/words.ts's sprintLabel.
 */
import type { Locale, Messages } from '@almodeer/i18n';
import type { SprintCard } from '@almodeer/domain';
import { isolate, joinList } from '../plan/format';

/**
 * Who took part, joined the language's way («A، B و C», "A, B and C"), each name kept whole on one line
 * in either language and set apart where its script runs against the page (design system section 11).
 */
export function tookPartText(locale: Locale, list: readonly string[]): string {
  return joinList(locale, list.map((name) => isolate(locale, name.trim().replace(/ +/g, '\u00a0'))));
}

/** Where a card's buttons go, and their words; the stand-up card is the person's own form, and items to accept open a sheet. */
export function sprintCardAction(m: Messages, card: SprintCard): { label: string; href: string }[] {
  switch (card.kind) {
    case 'standup':
    case 'items_to_accept':
      return [];
    case 'standup_summary':
      return [{ label: m.rituals.today.openStandup, href: '/run/sprint?view=standup' }];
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
