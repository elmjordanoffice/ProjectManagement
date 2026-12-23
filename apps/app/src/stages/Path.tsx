import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { readyOf, stageSaid, stagesPageWords } from '@almodeer/i18n';
import { most } from '@almodeer/tokens';
import { Stones } from '../drawings';
import { Target, useLook, Words } from '../kit';
import { pressedIn } from '../kit/parts/Buttons';
import { Icon } from '../ui/Icon';
import { CaretRightIcon } from '../ui/icons';
import { pathOf, stonesIn, type Counted, type PathStage } from './compose';
import type { Checks, Shown } from './contract';
import type { Stage } from '@almodeer/domain';

export interface PathProps {
  now: Stage;
  /** None for whoever is given the path alone: its stages can't be pressed then, since they would open nothing. */
  checks: Checks | null;
  chosen: Shown | null;
  onChoose: (stage: Shown) => void;
}

/** Between two stages, where the way on is drawn. */
const GAP = 28;
/** The stage the project is in, what is behind it, and what is ahead. */
const LINE = { now: 5, passed: 2, ahead: 2, along: 2 } as const;

/** The way from start to close in four lengths, each with its checks as stones, and what is kept up under the middle two. On a phone it stands up. */
export function Path(props: PathProps) {
  const { layout, scale } = useLook();
  return layout === 'phone' || scale >= 1.6 ? <Standing {...props} /> : <Lying {...props} />;
}

function Lying({ now, checks, chosen, onChoose }: PathProps) {
  const { c, locale, scale } = useLook();
  const { path } = stagesPageWords(locale);
  const [width, setWidth] = useState(0);
  const stages = pathOf(now, checks);
  const stones = stonesIn(stages.map((stage) => stage.checks?.total ?? 0), (width - GAP * (stages.length - 2)) / (stages.length - 1), scale);
  const along = stages.pop()!;
  const bracket = { height: 7, borderColor: c.planned, borderBottomWidth: 1.5 };
  const words = (stage: PathStage) => <Stage stage={stage} chosen={chosen} onChoose={checks ? onChoose : null} />;
  return (
    <View role="group" aria-label={path.label} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <View style={{ flexDirection: 'row', gap: GAP }}>
        {stages.map((stage, i) => (
          <View key={stage.id} style={{ flex: 1, minWidth: 0 }}>
            {words(stage)}
            <View style={{ height: 5, justifyContent: 'center', marginTop: 10 }}>
              <Length is={stage.is} />
              {i < stages.length - 1 ? (
                <View aria-hidden style={{ position: 'absolute', top: (5 - CARET) / 2, end: -(GAP + CARET) / 2 }}>
                  <Icon icon={CaretRightIcon} weight="bold" directional size={CARET} color={c.planned} />
                </View>
              ) : null}
            </View>
            {stage.checks ? (
              <View style={{ marginTop: 20, gap: 6 }}>
                <Count of={stage.checks} {...stones} />
              </View>
            ) : null}
          </View>
        ))}
      </View>
      {/* Alongside the middle two, from the start of the second to the end of the third: the same four columns again. */}
      <View style={{ flexDirection: 'row', gap: GAP, marginTop: 28 }}>
        <View style={{ flex: 1 }} />
        <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
          <View aria-hidden style={[bracket, { borderStartWidth: 1.5, marginEnd: -GAP }]} />
          {words(along)}
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
          <View aria-hidden style={[bracket, { borderEndWidth: 1.5 }]} />
          {along.checks ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', alignContent: 'center', columnGap: 10, minHeight: 44 }}>
              <Count of={along.checks} {...stones} />
            </View>
          ) : null}
        </View>
        <View style={{ flex: 1 }} />
      </View>
    </View>
  );
}

const CARET = 12;
/** On a phone the line stands before the words, in a column of its own. */
const RAIL = 20;

function Standing({ now, checks, chosen, onChoose }: PathProps) {
  const { c, locale, scale } = useLook();
  const { path } = stagesPageWords(locale);
  // Large letters leave the stones no room at the row's end, so every row has them under its words.
  const under = scale >= 1.25;
  return (
    <View role="group" aria-label={path.label} style={{ gap: 8 }}>
      {pathOf(now, checks).map((stage) => (
        <View key={stage.id} style={{ flexDirection: 'row', gap: RAIL - 5, marginTop: stage.is === 'along' ? 8 : 0 }}>
          <View aria-hidden style={{ width: 5, alignItems: 'center' }}>
            {stage.is === 'along' ? null : <View style={{ flex: 1, width: LINE[stage.is], backgroundColor: stage.is === 'ahead' ? c.planned : c.ink }} />}
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Stage stage={stage} chosen={chosen} onChoose={checks ? onChoose : null} end={stage.checks && !under ? <Checked of={stage.checks} size={1.05} /> : null} note={stage.checks ? readyOf(locale, stage.checks) : null} />
            {stage.checks && under ? (
              <View style={{ marginTop: 4 }}>
                <Checked of={stage.checks} size={1.05} />
              </View>
            ) : null}
          </View>
        </View>
      ))}
    </View>
  );
}

/** A stage's length: heavy where the project is, thin in ink behind it, thin and pale ahead. */
function Length({ is }: { is: PathStage['is'] }) {
  const { c } = useLook();
  return <View aria-hidden style={{ height: LINE[is], backgroundColor: is === 'ahead' ? c.planned : c.ink }} />;
}

/** A stone for each check: solid when it is ready. More than can be counted at a glance are left to the words. */
function Checked({ of, size, rowsOf = (total) => [total] }: { of: Counted; size: number; rowsOf?: (total: number) => number[] }) {
  if (!of.total || of.total > most.stones) return null;
  const rows = rowsOf(of.total);
  return (
    <View style={{ gap: 5 }}>
      {rows.map((n, i) => {
        const before = rows.slice(0, i).reduce((sum, one) => sum + one, 0);
        return <Stones key={i} size={size} of={Array.from({ length: n }, (_, j) => (before + j < of.ready ? 'done' : 'open'))} />;
      })}
    </View>
  );
}

/** The stones and their count. The button over them is heard with both. */
function Count({ of, ...stones }: { of: Counted; size: number; rowsOf: (total: number) => number[] }) {
  const { locale } = useLook();
  return (
    <>
      <Checked of={of} {...stones} />
      <Words as="note" tone="mute" hidden>
        {readyOf(locale, of)}
      </Words>
    </>
  );
}

/** A stage's name, which opens its checks. The one chosen has a line under it, and the one the project is in larger letters. */
function Stage({ stage, chosen, onChoose, note, end }: { stage: PathStage; chosen: Shown | null; onChoose: ((stage: Shown) => void) | null; note?: string | null; end?: ReactNode }) {
  const { c, locale, m } = useLook();
  const on = stage.id === chosen;
  const name = m.stages[stage.id];
  const said = stageSaid(locale, { name, is: stage.is, checks: stage.checks });
  const words = (hovered: boolean) => (
    <>
      <View style={{ flexShrink: 1, minWidth: 0 }}>
        <View style={{ alignSelf: 'flex-start', borderBottomWidth: 1.5, borderColor: on && onChoose ? c.ink : hovered ? c.control : 'transparent' }}>
          <Words as={stage.is === 'now' ? 'name' : 'body'} weight={stage.is === 'now' ? '600' : '500'} tight>
            {name}
          </Words>
        </View>
        {note ? (
          <Words as="note" tone="mute">
            {note}
          </Words>
        ) : null}
      </View>
      {end}
    </>
  );
  const row = { flexDirection: 'row', alignItems: note ? 'flex-start' : 'center', justifyContent: 'space-between', gap: 12, alignSelf: note ? 'stretch' : 'flex-start', minHeight: 44, maxWidth: '100%' } as const;
  if (!onChoose)
    return (
      <View role="img" aria-label={said} style={[row, { minHeight: 0 }]}>
        {words(false)}
      </View>
    );
  return (
    <Target to={{ onPress: () => onChoose(stage.id) }} aria-label={said} {...pressedIn(on)} style={row}>
      {({ hovered }) => words(hovered)}
    </Target>
  );
}
