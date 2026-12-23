/**
 * What readiness leads to (UX-25): the page that clears each item not ready yet, and whether the
 * current stage is ready for the project to move on. Shared by Stages, the Overview's stage tile
 * and the Next step, so the three always agree.
 */
import type { Href } from 'expo-router';
import { STAGES, type ReadinessItem, type Stage } from '@almodeer/domain';
import { interpolate, type Messages } from '@almodeer/i18n';

/** Where an item that is not ready yet is cleared, with the words for the link. Null when only the project manager's mark clears it. */
export function clearLink(m: Messages, item: ReadinessItem): { href: Href; label: string } | null {
  if (item.status !== 'missing') return null;
  const words = m.stagesPage.clear;
  if (item.plan) return { href: `/plan/plans/${item.plan}`, label: interpolate(words.plan, { plan: m.planKindsInSentence[item.plan] }) };
  switch (item.reason) {
    case 'reading_not_done':
      return { href: '/plan/documents', label: words.documents };
    case 'facts_waiting':
      return { href: '/plan/documents/review', label: words.facts };
    case 'issues_open':
      return { href: '/plan/documents/review?tab=issues', label: words.issues };
    case 'sponsor_missing':
      return { href: '/plan/team', label: words.team };
    case 'rehearsal_not_held':
      return { href: '/plan/rehearsal', label: words.rehearsal };
    default:
      return null;
  }
}

/**
 * The stage the project can move to now: every item of the current stage is ready or does not
 * apply, and a stage follows it. Null otherwise, including while the list is unknown.
 */
export function readyToMove(lists: readonly { stage: string; items: readonly ReadinessItem[] }[] | undefined, current: Stage): Stage | null {
  const next = STAGES[STAGES.indexOf(current) + 1];
  const items = lists?.find((l) => l.stage === current)?.items ?? [];
  if (!next || items.length === 0) return null;
  return items.every((i) => i.status !== 'missing') ? next : null;
}
