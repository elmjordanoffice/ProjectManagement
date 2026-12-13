/**
 * The ceremonies' small pieces of wording and wayfinding, kept apart from the screens so they can be
 * tested on their own: a sprint's name as a reader reads it, and where each of Today's sprint cards
 * leads (docs/delivery-and-agile.md section 11.2).
 */
import { isolate, sprintName, type Locale, type Messages } from '@almodeer/i18n';
import type { SprintCard } from '@almodeer/domain';

/** A sprint by its own name, isolated in Arabic, or "Sprint {n}" in the reader's language. */
export function sprintLabel(locale: Locale, sprint: { number: number; name: string | null }): string {
  if (!sprint.name) return sprintName(locale, sprint.number);
  return locale === 'ar' ? isolate(sprint.name) : sprint.name;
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
