/**
 * On a risk made from a lesson of an earlier project (docs/knowledge-and-archive.md section 14.3): the
 * managers who read the offer see which lesson it came from. It opens the lesson in its own project for
 * someone who reads it there, and the organisation's copy in Knowledge for everyone else.
 */
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { interpolate } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTRPC } from '../lib/trpc';
import { useTheme } from '../theme/ThemeProvider';
import { Icon, Press, Text } from '../ui';
import { BookOpenTextIcon } from '../ui/icons';
import { KNOWLEDGE_HOME } from './place';
import { own } from './words';

export function RiskOrigin({ riskId }: { riskId: string }) {
  const t = useTheme();
  const trpc = useTRPC();
  const router = useRouter();
  const origin = useQuery(trpc.lessons.riskOrigin.queryOptions({ riskId }));
  const o = origin.data;
  if (!o) return null;
  return (
    <View style={{ gap: space[1] }} testID="risk-origin">
      <Text variant="footnote" weight="600" tone="muted">
        {t.m.knowledge.offers.fromLesson}
      </Text>
      {/* A link that wraps inside the sheet: the lesson's title, then its project, a long title never cut off at the edge. */}
      <Press role="link" onPress={() => router.push(`${KNOWLEDGE_HOME}/lessons/${o.lessonId}` as Href)} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space[1], minHeight: 32, paddingVertical: space[1] }}>
        <Icon icon={BookOpenTextIcon} size={16} color={t.c.link} directional={false} />
        <Text variant="footnote" weight="600" tone="link" style={{ flexShrink: 1 }}>
          {`${own(t.locale, o.title)} · ${interpolate(t.m.knowledge.lessons.from, { project: own(t.locale, o.projectName) })}`}
        </Text>
      </Press>
    </View>
  );
}
