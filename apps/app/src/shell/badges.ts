/**
 * Badges in the navigation count only what needs the person's action (docs/design-system.md,
 * "Navigation"): what waits for the manager's decision on the Overview, the at-risk commitments the
 * person owns on Commitments, facts waiting for review on Documents, and invitations to this
 * project waiting to be accepted on Team. A page with nothing waiting has no badge, so a badge is
 * never a fixed number people learn to ignore.
 */
import { useQuery } from '@tanstack/react-query';
import { isAtRisk, runsProject } from '@almodeer/domain';
import { pluralise } from '@almodeer/i18n';
import { useTRPC } from '../lib/trpc';
import { useCommitments, usePartyCommitments } from '../commitments/data';
import { decisionRows } from '../commitments/decisions';
import { useContractDecisions } from '../living/data';
import { ownAtRisk } from '../commitments/party';
import { useProject } from '../screens/hooks';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import type { Section } from './navOrder';

export interface NavBadge {
  count: number;
  /** What the count means, read out with the page's name. */
  label: string;
  /** The Overview's count asks for a decision, so it stands out; the others are quiet. */
  strong: boolean;
}

export function useNavBadges(): Partial<Record<Section, NavBadge>> {
  const t = useTheme();
  const trpc = useTRPC();
  const { project, projectRole } = useSession();
  const projectId = project?.id ?? '';
  const manages = runsProject(projectRole);
  const guest = projectRole === 'client_rep' || projectRole === 'vendor_rep';
  const details = useProject();
  const reading = useQuery(trpc.reading.state.queryOptions({ projectId }, { enabled: !!project && manages }));
  const plans = useQuery(trpc.plans.list.queryOptions({ projectId }, { enabled: !!project && manages }));
  const prompts = useQuery(trpc.people.prompts.queryOptions({ projectId }, { enabled: !!project && projectRole === 'manager' }));
  const commitments = useCommitments();
  const party = usePartyCommitments(guest);
  const canInvite = details.data?.can.invite ?? false;
  const invitations = useQuery(trpc.invitations.list.queryOptions({ projectId }, { enabled: !!project && canInvite }));
  const contract = useContractDecisions(projectRole === 'manager');

  const badges: Partial<Record<Section, NavBadge>> = {};
  const set = (section: Section, count: number, label: string, strong = false) => {
    if (count > 0) badges[section] = { count, label, strong };
  };

  if (manages) {
    const promptCount = prompts.data?.visible ? prompts.data.prompts.length : 0;
    const rows = decisionRows(t.m, t.locale, { counts: reading.data?.counts, plans: plans.data, data: commitments.data, promptCount, pm: projectRole === 'manager', contract: contract.counts });
    const waiting = rows.reduce((n, r) => n + r.count, 0);
    set('overview', waiting, pluralise(t.locale, t.m.nav.badges.decisions, waiting), true);
  }
  const facts = reading.data?.canManage ? (reading.data.counts?.proposed ?? 0) : 0;
  set('documents', facts, pluralise(t.locale, t.m.today.facts, facts));

  const me = commitments.data?.myPersonId;
  const mineAtRisk = guest
    ? (party.data?.commitments ?? []).filter((c) => ownAtRisk(c, party.data?.myPersonId ?? null)).length
    : (commitments.data?.commitments ?? []).filter((c) => isAtRisk(c) && !!me && c.owners.some((o) => o.personId === me)).length;
  set('commitments', mineAtRisk, pluralise(t.locale, t.m.nav.badges.atRisk, mineAtRisk));

  const invited = canInvite ? (invitations.data?.length ?? 0) : 0;
  set('team', invited, pluralise(t.locale, t.m.nav.badges.invitations, invited));
  return badges;
}
