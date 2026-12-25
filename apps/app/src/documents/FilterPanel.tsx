/** Fewer files: by their state, a tag, or who added them. Only what some file has is offered. */
import { useState } from 'react';
import { View } from 'react-native';
import { documentsPageWords, pluralise } from '@almodeer/i18n';
import { Act, Acts, Choices, Go, Panel, useLook, Words } from '../kit';
import { isNarrowed, narrowed, waysToNarrow, WHOLE, type Held, type Narrowing } from './held';

const ANY = 'any';

export function FilterPanel({ files, now, onNarrow, onClose }: { files: readonly Held[]; now: Narrowing; onNarrow: (to: Narrowing) => void; onClose: () => void }) {
  const { locale } = useLook();
  const w = documentsPageWords(locale);
  const [to, setTo] = useState(now);
  const { states, tags, people } = waysToNarrow(files);
  const left = narrowed(files, to).length;
  const one = (label: string, of: readonly { id: string; words: string }[], chosen: string | null, onChoose: (id: string | null) => void) => (
    <View style={{ gap: 8 }}>
      <Words as="note" weight="600">
        {label}
      </Words>
      <Choices label={label} choices={[{ id: ANY, words: w.filter.any }, ...of]} chosen={chosen ?? ANY} onChoose={(id) => onChoose(id === ANY ? null : id)} />
    </View>
  );
  return (
    <Panel
      open
      onClose={onClose}
      title={w.filter.open}
      foot={
        <Acts>
          <Go notYet={left ? null : w.filter.none} onPress={() => onNarrow(to)}>
            {pluralise(locale, w.filter.show, left)}
          </Go>
          {isNarrowed(to) ? (
            <Act small onPress={() => onNarrow(WHOLE)}>
              {w.filter.clear}
            </Act>
          ) : null}
        </Acts>
      }
    >
      <View style={{ gap: 28 }}>
        {one(w.filter.state, states.map((id) => ({ id, words: w.state[id] })), to.state, (id) => setTo({ ...to, state: id as Narrowing['state'] }))}
        {tags.length ? one(w.filter.tag, tags.map((id) => ({ id, words: id })), to.tag, (tag) => setTo({ ...to, tag })) : null}
        {people.length > 1 ? one(w.filter.by, people.map((id) => ({ id, words: id })), to.by, (by) => setTo({ ...to, by })) : null}
        {!tags.length && people.length < 2 && files.every((f) => f.item.addedBy) ? (
          <Words as="note" tone="mute">
            {w.filter.only}
          </Words>
        ) : null}
      </View>
    </Panel>
  );
}
