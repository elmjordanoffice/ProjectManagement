/**
 * The notice on a contract date that relies on open issues in the reading, such as the two
 * reporting rhythms of clauses 6.2 and B.3 (docs/living-plans.md 4.6). It names each issue and its
 * clauses; nothing is chosen for the manager until the issue is settled in the reading review.
 */
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { interpolate } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTRPC } from '../lib/trpc';
import { Notice } from '../plans/Bits';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button } from '../ui';
import { listOf } from './words';

export function IssueNotice({ ids }: { ids: readonly string[] }) {
  const t = useTheme();
  const trpc = useTRPC();
  const router = useRouter();
  const { project } = useSession();
  const findings = useQuery(trpc.reading.findings.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && ids.length > 0 }));
  const issues = (findings.data ?? []).filter((f) => ids.includes(f.id));
  if (issues.length === 0) return null;
  return (
    <View style={{ gap: space[2] }}>
      {issues.map((issue) => {
        const clauses = [...new Set(issue.citations.map((c) => c.clauseRef).filter((c): c is string => !!c))];
        const words = clauses.length
          ? interpolate(t.m.dates.issueNotice, { title: issue.title, clauses: listOf(t.locale, clauses, 'conjunction') })
          : interpolate(t.m.dates.issueNoticeNoClause, { title: issue.title });
        return (
          <Notice key={issue.id} tone="warning" action={<Button label={t.m.dates.seeIssue} size="small" variant="quiet" onPress={() => router.push('/plan/documents/review?tab=issues')} />}>
            {words}
          </Notice>
        );
      })}
    </View>
  );
}
