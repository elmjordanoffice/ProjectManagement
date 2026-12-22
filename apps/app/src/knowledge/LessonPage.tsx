/**
 * A lesson of the organisation (docs/knowledge-and-archive.md sections 13.2 and 15): its words, its
 * cost or saving, its tags, and where it came from, as every member reads it: without its owner, the
 * people named in it or its sources. Its source chip opens the lesson in its own project for someone
 * who reads it there, and reads "You are not on this project" for everyone else.
 */
import { View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { interpolate, recordedLine } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, EmptyState, ErrorState, PageBack, PageHeader, PageSkeleton, Tag, Text } from '../ui';
import { BookOpenTextIcon } from '../ui/icons';
import { useOrgLesson, useReadsKnowledge } from './data';
import { KNOWLEDGE_HOME } from './place';
import { costLines, own } from './words';

/** One part of the lesson: its label, then the person's own words, starting at their own side. A second line (how a cost was worked out) stands apart. */
function Part({ label, text, more }: { label: string; text: string | null; more?: string | null }) {
  if (!text) return null;
  return (
    <View style={{ gap: space[1] }}>
      <Text variant="footnote" weight="600" tone="muted">
        {label}
      </Text>
      <Text variant="body" autoDirection align="own">
        {text}
      </Text>
      {more ? (
        <Text variant="body" tone="muted" autoDirection align="own">
          {more}
        </Text>
      ) : null}
    </View>
  );
}

export function LessonPage() {
  const t = useTheme();
  const router = useRouter();
  const session = useSession();
  const reads = useReadsKnowledge();
  const params = useLocalSearchParams<{ id: string }>();
  const k = t.m.knowledge;
  const f = t.m.registerPages.fields;
  const lesson = useOrgLesson(params.id ?? null);
  if (!reads) return <EmptyState icon={BookOpenTextIcon} title={k.title} body={k.guestsOnly} />;
  if (lesson.isPending) return <PageSkeleton rows={4} />;
  if (!lesson.data) return <ErrorState message={k.loadError} onRetry={() => void lesson.refetch()} detail={lesson.error?.message} />;
  const { lesson: l, readsInProject } = lesson.data;
  const cost = costLines(t.locale, l.costOrSaving);
  const openInProject = () => {
    session.setProject(l.projectId);
    router.push(`/plan/decisions?view=lessons&entry=${l.id}` as Href);
  };
  return (
    <View style={{ width: '100%', gap: space[5] }}>
      <PageBack label={k.lessons.back} onPress={() => router.push(KNOWLEDGE_HOME as Href)} />
      <PageHeader title={l.title} fact={interpolate(k.lessons.from, { project: own(t.locale, l.projectName) })} factUnder />
      <Text variant="body" tone="muted" testID="lesson-recorded">
        {recordedLine(t.locale, l.recordedOn, l.stage)}
      </Text>
      <Card padding={t.layout === 'phone' ? space[4] : space[5]}>
        <View style={{ gap: space[4] }}>
          <Part label={f.whatHappened} text={l.whatHappened} />
          <Part label={f.learned} text={l.learned} />
          <Part label={f.nextTime} text={l.nextTime} />
          <Part label={k.costOrSaving.label} text={cost?.amount ?? null} more={cost?.how} />
          {l.tags.length > 0 ? (
            <View style={{ gap: space[1] }}>
              <Text variant="footnote" weight="600" tone="muted">
                {k.tags.label}
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[1] }}>
                {l.tags.map((tag) => (
                  <Tag key={tag} label={tag} />
                ))}
              </View>
            </View>
          ) : null}
        </View>
      </Card>
      <View style={{ gap: space[2] }}>
        <Text variant="footnote" weight="600" tone="muted">
          {t.m.registerPages.sheet.sources}
        </Text>
        {readsInProject ? (
          <Button label={interpolate(k.lessons.openInProject, { project: own(t.locale, l.projectName) })} variant="secondary" onPress={openInProject} />
        ) : (
          <View testID="lesson-source-closed" style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], alignSelf: 'flex-start' }}>
            <Tag label={k.lessons.notOnProject} outline />
          </View>
        )}
        <Text variant="footnote" tone="muted">
          {k.lessons.orgCopy}
        </Text>
      </View>
    </View>
  );
}
