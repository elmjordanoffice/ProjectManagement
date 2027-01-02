import { useCallback, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';
import { interpolate, slipBasis, slipByDay, slipChanged, slipDated, slipFixed, slipMoves, slipSentences, slipTold, slipTwice, slipWords, type SlipBit, type SlipReader } from '@almodeer/i18n';
import { corners, formOf } from '@almodeer/tokens';
import { edge } from '../../kit/edge';
import { heardAs } from '../../kit/Heard';
import { useLook } from '../../kit/look';
import { choiceRing, ChoiceRing } from '../../kit/parts/Choosing';
import { moveTo } from '../../kit/parts/keys';
import { Target, type TargetNode } from '../../kit/Target';
import { Words } from '../../kit/Words';
import { Measured } from '../../ui/Measured';
import { isWeb } from '../../ui/web';
import type { Change, ChangesProps } from './contract';
import { goLiveIn, landingOf, leavesGoLive } from './facts';
import { Bits } from './said';

type Basis = 'plan' | 'pace';
interface Option {
  id: string | null;
  /** Nothing for the plan as it is. */
  change: Change | null;
  name: string;
  /** It gives go-live no other day: the change leaves it where it is, or no work leads to it. */
  stays: boolean;
  /** What it moves where go-live stays, for a line of its own: with what that rests on, unless nothing rests on anything else. */
  moves: SlipBit[] | null;
  /** What is said of go-live then. */
  fixed: string;
  /** What a screen reader hears of it. */
  said: string;
  cell: (basis: Basis) => ReturnType<typeof slipChanged> | null;
  /** The days it gives go-live, as a row's lines say them. */
  days: SlipBit[][];
}

/** The plan as it is and every change beside it, in one shape for the three forms. */
export function useOptions({ today, milestones, lands, changes }: Pick<ChangesProps, 'today' | 'milestones' | 'lands' | 'changes'>): { options: Option[]; bases: Basis[] } {
  const { locale } = useLook();
  return useMemo(() => {
    const at: SlipReader = { locale, today };
    const w = slipWords(locale);
    const goLive = goLiveIn(milestones);
    const { due } = goLive;
    const was = landingOf(lands, goLive);
    const all: (Change | null)[] = [null, ...changes];
    const bases = (['plan', 'pace'] as const).filter((basis) => all.some((change) => landingOf(change?.lands ?? lands, goLive)[basis]));
    const options = all.map((change): Option => {
      const gives = landingOf(change?.lands ?? lands, goLive);
      const stays = change ? leavesGoLive(milestones, lands, change) : !!gives.unlinked;
      const cell = (basis: Basis) => (gives[basis] ? slipChanged(at, due, change ? was[basis] : null, gives[basis]) : null);
      const told = slipTold(at, due, change ? was : null, gives);
      const rests = (brief: boolean) => (bases.includes('pace') ? `${w.comma}${slipBasis(locale, ['plan'], brief)}` : '');
      const moves = change?.moves ? [`${interpolate(w.changes.movesSaid, change.moves)}${rests(false)}`] : [];
      const name = change?.words ?? w.changes.asItIs;
      const fixed = slipFixed(locale, gives, change ? was : undefined);
      return {
        id: change?.id ?? null,
        change,
        name,
        stays,
        moves: change?.moves ? [...slipMoves(locale, change.moves), { words: rests(true) }] : null,
        fixed,
        said: slipSentences([name, ...(stays ? [...moves, fixed] : told)]),
        cell,
        days: slipByDay(slipTwice(due) ? '' : due.on, gives)
          .filter(({ of }) => of.some((basis) => basis !== 'due'))
          .map(({ on, of }) => slipDated(at, on, of, { brief: true, late: on > due.on })),
      };
    });
    return { options, bases };
  }, [locale, today, milestones, lands, changes]);
}

const HEADINGS = 148;
const GAP = 8;
/** Below this a column can't hold "Production environment ready" or a sum of days on two lines. */
const COLUMN = 164;
export const DATES = 160;

/**
 * The changes side by side: a table where each has a column, a list with both days at its end, or a list with them under
 * the name. The plan as it is stands first. One is always chosen, and the drawing bends to it.
 */
export function Changes(props: ChangesProps) {
  const { chosen, onChoose, under } = props;
  const { locale, rtl, scale } = useLook();
  const w = slipWords(locale).changes;
  const { options, bases } = useOptions(props);
  const [width, setWidth] = useState(0);
  const nodes = useRef<(TargetNode | null)[]>([]);
  const at = Math.max(0, options.findIndex(({ id }) => id === chosen));
  const fits = (width - HEADINGS * scale - GAP * options.length) / options.length >= COLUMN * scale;
  const form = Math.min(formOf('compare', width, scale), fits ? 2 : 1);
  // One stop for the keyboard. The arrows go round, and choose as they go; those that point across follow the page.
  const keys = (e: KeyboardEvent) => {
    const next = moveTo(e.key, at, options.length, rtl);
    if (next === null) return;
    e.preventDefault();
    nodes.current[next]?.focus();
    onChoose(options[next]!.id);
  };
  const radio = (i: number) => ({
    ref: (node: TargetNode | null) => {
      nodes.current[i] = node;
    },
    to: { onPress: () => onChoose(options[i]!.id) },
    role: 'radio' as const,
    'aria-checked': i === at,
    'aria-label': heardAs(options[i]!.said).label,
    tabIndex: i === at ? (0 as const) : (-1 as const),
  });
  const Form = form >= 2 ? Columns : Rows;
  return (
    <Measured onSize={(size) => setWidth(Math.floor(size.width))}>
      {width > 0 ? (
        <View role="radiogroup" aria-label={props.label ?? w.label} {...(isWeb ? ({ onKeyDown: keys } as object) : null)}>
          <Form options={options} bases={bases} at={at} radio={radio} ends={form === 1} under={under} />
        </View>
      ) : null}
    </Measured>
  );
}

interface FormProps {
  options: readonly Option[];
  bases: readonly Basis[];
  at: number;
  radio: (i: number) => Pick<Parameters<typeof Target>[0], 'ref' | 'to' | 'role' | 'aria-checked' | 'aria-label' | 'tabIndex'>;
  /** A row has its days at its end. */
  ends: boolean;
  under?: ReactNode;
}

/** What is drawn of one of them, for the eye. What is heard of it says the same in sentences. */
export function Seen({ of, style, children }: { of: Option; style?: ViewStyle; children: ReactNode }) {
  const { words, hidden } = heardAs(of.said);
  return (
    <>
      {words}
      <View aria-hidden={hidden} style={style}>
        {children}
      </View>
    </>
  );
}

/** A name in the change's own words, whole, because someone is about to choose by it. */
function Name({ option, as, hovered = false }: { option: Option; as: 'note' | 'body'; hovered?: boolean }) {
  return (
    <Words as={as} weight="600" tight={as === 'body'} balance record={option.change ? 'whole' : undefined} style={hovered ? { textDecorationLine: 'underline' } : undefined}>
      {option.name}
    </Words>
  );
}

/** What a change did leads, because the days it starts from are already on the page: then the day it gives, and how that stands to the contract. */
export function Day({ says }: { says: ReturnType<typeof slipChanged> }) {
  const { moved, date, against } = says;
  return (
    <>
      {moved ? <Words weight="600">{moved}</Words> : null}
      <Words as={moved ? 'note' : 'body'} weight="500" piece>
        {date}
      </Words>
      <Words as="small" weight={against.late ? '400' : '500'} tone={against.late ? 'lateInk' : 'ink'}>
        {against.words}
      </Words>
    </>
  );
}

/** Where go-live stays, what does move leads in its neighbours' weight, and go-live is said last. */
export function Stays({ moves, fixed }: { moves: Change['moves']; fixed: string }) {
  return (
    <>
      {moves ? (
        <>
          <Words weight="600">{moves.by}</Words>
          <Words as="note" weight="500" balance>
            {moves.what}
          </Words>
        </>
      ) : null}
      <Words as="small" weight="400" tone="mute">
        {fixed}
      </Words>
    </>
  );
}

/** A column for each. The rows of all the columns are as tall as the tallest of them. */
function Columns({ options, bases, at, radio }: FormProps) {
  const { c, locale, scale } = useLook();
  const w = slipWords(locale).changes;
  const [tall, setTall] = useState<Readonly<Record<string, number>>>({});
  const measure = useCallback((key: string, height: number) => setTall((was) => (Math.abs((was[key] ?? 0) - height) < 0.5 ? was : { ...was, [key]: height })), []);
  const cell = (row: 'name' | Basis, column: number | 'heads', words: ReactNode) => (
    <View key={row} style={{ minHeight: Math.max(0, ...['heads', ...options.keys()].map((one) => tall[`${row}:${one}`] ?? 0)) }}>
      <View onLayout={(e) => measure(`${row}:${column}`, e.nativeEvent.layout.height)} style={{ paddingTop: row === 'name' ? 0 : 12 }}>
        {words}
      </View>
    </View>
  );
  return (
    <View style={{ flexDirection: 'row', gap: GAP }}>
      <View aria-hidden style={{ width: HEADINGS * scale, paddingVertical: 14 }}>
        {cell('name', 'heads', null)}
        {bases.map((basis) =>
          cell(
            basis,
            'heads',
            <Words as="note" tone="mute" balance>
              {w[basis]}
            </Words>,
          ),
        )}
      </View>
      {options.map((option, i) => (
        <Target
          key={option.id ?? ''}
          {...radio(i)}
          style={({ hovered }) => [
            { flex: 1, flexBasis: 0, minWidth: 0, paddingVertical: 14, paddingStart: 16, paddingEnd: 10, borderRadius: corners.choice, backgroundColor: hovered ? c.hover : undefined },
            i === at ? edge(c.ink, 2) : null,
          ]}
        >
          <Seen of={option}>
            {cell('name', i, <Name option={option} as="note" />)}
            {option.stays
              ? cell(bases[0] ?? 'plan', i, <Stays moves={option.change?.moves} fixed={option.fixed} />)
              : bases.map((basis) => {
                  const says = option.cell(basis);
                  return cell(basis, i, says ? <Day says={says} /> : null);
                })}
          </Seen>
        </Target>
      ))}
    </View>
  );
}

/** One under the other, with a ring to choose by. Its days stand at the end of the line, or under the name. */
function Rows({ options, bases, at, radio, ends, under }: FormProps) {
  const { c, locale, scale } = useLook();
  const words = slipWords(locale);
  const w = words.changes;
  const [ring, gap, dates] = [choiceRing(scale), ends ? 14 : 12, DATES * scale];
  const both = dates * bases.length + gap * (bases.length - 1);
  return (
    <>
      {ends ? (
        <View aria-hidden style={{ flexDirection: 'row', gap, paddingBottom: 6, justifyContent: 'flex-end' }}>
          {bases.map((basis) => (
            <View key={basis} style={{ width: dates }}>
              <Words as="note" tone="mute">
                {w[basis]}
              </Words>
            </View>
          ))}
        </View>
      ) : null}
      {options.map((option, i) => (
        <View key={option.id ?? ''} style={i || ends ? { borderTopWidth: 1, borderColor: c.hair } : null}>
          <Target {...radio(i)}>
            {({ hovered }) => (
              <Seen of={option} style={{ flexDirection: 'row', alignItems: 'flex-start', gap, minHeight: 52, paddingVertical: 12 }}>
                <ChoiceRing on={i === at} />
                <View style={{ flex: 1, minWidth: 0, paddingEnd: ends ? 20 : 0 }}>
                  <Name option={option} as="body" hovered={hovered} />
                  {ends ? null : option.stays ? (
                    <>
                      {option.moves ? <Bits as="note" strong="500" of={option.moves} /> : null}
                      <Words as="note" tone="mute">
                        {option.fixed}
                      </Words>
                    </>
                  ) : (
                    option.days.map((bits, line) => <Bits key={line} as="note" strong="500" of={bits} balance />)
                  )}
                </View>
                {!ends ? null : option.stays ? (
                  <View style={{ width: both }}>
                    <Stays moves={option.change?.moves} fixed={option.fixed} />
                  </View>
                ) : (
                  bases.map((basis) => {
                    const says = option.cell(basis);
                    return (
                      <View key={basis} style={{ width: dates }}>
                        {says ? <Day says={says} /> : null}
                      </View>
                    );
                  })
                )}
              </Seen>
            )}
          </Target>
          {i === at && under && !ends ? <View style={{ paddingStart: ring + gap, paddingBottom: 8 }}>{under}</View> : null}
        </View>
      ))}
    </>
  );
}
