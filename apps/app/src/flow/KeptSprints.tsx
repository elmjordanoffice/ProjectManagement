/**
 * "From when the project worked in sprints" «من فترة العمل في دورات» (docs/delivery-and-agile.md
 * section 15), on Run → Tasks once the work no longer runs in sprints: the sprints the project keeps,
 * read-only, said once under the list, each with what it planned and did, how it ended and the product
 * owner's answers. A sprint a conversion ended before it started says so, with the conversion's day:
 * "Not started: the work changed to Step by step on 10 March 2027." One tap opens its record: its goal,
 * the items done and not done, its review's feedback and its retrospective's notes, which carry no name.
 * Nothing here changes: the database keeps them read-only.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { formatDate, recordSprintFacts, recordSprintLine } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Group, GroupRow, Sheet, Text } from '../ui';
import { goalLine } from '../sprints/words';
import { useKeptSprints, type KeptSprints as Kept } from './data';

type KeptSprint = Kept['sprints'][number];

function SprintSheet({ sprint, onClose }: { sprint: KeptSprint; onClose: () => void }) {
  const t = useTheme();
  const w = t.m.flow.records;
  const day = (d: string) => formatDate(t.locale, d, 'long');
  const done = sprint.items.filter((i) => i.done);
  const notDone = sprint.items.filter((i) => !i.done);
  // A sprint that never started has no items, review or retrospective to show: only how it ended.
  const ran = sprint.started;
  return (
    <Sheet open onClose={onClose} title={recordSprintLine(t.locale, sprint)} description={w.introOne} width={560}>
      <View style={{ gap: space[4] }} testID="kept-sprint-record">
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
        {ran && sprint.items.length > 0 ? (
          <View style={{ gap: space[2] }}>
            <Text variant="headline" level={3}>
              {w.items}
            </Text>
            {[
              { label: w.itemDone, list: done },
              { label: w.itemNotDone, list: notDone },
            ].map((g) =>
              g.list.length > 0 ? (
                <View key={g.label} role="list" aria-label={g.label} style={{ gap: space[1] }}>
                  <Text variant="footnote" weight="600">
                    {g.label}
                  </Text>
                  {g.list.map((i) => (
                    <Text key={i.id} role="listitem" variant="body" autoDirection>
                      {`• ${i.name}`}
                    </Text>
                  ))}
                </View>
              ) : null,
            )}
          </View>
        ) : null}
        {ran ? (
          <View style={{ gap: space[2] }}>
            {sprint.review ? (
              <Text variant="headline" level={3}>
                {`${w.review} · ${day(sprint.review.heldOn)}`}
              </Text>
            ) : (
              <Text variant="footnote" tone="muted">
                {w.noReview}
              </Text>
            )}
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
        ) : null}
        {ran ? (
          sprint.retrospective ? (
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
          ) : (
            <Text variant="footnote" tone="muted">
              {w.noRetrospective}
            </Text>
          )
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
          <GroupRow key={s.id} title={recordSprintLine(t.locale, s)} subtitle={recordSprintFacts(t.locale, s).join(' · ') || undefined} onPress={() => setOpen(s)} />
        ))}
      </Group>
      <Text variant="footnote" tone="muted">
        {w.intro}
      </Text>
      {open ? <SprintSheet sprint={open} onClose={() => setOpen(null)} /> : null}
    </View>
  );
}
