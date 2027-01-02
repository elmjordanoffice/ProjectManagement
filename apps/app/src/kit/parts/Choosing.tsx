import { createContext, isValidElement, useContext, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { formatNumber, partsWords, textDirection } from '@almodeer/i18n';
import { corner, corners } from '@almodeer/tokens';
import { Icon, type IconComponent } from '../../ui/Icon';
import { CheckIcon, MinusIcon, PlusIcon } from '../../ui/icons';
import { isWeb } from '../../ui/web';
import { edge, lined, OWN_INKS } from '../edge';
import { InPanel } from '../inPanel';
import { useLook } from '../look';
import { useFaded } from '../pictured';
import { Target } from '../Target';
import { useInTile } from '../tiles/look';
import { Words } from '../Words';
import { Acts, pressedIn } from './Buttons';
import type { AnswersProps, ChoicesProps, FilterProps, StepperProps, TriesProps } from './contract';
import type { KeyPress } from './Floating';
import { Gauge, Room, useWidths } from './Gauge';
import { moveTo } from './keys';
import { useTell } from './tell';

/** Inside a question that has been answered: what wasn't chosen has lost its ink. */
export const Settled = createContext(false);

/** An answer's inner edge at each side, and the least room its second line can be read in. */
const PAD = 18;
/** The least that keeps a figure off its own edges, on a phone's one row of five. */
const SNUG = 5;
const DOES = 112;

const round = (here: boolean, at: 'TopStart' | 'TopEnd' | 'BottomStart' | 'BottomEnd') => (here ? { [`border${at}Radius`]: corners.choice } : null);

/** Two answers on a page go no wider than this, and more no wider than that. */
const WIDEST = { two: 420, more: 560 } as const;

/**
 * Two to four answers, or up to five figures, of equal weight, in equal parts of one frame: beside each other, four two by two
 * unless each says what it does and has the room, and one under the other where one of them doesn't fit. On a tile, where
 * every other button is a soft patch without a line, answers that are only a word are patches of one size too.
 */
export function Answers<Id extends string>({ label, answers, chosen, onAnswer, snug = false }: AnswersProps<Id>) {
  const { c, scale, focusRing, layout } = useLook();
  const settled = useContext(Settled);
  const faded = useFaded();
  const [room, setRoom] = useState(0);
  const { widths, measure } = useWidths(answers.length);
  const tight = snug && layout === 'phone';
  const pad = tight ? SNUG : PAD;
  const does = answers.some((a) => a.does);
  const tile = useInTile();
  const inPanel = useContext(InPanel);
  const patches = tile && !inPanel && !does ? tile : null;
  const least = does ? DOES * scale : 0;
  const fit = (n: number) => {
    const inside = room / n - pad * 2 - 2;
    return !widths || !room || (inside >= least && widths.every((w) => w <= inside));
  };
  const beside = answers.length === 4 && !snug && !(does && fit(4)) ? 2 : answers.length;
  const across = fit(beside) ? beside : 1;
  const four = answers.length === 4 && across === 2;
  const lines = Array.from({ length: Math.ceil(answers.length / across) }, (_, i) => answers.slice(i * across, (i + 1) * across));
  const line = { borderColor: c.control, borderStyle: 'solid' } as const;
  const frame = patches ? { gap: 8, maxWidth: (answers.length > 2 ? WIDEST.more : WIDEST.two) * Math.max(1, scale) } : [{ borderRadius: corners.choice, overflow: 'hidden' as const }, edge(c.control)];
  return (
    <View role="group" aria-label={label} onLayout={(e) => setRoom(e.nativeEvent.layout.width)} style={[{ alignSelf: 'stretch' }, frame, faded]}>
      <Gauge measure={measure} of={answers.map((a) => <Words key={a.id} weight="600" piece>{a.words}</Words>)} />
      {lines.map((parts, i) => (
        <View key={parts[0]!.id} style={[{ flexDirection: 'row' }, patches ? { gap: 8 } : i ? { borderTopWidth: 1.5, ...line } : null]}>
          {parts.map((answer, j) => {
            const on = answer.id === chosen;
            return (
              <Target
                key={answer.id}
                to={{ onPress: () => onAnswer(answer.id) }}
                ring={patches ? undefined : 'inside'}
                gives={!!patches}
                {...pressedIn(on)}
                style={({ hovered, focused }) => patches ? [
                  { flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 48, justifyContent: 'center', alignItems: 'center', paddingHorizontal: pad, paddingVertical: 8, borderRadius: 24, ...corner, backgroundColor: on ? c.ink : hovered ? patches.softHover : patches.soft },
                  patches.line && !on ? edge(patches.line) : null,
                ] : [
                  { flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: four ? 52 : 44, justifyContent: four ? 'center' : 'flex-start', alignItems: tight && across > 1 ? 'center' : 'stretch', paddingHorizontal: pad, paddingTop: four ? 10 : 14, paddingBottom: four ? 10 : 15 },
                  j ? { borderStartWidth: 1.5, ...line } : null,
                  // The frame's own corners, so the focus ring turns them with it.
                  round(!i && !j, 'TopStart'),
                  round(!i && j === parts.length - 1, 'TopEnd'),
                  round(i === lines.length - 1 && !j, 'BottomStart'),
                  round(i === lines.length - 1 && j === parts.length - 1, 'BottomEnd'),
                  on ? [{ backgroundColor: c.ink }, OWN_INKS] : hovered ? { backgroundColor: c.hover } : null,
                  // The ring's blue is too close to ink's white in the dark, so a line of the page parts them.
                  on && focused ? edge(c.paper, focusRing + 1.5) : null,
                ]}
              >
                <Words weight="600" tight align={patches ? 'center' : undefined} tone={on ? 'paper' : settled ? 'mute' : 'ink'}>
                  {answer.words}
                </Words>
                {answer.does ? (
                  <Words as="note" tone={on ? 'paper' : 'mute'} style={{ marginTop: 2 }}>
                    {answer.does}
                  </Words>
                ) : null}
              </Target>
            );
          })}
        </View>
      ))}
    </View>
  );
}

/** What a choice keeps free at its end, so its tick stands beside its words and not on them. */
const TICK = 8;

/** Things to choose one from: one stop for the keyboard, and the arrows choose between them. */
export function Choices<Id extends string>({ label, choices, chosen, onChoose, across = false, whole = false }: ChoicesProps<Id>) {
  const { c, dir, lift, rtl, scale } = useLook();
  const settled = useContext(Settled);
  const faded = useFaded();
  // Room for a day of its own: it grows with the letters, so a card goes under the other before a month breaks in two.
  const room = (least: number) => least * Math.max(1, scale);
  // What somebody wrote in the other language is a line of that language, with its stops at its own end.
  const written = (text: ReactNode) => (typeof text === 'string' && textDirection(text, dir) !== dir ? 'whole' : undefined);
  const at = Math.max(0, choices.findIndex((choice) => choice.id === chosen));
  const keys = (e: KeyPress & { currentTarget: unknown }) => {
    const next = moveTo(e.key, at, choices.length, rtl);
    if (next === null) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus();
    onChoose(choices[next]!.id);
  };
  return (
    <View role="radiogroup" aria-label={label} {...(isWeb ? ({ onKeyDown: keys } as object) : null)} style={[{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }, faded]}>
      {choices.map(({ id, words, note, date, picture, head }, i) => {
        const on = id === chosen;
        return (
          <Target
            key={id}
            to={{ onPress: () => onChoose(id) }}
            role="radio"
            aria-checked={on}
            tabIndex={i === at ? 0 : -1}
            gives
            style={({ hovered }) => [
              { justifyContent: picture ? 'flex-start' : 'center', minHeight: 52, borderRadius: corners.choice, paddingVertical: date ? 14 : 10, paddingStart: PAD, paddingEnd: PAD + TICK, minWidth: date ? room(across ? 120 : 148) : undefined, maxWidth: '100%', ...(across ? { flexGrow: 1, flexBasis: room(across === true ? 120 : across) } : whole ? { flexBasis: '100%' } : null) },
              on ? edge(c.ink, 2) : settled ? edge(c.hair, 1) : { boxShadow: hovered ? `${edge(c.control).boxShadow as string}, ${lift}` : lift, ...lined(1) },
              settled && !on ? null : { backgroundColor: c.raised },
            ]}
          >
            {picture ? (
              <View aria-hidden style={{ paddingTop: 4, paddingBottom: 10 }}>
                {picture}
              </View>
            ) : null}
            {head ? <View style={{ marginBottom: 6 }}>{head}</View> : null}
            <Words as={date ? 'title' : 'body'} weight="600" balance tight={!date} tone={settled && !on ? 'mute' : 'ink'} record={written(words)}>
              {words}
            </Words>
            {/* Lines with words of their own stand as they are: each keeps its own direction. */}
            {isValidElement(note) ? (
              <View style={{ marginTop: 2 }}>{note}</View>
            ) : note ? (
              <Words as="small" tone="mute" record={written(note)}>
                {note}
              </Words>
            ) : null}
            {on ? (
              <View style={{ position: 'absolute', top: 8, end: 8 }}>
                <Icon icon={CheckIcon} weight="bold" size={12} color={c.ink} />
              </View>
            ) : null}
          </Target>
        );
      })}
    </View>
  );
}

const RING_GAP = 12;

/** How wide the ring before a choice is. */
export const choiceRing = (scale: number) => 20 * Math.min(scale, 1.3);

/** The ring before a choice, full where it is the chosen one. It is level with the first line of the choice's name, at any size of text. */
export function ChoiceRing({ on }: { on: boolean }) {
  const { c, scale } = useLook();
  const size = choiceRing(scale);
  return <View style={[{ width: size, height: size, borderRadius: size / 2, marginTop: (22 * scale - size) / 2 }, on ? edge(c.ink, size * 0.3) : edge(c.control)]} />;
}

/** Changes that a drawing beside them bends to, and the ways that move no date, which have no ring. */
export function Tries({ label, tries, chosen, onTry, others = [] }: TriesProps) {
  const { c, scale } = useLook();
  const line = (first: boolean) => (first ? null : { borderTopWidth: 1, borderColor: c.hair });
  const words = (name: string, note: ReactNode, hovered = false) => (
    <>
      <Words weight="600" record="whole" tight balance style={hovered ? { textDecorationLine: 'underline' } : undefined}>
        {name}
      </Words>
      {note ? (
        <Words as="note" tone="mute" record={typeof note === 'string' ? 'whole' : undefined}>
          {note}
        </Words>
      ) : null}
    </>
  );
  return (
    <View role="list" aria-label={label}>
      {tries.map(({ id, words: name, note }, i) => {
        const on = id === chosen;
        return (
          <View key={id} role="listitem" style={line(i === 0)}>
            <Target to={{ onPress: () => onTry(on ? null : id) }} {...pressedIn(on)} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: RING_GAP, minHeight: 52, paddingVertical: 12 }}>
              {({ hovered }) => (
                <>
                  <ChoiceRing on={on} />
                  <View style={{ flex: 1, minWidth: 0 }}>{words(name, note, hovered)}</View>
                </>
              )}
            </Target>
          </View>
        );
      })}
      {others.map(({ id, words: name, note, action }, i) => (
        <View key={id} role="listitem" style={[line(i === 0 && !tries.length), { paddingTop: 12, paddingBottom: action ? 2 : 12, paddingStart: tries.length ? choiceRing(scale) + RING_GAP : 0 }]}>
          {words(name, note)}
          {action ? <Acts>{action}</Acts> : null}
        </View>
      ))}
    </View>
  );
}

/** Views of one list, each a word with a line under the one that is on. A kind that holds nothing isn't offered. */
export function Filter<Id extends string>({ label, kinds, chosen, onChoose, small = false }: FilterProps<Id>) {
  const { c, locale } = useLook();
  const as = small ? 'note' : 'body';
  const pad = small ? 11 : 13;
  return (
    <View role="group" aria-label={label} style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -pad }}>
      {kinds
        .filter((kind) => kind.count !== 0 || kind.id === chosen)
        .map(({ id, words, count, late, calls }) => {
          const on = id === chosen;
          // It never stands alone on a line of its own.
          const number = count === undefined ? null : `${small ? '\u00a0\u00a0' : '\u00a0'}${formatNumber(locale, count)}`;
          return (
            <Target key={id} to={{ onPress: () => onChoose(id) }} ring="inside" {...pressedIn(on)} style={{ minHeight: 44, minWidth: 44, maxWidth: '100%', justifyContent: 'center', paddingHorizontal: pad }}>
              {({ hovered }) => {
                const said = (bold: boolean) => [words, number && (late || small) ? <Words key="n" as={as} weight={bold && !small ? '600' : '500'} tone={late ? 'lateInk' : on || hovered ? 'ink' : 'mute'}>{number}</Words> : number, calls ? <Words key="c" as={as} weight="600" tone="riskInk">{`\u00a0\u00a0${calls}`}</Words> : null];
                return (
                  <View style={[{ marginTop: 8 }, on ? { paddingBottom: 6, borderBottomWidth: 2, borderColor: c.ink } : { paddingBottom: 8 }]}>
                    <Words as={as} weight={on ? '600' : '500'} tight={!small} figures={number !== null} tone={on || hovered ? 'ink' : 'mute'}>
                      {said(on)}
                    </Words>
                    {/* The bolder letters are wider: their room is kept, so choosing one moves none of the others. */}
                    <Room>
                      <Words as={as} weight="600" tight={!small} figures={number !== null}>
                        {said(true)}
                      </Words>
                    </Room>
                  </View>
                );
              }}
            </Target>
          );
        })}
    </View>
  );
}

/** A round button of one icon. */
export function Round({ icon, label, onPress, off = false, ringed = false, directional = false, size = 16 }: { icon: IconComponent; label: string; onPress: () => void; off?: boolean; ringed?: boolean; /** It points along the line, so it turns over in Arabic. */ directional?: boolean; size?: number }) {
  const { c } = useLook();
  return (
    <Target
      to={{ onPress }}
      off={off}
      aria-label={label}
      style={({ hovered }) => [
        { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: ringed ? 22 : corners.field },
        ringed ? edge(off ? c.planned : hovered ? c.ink : c.control) : hovered ? { backgroundColor: c.hover } : null,
      ]}
    >
      <Icon icon={icon} weight="bold" directional={directional} size={size} color={off ? c.planned : c.ink} />
    </Target>
  );
}

/** The room between a stepper's two buttons on the smallest phone, 320 wide: past it, large words take a second line. */
const BETWEEN = 320 - 2 * 20 - 2 * (44 + 4);

/** A step down, the word for where it stands, a step up. The word is told as it changes. */
export function Stepper({ label, value, from, to, sayOf, heard = sayOf, onChange }: StepperProps) {
  const { locale, rtl, scale } = useLook();
  const tell = useTell();
  const w = partsWords(locale);
  const step = (by: 1 | -1) => () => {
    onChange?.(value + by);
    tell(heard(value + by));
  };
  return (
    <View role="group" aria-label={label} style={{ gap: 4 }}>
      <Words as="note" tone="mute">
        {label}
      </Words>
      {onChange ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Round icon={MinusIcon} label={w.lower(label)} onPress={step(-1)} off={value <= from} ringed />
          <Words as="name" align="center" style={{ flexShrink: 1, minWidth: Math.min((rtl ? 92 : 108) * scale, BETWEEN) }}>
            {sayOf(value)}
          </Words>
          <Round icon={PlusIcon} label={w.higher(label)} onPress={step(1)} off={value >= to} ringed />
        </View>
      ) : (
        <Words as="name">{sayOf(value)}</Words>
      )}
    </View>
  );
}
