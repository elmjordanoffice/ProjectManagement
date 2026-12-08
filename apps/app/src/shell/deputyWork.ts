/**
 * What the Deputy panel lists (UX-16): Deputy's work that waits for this person, or that Deputy is
 * still doing, each with its state, a reason in two short sentences and a link. Second-opinion
 * points still open, the difficult topic for the next meeting brief, the first client email not
 * yet marked as sent, and the person's own progress drafts to confirm. Composed from what the
 * server already lets the person read, so nothing is shown that they could not open.
 */
import type { Href } from 'expo-router';
import type { PlanKind } from '@almodeer/domain';
import { interpolate, pluralise, type Locale, type Messages } from '@almodeer/i18n';
import { briefWho } from '../commitments/briefWords';
import type { BriefListItem, Draft } from '../commitments/data';
import { day } from '../plan/format';
import type { KickoffState, PlanList } from '../plans/data';
import { isRunning } from '../plans/status';

export interface DeputyItem {
  key: string;
  state: 'ready' | 'working';
  title: string;
  why: string;
  action: { label: string; target: { href: Href } | { task: string } };
  /** The plan or task it belongs to, so the panel can narrow to the page that is open. */
  scope: { plan?: PlanKind; task?: string };
}

export interface DeputySources {
  plans?: PlanList;
  briefs?: readonly BriefListItem[];
  kickoff?: KickoffState;
  drafts?: readonly Draft[];
  /** A task's name, from the commitments the person reads. */
  taskName: (taskId: string) => string | undefined;
}

export function deputyItems(m: Messages, locale: Locale, s: DeputySources): DeputyItem[] {
  const d = m.deputy;
  const items: DeputyItem[] = [];

  const plans = s.plans?.visible && s.plans.canManage ? s.plans.plans : [];
  for (const p of plans) {
    if (p.current?.status !== 'draft' || !p.review) continue;
    const plan = m.planKindsInSentence[p.kind];
    const title = interpolate(d.reviewTitle, { plan });
    if (isRunning(p.review.status)) {
      items.push({ key: `review-${p.kind}`, state: 'working', title, why: interpolate(d.reviewWorkingWhy, { plan }), action: { label: d.openPlan, target: { href: `/plan/plans/${p.kind}` } }, scope: { plan: p.kind } });
    } else if (p.review.open > 0) {
      items.push({
        key: `review-${p.kind}`,
        state: 'ready',
        title,
        why: pluralise(locale, d.reviewWhy, p.review.open, { plan }),
        action: { label: d.answerPoints, target: { href: `/plan/plans/${p.kind}?focus=second-opinion` } },
        scope: { plan: p.kind },
      });
    }
  }

  // The next meeting whose difficult topic Deputy chose or is choosing. A topic chosen by rule is not Deputy's.
  const brief = (s.briefs ?? []).find((b) => !b.past && b.topic !== null);
  if (brief) {
    const date = day(locale, brief.meetsOn);
    items.push({
      key: `brief-${brief.id}`,
      state: brief.topic === 'working' ? 'working' : 'ready',
      title: interpolate(d.topicTitle, { who: briefWho(locale, m, { title: brief.title, with: brief.with, partyName: brief.partyName }) }),
      why: interpolate(brief.topic === 'working' ? d.topicWorkingWhy : d.topicWhy, { date }),
      action: { label: d.openBrief, target: { href: `/today/brief/${brief.id}` } },
      scope: {},
    });
  }

  // Only the client email is marked as sent; the deck outline is a draft to use as it is.
  const email = s.kickoff?.visible ? s.kickoff.drafts.find((x) => x.kind === 'client_email') : undefined;
  if (email && (isRunning(email.run?.status) || (email.draft && !email.draft.sentAt))) {
    const working = isRunning(email.run?.status);
    items.push({
      key: 'client-email',
      state: working ? 'working' : 'ready',
      title: d.emailTitle,
      why: working ? d.emailWorkingWhy : d.emailWhy,
      action: { label: d.openDrafts, target: { href: '/plan/plans/kickoff' } },
      scope: {},
    });
  }

  for (const draft of s.drafts ?? []) {
    const task = s.taskName(draft.taskId);
    if (!task) continue;
    items.push({
      key: `progress-${draft.taskId}`,
      state: draft.state,
      title: interpolate(d.progressTitle, { task }),
      why: draft.state === 'working' ? d.progressWorkingWhy : d.progressWhy,
      action: { label: d.openTask, target: { task: draft.taskId } },
      scope: { task: draft.taskId },
    });
  }
  return items;
}

/** What waits for the person: the count on the Deputy button, shown only when it is above zero. */
export const waitingCount = (items: readonly DeputyItem[]) => items.filter((i) => i.state === 'ready').length;

/** On a plan's page or with a task open, the items for it; the rest are a tap away. */
export function narrowTo(items: readonly DeputyItem[], focus: { plan?: PlanKind; task?: string } | null): { here: DeputyItem[]; elsewhere: DeputyItem[] } {
  if (!focus || (!focus.plan && !focus.task)) return { here: [...items], elsewhere: [] };
  const here = items.filter((i) => (focus.plan && i.scope.plan === focus.plan) || (focus.task && i.scope.task === focus.task));
  if (here.length === 0) return { here: [...items], elsewhere: [] };
  return { here, elsewhere: items.filter((i) => !here.includes(i)) };
}
