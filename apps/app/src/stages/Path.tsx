import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { stageNote, stageSaid, stagesPageWords } from '@almodeer/i18n';
import { most } from '@almodeer/tokens';
import { Stones } from '../drawings';
import { Target, useLook, usePage, Words } from '../kit';
import { Icon } from '../ui/Icon';
import { Measured } from '../ui/Measured';
import { CaretRightIcon } from '../ui/icons';
import { pathOf, stonesIn, type Counted, type PathStage } from './compose';
import type { Checks, Shown } from './contract';
import type { Stage } from '@almodeer/domain';

export interface PathProps {
  now: Stage;
  today: string;
  /** None for whoever is given the path alone: its stages open nothing then. */
  checks: Checks | null;
  /** Where a stage's checks are. */
  pageOf: (stage: Shown) => string;
  /** The checks of the stage the project is in are on this page already, so its name opens nothing. */
  here?: boolean;
}

/** Between two stages, where the way on is drawn. */
const GAP = 28;
/** The stage the project is in, what is behind it, and what is ahead. */
const LINE = { now: 5, passed: 2, ahead: 2, along: 2 } as const;

/** The least width in which four stages lie beside each other. */
const LYING = 720;

/** The way from start to close in four lengths, each with its checks as stones, and what is kept up under the middle two. Where it is narrow it stands up. */
export function Path(props: PathProps) {
  const { scale } = useLook();
  return usePage().width / scale < LYING ? <PathDown {...props} /> : <Lying {...props} />;
}

function Lying({ now, today, checks, pageOf, here = true }: PathProps) {
  const { c, locale, scale } = useLook();
  const { path } = stagesPageWords(locale);
  const [width, setWidth] = useState(0);
  const all = pathOf(now, checks);
  const stages = all.filter(({ is }) => is !== 'along');
  const along = all.find(({ is }) => is === 'along');
  const stones = stonesIn(all.map((stage) => stage.checks?.total ?? 0), (width - GAP * (stages.length - 1)) / stages.length, scale);
  const bracket = { height: 7, borderColor: c.planned, borderBottomWidth: 1.5 };
  const at = { locale, today };
  const words = (stage: PathStage) => <Stage stage={stage} today={today} href={hrefOf(stage, checks, pageOf, here)} />;
  return (
    <Measured role="group" aria-label={path.label} onSize={(size) => setWidth(size.width)}>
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
                <Count of={stage.checks} says={stageNote(at, stage)!} {...stones} />
              </View>
            ) : null}
          </View>
        ))}
      </View>
      {/* Alongside the middle two, from the start of the second to the end of the third: the same four columns again. */}
      {along ? (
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
                <Count of={along.checks} says={stageNote(at, along)!} {...stones} />
              </View>
            ) : null}
          </View>
          <View style={{ flex: 1 }} />
        </View>
      ) : null}
    </Measured>
  );
}

const CARET = 12;
/** Standing up, the line is before the words, in a column of its own. */
const RAIL = 20;

/** The same way from the top down, for a narrow page and for a tile beside another. */
export function PathDown({ now, today, checks, pageOf, here = true, tall = false }: PathProps & { /** Its lengths take the height that a taller tile beside it leaves. */ tall?: boolean }) {
  const { c, locale, scale } = useLook();
  const { path } = stagesPageWords(locale);
  // Large letters leave the stones no room at the row's end, so every row has them under its words.
  const under = scale >= 1.25;
  return (
    <View role="group" aria-label={path.label} style={{ gap: 8, flexGrow: tall ? 1 : 0 }}>
      {pathOf(now, checks).map((stage) => (
        <View key={stage.id} style={{ flexDirection: 'row', gap: RAIL - 5, marginTop: stage.is === 'along' ? 8 : 0, flexGrow: tall && stage.is !== 'along' ? 1 : 0 }}>
          <View aria-hidden style={{ width: 5, alignItems: 'center' }}>
            {stage.is === 'along' ? null : <View style={{ flex: 1, width: LINE[stage.is], backgroundColor: stage.is === 'ahead' ? c.planned : c.ink }} />}
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Stage stage={stage} today={today} href={hrefOf(stage, checks, pageOf, here)} end={stage.checks && !under ? <Checked of={stage.checks} size={1.05} /> : null} note={stageNote({ locale, today }, stage)} />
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
function Count({ of, says, ...stones }: { of: Counted; says: string; size: number; rowsOf: (total: number) => number[] }) {
  return (
    <>
      <Checked of={of} {...stones} />
      <Words as="note" tone="mute" hidden>
        {says}
      </Words>
    </>
  );
}

const hrefOf = (stage: PathStage, checks: Checks | null, pageOf: PathProps['pageOf'], here: boolean) => (checks && !(here && stage.is === 'now') ? pageOf(stage.id) : null);

/** A stage's name, which opens its checks unless they are on the page already. The one the project is in has larger letters. */
function Stage({ stage, today, href, note, end }: { stage: PathStage; today: string; href: string | null; note?: string | null; end?: ReactNode }) {
  const { c, locale, m } = useLook();
  const name = m.stages[stage.id];
  const said = stageSaid({ locale, today }, { ...stage, name });
  const words = (hovered: boolean) => (
    <>
      <View style={{ flexShrink: 1, minWidth: 0 }}>
        <View style={{ alignSelf: 'flex-start', borderBottomWidth: 1.5, borderColor: href ? (hovered ? c.ink : c.control) : 'transparent' }}>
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
  if (!href)
    return (
      <View role="img" aria-label={said} style={[row, note ? { minHeight: 0 } : null]}>
        {words(false)}
      </View>
    );
  return (
    // Where its count stands under it, its own words name it.
    <Target to={{ href }} aria-label={note ? undefined : said} style={row}>
      {({ hovered }) => words(hovered)}
    </Target>
  );
}
