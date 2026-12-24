/**
 * What the Deputy panel lists (UX-16): Deputy's work that waits for this person, or that Deputy is
 * still doing, each with its state, a reason in two short sentences and a link. Second-opinion
 * points still open, the difficult topic for the next meeting brief, the first client email not
 * yet marked as sent, the person's own progress drafts to confirm, and for the managers the drafts of
 * the other registers, each opening where they are confirmed, and the changes proposed to them
 * (docs/spaces-and-registers.md section 15). The drafts of entries, a risk or an issue, aren't listed
 * here but one by one in the panel, which reads them once it is open; here they are only counted.
 * Composed from what the server already lets the person read, so nothing is shown that they could not
 * open.
 */
import type { Href } from 'expo-router';
import { PLAN_KINDS, type PlanKind } from '@almodeer/domain';
import { interpolate, pluralise, type Locale, type Messages } from '@almodeer/i18n';
import { briefWho } from '../commitments/briefWords';
import type { BriefListItem, Draft } from '../commitments/data';
import { day } from '../plan/format';
import type { KickoffState, PlanList } from '../plans/data';
import { isRunning } from '../plans/status';
import { ALL_DRAFTS_HREF, DRAFT_HREF, DRAFT_PLACES, ENTRY_PLACE, type DraftPlace } from '../registers/registerHref';

/** What waits in the registers for the managers, from the drafting state: drafts by kind, proposed changes, and whether Deputy is drafting. */
export interface RegistersWaiting {
  drafts: Record<DraftPlace, number>;
  proposals: number;
  running: boolean;
}

export interface DeputyItem {
  key: string;
  state: 'ready' | 'working';
  title: string;
  why: string;
  /** Where it is reviewed. */
  target: { href: Href } | { task: string };
  /** The plan or task it belongs to, so the panel can narrow to the page that is open. */
  scope: { plan?: PlanKind; task?: string };
}

export interface DeputySources {
  plans?: PlanList;
  briefs?: readonly BriefListItem[];
  kickoff?: KickoffState;
  drafts?: readonly Draft[];
  /** The registers' drafts and proposed changes, for the managers only. */
  registers?: RegistersWaiting;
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
      items.push({ key: `review-${p.kind}`, state: 'working', title, why: interpolate(d.reviewWorkingWhy, { plan }), target: { href: `/plan/plans/${p.kind}` }, scope: { plan: p.kind } });
    } else if (p.review.open > 0) {
      items.push({
        key: `review-${p.kind}`,
        state: 'ready',
        title,
        why: pluralise(locale, d.reviewWhy, p.review.open, { plan }),
        target: { href: `/plan/plans/${p.kind}?focus=second-opinion` },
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
      target: { href: `/today/brief/${brief.id}` },
      scope: {},
    });
  }

  // Only the client email is marked as sent; the deck outline is a draft to use as it is.
  const email = s.kickoff?.visible ? s.kickoff.drafts.find((x) => x.kind === 'client_email') : undefined;
  if (email && (isRunning(email.run?.status) || (email.draft && !email.draft.sentOn))) {
    const working = isRunning(email.run?.status);
    items.push({
      key: 'client-email',
      state: working ? 'working' : 'ready',
      title: d.emailTitle,
      why: working ? d.emailWorkingWhy : d.emailWhy,
      target: { href: '/plan/plans/kickoff' },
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
      target: { task: draft.taskId },
      scope: { task: draft.taskId },
    });
  }

  // The registers: Deputy drafting, the drafts of each register that holds no entries, then the proposed changes, listed with the drafts on Plan's home.
  const registers = s.registers;
  if (registers) {
    if (registers.running) {
      items.push({ key: 'registers-drafting', state: 'working', title: d.registersTitle, why: d.registersWorkingWhy, target: { href: ALL_DRAFTS_HREF as Href }, scope: {} });
    }
    for (const place of DRAFT_PLACES) {
      const count = registers.drafts[place];
      if (count === 0 || place in ENTRY_PLACE) continue;
      items.push({
        key: `register-${place}`,
        state: 'ready',
        title: m.drafting.kinds[place],
        why: pluralise(locale, d.registerDraftsWhy, count),
        target: { href: DRAFT_HREF[place] as Href },
        scope: {},
      });
    }
    if (registers.proposals > 0) {
      items.push({
        key: 'register-proposals',
        state: 'ready',
        title: pluralise(locale, m.drafting.proposals, registers.proposals),
        why: d.registerProposalsWhy,
        target: { href: ALL_DRAFTS_HREF as Href },
        scope: {},
      });
    }
  }
  return items;
}

/** The plan whose page is open, from its path under Plan → Charter and plans, such as /plan/plans/risks. */
export function planOnPage(pathname: string): PlanKind | undefined {
  const kind = /^\/plan\/plans\/([a-z]+)/.exec(pathname)?.[1];
  return PLAN_KINDS.find((k) => k === kind);
}

/** How many drafts of entries wait for the managers: the panel lists each of them. */
export const entryDrafts = (drafts: RegistersWaiting['drafts'] | undefined): number => (drafts ? DRAFT_PLACES.filter((place) => place in ENTRY_PLACE).reduce((n, place) => n + drafts[place], 0) : 0);

/** What waits for the person: the count on the Deputy button, shown only when it is above zero, and beside "Drafted for you". */
export const waitingCount = (items: readonly DeputyItem[], entries = 0) => items.filter((i) => i.state === 'ready').length + entries;

/** On a plan's page or with a task open, the items for it (`onPage`), then the rest. */
export function narrowTo(items: readonly DeputyItem[], focus: { plan?: PlanKind; task?: string } | null): { onPage: boolean; here: DeputyItem[]; elsewhere: DeputyItem[] } {
  if (!focus || (!focus.plan && !focus.task)) return { onPage: false, here: [...items], elsewhere: [] };
  const here = items.filter((i) => (focus.plan && i.scope.plan === focus.plan) || (focus.task && i.scope.task === focus.task));
  if (here.length === 0) return { onPage: false, here: [...items], elsewhere: [] };
  return { onPage: true, here, elsewhere: items.filter((i) => !here.includes(i)) };
}
