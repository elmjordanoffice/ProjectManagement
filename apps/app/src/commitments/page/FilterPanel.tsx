import { interpolate, joinList, type CommitmentPageWords } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { useState } from 'react';
import { View } from 'react-native';
import { Act, Acts, Field, Go, Panel, useLook, Target, Words } from '../../kit';
import { edge } from '../../kit/edge';
import { DUE_WINDOWS, NO_FILTERS, sameFilters, SWITCHES, type Filters, type Switch } from '../../tasks/filters';
import type { FilterChoices } from '../../tasks/FilterBar';
import type { SavedView } from '../../tasks/useFilters';

export interface FilterPanelProps {
  w: CommitmentPageWords;
  open: boolean;
  onClose: () => void;
  choices: FilterChoices;
  filters: Filters;
  onChange: (next: Filters) => void;
  saved: readonly SavedView[];
  onSave: (name: string) => void;
  onRemove: (name: string) => void;
}

/** The list's own words already choose these; one that an older address turned on is still there to turn off. */
const SAID: readonly Switch[] = ['late', 'risk'];

/** Whose, for which party, in which phase, by when: each narrows the list as it is pressed. A set worth keeping is kept under a name. */
export function FilterPanel({ w, open, onClose, choices, filters, onChange, saved, onSave, onRemove }: FilterPanelProps) {
  const { m, locale } = useLook();
  const [name, setName] = useState('');
  const f = m.find.filters;
  const one = (key: 'party' | 'phase' | 'due', id: string) => () => onChange({ ...filters, [key]: filters[key] === id ? null : id });
  const flip = <T extends string>(all: readonly T[], id: T) => (all.includes(id) ? all.filter((x) => x !== id) : [...all, id]);
  const save = () => {
    if (!name.trim()) return;
    onSave(name);
    setName('');
  };
  const some = !sameFilters(filters, NO_FILTERS);
  return (
    <Panel
      open={open}
      onClose={onClose}
      title={f.label}
      foot={
        some ? (
          <Acts>
            <Act onPress={() => onChange(NO_FILTERS)}>{f.clear}</Act>
          </Acts>
        ) : undefined
      }
    >
      <View style={{ gap: 22 }}>
        {saved.length ? (
          <Group label={f.views}>
            {saved.map((v) => (
              <View key={v.name} style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 14 }}>
                <Pill words={v.name} on={sameFilters(v.filters, filters)} onPress={() => onChange(v.filters)} />
                <Act small onPress={() => onRemove(v.name)} said={interpolate(f.removeView, { name: v.name })}>
                  {w.filter.remove}
                </Act>
              </View>
            ))}
          </Group>
        ) : null}
        <Group label={f.person}>
          {choices.people.map((p) => (
            <Pill key={p.id} words={p.id === choices.myPersonId ? interpolate(f.you, { name: p.name }) : p.name} on={filters.people.includes(p.id)} onPress={() => onChange({ ...filters, people: flip(filters.people, p.id) })} />
          ))}
        </Group>
        <Group label={f.party}>
          {choices.parties.map((p) => (
            <Pill key={p.id} words={p.name} on={filters.party === p.id} onPress={one('party', p.id)} />
          ))}
        </Group>
        <Group label={f.phase}>
          {choices.phases.map((p) => (
            <Pill key={p.id} words={p.name} on={filters.phase === p.id} onPress={one('phase', p.id)} />
          ))}
        </Group>
        <Group label={f.due}>
          {DUE_WINDOWS.filter((k) => k !== 'overdue' || filters.due === k).map((k) => (
            <Pill key={k} words={f.windows[k]} on={filters.due === k} onPress={one('due', k)} />
          ))}
        </Group>
        <Group label={f.status}>
          {/* The part of the work bar the list was opened from: there to turn off, as any filter is. */}
          {filters.work.length ? <Pill words={interpolate(f.workPart, { parts: joinList(locale, filters.work.map((k) => f.parts[k])) })} on onPress={() => onChange({ ...filters, work: [] })} /> : null}
          {SWITCHES.filter((k) => !SAID.includes(k) || filters.switches.includes(k)).map((k) => (
            <Pill key={k} words={m.tasks.filters[k]} on={filters.switches.includes(k)} onPress={() => onChange({ ...filters, switches: flip(filters.switches, k) })} />
          ))}
        </Group>
        {some ? (
          <View style={{ gap: 10 }}>
            <Field label={f.saveTitle} value={name} onChange={setName} onSubmit={save} placeholder={f.namePlaceholder} help={f.keptHere} />
            <Go onPress={save} notYet={name.trim() ? null : w.filter.unnamed}>
              {f.save}
            </Go>
          </View>
        ) : null}
      </View>
    </Panel>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View role="group" aria-label={label} style={{ gap: 8 }}>
      <Words as="note" weight="600" heading={3}>
        {label}
      </Words>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>
    </View>
  );
}

/** One thing to narrow by. Chosen, it is filled. */
function Pill({ words, on, onPress }: { words: string; on: boolean; onPress: () => void }) {
  const { c } = useLook();
  return (
    <Target to={{ onPress }} role="checkbox" aria-checked={on} style={({ hovered }) => [{ minHeight: 44, paddingHorizontal: 16, paddingVertical: 8, borderRadius: corners.full, justifyContent: 'center', maxWidth: '100%' }, on ? { backgroundColor: c.ink } : edge(hovered ? c.ink : c.control)]}>
      <Words as="note" weight="500" tone={on ? 'paper' : 'ink'}>
        {words}
      </Words>
    </Target>
  );
}
