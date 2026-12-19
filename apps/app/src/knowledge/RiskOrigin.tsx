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
import { Button, Text } from '../ui';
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
      <Button label={`${own(t.locale, o.title)} · ${interpolate(t.m.knowledge.lessons.from, { project: own(t.locale, o.projectName) })}`} variant="quiet" size="small" onPress={() => router.push(`${KNOWLEDGE_HOME}/lessons/${o.lessonId}` as Href)} />
    </View>
  );
}
