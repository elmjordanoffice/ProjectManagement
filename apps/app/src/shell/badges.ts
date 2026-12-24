/**
 * The numbers on a space's own home, beside its pages. Each counts only what needs the person's action (docs/design-system.md,
 * "Navigation"): the at-risk commitments the person owns on Commitments, facts waiting for review on Documents, invitations to
 * this project waiting to be accepted on Team, client requests to check on Scope and quality, and decisions waiting for the
 * person in Run → Decisions. A page with nothing waiting has no badge, so a badge is never a fixed number people learn to
 * ignore. The number on Today stands in the frame, and is `useNeeds` (useFrameFacts.ts).
 */
import { useQuery } from '@tanstack/react-query';
import { asksItsOwner, todayCounts } from '@almodeer/domain';
import { pluralise } from '@almodeer/i18n';
import { useTRPC } from '../lib/trpc';
import { useCommitments, usePartyCommitments } from '../commitments/data';
import { ownAtRisk } from '../commitments/party';
import { useMoneySources } from '../money/counts';
import { useProject, useReadingState } from '../screens/hooks';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import type { Section } from './navOrder';

export interface NavBadge {
  count: number;
  /** What the count means, read out with the page's name. */
  label: string;
}

export function usePageBadges(): Partial<Record<Section, NavBadge>> {
  const t = useTheme();
  const trpc = useTRPC();
  const { project, projectRole } = useSession();
  const projectId = project?.id ?? '';
  const guest = projectRole === 'client_rep' || projectRole === 'vendor_rep';
  const details = useProject();
  const reading = useReadingState();
  const pm = projectRole === 'manager';
  const { sources } = useMoneySources();
  const commitments = useCommitments();
  const party = usePartyCommitments(guest);
  const canInvite = details.data?.can.invite ?? false;
  const invitations = useQuery(trpc.invitations.list.queryOptions({ projectId }, { enabled: !!project && canInvite }));

  const badges: Partial<Record<Section, NavBadge>> = {};
  const set = (section: Section, count: number, label: string) => {
    if (count > 0) badges[section] = { count, label };
  };

  const facts = reading.data?.canManage ? (reading.data.counts?.proposed ?? 0) : 0;
  set('documents', facts, pluralise(t.locale, t.m.today.facts, facts));

  const me = commitments.data?.myPersonId;
  const mineAtRisk = guest
    ? (party.data?.commitments ?? []).filter((c) => ownAtRisk(c, party.data?.myPersonId ?? null, party.data?.today ?? '')).length
    : (commitments.data?.commitments ?? []).filter((c) => asksItsOwner(c) && !!me && c.owners.some((o) => o.personId === me)).length;
  set('commitments', mineAtRisk, pluralise(t.locale, t.m.nav.badges.atRisk, mineAtRisk));

  // Client requests to check on Scope and quality; decisions to make (the project manager's) and to look back on in Run.
  const manages = pm || projectRole === 'co_manager';
  const money = todayCounts({ manages, pm, reading: null, plans: null, commitments: null, dates: null, outgoing: null, deliveries: null, drafting: null, prompts: 0, ...sources })?.money;
  if (money) {
    set('scope', money.requestsToCheck, pluralise(t.locale, t.m.money.nav.badges.requests, money.requestsToCheck));
    const waiting = (pm ? money.toDecide : 0) + money.toLookBack;
    set('runDecisions', waiting, pluralise(t.locale, t.m.money.nav.badges.decisions, waiting));
  }

  const invited = canInvite ? (invitations.data?.length ?? 0) : 0;
  set('team', invited, pluralise(t.locale, t.m.nav.badges.invitations, invited));
  return badges;
}
