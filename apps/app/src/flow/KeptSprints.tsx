/**
 * "From when the project worked in sprints" «من فترة العمل في دورات» (docs/delivery-and-agile.md
 * section 15), on Run → Tasks once the work no longer runs in sprints: the sprints the project keeps,
 * read-only, each with what it planned and did, how it ended and the product owner's answers; one tap
 * opens its goal, its review's feedback and, for the team, its retrospective's notes, which carry no
 * name. Nothing here changes: the database keeps them read-only.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { formatDate, recordSprintFacts, recordSprintLine } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Group, GroupRow, Sheet, Tag, Text } from '../ui';
import { goalLine } from '../sprints/words';
import { useKeptSprints, type KeptSprints as Kept } from './data';

type KeptSprint = Kept['sprints'][number];

function SprintSheet({ sprint, onClose }: { sprint: KeptSprint; onClose: () => void }) {
  const t = useTheme();
  const w = t.m.flow.records;
  const day = (d: string) => formatDate(t.locale, d, 'long');
  return (
    <Sheet open onClose={onClose} title={recordSprintLine(t.locale, sprint)} description={w.intro} width={560}>
      <View style={{ gap: space[4] }}>
        <View style={{ alignItems: 'flex-start' }}>
          <Tag label={w.readOnly} outline />
        </View>
        {sprint.goal ? (
          <Text variant="body" autoDirection>
            {goalLine(t.locale, t.m, sprint.goal)}
          </Text>
        ) : null}
        {recordSprintFacts(t.locale, sprint).map((f) => (
          <Text key={f} variant="body">
            {f}
          </Text>
        ))}
        <View style={{ gap: space[2] }}>
          <Text variant="headline" level={3}>
            {sprint.review ? `${w.review} · ${day(sprint.review.heldOn)}` : w.noReview}
          </Text>
          {sprint.review && sprint.review.feedback.length > 0 ? (
            <View role="list" aria-label={w.feedback} style={{ gap: space[1] }}>
              {sprint.review.feedback.map((l, i) => (
                <Text key={i} role="listitem" variant="body" autoDirection>
                  {`• ${l}`}
                </Text>
              ))}
            </View>
          ) : null}
        </View>
        {sprint.retrospective ? (
          <View style={{ gap: space[2] }}>
            <Text variant="headline" level={3}>
              {`${w.retrospective} · ${day(sprint.retrospective.heldOn)}`}
            </Text>
            {(['helped', 'held_back', 'try'] as const).map((list) => {
              const notes = sprint.retrospective!.notes.filter((n) => n.list === list);
              return notes.length > 0 ? (
                <View key={list} role="list" aria-label={w.notes[list]} style={{ gap: space[1] }}>
                  <Text variant="footnote" weight="600">
                    {w.notes[list]}
                  </Text>
                  {notes.map((n, i) => (
                    <Text key={i} role="listitem" variant="body" autoDirection>
                      {`• ${n.text}`}
                    </Text>
                  ))}
                </View>
              ) : null;
            })}
          </View>
        ) : null}
      </View>
    </Sheet>
  );
}

/** The sprints kept read-only, under their own heading; nothing while the project keeps none. */
export function KeptSprints({ shown }: { shown: boolean }) {
  const t = useTheme();
  const w = t.m.flow.records;
  const kept = useKeptSprints(shown);
  const [open, setOpen] = useState<KeptSprint | null>(null);
  if (!shown || !kept.data || kept.data.sprints.length === 0) return null;
  return (
    <View style={{ gap: space[2] }} testID="kept-sprints">
      <Group title={w.heading}>
        {kept.data.sprints.map((s) => (
          <GroupRow key={s.id} title={recordSprintLine(t.locale, s)} subtitle={recordSprintFacts(t.locale, s).join(' · ') || w.readOnly} onPress={() => setOpen(s)} />
        ))}
      </Group>
      <Text variant="footnote" tone="muted">
        {w.intro}
      </Text>
      {open ? <SprintSheet sprint={open} onClose={() => setOpen(null)} /> : null}
    </View>
  );
}
