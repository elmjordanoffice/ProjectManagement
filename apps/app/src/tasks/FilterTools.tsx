import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { corners } from '@almodeer/tokens';
import { Face } from '../drawings/marks';
import { edge } from '../kit/edge';
import { useLook } from '../kit/look';
import { Act, Acts, Field, Filter, Go, Panel, Showing } from '../kit/parts';
import { pressedIn } from '../kit/parts/Buttons';
import { usePlace } from '../kit/parts/landing';
import { Target, type TargetNode } from '../kit/Target';
import { Words } from '../kit/Words';
import type { PlanPerson } from '../plan/data';
import { initialsOf } from '../ui';
import { Icon } from '../ui/Icon';
import { Tooltip } from '../ui/Tooltip';
import { CaretDownIcon, FunnelSimpleIcon, XIcon } from '../ui/icons';
import { domProps } from '../ui/web';
import { inPlanOrder } from './board';
import { DUE_WINDOWS, NOBODY, sameFilters, STATUSES, type Filters } from './filters';
import { MAX_SAVED } from './useFilters';
import type { TasksPage, Word } from './useTasks';

/** Which side of the table somebody stands on: the reader's own face is in ink. */
export const sideOf = (person: Pick<PlanPerson, 'id' | 'partyKind'> | undefined, me: string | null) => (person?.id === me ? 'you' : person?.partyKind === 'client' || person?.partyKind === 'vendor' ? person.partyKind : 'us');

const WORDS: readonly Word[] = ['all', 'late', 'toStart', 'can'];
const kindsOf = ({ w, counts }: TasksPage) => WORDS.map((id) => ({ id, words: w.filters[id], count: counts[id], late: id === 'late' }));

/** The four words, each with exactly how many it leaves. One that would leave nothing isn't offered. */
export function WordsOver({ page }: { page: TasksPage }) {
  return <Filter small label={page.w.schedule.show} kinds={kindsOf(page)} chosen={page.word} onChoose={page.setWord} />;
}

/** The same on a phone, with the ways to look at the tasks and to everything else the list can be narrowed by. */
export function PhoneShowing({ page }: { page: TasksPage }) {
  const { m } = useLook();
  const { w, word, setWord, more, setOpen, views, view, go } = page;
  const narrows = view === 'list' || view === 'board';
  return (
    <Showing
      groups={[
        { label: w.schedule.views, kinds: views.map((id) => ({ id, words: w.view[id] })), chosen: view, onChoose: (id) => go(id as typeof view) },
        ...(narrows ? [{ label: w.schedule.show, kinds: kindsOf(page), chosen: word, onChoose: (id: string) => setWord(id as Word) }] : []),
      ]}
      more={narrows ? { words: m.feel.narrowBy, on: more, onPress: () => setOpen('filter') } : undefined}
    />
  );
}

/** One face's place in the row of them. */
const PITCH = 38;

/** Everyone with work in the plan, in the plan's own order. A press shows only theirs, and another lets go. */
export function Whose({ page, most }: { page: TasksPage; most: number }) {
  const { c } = useLook();
  const { w, snapshot, filters, setFilters, setOpen, pieces } = page;
  const working = new Set(pieces.flatMap((task) => task.assignees.map((a) => a.personId)));
  const people = inPlanOrder(
    snapshot.people.filter((p) => working.has(p.id)),
    (p) => p.id,
    snapshot.tasks,
  );
  const shown = people.length > most ? people.slice(0, most - 1) : people;
  const some = people.some((p) => filters.people.includes(p.id));
  const press = (id: string) => () => setFilters({ ...filters, people: filters.people.includes(id) ? filters.people.filter((x) => x !== id) : [...filters.people, id] });
  if (people.length < 2) return null;
  return (
    <View role="group" aria-label={w.whose} style={{ flexDirection: 'row', alignItems: 'center' }}>
      {shown.map((p) => {
        const on = filters.people.includes(p.id);
        return (
          <Target
            key={p.id}
            to={{ onPress: press(p.id) }}
            {...pressedIn(on)}
            aria-label={[initialsOf(p.name), p.name].join(w.comma)}
            style={({ hovered }) => ({ width: PITCH, height: 44, borderRadius: corners.field, alignItems: 'center', justifyContent: 'center', backgroundColor: hovered ? c.hover : undefined })}
          >
            {({ hovered, focused }) => (
              <>
                <View style={{ opacity: some && !on ? 0.35 : 1 }}>
                  <Face initials={initialsOf(p.name)} side={sideOf(p, snapshot.myPersonId)} size="small" />
                </View>
                {on ? <View style={{ position: 'absolute', bottom: 0, start: (PITCH - 20) / 2, width: 20, height: 2, borderRadius: 1, backgroundColor: c.ink }} /> : null}
                <Tooltip label={p.name} show={hovered || focused} />
              </>
            )}
          </Target>
        );
      })}
      {people.length > shown.length ? (
        <Target to={{ onPress: () => setOpen('filter') }} aria-label={`+${people.length - shown.length}${w.comma}${w.whose}`} {...domProps({ 'aria-haspopup': 'dialog' })} style={{ minWidth: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Words as="note" weight="600" tone="mute" piece>
            {`+${people.length - shown.length}`}
          </Words>
        </Target>
      ) : null}
    </View>
  );
}

/** What else narrows the list, and how many of those are on. */
export function FilterButton({ page }: { page: TasksPage }) {
  const { c, touch, locale } = useLook();
  const { w, more, open, setOpen } = page;
  const shown = open === 'filter';
  return (
    <Target
      to={{ onPress: () => setOpen('filter') }}
      aria-expanded={shown}
      aria-label={more ? `${w.filter}: ${new Intl.NumberFormat(locale).format(more)}` : undefined}
      {...domProps({ 'aria-haspopup': 'dialog' })}
      style={({ hovered }) => ({ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: touch ? 44 : 36, paddingHorizontal: 12, borderRadius: corners.field, backgroundColor: hovered || shown ? c.hover : undefined })}
    >
      <Icon icon={FunnelSimpleIcon} size={18} color={more ? c.ink : c.mute} />
      <Words as="note" weight={more ? '600' : '500'} piece figures>
        {more ? `${w.filter} ${more}` : w.filter}
      </Words>
      <Icon icon={CaretDownIcon} weight="bold" size={12} color={c.mute} />
    </Target>
  );
}

/** Who the list is narrowed to, where there is no row of faces to say it, each with the way to let go. */
export function Chips({ page }: { page: TasksPage }) {
  const { c } = useLook();
  const { w, filters, setFilters, snapshot } = page;
  return filters.people.map((id) => {
    const name = id === NOBODY ? w.narrow.nobody : snapshot.people.find((p) => p.id === id)?.name;
    if (!name) return null;
    return (
      <Target
        key={id}
        to={{ onPress: () => setFilters({ ...filters, people: filters.people.filter((x) => x !== id) }) }}
        aria-label={w.named(w.chip, name)}
        style={({ hovered }) => [{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingStart: 14, paddingEnd: 10, borderRadius: corners.full, flexShrink: 1 }, edge(hovered ? c.ink : c.control)]}
      >
        <Words as="note" weight="600" style={{ flexShrink: 1 }}>
          {name}
        </Words>
        <Icon icon={XIcon} weight="bold" size={12} color={c.mute} />
      </Target>
    );
  });
}

/** What is late is among the words over the list. */
const SWITCHES = ['critical', 'waiting', 'risk'] as const;

/** Whose, for which company, in which phase, by when: each narrows the list as it is pressed. A set worth keeping is kept under a name. */
export function FilterPanel({ page }: { page: TasksPage }) {
  const { w, snapshot, filters, setFilters, saved, save, forget, close, kept, narrowed, showAll, view, phone, land } = page;
  const [name, setName] = useState('');
  const [tried, setTried] = useState(false);
  const n = w.narrow;
  const phases = snapshot.tasks.filter((task) => task.summary && task.parentId === null);
  const one = <K extends 'party' | 'phase' | 'due' | 'status' | 'group'>(key: K, id: NonNullable<Filters[K]>) => ({ on: filters[key] === id, onPress: () => setFilters({ ...filters, [key]: filters[key] === id ? null : id }) });
  const flip = <T extends string>(all: readonly T[], id: T) => (all.includes(id) ? all.filter((x) => x !== id) : [...all, id]);
  const keep = () => {
    setTried(true);
    if (!name.trim()) return;
    save(name);
    land(`view:${name.trim()}`);
    setName('');
    setTried(false);
  };
  return (
    <Panel
      open
      fills
      onClose={close}
      title={n.title}
      foot={
        <View style={{ gap: 6 }}>
          <Go wide onPress={close}>
            {kept.length ? w.count(n.apply, kept.length) : n.done}
          </Go>
          {narrowed ? (
            <Acts centred>
              <Act small onPress={showAll}>
                {n.clear}
              </Act>
            </Acts>
          ) : null}
        </View>
      }
    >
      <View style={{ gap: 22 }}>
        {saved.length ? (
          <Group label={w.saved.title}>
            {saved.map((v) => (
              <View key={v.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 2, maxWidth: '100%' }}>
                <Pill words={v.name} on={sameFilters(v.filters, filters)} onPress={() => setFilters(v.filters)} landing={`view:${v.name}`} />
                <Remove label={w.fill(w.saved.remove, { name: v.name })} name={v.name} onPress={() => forget(v.name)} />
              </View>
            ))}
          </Group>
        ) : null}
        <Group label={n.who}>
          {snapshot.people.map((p) => (
            <Pill key={p.id} words={p.name} on={filters.people.includes(p.id)} onPress={() => setFilters({ ...filters, people: flip(filters.people, p.id) })} />
          ))}
          <Pill words={n.nobody} on={filters.people.includes(NOBODY)} onPress={() => setFilters({ ...filters, people: flip(filters.people, NOBODY) })} />
        </Group>
        {phases.length ? (
          <Group label={n.phase}>
            {phases.map((p) => (
              <Pill key={p.id} words={p.name} {...one('phase', p.id)} />
            ))}
          </Group>
        ) : null}
        <Group label={n.due}>
          {DUE_WINDOWS.map((id) => (
            <Pill key={id} words={n.dues[id]} {...one('due', id)} />
          ))}
        </Group>
        {/* The board's columns are the states already, so there only one chosen from the list is offered, to turn off. */}
        {view === 'list' || filters.status ? (
          <Group label={n.status}>
            {STATUSES.map((id) => (
              <Pill key={id} words={w.schedule.statuses[id]} {...one('status', id)} />
            ))}
          </Group>
        ) : null}
        <Group label={n.also}>
          {SWITCHES.map((id) => (
            <Pill key={id} words={n.switches[id]} on={filters.switches.includes(id)} onPress={() => setFilters({ ...filters, switches: flip(filters.switches, id) })} />
          ))}
        </Group>
        {snapshot.parties.length > 1 ? (
          <Group label={n.party}>
            {snapshot.parties.map((p) => (
              <Pill key={p.id} words={p.name} {...one('party', p.id)} />
            ))}
          </Group>
        ) : null}
        {view === 'board' ? (
          <Group label={n.rows}>
            <Pill words={n.group.none} on={!filters.group} onPress={() => setFilters({ ...filters, group: null })} />
            {(['person', 'phase'] as const).map((id) => (
              <Pill key={id} words={n.group[id]} {...one('group', id)} />
            ))}
          </Group>
        ) : null}
        {narrowed ? (
          <View role="group" aria-label={w.saved.save} style={{ gap: 6 }}>
            <Field label={w.saved.name} value={name} onChange={setName} onSubmit={keep} placeholder={w.saved.example} help={saved.length >= MAX_SAVED ? w.saved.full : w.saved.kept} error={tried && !name.trim() ? w.saved.needed : null} />
            <Acts>
              <Act small={!phone} onPress={keep}>
                {w.saved.save}
              </Act>
            </Acts>
          </View>
        ) : null}
      </View>
    </Panel>
  );
}

function Remove({ label, name, onPress }: { label: string; name: string; onPress: () => void }) {
  const { c } = useLook();
  const place = usePlace<TargetNode>(`forget:${name}`);
  return (
    <Target ref={place} to={{ onPress }} aria-label={label} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
      <Icon icon={XIcon} weight="bold" size={12} color={c.mute} />
    </Target>
  );
}

export function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View role="group" aria-label={label} style={{ gap: 8 }}>
      <Words as="note" weight="600" heading={3}>
        {label}
      </Words>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>
    </View>
  );
}

/** One of several to choose, and any number of them may be. Chosen, it is filled. */
export function Pill({ words, on, onPress, landing }: { words: string; on: boolean; onPress: () => void; landing?: string }) {
  const { c } = useLook();
  const place = usePlace<TargetNode>(landing);
  return (
    <Target
      ref={place}
      to={{ onPress }}
      role="checkbox"
      aria-checked={on}
      style={({ hovered }) => [{ minHeight: 44, paddingHorizontal: 16, paddingVertical: 8, borderRadius: corners.full, justifyContent: 'center', maxWidth: '100%' }, on ? { backgroundColor: c.ink } : edge(hovered ? c.ink : c.control)]}
    >
      <Words as="note" weight="500" tone={on ? 'paper' : 'ink'}>
        {words}
      </Words>
    </Target>
  );
}

/** What an empty list says of itself. Nothing waiting for somebody to take it on is good news, so it says so. */
export function NoneShown({ page }: { page: TasksPage }) {
  const { w, allGiven, showAll } = page;
  return (
    <View style={{ paddingVertical: 24, gap: 4 }}>
      <Words tone={allGiven ? 'ink' : 'mute'} weight={allGiven ? '600' : '400'}>
        {allGiven ? w.allGiven : w.none}
      </Words>
      <Acts>
        <Act onPress={showAll} landing="tasks-none">
          {w.showAll}
        </Act>
      </Acts>
    </View>
  );
}
