/**
 * "From when the project worked in sprints" (docs/delivery-and-agile.md section 15), under the tasks once the work no
 * longer runs in sprints: each sprint the project keeps, with what it planned and did and how it ended. One opens as its
 * record: its goal, its items, its review's feedback and its retrospective's notes, which carry no name. Nothing here can
 * be changed: the database keeps them as they are.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { formatDate, isolateName, recordSprintFacts, recordSprintLine } from '@almodeer/i18n';
import { useLook } from '../kit/look';
import { Loading, NotLoaded, Panel, Row, Rows } from '../kit/parts';
import { Words } from '../kit/Words';
import { Section } from '../sprints/ItemPanel';
import { Lines } from '../sprints/Panels';
import { useKeptSprints, type KeptSprints as Kept } from './data';

type KeptSprint = Kept['sprints'][number];

/** A list under its own small name, left out where nothing is in it. */
function Listed({ name, of }: { name: string; of: readonly string[] }) {
  if (!of.length) return null;
  return (
    <View style={{ gap: 4 }}>
      <Words as="note" tone="mute">
        {name}
      </Words>
      <Lines of={of} label={name} />
    </View>
  );
}

function RecordPanel({ sprint, onClose }: { sprint: KeptSprint; onClose: () => void }) {
  const { locale, m } = useLook();
  const w = m.flow.records;
  const { goal, items, review, retrospective, started } = sprint;
  const on = (name: string, day: string) => `${name} · ${formatDate(locale, day, 'long')}`;
  const names = (done: boolean) => items.filter((i) => i.done === done).map((i) => i.name);
  return (
    <Panel
      open
      onClose={onClose}
      title={recordSprintLine(locale, sprint)}
      sub={
        <Words as="note" tone="mute">
          {w.introOne}
        </Words>
      }
    >
      <View style={{ gap: 26 }} testID="kept-sprint-record">
        <View style={{ gap: 4 }}>
          {goal ? <Words weight="600">{isolateName(locale, goal)}</Words> : null}
          {recordSprintFacts(locale, sprint).map((fact) => (
            <Words key={fact}>{fact}</Words>
          ))}
        </View>
        {/* One that never started has only how it ended. */}
        {started && items.length ? (
          <Section title={w.items}>
            <View style={{ gap: 14 }}>
              <Listed name={w.itemDone} of={names(true)} />
              <Listed name={w.itemNotDone} of={names(false)} />
            </View>
          </Section>
        ) : null}
        {!started ? null : review ? (
          <Section title={on(w.review, review.heldOn)}>
            <Listed name={w.feedback} of={review.feedback} />
          </Section>
        ) : (
          <Words tone="mute">{w.noReview}</Words>
        )}
        {!started ? null : retrospective ? (
          <Section title={on(w.retrospective, retrospective.heldOn)}>
            <View style={{ gap: 14 }}>
              {(['helped', 'held_back', 'try'] as const).map((list) => (
                <Listed key={list} name={w.notes[list]} of={retrospective.notes.filter((n) => n.list === list).map((n) => n.text)} />
              ))}
            </View>
          </Section>
        ) : (
          <Words tone="mute">{w.noRetrospective}</Words>
        )}
      </View>
    </Panel>
  );
}

/** The sprints a project keeps, under their own heading, which stands while they load and when they didn't. */
export function KeptSprints() {
  const { locale, m } = useLook();
  const w = m.flow.records;
  const kept = useKeptSprints();
  const [open, setOpen] = useState<KeptSprint | null>(null);
  if (kept.data && !kept.data.sprints.length) return null;
  return (
    <View style={{ gap: 6 }} testID="kept-sprints">
      <Words weight="600" heading={2} balance={false}>
        {w.heading}
      </Words>
      <Words as="note" tone="mute">
        {w.intro}
      </Words>
      {kept.data ? (
        <Rows label={w.heading}>
          {kept.data.sprints.map((sprint) => (
            <Row key={sprint.id} plain name={<>{recordSprintLine(locale, sprint)}</>} note={recordSprintFacts(locale, sprint).join(' · ') || undefined} caret open={{ onPress: () => setOpen(sprint) }} />
          ))}
        </Rows>
      ) : kept.error ? (
        <NotLoaded error={kept.error} onRetry={() => void kept.refetch()} />
      ) : (
        <Loading blocks={[{ kind: 'rows', count: 3 }]} />
      )}
      {open ? <RecordPanel key={open.id} sprint={open} onClose={() => setOpen(null)} /> : null}
    </View>
  );
}
