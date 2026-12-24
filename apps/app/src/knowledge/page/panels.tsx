/** What Knowledge opens over its page to show fewer lessons. */
import { useState } from 'react';
import { View } from 'react-native';
import { approachName, knowledgePageWords, pluralise } from '@almodeer/i18n';
import { Act, Acts, Choices, CountRow, Go, Heading, Panel, Rows, useLook, Words } from '../../kit';
import type { OrgLesson } from '../data';
import { isNarrowed, narrowed, waysToNarrow, WHOLE, type Narrowing } from './ways';

const ANY = 'any';

/** Fewer lessons. Only what they differ by is asked. */
export function FilterPanel({ lessons, now, onNarrow, onClose }: { lessons: readonly OrgLesson[]; now: Narrowing; onNarrow: (to: Narrowing) => void; onClose: () => void }) {
  const { locale, m } = useLook();
  const w = knowledgePageWords(locale).filter;
  const [to, setTo] = useState(now);
  const ways = waysToNarrow(lessons);
  const left = narrowed(lessons, to).length;
  const one = <K extends keyof Narrowing>(key: K, label: string, of: readonly { id: string; words: string }[]) =>
    of.length ? (
      <View style={{ gap: 8 }}>
        <Words as="note" weight="600">
          {label}
        </Words>
        <Choices label={label} choices={[{ id: ANY, words: w.any }, ...of]} chosen={to[key] ?? ANY} onChoose={(id) => setTo({ ...to, [key]: id === ANY ? null : id })} />
      </View>
    ) : null;
  return (
    <Panel
      open
      onClose={onClose}
      title={w.open}
      foot={
        <Acts>
          <Go notYet={left ? null : w.none} onPress={() => onNarrow(to)}>
            {pluralise(locale, w.show, left)}
          </Go>
          {isNarrowed(to) ? (
            <Act small onPress={() => onNarrow(WHOLE)}>
              {w.clear}
            </Act>
          ) : null}
        </Acts>
      }
    >
      <View style={{ gap: 28 }}>
        {one('project', w.project, ways.projects.map((p) => ({ id: p.id, words: p.name })))}
        {one('client', w.client, ways.clients.map((id) => ({ id, words: id })))}
        {one('stage', w.stage, ways.stages.map((id) => ({ id, words: (m.archive.stages as Record<string, string>)[id]! })))}
        {one('approach', w.approach, ways.approaches.map((id) => ({ id, words: approachName(locale, id) })))}
      </View>
    </Panel>
  );
}

/** Where the lessons came from, counted. Each count is the way to those lessons. */
export function ByPanel({ lessons, onNarrow, onClose }: { lessons: readonly OrgLesson[]; onNarrow: (to: Narrowing) => void; onClose: () => void }) {
  const { locale, m } = useLook();
  const words = knowledgePageWords(locale);
  const stages = m.archive.stages as Record<string, string>;
  const projects = [...new Map(lessons.map((l) => [l.projectId, l.projectName]))].map(([id, name]) => ({ id, name, count: lessons.filter((l) => l.projectId === id).length })).sort((a, b) => b.count - a.count);
  const at = (['initiating', 'planning', 'executing', 'closing'] as const).map((id) => ({ id, count: lessons.filter((l) => l.stage === id).length })).filter((s) => s.count);
  return (
    <Panel open onClose={onClose} title={words.more.lessons}>
      <View style={{ gap: 32 }}>
        <View>
          <Heading size="name">{words.by.project}</Heading>
          <Rows label={words.by.project}>
            {projects.map((p) => (
              <CountRow key={p.id} count={p.count} words={p.name} open={{ onPress: () => onNarrow({ ...WHOLE, project: p.id }) }} />
            ))}
          </Rows>
        </View>
        {at.length ? (
          <View>
            <Heading size="name">{words.by.stage}</Heading>
            <Rows label={words.by.stage}>
              {at.map((s) => (
                <CountRow key={s.id} count={s.count} words={stages[s.id]!} open={{ onPress: () => onNarrow({ ...WHOLE, stage: s.id }) }} />
              ))}
            </Rows>
          </View>
        ) : null}
      </View>
    </Panel>
  );
}
