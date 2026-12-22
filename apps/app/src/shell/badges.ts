/**
 * Badges in the navigation count only what needs the person's action (docs/design-system.md,
 * "Navigation"): on Today the things that need the person today, the same list and count as Today's
 * sentence and ring (useTodayItems), or across every project while Today is scoped to All my projects, and on an archived project, whose Today holds only the benefit
 * values due to the person, those (docs/closure-and-portfolio.md section 5.8); the at-risk commitments the person owns on Commitments, facts
 * waiting for review on Documents, invitations to this project waiting to be accepted on Team, client
 * requests to check on Scope and quality, and decisions waiting for the person in Run → Decisions.
 * A page with nothing waiting has no badge, so a badge is never a fixed number people learn to ignore.
 */
import { useQuery } from '@tanstack/react-query';
import { isLateOrAtRisk } from '@almodeer/domain';
import { pluralise } from '@almodeer/i18n';
import { useTRPC } from '../lib/trpc';
import { useCommitments, usePartyCommitments } from '../commitments/data';
import { promptsState, useDecisionRows } from '../commitments/Today';
import { ownAtRisk } from '../commitments/party';
import { useTodayItems } from '../overview/useToday';
import { useProject, useReadingState } from '../screens/hooks';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { useBenefitsDue } from '../benefits/data';
import type { Section } from './navOrder';
import { useAllNeeds } from '../today/data';

export interface NavBadge {
  count: number;
  /** What the count means, read out with the page's name. */
  label: string;
  /** Today's count is what needs the person today, so it stands out; the others are quiet. */
  strong: boolean;
}

export function useNavBadges(): Partial<Record<Section, NavBadge>> {
  const t = useTheme();
  const trpc = useTRPC();
  const { project, projectRole, held, todayScope } = useSession();
  const projectId = project?.id ?? '';
  const guest = projectRole === 'client_rep' || projectRole === 'vendor_rep';
  const details = useProject();
  const reading = useReadingState();
  const pm = projectRole === 'manager';
  const prompts = useQuery(trpc.people.prompts.queryOptions({ projectId }, { enabled: !!project && pm }));
  const decisions = useDecisionRows(promptsState(pm, prompts));
  const today = useTodayItems(decisions);
  const commitments = useCommitments();
  const party = usePartyCommitments(guest);
  const canInvite = details.data?.can.invite ?? false;
  const invitations = useQuery(trpc.invitations.list.queryOptions({ projectId }, { enabled: !!project && canInvite }));

  const badges: Partial<Record<Section, NavBadge>> = {};
  const set = (section: Section, count: number, label: string, strong = false) => {
    if (count > 0) badges[section] = { count, label, strong };
  };

  const archived = !!project?.archivedOn;
  const due = useBenefitsDue(archived ? projectId : null);
  // While Today is scoped to All my projects, its badge counts what needs the person on every one of them (docs/one-today.md section 5.4).
  const acrossAll = held.offered && !held.sponsorOnly && todayScope === 'all';
  const across = useAllNeeds(acrossAll);
  const needs = acrossAll ? (across ?? 0) : archived ? (due.data?.lines.length ?? 0) : (today.items?.length ?? 0);
  set('today', needs, pluralise(t.locale, t.m.nav.badges.today, needs), true);
  const facts = reading.data?.canManage ? (reading.data.counts?.proposed ?? 0) : 0;
  set('documents', facts, pluralise(t.locale, t.m.today.facts, facts));

  const me = commitments.data?.myPersonId;
  const mineAtRisk = guest
    ? (party.data?.commitments ?? []).filter((c) => ownAtRisk(c, party.data?.myPersonId ?? null, party.data?.today ?? '')).length
    : (commitments.data?.commitments ?? []).filter((c) => isLateOrAtRisk(c) && !!me && c.owners.some((o) => o.personId === me)).length;
  set('commitments', mineAtRisk, pluralise(t.locale, t.m.nav.badges.atRisk, mineAtRisk));

  // Client requests to check on Scope and quality; decisions to make (the project manager's) and to look back on in Run.
  const money = decisions.counts?.money;
  if (money) {
    set('scope', money.requestsToCheck, pluralise(t.locale, t.m.money.nav.badges.requests, money.requestsToCheck));
    const waiting = (pm ? money.toDecide : 0) + money.toLookBack;
    set('runDecisions', waiting, pluralise(t.locale, t.m.money.nav.badges.decisions, waiting));
  }

  const invited = canInvite ? (invitations.data?.length ?? 0) : 0;
  set('team', invited, pluralise(t.locale, t.m.nav.badges.invitations, invited));
  return badges;
}
