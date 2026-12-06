/** What someone whose role does not include the plan sees if they open the plan or the tasks directly. */
import { useRouter } from 'expo-router';
import { useTheme } from '../theme/ThemeProvider';
import { EmptyState } from '../ui';
import { LockSimpleIcon } from '../ui/icons';

export function PlanHidden() {
  const t = useTheme();
  const router = useRouter();
  return (
    <EmptyState
      icon={LockSimpleIcon}
      title={t.m.common.notAllowed}
      body={t.m.plan.hiddenBody}
      action={{ label: t.m.plan.toOverview, onPress: () => router.replace('/overview') }}
    />
  );
}
