import { useState } from 'react';
import { View } from 'react-native';
import { addCalendarDays, comparedWords } from '@almodeer/domain';
import { partsWords } from '@almodeer/i18n';
import { corners, marks } from '@almodeer/tokens';
import { DayRuler } from '../drawings/chain';
import { Answers, edge, Field, Target, Unfolds, useFound, useLook, Words } from '../kit';
import { pressedIn } from '../kit/parts/Buttons';
import type { DayRulerProps } from '../drawings/chain/contract';
import { FaceOf } from '../task/parts';
import type { FaceSide } from '../task/view';
import { Icon } from '../ui/Icon';
import { CheckIcon, PlusIcon } from '../ui/icons';
import { useTalk } from './talk';

/** Over a control that has no label of its own. */
export function Over({ children }: { children: string }) {
  return (
    <View aria-hidden style={{ marginBottom: 8 }}>
      <Words as="note" weight="600">
        {children}
      </Words>
    </View>
  );
}

interface ByWhenProps {
  label: string;
  value: string | null;
  /** The days offered in the frame; any other is given on the ruler. */
  days: readonly string[];
  onChange: (day: string | null) => void;
  first?: string;
  last: string;
  calendar: DayRulerProps['calendar'];
  /** It can be left without one: pressed again, the day in hand goes. */
  optional?: boolean;
}

/** The day something is for: three that are likely, and any other on the days themselves. */
export function ByWhen({ label, value, days, onChange, first, last, calendar, optional = false }: ByWhenProps) {
  const { w, held } = useTalk();
  const [ruler, setRuler] = useState(false);
  const other = ruler || (value !== null && !days.includes(value));
  const { turn } = w;
  const week = addCalendarDays(held.today, 7);
  return (
    <View>
      <Over>{label}</Over>
      <Answers
        label={label}
        answers={[
          ...days.map((day) => ({ id: day, words: day === week && days.filter((d) => w.weekday(d) === w.weekday(day)).length > 1 ? turn.inAWeek : day === held.today ? w.today : w.weekday(day), does: w.date(day) })),
          { id: 'another', words: turn.another, does: other && value ? w.date(value) : turn.onTheDays },
        ]}
        chosen={other ? 'another' : value}
        onAnswer={(id) => {
          setRuler(id === 'another');
          if (id === 'another') return;
          onChange(optional && id === value && !other ? null : id);
        }}
      />
      <Unfolds open={other} style={{ marginTop: 14 }}>
        <DayRuler today={held.today} value={value} onChange={onChange} {...(optional ? { onClear: () => onChange(null) } : null)} label={label} first={first} last={last} calendar={calendar} notes={[]} />
      </Unfolds>
    </View>
  );
}

export interface Seat {
  id: string;
  name: string;
  side: FaceSide;
  /** Whose they are, for somebody of another side. */
  note?: string | null;
  /** False once they were removed: still somebody who said something, and nobody to give a record to. */
  onProject: boolean;
}

/** The faces shown before the rest are looked for. */
const FACES = 4;
const SIZE = marks.face.medium;
const plain = (words: string) => comparedWords(words).join(' ');

/** One person, as a face with their name: those it is most likely to be, and everyone else by name. */
export function ByWhom({ label, people, chosen, onChoose, nobody }: { label: string; people: readonly Seat[]; chosen: string | null; onChoose: (id: string | null) => void; /** It can be nobody's yet: pressed again, whoever is chosen goes. */ nobody?: boolean }) {
  const { w } = useTalk();
  const { locale } = useLook();
  const [finding, setFinding] = useState(false);
  const [query, setQuery] = useState('');
  const near = people.slice(0, FACES);
  const other = people.find((p) => p.id === chosen && !near.includes(p));
  const shown = other ? [...near.slice(0, FACES - 1), other] : near;
  const choose = (id: string) => {
    setFinding(false);
    setQuery('');
    onChoose(nobody && id === chosen ? null : id);
  };
  const asked = plain(query);
  const found = asked ? people.filter((p) => plain(`${p.name} ${p.note ?? ''}`).includes(asked)) : people;
  useFound(asked, found.length);
  return (
    <View>
      <Over>{label}</Over>
      <View role="group" aria-label={label} style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 }}>
        {shown.map((p) => (
          <SeatOf key={p.id} name={p.name} side={p.side} on={p.id === chosen} onPress={() => choose(p.id)} />
        ))}
        {people.length > FACES ? <SeatOf name={null} on={finding} onPress={() => setFinding(!finding)} /> : null}
      </View>
      <Unfolds open={finding} style={{ marginTop: 12 }}>
        <Field label={w.turn.someone} unlabelled placeholder={w.turn.someone} kind="search" value={query} onChange={setQuery} focused />
        <View role="list" aria-label={w.turn.someone} style={{ marginTop: 4 }}>
          {found.slice(0, 8).map((p) => (
            <Found key={p.id} seat={p} on={p.id === chosen} onPress={() => choose(p.id)} />
          ))}
        </View>
        {found.length ? null : <Words tone="mute">{partsWords(locale).nothingFound(query.trim())}</Words>}
      </Unfolds>
    </View>
  );
}

function SeatOf({ name, side, on, onPress }: { name: string | null; side?: FaceSide; on: boolean; onPress: () => void }) {
  const { c, scale } = useLook();
  const { w } = useTalk();
  const words = name ?? w.turn.someone;
  return (
    <Target to={{ onPress }} {...(name === null ? { 'aria-expanded': on } : pressedIn(on))} style={{ width: 80 * Math.min(scale, 1.8), alignItems: 'center', gap: 6, paddingVertical: 4, borderRadius: corners.field }}>
      {({ hovered }) => (
        <>
          <View style={{ width: SIZE + 8, height: SIZE + 8, borderRadius: SIZE, alignItems: 'center', justifyContent: 'center', ...(on && name !== null ? edge(c.ink, 2) : null) }}>
            {name === null ? (
              <View style={{ width: SIZE, height: SIZE, borderRadius: SIZE, alignItems: 'center', justifyContent: 'center', ...edge(c.control) }}>
                <Icon icon={PlusIcon} size={18} color={c.ink} />
              </View>
            ) : (
              <FaceOf name={name} side={side} size="medium" />
            )}
            {on && name !== null ? (
              <View style={{ position: 'absolute', bottom: 0, end: 0, width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: c.ink, ...edge(c.paper, 2) }}>
                <Icon icon={CheckIcon} weight="bold" size={11} color={c.paper} />
              </View>
            ) : null}
          </View>
          <Words as="small" weight={on ? '600' : '400'} align="center" record={name !== null} style={hovered ? { textDecorationLine: 'underline' } : undefined}>
            {words}
          </Words>
        </>
      )}
    </Target>
  );
}

function Found({ seat, on, onPress }: { seat: Seat; on: boolean; onPress: () => void }) {
  const { c } = useLook();
  return (
    <View role="listitem">
      <Target to={{ onPress }} {...pressedIn(on)} style={({ hovered }) => ({ minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6, paddingHorizontal: 8, marginHorizontal: -8, borderRadius: corners.field, backgroundColor: hovered ? c.hover : undefined })}>
        <FaceOf name={seat.name} side={seat.side} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Words weight="500" record tight>
            {seat.name}
          </Words>
          {seat.note ? (
            <Words as="note" tone="mute" record>
              {seat.note}
            </Words>
          ) : null}
        </View>
        {on ? <Icon icon={CheckIcon} weight="bold" size={16} color={c.ink} /> : null}
      </Target>
    </View>
  );
}
